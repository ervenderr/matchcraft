from typing import Optional, List

from pydantic import BaseModel, field_validator


class AnalyzeRequest(BaseModel):
    url: Optional[str] = None
    text: Optional[str] = None
    resume_text: Optional[str] = None

    @field_validator("url")
    @classmethod
    def validate_url(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        v = v.strip()
        if not v:
            return None
        if not v.startswith(("http://", "https://")):
            raise ValueError("URL must start with http:// or https://")
        if len(v) > 2048:
            raise ValueError("URL too long (max 2048 characters)")
        return v

    @field_validator("text")
    @classmethod
    def validate_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        if len(v) > 50000:
            raise ValueError("Text too long (max 50,000 characters)")
        return v

    @field_validator("resume_text")
    @classmethod
    def validate_resume_text(cls, v: Optional[str]) -> Optional[str]:
        if v is None:
            return v
        if len(v) > 50000:
            raise ValueError("Resume text too long (max 50,000 characters)")
        return v


class AnalysisResponse(BaseModel):
    match_score: int
    verdict: str
    summary: str
    strong_matches: List[str]
    skill_gaps: List[str]
    tailored_resume: str
    cover_letter_subject: str
    cover_letter_body: str
