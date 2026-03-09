import asyncio
import json
import logging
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

# Models to try in order — if one returns 429 across all retries, move to next
# Ranked by English writing quality + JSON reliability (tested March 2026)
MODELS = [
    "meta-llama/llama-3.3-70b-instruct:free",       # 70B, best writing + instruction following
    "google/gemma-3-27b-it:free",                    # Best JSON schema compliance, Google-backed
    "mistralai/mistral-small-3.1-24b-instruct:free", # Fast, concise, reliable
    "stepfun/step-3.5-flash:free",                   # 196B MoE, tested OK: 71s, score=80
    "nvidia/nemotron-3-nano-30b-a3b:free",           # 30B, tested OK: 88s, score=85
    "nousresearch/hermes-3-llama-3.1-405b:free",     # 405B, powerful fallback
    "arcee-ai/trinity-large-preview:free",           # Tested OK: 159s, score=92 (slower)
]

MAX_RETRIES = 2  # retries per model before falling back
RETRY_BACKOFF = [2, 5]  # seconds

logger = logging.getLogger("matchcraft")


async def _call_model(
    client: httpx.AsyncClient,
    model: str,
    messages: list,
) -> "httpx.Response":
    """Try a single model with retries. Returns response or None on 429."""
    for attempt in range(MAX_RETRIES):
        resp = await client.post(
            OPENROUTER_URL,
            headers={
                "Authorization": f"Bearer {os.environ['OPENROUTER_API_KEY']}",
                "Content-Type": "application/json",
            },
            json={
                "model": model,
                "messages": messages,
                "response_format": {"type": "json_object"},
            },
        )
        if resp.status_code == 429:
            wait = RETRY_BACKOFF[min(attempt, len(RETRY_BACKOFF) - 1)]
            logger.warning("429 from %s (attempt %d), waiting %ds", model, attempt + 1, wait)
            await asyncio.sleep(wait)
            continue
        resp.raise_for_status()
        return resp

    return None  # exhausted retries for this model


async def analyze_job(job_text: str, resume_text: str) -> AnalysisResponse:
    """Analyze a job posting against the provided resume using OpenRouter.

    Tries models in order, falling back to the next if rate-limited.
    """
    user_message = USER_PROMPT_TEMPLATE.format(
        resume=resume_text,
        job_text=job_text,
    )
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_message},
    ]

    async with httpx.AsyncClient(timeout=120.0) as client:
        for model in MODELS:
            logger.info("Trying model: %s", model)
            resp = await _call_model(client, model, messages)
            if resp is not None:
                data = resp.json()
                content = data["choices"][0]["message"]["content"]
                return AnalysisResponse.model_validate_json(content)
            logger.warning("Model %s exhausted retries, trying next", model)

    raise RuntimeError("All models rate-limited. Please try again later.")
