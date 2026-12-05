import re
from typing import Optional
from pydantic import BaseModel, Field


def extract_youtube_id(url: Optional[str]) -> Optional[str]:
    if not url:
        return None
    patterns = [
        r"(?:youtube\.com/watch\?v=|youtu\.be/|youtube\.com/embed/|youtube\.com/shorts/)([A-Za-z0-9_-]{11})",
    ]
    for pattern in patterns:
        match = re.search(pattern, url.strip())
        if match:
            return match.group(1)
    if re.fullmatch(r"[A-Za-z0-9_-]{11}", url.strip()):
        return url.strip()
    return None


class WaitlistCreate(BaseModel):
    course_id: int
    full_name: str = Field(..., min_length=2, max_length=150)
    email: str = Field(..., min_length=4, max_length=200)
    phone: Optional[str] = Field(default="", max_length=50)


class PortalLoginRequest(BaseModel):
    tracking_id: str = Field(..., min_length=3, max_length=50)
    contact: str = Field(..., min_length=3, max_length=200)


class ProgressToggleRequest(BaseModel):
    tracking_id: str
    completed: bool


class NoteSaveRequest(BaseModel):
    tracking_id: str
    content: str = ""


class CodeDraftRequest(BaseModel):
    tracking_id: str
    student_name: Optional[str] = None
    draft_code: str = ""


class CodeSubmitRequest(BaseModel):
    tracking_id: str
    student_name: Optional[str] = None
    code: str
    execution_output: Optional[str] = ""
    execution_error: Optional[str] = ""


class LessonUpdateRequest(BaseModel):
    title: Optional[str] = None
    summary: Optional[str] = None
    youtube_url: Optional[str] = None
    lesson_notes: Optional[str] = None
    assignment_title: Optional[str] = None
    assignment_prompt: Optional[str] = None
    starter_code: Optional[str] = None
    is_published: Optional[bool] = None


class CodeReviewRequest(BaseModel):
    status: str = Field(..., pattern="^(Reviewed|Passed|Needs Revision)$")
    instructor_feedback: str = ""


class AnnouncementCreateRequest(BaseModel):
    title: str = Field(..., min_length=2, max_length=200)
    message: str = Field(..., min_length=2)
    priority: str = "normal"
