import json
import logging
import os

import fitz
import httpx
import uvicorn
from fastapi import FastAPI, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from slowapi import Limiter
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address
from sse_starlette.sse import EventSourceResponse, ServerSentEvent
from starlette.responses import JSONResponse

from llm_client import analyze_job
from models import AnalyzeRequest, AnalysisResponse
from pdf_generator import generate_resume_pdf
from scraper import scrape_job_posting

# ---------------------------------------------------------------------------
# Logging
# ---------------------------------------------------------------------------
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s %(levelname)s %(name)s: %(message)s",
)
logger = logging.getLogger("matchcraft")

# ---------------------------------------------------------------------------
# Rate limiter
# ---------------------------------------------------------------------------
limiter = Limiter(key_func=get_remote_address)

app = FastAPI(title="MatchCraft API")
app.state.limiter = limiter

# ---------------------------------------------------------------------------
# Allowed origins (configurable via env, falls back to dev default)
# ---------------------------------------------------------------------------
ALLOWED_ORIGINS = os.environ.get(
    "CORS_ORIGINS", "http://localhost:3000"
).split(",")

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=True,
    allow_methods=["GET", "POST", "OPTIONS"],
    allow_headers=["Content-Type"],
)


# ---------------------------------------------------------------------------
# Security headers (applied via app-level middleware event)
# ---------------------------------------------------------------------------
@app.middleware("http")
async def add_security_headers(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["X-Frame-Options"] = "DENY"
    response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
    response.headers["Permissions-Policy"] = "camera=(), microphone=()"
    return response


# ---------------------------------------------------------------------------
# Rate-limit error handler
# ---------------------------------------------------------------------------
@app.exception_handler(RateLimitExceeded)
async def rate_limit_handler(request: Request, exc: RateLimitExceeded):
    return JSONResponse(
        status_code=429,
        content={"detail": "Too many requests. Please try again later."},
    )


# ---------------------------------------------------------------------------
# Constants
# ---------------------------------------------------------------------------
MAX_UPLOAD_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_CONTENT_TYPES = {"application/pdf"}


# ---------------------------------------------------------------------------
# Routes
# ---------------------------------------------------------------------------
@app.get("/")
async def health_check():
    return {"status": "ok"}


@app.post("/analyze", response_model=AnalysisResponse)
@limiter.limit("10/minute")
async def analyze(request: Request, body: AnalyzeRequest):
    if not body.resume_text:
        raise HTTPException(
            status_code=400,
            detail="Please upload or paste your resume first",
        )
    if not body.url and not body.text:
        raise HTTPException(status_code=400, detail="Provide url or text")

    # Get job text from URL or raw text
    if body.url:
        try:
            job_text = await scrape_job_posting(body.url)
        except ValueError as exc:
            raise HTTPException(status_code=422, detail=str(exc))
        except Exception:
            logger.exception("Scrape failed for URL")
            raise HTTPException(
                status_code=422, detail="Failed to scrape job posting URL"
            )
    else:
        job_text = body.text[:6000]

    # Analyze with LLM
    try:
        result = await analyze_job(job_text, resume_text=body.resume_text)
    except Exception:
        logger.exception("LLM analysis failed")
        raise HTTPException(
            status_code=502, detail="Analysis failed. Please try again."
        )

    return result


@app.post("/analyze/stream")
@limiter.limit("10/minute")
async def analyze_stream(request: Request, body: AnalyzeRequest):
    async def event_generator():
        if not body.resume_text:
            yield ServerSentEvent(
                data=json.dumps(
                    {"error": "Please upload or paste your resume first"}
                ),
                event="error",
            )
            return

        if not body.url and not body.text:
            yield ServerSentEvent(
                data=json.dumps({"error": "Provide url or text"}),
                event="error",
            )
            return

        if body.url:
            yield ServerSentEvent(
                data="Scraping job posting...", event="progress"
            )
            try:
                job_text = await scrape_job_posting(body.url)
            except ValueError as exc:
                yield ServerSentEvent(
                    data=json.dumps({"error": str(exc)}),
                    event="error",
                )
                return
            except Exception:
                logger.exception("Scrape failed for URL (stream)")
                yield ServerSentEvent(
                    data=json.dumps(
                        {"error": "Failed to scrape job posting URL"}
                    ),
                    event="error",
                )
                return
        else:
            job_text = body.text[:6000]

        yield ServerSentEvent(
            data="Analyzing skills and experience...", event="progress"
        )

        try:
            result = await analyze_job(
                job_text, resume_text=body.resume_text
            )
        except Exception:
            logger.exception("LLM analysis failed (stream)")
            yield ServerSentEvent(
                data=json.dumps(
                    {"error": "Analysis failed. Please try again."}
                ),
                event="error",
            )
            return

        yield ServerSentEvent(data=result.model_dump_json(), event="result")

    return EventSourceResponse(event_generator())


@app.post("/resume/parse")
@limiter.limit("20/minute")
async def parse_resume_pdf(file: UploadFile, request: Request):
    """Extract text from uploaded PDF resume."""
    # Validate content type
    if file.content_type and file.content_type not in ALLOWED_CONTENT_TYPES:
        raise HTTPException(
            status_code=400, detail="Only PDF files are accepted"
        )

    # Read with size limit
    content = await file.read()
    if len(content) > MAX_UPLOAD_SIZE:
        raise HTTPException(
            status_code=413, detail="File too large (max 10 MB)"
        )

    try:
        doc = fitz.open(stream=content, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
    except Exception:
        logger.exception("PDF parse failed")
        raise HTTPException(
            status_code=400, detail="Failed to parse PDF file"
        )
    return {"text": text.strip()}


@app.post("/resume/pdf")
@limiter.limit("20/minute")
async def resume_pdf(request: Request, data: dict):
    """Generate a PDF resume from structured resume data."""
    try:
        pdf_bytes = generate_resume_pdf(data)
    except Exception:
        logger.exception("PDF generation failed")
        raise HTTPException(
            status_code=400, detail="PDF generation failed"
        )
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={
            "Content-Disposition": "attachment; filename=tailored-resume.pdf"
        },
    )


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
