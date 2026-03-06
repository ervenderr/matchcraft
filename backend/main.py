import httpx
import ollama
import uvicorn
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from llm_client import analyze_job
from models import AnalyzeRequest, AnalysisResponse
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
    if not request.url and not request.text:
        raise HTTPException(status_code=400, detail="Provide url or text")

    # Get job text from URL or raw text
    if request.url:
        try:
            job_text = await scrape_job_posting(request.url)
        except (httpx.HTTPError, httpx.InvalidURL) as exc:
            raise HTTPException(
                status_code=422, detail=f"Failed to scrape URL: {exc}"
            )
    else:
        job_text = request.text[:6000]

    # Analyze with LLM
    try:
        result = await analyze_job(job_text)
    except ollama.ResponseError as exc:
        raise HTTPException(
            status_code=502, detail=f"LLM analysis failed: {exc}"
        )

    return result


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
