import json

import fitz
import httpx
import uvicorn
from fastapi import FastAPI, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import Response
from sse_starlette.sse import EventSourceResponse, ServerSentEvent

from llm_client import analyze_job
from models import AnalyzeRequest, AnalysisResponse
from pdf_generator import generate_resume_pdf
from scraper import scrape_job_posting

app = FastAPI(title="Job Application Analyzer")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/")
async def health_check():
    return {"status": "ok"}


@app.post("/analyze", response_model=AnalysisResponse)
async def analyze(request: AnalyzeRequest):
    if not request.resume_text:
        raise HTTPException(
            status_code=400,
            detail="Please upload or paste your resume first",
        )
    if not request.url and not request.text:
        raise HTTPException(status_code=400, detail="Provide url or text")

    # Get job text from URL or raw text
    if request.url:
        try:
            job_text = await scrape_job_posting(request.url)
        except Exception as exc:
            raise HTTPException(
                status_code=422, detail=f"Failed to scrape URL: {exc}"
            )
    else:
        job_text = request.text[:6000]

    # Analyze with LLM
    try:
        result = await analyze_job(job_text, resume_text=request.resume_text)
    except Exception as exc:
        raise HTTPException(
            status_code=502, detail=f"LLM analysis failed: {exc}"
        )

    return result


@app.post("/analyze/stream")
async def analyze_stream(request: AnalyzeRequest):
    async def event_generator():
        if not request.resume_text:
            yield ServerSentEvent(
                data=json.dumps(
                    {"error": "Please upload or paste your resume first"}
                ),
                event="error",
            )
            return

        if not request.url and not request.text:
            yield ServerSentEvent(
                data=json.dumps({"error": "Provide url or text"}),
                event="error",
            )
            return

        if request.url:
            yield ServerSentEvent(
                data="Scraping job posting...", event="progress"
            )
            try:
                job_text = await scrape_job_posting(request.url)
            except Exception as exc:
                yield ServerSentEvent(
                    data=json.dumps(
                        {"error": f"Failed to scrape URL: {exc}"}
                    ),
                    event="error",
                )
                return
        else:
            job_text = request.text[:6000]

        yield ServerSentEvent(
            data="Analyzing skills and experience...", event="progress"
        )

        try:
            result = await analyze_job(
                job_text, resume_text=request.resume_text
            )
        except Exception as exc:
            yield ServerSentEvent(
                data=json.dumps({"error": f"LLM analysis failed: {exc}"}),
                event="error",
            )
            return

        yield ServerSentEvent(data=result.model_dump_json(), event="result")

    return EventSourceResponse(event_generator())


@app.post("/resume/parse")
async def parse_resume_pdf(file: UploadFile):
    """Extract text from uploaded PDF resume."""
    content = await file.read()
    try:
        doc = fitz.open(stream=content, filetype="pdf")
        text = ""
        for page in doc:
            text += page.get_text()
        doc.close()
    except Exception as exc:
        raise HTTPException(
            status_code=400, detail=f"Failed to parse PDF: {exc}"
        )
    return {"text": text.strip()}


@app.post("/resume/pdf")
async def resume_pdf(data: dict):
    """Generate a PDF resume from structured resume data."""
    try:
        pdf_bytes = generate_resume_pdf(data)
    except Exception as exc:
        raise HTTPException(status_code=400, detail=f"PDF generation failed: {exc}")
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": "attachment; filename=tailored-resume.pdf"},
    )


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
