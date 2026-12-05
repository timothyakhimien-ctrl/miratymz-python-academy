from datetime import datetime, timezone
from sqlalchemy import (
    Column,
    Integer,
    String,
    Text,
    Boolean,
    DateTime,
    ForeignKey,
    UniqueConstraint,
)
from sqlalchemy.orm import relationship
from .database import Base


def utc_now():
    return datetime.now(timezone.utc)


class Course(Base):
    __tablename__ = "courses"

    id = Column(Integer, primary_key=True, index=True)
    slug = Column(String(100), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    subtitle = Column(String(300), nullable=True)
    description = Column(Text, nullable=False)
    category = Column(String(80), default="Programming")
    level = Column(String(50), default="Beginner")
    duration = Column(String(60), default="8 Weeks")
    is_available = Column(Boolean, default=False, nullable=False)
    badge_text = Column(String(60), nullable=True)
    display_order = Column(Integer, default=0)
    created_at = Column(DateTime(timezone=True), default=utc_now)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    lessons = relationship("Lesson", back_populates="course", cascade="all, delete-orphan")
    waitlists = relationship("WaitlistEntry", back_populates="course", cascade="all, delete-orphan")


class Lesson(Base):
    __tablename__ = "lessons"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False, index=True)
    week_number = Column(Integer, nullable=False, index=True)
    lesson_order = Column(Integer, default=1)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=True)
    youtube_url = Column(String(500), nullable=True)
    youtube_video_id = Column(String(40), nullable=True)
    lesson_notes = Column(Text, nullable=True)
    assignment_title = Column(String(200), nullable=True)
    assignment_prompt = Column(Text, nullable=True)
    starter_code = Column(Text, nullable=True)
    is_published = Column(Boolean, default=True)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)

    course = relationship("Course", back_populates="lessons")


class LessonProgress(Base):
    __tablename__ = "lesson_progress"
    __table_args__ = (UniqueConstraint("tracking_id", "lesson_id", name="uq_progress_student_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    tracking_id = Column(String(50), nullable=False, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False, index=True)
    completed = Column(Boolean, default=False, nullable=False)
    completed_at = Column(DateTime(timezone=True), nullable=True)


class StudentNote(Base):
    __tablename__ = "student_notes"
    __table_args__ = (UniqueConstraint("tracking_id", "lesson_id", name="uq_note_student_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    tracking_id = Column(String(50), nullable=False, index=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False, index=True)
    content = Column(Text, default="", nullable=False)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class CodeSubmission(Base):
    __tablename__ = "code_submissions"
    __table_args__ = (UniqueConstraint("tracking_id", "lesson_id", name="uq_code_student_lesson"),)

    id = Column(Integer, primary_key=True, index=True)
    tracking_id = Column(String(50), nullable=False, index=True)
    student_name = Column(String(150), nullable=True)
    lesson_id = Column(Integer, ForeignKey("lessons.id"), nullable=False, index=True)
    draft_code = Column(Text, default="", nullable=False)
    submitted_code = Column(Text, nullable=True)
    execution_output = Column(Text, nullable=True)
    execution_error = Column(Text, nullable=True)
    status = Column(String(40), default="Draft")  # Draft | Submitted | Reviewed | Passed | Needs Revision
    instructor_feedback = Column(Text, nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    reviewed_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=utc_now, onupdate=utc_now)


class Announcement(Base):
    __tablename__ = "announcements"

    id = Column(Integer, primary_key=True, index=True)
    title = Column(String(200), nullable=False)
    message = Column(Text, nullable=False)
    priority = Column(String(30), default="normal")  # normal | important | urgent
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)


class WaitlistEntry(Base):
    __tablename__ = "waitlist_entries"

    id = Column(Integer, primary_key=True, index=True)
    course_id = Column(Integer, ForeignKey("courses.id"), nullable=False, index=True)
    full_name = Column(String(150), nullable=False)
    email = Column(String(200), nullable=False, index=True)
    phone = Column(String(50), nullable=True)
    created_at = Column(DateTime(timezone=True), default=utc_now)

    course = relationship("Course", back_populates="waitlists")
