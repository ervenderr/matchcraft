"""Test each LLM model individually against a real resume + job posting."""
import asyncio
import json
import os
import time

import httpx
from dotenv import load_dotenv

load_dotenv()

from llm_client import SYSTEM_PROMPT, USER_PROMPT_TEMPLATE, MODELS, OPENROUTER_URL
from resume import BASE_RESUME

JOB_URL = "https://ph.indeed.com/viewjob?jk=f10b866b4d911022"

# We'll use a sample job text since scraping requires browser
SAMPLE_JOB_TEXT = None  # Will be fetched or use fallback


async def fetch_job_text() -> str:
    """Try to scrape the job posting text."""
    try:
        from scraper import scrape_job_posting
        return await scrape_job_posting(JOB_URL)
    except Exception as e:
        print(f"  Could not scrape job URL: {e}")
        print("  Using fallback job description...")
        return """Software Engineer - Full Stack

We are looking for a Full Stack Software Engineer to join our growing team.

Requirements:
- 2+ years experience in full-stack web development
- Proficiency in React.js, Node.js, TypeScript
- Experience with REST APIs and databases (PostgreSQL, MongoDB)
- Knowledge of cloud services (AWS, GCP, or Azure)
- Experience with Git and CI/CD pipelines
- Strong problem-solving skills
- Good communication skills

Nice to have:
- Experience with AI/ML integration
- Experience with Python and FastAPI
- Knowledge of Docker and containerization
- Experience with real-time data processing

Responsibilities:
- Design, develop, and maintain web applications
- Collaborate with cross-functional teams
- Write clean, maintainable, and well-tested code
- Participate in code reviews
- Mentor junior developers

Location: Remote (Philippines preferred)
"""


async def test_model(client: httpx.AsyncClient, model: str, messages: list) -> dict:
    """Test a single model and return results."""
    start = time.time()
    try:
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
        elapsed = time.time() - start

        if resp.status_code == 429:
            return {"model": model, "status": "RATE_LIMITED", "time": f"{elapsed:.1f}s"}

        resp.raise_for_status()
        data = resp.json()
        content = data["choices"][0]["message"]["content"]

        # Try to parse JSON
        parsed = json.loads(content)

        # Check required fields
        required = ["match_score", "verdict", "summary", "strong_matches",
                     "skill_gaps", "tailored_resume", "cover_letter_subject", "cover_letter_body"]
        missing = [f for f in required if f not in parsed]

        score = parsed.get("match_score", "N/A")
        verdict = parsed.get("verdict", "N/A")
        summary = parsed.get("summary", "N/A")[:100]
        resume_len = len(parsed.get("tailored_resume", ""))
        cover_len = len(parsed.get("cover_letter_body", ""))

        return {
            "model": model,
            "status": "OK" if not missing else f"MISSING: {missing}",
            "time": f"{elapsed:.1f}s",
            "score": score,
            "verdict": verdict,
            "summary": summary + "...",
            "resume_chars": resume_len,
            "cover_letter_chars": cover_len,
            "json_valid": True,
        }

    except json.JSONDecodeError:
        elapsed = time.time() - start
        return {"model": model, "status": "INVALID_JSON", "time": f"{elapsed:.1f}s"}
    except Exception as e:
        elapsed = time.time() - start
        return {"model": model, "status": f"ERROR: {e}", "time": f"{elapsed:.1f}s"}


async def main():
    print("=" * 70)
    print("MODEL COMPARISON TEST")
    print("=" * 70)

    print("\nFetching job posting...")
    job_text = await fetch_job_text()
    print(f"Job text length: {len(job_text)} chars\n")

    user_message = USER_PROMPT_TEMPLATE.format(
        resume=BASE_RESUME,
        job_text=job_text,
    )
    messages = [
        {"role": "system", "content": SYSTEM_PROMPT},
        {"role": "user", "content": user_message},
    ]

    results = []
    async with httpx.AsyncClient(timeout=120.0) as client:
        for i, model in enumerate(MODELS, 1):
            print(f"[{i}/{len(MODELS)}] Testing: {model}")
            result = await test_model(client, model, messages)
            results.append(result)

            status = result["status"]
            time_taken = result["time"]
            if status == "OK":
                print(f"  Status: OK | Time: {time_taken}")
                print(f"  Score: {result['score']} | Verdict: {result['verdict']}")
                print(f"  Summary: {result['summary']}")
                print(f"  Resume: {result['resume_chars']} chars | Cover Letter: {result['cover_letter_chars']} chars")
            else:
                print(f"  Status: {status} | Time: {time_taken}")
            print()

    # Summary table
    print("=" * 70)
    print("SUMMARY")
    print("=" * 70)
    print(f"{'Model':<50} {'Status':<15} {'Time':<8} {'Score'}")
    print("-" * 85)
    for r in results:
        model_short = r["model"].split("/")[-1][:48]
        score = r.get("score", "-")
        print(f"{model_short:<50} {r['status']:<15} {r['time']:<8} {score}")


if __name__ == "__main__":
    asyncio.run(main())
