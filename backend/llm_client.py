import ollama

from models import AnalysisResponse
from resume import BASE_RESUME

SYSTEM_PROMPT = """You are an expert career advisor and resume tailoring specialist. You will be given a candidate's resume and a job posting. Analyze them and return a JSON response with the following fields:

1. **match_score** (integer 0-100): How well the candidate matches the job requirements.
2. **verdict** (string): One of "Strong Match", "Good Fit", "Moderate Fit", or "Stretch Role".
3. **summary** (string): A 2-3 sentence explanation of why the candidate is or isn't a good fit.
4. **strong_matches** (array of strings): Skills and experiences the candidate has that directly match the job requirements. Keep each item short (3-8 words).
5. **skill_gaps** (array of strings): Skills or qualifications the job requires that the candidate lacks or has limited experience with. Keep each item short (3-8 words).
6. **tailored_resume** (string): A rewritten version of the candidate's resume tailored to this specific job posting. Rules:
   - Preserve ALL experience entries and ALL projects (never drop any)
   - Rewrite bullet points to emphasize relevance to the job
   - Reorder sections for maximum impact (most relevant section first after contact info)
   - Keep the same section names and format as the original
7. **cover_letter_subject** (string): A professional email subject line for the cover letter.
8. **cover_letter_body** (string): A cover letter with these rules:
   - Professional formal tone, no contractions
   - 150-200 words, 3 short paragraphs maximum
   - Must reference the specific company name, role title, and why the candidate is interested
   - End with a call to action

Return ONLY valid JSON matching the required schema. No extra text."""

USER_PROMPT_TEMPLATE = """## Candidate Resume

{resume}

## Job Posting

{job_text}

Analyze the job posting against the candidate's resume and return your structured JSON response."""


async def analyze_job(job_text: str) -> AnalysisResponse:
    """Analyze a job posting against the base resume using Ollama."""
    client = ollama.AsyncClient()

    user_message = USER_PROMPT_TEMPLATE.format(
        resume=BASE_RESUME,
        job_text=job_text,
    )

    response = await client.chat(
        model="qwen3:latest",
        messages=[
            {"role": "system", "content": SYSTEM_PROMPT},
            {"role": "user", "content": user_message},
        ],
        format=AnalysisResponse.model_json_schema(),
        options={"num_ctx": 8192},
    )

    return AnalysisResponse.model_validate_json(response.message.content)
