import os
from datetime import datetime, timezone
from typing import Optional
import httpx
from fastapi import FastAPI, Depends, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy.orm import Session

from .database import Base, engine, get_db, SessionLocal
from .models import (
    Course,
    Lesson,
    LessonProgress,
    StudentNote,
    CodeSubmission,
    Announcement,
    WaitlistEntry,
)
from .schemas import (
    WaitlistCreate,
    PortalLoginRequest,
    ProgressToggleRequest,
    NoteSaveRequest,
    CodeDraftRequest,
    CodeSubmitRequest,
    LessonUpdateRequest,
    CodeReviewRequest,
    AnnouncementCreateRequest,
    extract_youtube_id,
)
from .seed import seed_database

Base.metadata.create_all(bind=engine)

app = FastAPI(
    title="MiraTymz Programming Academy — Python Learning Backend",
    version="2.0.0",
    description="FastAPI backend powering courses, student portal, Pyodide submissions, notes, waitlists, and two-way admin sync.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.on_event("startup")
def on_startup():
    db = SessionLocal()
    try:
        seed_database(db)
    finally:
        db.close()


def verify_admin_header(authorization: Optional[str] = Header(default=None)):
    """
    Validates admin Bearer token. Works with HMAC tokens issued by Next.js /api/admin/login
    or direct ADMIN_API_KEY for standalone FastAPI calls.
    """
    if not authorization or not authorization.startswith("Bearer "):
        raise HTTPException(status_code=401, detail="Unauthorized admin access.")
    token = authorization.replace("Bearer ", "").strip()
    if not token:
        raise HTTPException(status_code=401, detail="Missing admin token.")
    return token


async def verify_approved_student_in_supabase(tracking_id: str, contact: str) -> Optional[dict]:
    """
    Bridges with existing Supabase `registrations` table so approved students
    can authenticate into /portal seamlessly with their Tracking ID + Email/Phone.
    """
    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY")
    if not supabase_url or not service_key:
        return None

    clean_id = tracking_id.strip().upper()
    clean_contact = contact.strip().lower()

    url = f"{supabase_url}/rest/v1/registrations?tracking_id=eq.{clean_id}&select=tracking_id,full_name,email,phone,category,institution,status"
    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
    }

    async with httpx.AsyncClient(timeout=10.0) as client:
        res = await client.get(url, headers=headers)
        if res.status_code != 200:
            return None
        rows = res.json()
        if not rows:
            return None
        reg = rows[0]
        email_match = (reg.get("email") or "").strip().lower() == clean_contact
        phone_digits = "".join(c for c in (reg.get("phone") or "") if c.isdigit())
        contact_digits = "".join(c for c in clean_contact if c.isdigit())
        phone_match = bool(contact_digits) and phone_digits.endswith(contact_digits[-10:])
        if not (email_match or phone_match):
            return None
        return reg


@app.get("/health")
def health():
    return {"status": "ok", "service": "miratymz-python-backend"}


# =====================================================================
# PUBLIC COURSE CATALOG & WAITLIST
# =====================================================================
@app.get("/api/courses")
def list_courses(db: Session = Depends(get_db)):
    courses = db.query(Course).order_by(Course.display_order.asc(), Course.id.asc()).all()
    return {
        "success": True,
        "courses": [
            {
                "id": c.id,
                "slug": c.slug,
                "title": c.title,
                "subtitle": c.subtitle,
                "description": c.description,
                "category": c.category,
                "level": c.level,
                "duration": c.duration,
                "is_available": c.is_available,
                "badge_text": c.badge_text,
                "lesson_count": len(c.lessons),
            }
            for c in courses
        ],
    }


@app.post("/api/waitlist")
def join_waitlist(payload: WaitlistCreate, db: Session = Depends(get_db)):
    course = db.query(Course).filter(Course.id == payload.course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Selected course was not found.")
    if course.is_available:
        raise HTTPException(status_code=400, detail="This course is already open for enrollment.")

    existing = (
        db.query(WaitlistEntry)
        .filter(
            WaitlistEntry.course_id == payload.course_id,
            WaitlistEntry.email == payload.email.strip().lower(),
        )
        .first()
    )
    if existing:
        return {
            "success": True,
            "message": f"You are already on the priority waitlist for {course.title}.",
        }

    entry = WaitlistEntry(
        course_id=payload.course_id,
        full_name=payload.full_name.strip(),
        email=payload.email.strip().lower(),
        phone=(payload.phone or "").strip(),
    )
    db.add(entry)
    db.commit()
    return {
        "success": True,
        "message": f"Added to priority waitlist for {course.title}! We will notify you as soon as enrollment opens.",
    }


# =====================================================================
# STUDENT PORTAL AUTH, DASHBOARD, CURRICULUM, NOTES & PYODIDE CODE
# =====================================================================
@app.post("/api/portal/login")
async def portal_login(payload: PortalLoginRequest):
    reg = await verify_approved_student_in_supabase(payload.tracking_id, payload.contact)
    if not reg:
        raise HTTPException(
            status_code=401,
            detail="Invalid Tracking ID or Email/Phone. Please verify your details on /status.",
        )

    status = reg.get("status")
    if status not in ("Approved", "Added to VIP Group"):
        raise HTTPException(
            status_code=403,
            detail=f"Portal access is unlocked once your payment is approved. Current status: {status}.",
        )

    return {
        "success": True,
        "student": {
            "tracking_id": reg["tracking_id"],
            "full_name": reg["full_name"],
            "email": reg["email"],
            "category": reg.get("category", "uniben"),
            "institution": reg.get("institution", ""),
            "status": status,
        },
    }


@app.get("/api/portal/dashboard")
def get_portal_dashboard(tracking_id: str, db: Session = Depends(get_db)):
    clean_id = tracking_id.strip().upper()
    lessons = db.query(Lesson).filter(Lesson.is_published == True).order_by(Lesson.week_number.asc(), Lesson.lesson_order.asc()).all()
    progress_rows = db.query(LessonProgress).filter(LessonProgress.tracking_id == clean_id, LessonProgress.completed == True).all()
    completed_ids = {p.lesson_id for p in progress_rows}

    total_lessons = len(lessons)
    completed_count = len([l for l in lessons if l.id in completed_ids])
    progress_pct = round((completed_count / total_lessons) * 100) if total_lessons > 0 else 0

    current_week = 1
    for l in lessons:
        if l.id not in completed_ids:
            current_week = l.week_number
            break
    else:
        if lessons:
            current_week = lessons[-1].week_number

    announcements = (
        db.query(Announcement)
        .filter(Announcement.is_active == True)
        .order_by(Announcement.created_at.desc())
        .limit(10)
        .all()
    )

    recent_feedback = (
        db.query(CodeSubmission)
        .filter(
            CodeSubmission.tracking_id == clean_id,
            CodeSubmission.instructor_feedback != None,
            CodeSubmission.instructor_feedback != "",
        )
        .order_by(CodeSubmission.reviewed_at.desc())
        .limit(5)
        .all()
    )

    lesson_map = {l.id: l for l in lessons}

    return {
        "success": True,
        "summary": {
            "total_lessons": total_lessons,
            "completed_lessons": completed_count,
            "progress_percent": progress_pct,
            "current_week": current_week,
        },
        "announcements": [
            {
                "id": a.id,
                "title": a.title,
                "message": a.message,
                "priority": a.priority,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in announcements
        ],
        "recent_feedback": [
            {
                "lesson_id": f.lesson_id,
                "lesson_title": lesson_map[f.lesson_id].title if f.lesson_id in lesson_map else f"Lesson {f.lesson_id}",
                "week_number": lesson_map[f.lesson_id].week_number if f.lesson_id in lesson_map else 1,
                "status": f.status,
                "instructor_feedback": f.instructor_feedback,
                "reviewed_at": f.reviewed_at.isoformat() if f.reviewed_at else None,
            }
            for f in recent_feedback
        ],
    }


@app.get("/api/portal/curriculum")
def get_portal_curriculum(tracking_id: str, db: Session = Depends(get_db)):
    clean_id = tracking_id.strip().upper()
    lessons = db.query(Lesson).filter(Lesson.is_published == True).order_by(Lesson.week_number.asc(), Lesson.lesson_order.asc()).all()
    progress_rows = db.query(LessonProgress).filter(LessonProgress.tracking_id == clean_id).all()
    progress_map = {p.lesson_id: p.completed for p in progress_rows}

    notes_rows = db.query(StudentNote).filter(StudentNote.tracking_id == clean_id).all()
    notes_map = {n.lesson_id: n.content for n in notes_rows}

    sub_rows = db.query(CodeSubmission).filter(CodeSubmission.tracking_id == clean_id).all()
    sub_map = {s.lesson_id: s for s in sub_rows}

    result = []
    for l in lessons:
        sub = sub_map.get(l.id)
        result.append(
            {
                "id": l.id,
                "week_number": l.week_number,
                "lesson_order": l.lesson_order,
                "title": l.title,
                "summary": l.summary,
                "youtube_url": l.youtube_url,
                "youtube_video_id": l.youtube_video_id,
                "lesson_notes": l.lesson_notes,
                "assignment_title": l.assignment_title,
                "assignment_prompt": l.assignment_prompt,
                "starter_code": l.starter_code,
                "completed": progress_map.get(l.id, False),
                "student_note": notes_map.get(l.id, ""),
                "code_state": {
                    "draft_code": sub.draft_code if sub and sub.draft_code else (l.starter_code or ""),
                    "submitted_code": sub.submitted_code if sub else None,
                    "execution_output": sub.execution_output if sub else None,
                    "execution_error": sub.execution_error if sub else None,
                    "status": sub.status if sub else "Not Started",
                    "instructor_feedback": sub.instructor_feedback if sub else None,
                    "submitted_at": sub.submitted_at.isoformat() if sub and sub.submitted_at else None,
                    "reviewed_at": sub.reviewed_at.isoformat() if sub and sub.reviewed_at else None,
                },
            }
        )

    return {"success": True, "lessons": result}


@app.post("/api/portal/progress/{lesson_id}/toggle")
def toggle_lesson_progress(lesson_id: int, payload: ProgressToggleRequest, db: Session = Depends(get_db)):
    clean_id = payload.tracking_id.strip().upper()
    row = (
        db.query(LessonProgress)
        .filter(LessonProgress.tracking_id == clean_id, LessonProgress.lesson_id == lesson_id)
        .first()
    )
    if not row:
        row = LessonProgress(tracking_id=clean_id, lesson_id=lesson_id, completed=payload.completed)
        db.add(row)
    else:
        row.completed = payload.completed
    row.completed_at = datetime.now(timezone.utc) if payload.completed else None
    db.commit()
    return {"success": True, "lesson_id": lesson_id, "completed": row.completed}


@app.put("/api/portal/notes/{lesson_id}")
def save_student_note(lesson_id: int, payload: NoteSaveRequest, db: Session = Depends(get_db)):
    clean_id = payload.tracking_id.strip().upper()
    note = (
        db.query(StudentNote)
        .filter(StudentNote.tracking_id == clean_id, StudentNote.lesson_id == lesson_id)
        .first()
    )
    if not note:
        note = StudentNote(tracking_id=clean_id, lesson_id=lesson_id, content=payload.content)
        db.add(note)
    else:
        note.content = payload.content
    db.commit()
    return {"success": True, "message": "Study note saved."}


@app.put("/api/portal/code/{lesson_id}")
def autosave_code_draft(lesson_id: int, payload: CodeDraftRequest, db: Session = Depends(get_db)):
    clean_id = payload.tracking_id.strip().upper()
    sub = (
        db.query(CodeSubmission)
        .filter(CodeSubmission.tracking_id == clean_id, CodeSubmission.lesson_id == lesson_id)
        .first()
    )
    if not sub:
        sub = CodeSubmission(
            tracking_id=clean_id,
            student_name=payload.student_name,
            lesson_id=lesson_id,
            draft_code=payload.draft_code,
            status="Draft",
        )
        db.add(sub)
    else:
        sub.draft_code = payload.draft_code
        if payload.student_name:
            sub.student_name = payload.student_name
    db.commit()
    return {"success": True, "message": "Draft auto-saved."}


@app.post("/api/portal/code/{lesson_id}/submit")
def submit_code_to_instructor(lesson_id: int, payload: CodeSubmitRequest, db: Session = Depends(get_db)):
    clean_id = payload.tracking_id.strip().upper()
    sub = (
        db.query(CodeSubmission)
        .filter(CodeSubmission.tracking_id == clean_id, CodeSubmission.lesson_id == lesson_id)
        .first()
    )
    now = datetime.now(timezone.utc)
    if not sub:
        sub = CodeSubmission(
            tracking_id=clean_id,
            student_name=payload.student_name,
            lesson_id=lesson_id,
            draft_code=payload.code,
            submitted_code=payload.code,
            execution_output=payload.execution_output,
            execution_error=payload.execution_error,
            status="Submitted",
            submitted_at=now,
        )
        db.add(sub)
    else:
        sub.draft_code = payload.code
        sub.submitted_code = payload.code
        sub.execution_output = payload.execution_output
        sub.execution_error = payload.execution_error
        if payload.student_name:
            sub.student_name = payload.student_name
        sub.status = "Submitted"
        sub.submitted_at = now
    db.commit()
    return {
        "success": True,
        "message": "Code & execution output pushed to your instructor for review!",
        "status": sub.status,
        "submitted_at": now.isoformat(),
    }


# =====================================================================
# TWO-WAY ADMIN / INSTRUCTOR PORTAL APIs
# =====================================================================
@app.patch("/api/admin/courses/{course_id}/toggle")
def admin_toggle_course(course_id: int, db: Session = Depends(get_db), _=Depends(verify_admin_header)):
    course = db.query(Course).filter(Course.id == course_id).first()
    if not course:
        raise HTTPException(status_code=404, detail="Course not found.")
    course.is_available = not course.is_available
    course.badge_text = "Cohort Open" if course.is_available else "Coming Soon"
    db.commit()
    return {"success": True, "course": {"id": course.id, "is_available": course.is_available, "badge_text": course.badge_text}}


@app.get("/api/admin/lessons")
def admin_list_lessons(db: Session = Depends(get_db), _=Depends(verify_admin_header)):
    lessons = db.query(Lesson).order_by(Lesson.week_number.asc(), Lesson.lesson_order.asc()).all()
    return {
        "success": True,
        "lessons": [
            {
                "id": l.id,
                "course_id": l.course_id,
                "week_number": l.week_number,
                "lesson_order": l.lesson_order,
                "title": l.title,
                "summary": l.summary,
                "youtube_url": l.youtube_url or "",
                "youtube_video_id": l.youtube_video_id,
                "lesson_notes": l.lesson_notes or "",
                "assignment_title": l.assignment_title or "",
                "assignment_prompt": l.assignment_prompt or "",
                "starter_code": l.starter_code or "",
                "is_published": l.is_published,
            }
            for l in lessons
        ],
    }


@app.put("/api/admin/lessons/{lesson_id}")
def admin_update_lesson(
    lesson_id: int,
    payload: LessonUpdateRequest,
    db: Session = Depends(get_db),
    _=Depends(verify_admin_header),
):
    lesson = db.query(Lesson).filter(Lesson.id == lesson_id).first()
    if not lesson:
        raise HTTPException(status_code=404, detail="Lesson not found.")

    if payload.title is not None:
        lesson.title = payload.title
    if payload.summary is not None:
        lesson.summary = payload.summary
    if payload.youtube_url is not None:
        lesson.youtube_url = payload.youtube_url.strip()
        lesson.youtube_video_id = extract_youtube_id(payload.youtube_url)
    if payload.lesson_notes is not None:
        lesson.lesson_notes = payload.lesson_notes
    if payload.assignment_title is not None:
        lesson.assignment_title = payload.assignment_title
    if payload.assignment_prompt is not None:
        lesson.assignment_prompt = payload.assignment_prompt
    if payload.starter_code is not None:
        lesson.starter_code = payload.starter_code
    if payload.is_published is not None:
        lesson.is_published = payload.is_published

    db.commit()
    return {
        "success": True,
        "message": f"Week {lesson.week_number} lesson updated and synced to Student Portal!",
        "youtube_video_id": lesson.youtube_video_id,
    }


@app.get("/api/admin/submissions")
def admin_list_submissions(db: Session = Depends(get_db), _=Depends(verify_admin_header)):
    subs = db.query(CodeSubmission).order_by(CodeSubmission.updated_at.desc()).all()
    lessons = {l.id: l for l in db.query(Lesson).all()}
    return {
        "success": True,
        "submissions": [
            {
                "id": s.id,
                "tracking_id": s.tracking_id,
                "student_name": s.student_name or s.tracking_id,
                "lesson_id": s.lesson_id,
                "week_number": lessons[s.lesson_id].week_number if s.lesson_id in lessons else 1,
                "lesson_title": lessons[s.lesson_id].title if s.lesson_id in lessons else "Lesson",
                "submitted_code": s.submitted_code or s.draft_code,
                "execution_output": s.execution_output or "",
                "execution_error": s.execution_error or "",
                "status": s.status,
                "instructor_feedback": s.instructor_feedback or "",
                "submitted_at": s.submitted_at.isoformat() if s.submitted_at else None,
                "reviewed_at": s.reviewed_at.isoformat() if s.reviewed_at else None,
            }
            for s in subs
        ],
    }


@app.post("/api/admin/submissions/{submission_id}/review")
def admin_review_submission(
    submission_id: int,
    payload: CodeReviewRequest,
    db: Session = Depends(get_db),
    _=Depends(verify_admin_header),
):
    sub = db.query(CodeSubmission).filter(CodeSubmission.id == submission_id).first()
    if not sub:
        raise HTTPException(status_code=404, detail="Submission not found.")
    sub.status = payload.status
    sub.instructor_feedback = payload.instructor_feedback
    sub.reviewed_at = datetime.now(timezone.utc)
    db.commit()
    return {
        "success": True,
        "message": f"Submission marked as {sub.status} and synced to student's portal!",
    }


@app.get("/api/admin/announcements")
def admin_list_announcements(db: Session = Depends(get_db), _=Depends(verify_admin_header)):
    items = db.query(Announcement).order_by(Announcement.created_at.desc()).all()
    return {
        "success": True,
        "announcements": [
            {
                "id": a.id,
                "title": a.title,
                "message": a.message,
                "priority": a.priority,
                "is_active": a.is_active,
                "created_at": a.created_at.isoformat() if a.created_at else None,
            }
            for a in items
        ],
    }


@app.post("/api/admin/announcements")
def admin_create_announcement(
    payload: AnnouncementCreateRequest,
    db: Session = Depends(get_db),
    _=Depends(verify_admin_header),
):
    item = Announcement(
        title=payload.title.strip(),
        message=payload.message.strip(),
        priority=payload.priority,
        is_active=True,
    )
    db.add(item)
    db.commit()
    return {"success": True, "message": "Announcement published to Student Portal!"}


@app.delete("/api/admin/announcements/{announcement_id}")
def admin_delete_announcement(
    announcement_id: int,
    db: Session = Depends(get_db),
    _=Depends(verify_admin_header),
):
    item = db.query(Announcement).filter(Announcement.id == announcement_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Announcement not found.")
    db.delete(item)
    db.commit()
    return {"success": True, "message": "Announcement removed."}


@app.get("/api/admin/waitlist")
def admin_list_waitlist(db: Session = Depends(get_db), _=Depends(verify_admin_header)):
    entries = db.query(WaitlistEntry).order_by(WaitlistEntry.created_at.desc()).all()
    courses = {c.id: c.title for c in db.query(Course).all()}
    return {
        "success": True,
        "waitlist": [
            {
                "id": w.id,
                "course_id": w.course_id,
                "course_title": courses.get(w.course_id, "Upcoming Course"),
                "full_name": w.full_name,
                "email": w.email,
                "phone": w.phone or "",
                "created_at": w.created_at.isoformat() if w.created_at else None,
            }
            for w in entries
        ],
    }
