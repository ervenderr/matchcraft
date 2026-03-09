from typing import Optional, List

from pydantic import BaseModel


class AnalyzeRequest(BaseModel):
    url: Optional[str] = None
    text: Optional[str] = None
    resume_text: Optional[str] = None


class AnalysisResponse(BaseModel):
    match_score: int
    verdict: str
    summary: str
    strong_matches: List[str]
    skill_gaps: List[str]
    tailored_resume: str
    cover_letter_subject: str
    cover_letter_body: str
