import asyncio
import json
import os

import httpx
from dotenv import load_dotenv

from models import AnalysisResponse

load_dotenv()

SYSTEM_PROMPT = """You are an expert career advisor, resume writer, and cover letter specialist. You will be given a candidate's resume and a job posting. Analyze them and return a JSON response with these fields:

1. **match_score** (integer 0-100): How well the candidate matches the job requirements.
2. **verdict** (string): One of "Strong Match", "Good Fit", "Moderate Fit", or "Stretch Role".
3. **summary** (string): 2-3 sentences explaining the match assessment.
4. **strong_matches** (array of strings): Skills/experiences matching the job. Keep each 3-8 words.
5. **skill_gaps** (array of strings): Missing skills/qualifications. Keep each 3-8 words.
6. **tailored_resume** (string): A professionally rewritten resume tailored for this specific job. CRITICAL RULES:
   - Keep the EXACT same plain-text format as the original resume (section headers in ALL CAPS, bullet points with "- " prefix)
   - Preserve the candidate's name, contact info, education, and dates EXACTLY
   - Preserve ALL experience entries and ALL projects — never remove any
   - Rewrite bullet points using strong action verbs and quantified achievements where possible
   - Weave in keywords and phrases from the job posting naturally into bullet points
   - Reorder sections so the most relevant section appears first (after name/contact)
   - For skills sections, prioritize skills mentioned in the job posting first
   - The resume must read as a polished, professional document ready to submit
7. **cover_letter_subject** (string): A professional email subject line.
8. **cover_letter_body** (string): A cover letter following these rules:
   - Professional formal tone, no contractions
   - 200-280 words, 3-4 paragraphs
   - Opening: state the role and company by name, express genuine interest
   - Middle: highlight 2-3 specific achievements from the resume that directly address job requirements, using concrete numbers/results
   - Closing: express enthusiasm for the company's mission/product and include a clear call to action
   - Do NOT use generic filler — every sentence must add value

Return ONLY valid JSON. No markdown, no extra text outside the JSON object."""

USER_PROMPT_TEMPLATE = """## Candidate Resume

{resume}

## Job Posting

{job_text}

Analyze the job posting against the candidate's resume and return your structured JSON response."""


OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions"


MAX_RETRIES = 3
RETRY_BACKOFF = [2, 5, 10]  # seconds


async def analyze_job(job_text: str, resume_text: str) -> AnalysisResponse:
    """Analyze a job posting against the provided resume using OpenRouter."""
    user_message = USER_PROMPT_TEMPLATE.format(
        resume=resume_text,
        job_text=job_text,
    )

    last_exc = None
    async with httpx.AsyncClient(timeout=120.0) as client:
        for attempt in range(MAX_RETRIES):
            resp = await client.post(
                OPENROUTER_URL,
                headers={
                    "Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
                    "Content-Type": "application/json",
                },
                json={
                    "model": "mistralai/mistral-small-3.1-24b-instruct:free",
                    "messages": [
                        {"role": "system", "content": SYSTEM_PROMPT},
                        {"role": "user", "content": user_message},
                    ],
                    "response_format": {"type": "json_object"},
                },
            )
            if resp.status_code == 429:
                wait = RETRY_BACKOFF[min(attempt, len(RETRY_BACKOFF) - 1)]
                last_exc = httpx.HTTPStatusError(
                    f"429 Too Many Requests", request=resp.request, response=resp
                )
                await asyncio.sleep(wait)
                continue
            resp.raise_for_status()
            break
        else:
            raise last_exc

    data = resp.json()
    content = data["choices"][0]["message"]["content"]
    return AnalysisResponse.model_validate_json(content)
