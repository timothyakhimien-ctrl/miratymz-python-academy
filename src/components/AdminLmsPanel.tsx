'use client';

import { useState, useEffect } from 'react';
import {
  PlayCircle,
  Code2,
  Bell,
  BookOpen,
  Users,
  Save,
  CheckCircle2,
  Loader2,
  Trash2,
  Send,
  ToggleLeft,
  ToggleRight,
  HelpCircle,
  Plus,
  Copy,
  FolderCode,
} from 'lucide-react';
import AdminStudentProjectsSection from './AdminStudentProjectsSection';

interface AdminLmsPanelProps {
  token: string;
  onAuthExpired: () => void;
  showToast: (msg: string) => void;
}

export default function AdminLmsPanel({ token, onAuthExpired, showToast }: AdminLmsPanelProps) {
  const [subTab, setSubTab] = useState<'lessons' | 'submissions' | 'projects' | 'catalog' | 'quiz'>('lessons');
  const [loading, setLoading] = useState(false);

  // Data
  const [lessons, setLessons] = useState<any[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<number>(1);
  const [savingLesson, setSavingLesson] = useState(false);

  const [submissions, setSubmissions] = useState<any[]>([]);
  const [reviewTextMap, setReviewTextMap] = useState<Record<number, string>>({});
  const [reviewingId, setReviewingId] = useState<number | null>(null);

  const [courses, setCourses] = useState<any[]>([]);
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [waitlist, setWaitlist] = useState<any[]>([]);
  const [newAnnTitle, setNewAnnTitle] = useState('');
  const [newAnnMsg, setNewAnnMsg] = useState('');
  const [postingAnn, setPostingAnn] = useState(false);

  // Quiz & Poll Manager State
  const [quizQuestions, setQuizQuestions] = useState<any[]>([]);
  const [questionsPerRound, setQuestionsPerRound] = useState(20);
  const [savingQuizSettings, setSavingQuizSettings] = useState(false);
  const [adminQuizStageFilter, setAdminQuizStageFilter] = useState<number>(1);
  const [qStage, setQStage] = useState<number>(1);
  const [qText, setQText] = useState('');
  const [qOptA, setQOptA] = useState('');
  const [qOptB, setQOptB] = useState('');
  const [qOptC, setQOptC] = useState('');
  const [qOptD, setQOptD] = useState('');
  const [qCorrectIdx, setQCorrectIdx] = useState(0);
  const [qPoints, setQPoints] = useState(10);
  const [qTopic, setQTopic] = useState('Python Challenge');
  const [qExplanation, setQExplanation] = useState('');
  const [editingQuizId, setEditingQuizId] = useState<number | null>(null);
  const [savingQuiz, setSavingQuiz] = useState(false);

  // Weekly Competition & Portal Class Schedule Management
  const [weeklyTitle, setWeeklyTitle] = useState('Weekly Python Mastery Cup');
  const [classSchedule, setClassSchedule] = useState<any[]>([]);
  const [savingGrowthCfg, setSavingGrowthCfg] = useState(false);

  const loadAllLmsData = async () => {
    setLoading(true);
    try {
      const headers = { Authorization: `Bearer ${token}` };
      const [lRes, sRes, cRes, aRes, wRes, qRes, gRes] = await Promise.all([
        fetch('/api/lms/admin/lessons', { headers, cache: 'no-store' }),
        fetch('/api/lms/admin/submissions', { headers, cache: 'no-store' }),
        fetch('/api/lms/courses', { cache: 'no-store' }),
        fetch('/api/lms/admin/announcements', { headers, cache: 'no-store' }),
        fetch('/api/lms/admin/waitlist', { headers, cache: 'no-store' }),
        fetch('/api/lms/admin/quiz', { headers, cache: 'no-store' }),
        fetch('/api/growth/admin/summary', { headers, cache: 'no-store' }),
      ]);

      if ([lRes, sRes, aRes, wRes, qRes].some((r) => r.status === 401)) {
        onAuthExpired();
        return;
      }

      const [lData, sData, cData, aData, wData, qData, gData] = await Promise.all([
        lRes.json(),
        sRes.json(),
        cRes.json(),
        aRes.json(),
        wRes.json(),
        qRes.json(),
        gRes.json(),
      ]);
      if (gRes.ok && gData.weekly_config?.title) {
        setWeeklyTitle(gData.weekly_config.title);
      }
      if (gRes.ok && Array.isArray(gData.class_schedule)) {
        setClassSchedule(gData.class_schedule);
      }

      if (lData.lessons) {
        setLessons(lData.lessons);
        if (lData.lessons.length > 0 && !lData.lessons.some((x: any) => x.id === selectedLessonId)) {
          setSelectedLessonId(lData.lessons[0].id);
        }
      }
      if (sData.submissions) {
        setSubmissions(sData.submissions);
        const map: Record<number, string> = {};
        sData.submissions.forEach((s: any) => {
          map[s.id] = s.instructor_feedback || '';
        });
        setReviewTextMap(map);
      }
      if (cData.courses) setCourses(cData.courses);
      if (aData.announcements) setAnnouncements(aData.announcements);
      if (wData.waitlist) setWaitlist(wData.waitlist);
      if (qData.questions) setQuizQuestions(qData.questions);
      if (qData.questions_per_round) setQuestionsPerRound(Number(qData.questions_per_round) || 20);
    } catch (err) {
      console.error('LMS Admin load error:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (token) loadAllLmsData();
  }, [token]);

  const activeLesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0] || null;

  const updateActiveLessonField = (field: string, value: any) => {
    if (!activeLesson) return;
    setLessons((prev) => prev.map((l) => (l.id === activeLesson.id ? { ...l, [field]: value } : l)));
  };

  const handleSaveLesson = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLesson) return;
    setSavingLesson(true);
    try {
      const res = await fetch(`/api/lms/admin/lessons/${activeLesson.id}`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: activeLesson.title,
          summary: activeLesson.summary,
          youtube_url: activeLesson.youtube_url,
          lesson_notes: activeLesson.lesson_notes,
          assignment_title: activeLesson.assignment_title,
          assignment_prompt: activeLesson.assignment_prompt,
          starter_code: activeLesson.starter_code,
          is_published: activeLesson.is_published,
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save lesson');
      if (data.youtube_video_id !== undefined) {
        updateActiveLessonField('youtube_video_id', data.youtube_video_id);
      }
      showToast(data.message || 'Lesson synced to Student Portal!');
    } catch (err: any) {
      alert(err.message || 'Could not update lesson');
    } finally {
      setSavingLesson(false);
    }
  };

  const handleReviewSubmission = async (subId: number, status: 'Reviewed' | 'Passed' | 'Needs Revision') => {
    setReviewingId(subId);
    try {
      const res = await fetch(`/api/lms/admin/submissions/${subId}/review`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          status,
          instructor_feedback: reviewTextMap[subId] || '',
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to review');
      showToast(data.message || `Marked as ${status}!`);
      await loadAllLmsData();
    } catch (err: any) {
      alert(err.message || 'Review failed');
    } finally {
      setReviewingId(null);
    }
  };

  const handleResetSubmissionReview = async (subId: number) => {
    if (!confirm('Clear your instructor feedback and reset this review?')) return;
    setReviewingId(subId);
    try {
      const res = await fetch(`/api/lms/admin/submissions/${subId}/reset`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Reset failed');
      showToast(data.message || 'Review cleared!');
      await loadAllLmsData();
    } catch (err: any) {
      alert(err.message || 'Reset failed');
    } finally {
      setReviewingId(null);
    }
  };

  const handleDeleteSubmission = async (subId: number) => {
    if (!confirm('Delete this student submission record completely? (Useful for clearing test submissions.)')) return;
    setReviewingId(subId);
    try {
      const res = await fetch(`/api/lms/admin/submissions/${subId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Delete failed');
      showToast(data.message || 'Submission deleted.');
      await loadAllLmsData();
    } catch (err: any) {
      alert(err.message || 'Delete failed');
    } finally {
      setReviewingId(null);
    }
  };

  const handleToggleCourse = async (courseId: number) => {
    try {
      const res = await fetch(`/api/lms/admin/courses/${courseId}/toggle`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Toggle failed');
      setCourses((prev) =>
        prev.map((c) =>
          c.id === courseId
            ? { ...c, is_available: data.course.is_available, badge_text: data.course.badge_text }
            : c
        )
      );
      showToast(`Course status updated to ${data.course.is_available ? 'Available' : 'Coming Soon'}!`);
    } catch (err: any) {
      alert(err.message);
    }
  };

  const handlePostAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newAnnTitle.trim() || !newAnnMsg.trim()) return;
    setPostingAnn(true);
    try {
      const res = await fetch('/api/lms/admin/announcements', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          title: newAnnTitle.trim(),
          message: newAnnMsg.trim(),
          priority: 'important',
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to post announcement');
      setNewAnnTitle('');
      setNewAnnMsg('');
      showToast(data.message);
      await loadAllLmsData();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setPostingAnn(false);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    try {
      const res = await fetch(`/api/lms/admin/announcements/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setAnnouncements((prev) => prev.filter((a) => a.id !== id));
        showToast('Announcement deleted.');
      }
    } catch {
      // ignore
    }
  };

  const resetQuizForm = () => {
    setEditingQuizId(null);
    setQStage(adminQuizStageFilter || 1);
    setQText('');
    setQOptA('');
    setQOptB('');
    setQOptC('');
    setQOptD('');
    setQCorrectIdx(0);
    setQPoints(10);
    setQTopic('Python Challenge');
    setQExplanation('');
  };

  const handleSaveQuizRoundSettings = async (nextCount: number) => {
    setSavingQuizSettings(true);
    try {
      const res = await fetch('/api/lms/admin/quiz/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({ questions_per_round: nextCount }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to update round size');
      setQuestionsPerRound(data.questions_per_round || nextCount);
      showToast(data.message || `Quiz round size set to ${nextCount} questions!`);
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingQuizSettings(false);
    }
  };

  const handleSaveQuizQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    const options = [qOptA, qOptB, qOptC, qOptD].map((s) => s.trim()).filter(Boolean);
    if (!qText.trim() || options.length < 2) {
      alert('Please enter a question and at least 2 poll options.');
      return;
    }
    setSavingQuiz(true);
    try {
      const url = editingQuizId ? `/api/lms/admin/quiz/${editingQuizId}` : '/api/lms/admin/quiz';
      const method = editingQuizId ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          stage: qStage,
          question: qText.trim(),
          options,
          correct_index: Math.min(qCorrectIdx, options.length - 1),
          points: qPoints,
          topic: qTopic.trim() || 'Python Challenge',
          explanation: qExplanation.trim(),
        }),
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to save question');
      if (data.questions) setQuizQuestions(data.questions);
      showToast(data.message || 'Quiz question saved & synced to /quiz!');
      resetQuizForm();
    } catch (err: any) {
      alert(err.message);
    } finally {
      setSavingQuiz(false);
    }
  };

  const handleDeleteQuizQuestion = async (id: number) => {
    if (!confirm('Delete this quiz poll question?')) return;
    try {
      const res = await fetch(`/api/lms/admin/quiz/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await res.json();
      if (res.ok && data.questions) {
        setQuizQuestions(data.questions);
        showToast('Quiz question removed.');
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="bg-white border border-slate-200 rounded-2xl p-2 flex flex-wrap gap-2 shadow-sm">
        <button
          type="button"
          onClick={() => setSubTab('lessons')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
            subTab === 'lessons' ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <PlayCircle className="w-4 h-4" />
          <span>Videos, Notes &amp; Assignments ({lessons.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('submissions')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
            subTab === 'submissions' ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Code2 className="w-4 h-4" />
          <span>Student Code Submissions ({submissions.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('projects')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
            subTab === 'projects' ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <FolderCode className="w-4 h-4" />
          <span>Student Projects</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('catalog')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
            subTab === 'catalog' ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <BookOpen className="w-4 h-4" />
          <span>Courses, Announcements &amp; Waitlist ({waitlist.length})</span>
        </button>

        <button
          type="button"
          onClick={() => setSubTab('quiz')}
          className={`px-4 py-2 rounded-xl text-xs font-extrabold transition flex items-center gap-1.5 ${
            subTab === 'quiz' ? 'bg-brand-900 text-white' : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <HelpCircle className="w-4 h-4" />
          <span>Quiz &amp; Poll Manager ({quizQuestions.length})</span>
        </button>
      </div>

      {loading && lessons.length === 0 ? (
        <div className="bg-white rounded-3xl p-12 text-center text-slate-500 flex items-center justify-center gap-2">
          <Loader2 className="w-5 h-5 animate-spin" />
          <span className="text-xs font-bold">Loading Learning Portal Manager...</span>
        </div>
      ) : (
        <>
          {/* 1. LESSONS & YOUTUBE LINKS */}
          {subTab === 'lessons' && activeLesson && (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              <div className="bg-white border border-slate-200 rounded-3xl p-4 space-y-2 shadow-sm h-fit">
                <div className="text-xs font-black uppercase tracking-wider text-slate-500 px-2 pb-1">
                  Select Week to Edit
                </div>
                {lessons.map((l) => (
                  <button
                    key={l.id}
                    type="button"
                    onClick={() => setSelectedLessonId(l.id)}
                    className={`w-full text-left p-3 rounded-xl border transition ${
                      l.id === activeLesson.id
                        ? 'bg-brand-50 border-brand-500 text-brand-950 font-bold'
                        : 'bg-slate-50 border-transparent hover:border-slate-200 text-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-black text-brand-700">Week {l.week_number}</span>
                      {l.youtube_video_id ? (
                        <span className="text-[10px] bg-emerald-100 text-emerald-800 px-2 py-0.5 rounded-full font-bold">
                          Video Linked
                        </span>
                      ) : (
                        <span className="text-[10px] bg-slate-200 text-slate-600 px-2 py-0.5 rounded-full font-bold">
                          No Video
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-bold mt-0.5 truncate">{l.title}</div>
                  </button>
                ))}
              </div>

              <form
                onSubmit={handleSaveLesson}
                className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
                  <div>
                    <span className="text-xs font-black uppercase text-brand-700">
                      Editing Week {activeLesson.week_number}
                    </span>
                    <h3 className="text-lg font-black text-slate-900">{activeLesson.title}</h3>
                  </div>
                  <button
                    type="submit"
                    disabled={savingLesson}
                    className="bg-emerald-700 hover:bg-emerald-800 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow transition flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {savingLesson ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{savingLesson ? 'Syncing...' : 'Save & Sync to Portal'}</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Lesson Title</label>
                    <input
                      type="text"
                      value={activeLesson.title}
                      onChange={(e) => updateActiveLessonField('title', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">
                      YouTube Unlisted Video URL (Auto-extracts ID)
                    </label>
                    <input
                      type="text"
                      placeholder="https://www.youtube.com/watch?v=... or https://youtu.be/..."
                      value={activeLesson.youtube_url || ''}
                      onChange={(e) => updateActiveLessonField('youtube_url', e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm font-mono"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Lesson Summary</label>
                  <input
                    type="text"
                    value={activeLesson.summary || ''}
                    onChange={(e) => updateActiveLessonField('summary', e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Instructor Lesson Notes</label>
                  <textarea
                    rows={4}
                    value={activeLesson.lesson_notes || ''}
                    onChange={(e) => updateActiveLessonField('lesson_notes', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Assignment Title</label>
                    <input
                      type="text"
                      value={activeLesson.assignment_title || ''}
                      onChange={(e) => updateActiveLessonField('assignment_title', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Assignment Prompt</label>
                    <input
                      type="text"
                      value={activeLesson.assignment_prompt || ''}
                      onChange={(e) => updateActiveLessonField('assignment_prompt', e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Starter Python Code (Pre-loaded in Student Pyodide Lab)
                  </label>
                  <textarea
                    rows={5}
                    value={activeLesson.starter_code || ''}
                    onChange={(e) => updateActiveLessonField('starter_code', e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs font-mono bg-slate-50"
                  />
                </div>
              </form>
            </div>
          )}

          {/* 2. STUDENT CODE SUBMISSIONS & FEEDBACK */}
          {subTab === 'submissions' && (
            <div className="space-y-4">
              {submissions.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-xs text-slate-500">
                  No student code submissions yet. When students click &quot;Push / Submit Code to Instructor&quot; in the Student Portal, their code and output appear here.
                </div>
              ) : (
                submissions.map((sub) => (
                  <div key={sub.id} className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="text-xs font-black text-brand-800 font-mono">{sub.tracking_id}</span>
                        <span className="text-xs font-bold text-slate-500 ml-2">&bull; {sub.student_name}</span>
                        <h4 className="text-sm sm:text-base font-black text-slate-900 mt-0.5">
                          Week {sub.week_number}: {sub.lesson_title}
                        </h4>
                      </div>
                      <span
                        className={`text-xs font-black px-3 py-1 rounded-full ${
                          sub.status === 'Passed'
                            ? 'bg-emerald-100 text-emerald-900'
                            : sub.status === 'Needs Revision'
                            ? 'bg-red-100 text-red-900'
                            : 'bg-blue-100 text-blue-900'
                        }`}
                      >
                        {sub.status}
                      </span>
                    </div>

                    <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                      <div>
                        <div className="text-[11px] font-bold uppercase text-slate-500 mb-1">Submitted Python Code</div>
                        <pre className="bg-slate-950 text-emerald-300 font-mono text-xs p-3.5 rounded-xl overflow-x-auto max-h-60">
                          {sub.submitted_code || sub.draft_code}
                        </pre>
                      </div>
                      <div className="space-y-2">
                        <div className="text-[11px] font-bold uppercase text-slate-500">Execution Output / Errors</div>
                        <pre className="bg-slate-100 text-slate-800 font-mono text-xs p-3.5 rounded-xl overflow-x-auto max-h-60 border border-slate-200">
                          {sub.execution_output || '(No stdout)'}
                          {sub.execution_error ? `\nERROR:\n${sub.execution_error}` : ''}
                        </pre>
                      </div>
                    </div>

                    <div className="pt-2 border-t border-slate-100 space-y-2.5">
                      <label className="block text-xs font-bold text-slate-700">
                        Instructor Feedback (Appears immediately on Student Portal)
                      </label>
                      <textarea
                        rows={2}
                        placeholder="Write constructive feedback for the student..."
                        value={reviewTextMap[sub.id] ?? ''}
                        onChange={(e) => setReviewTextMap((prev) => ({ ...prev, [sub.id]: e.target.value }))}
                        className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                      />
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleReviewSubmission(sub.id, 'Passed')}
                          className="bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
                        >
                          Mark Passed &amp; Send Feedback
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleReviewSubmission(sub.id, 'Reviewed')}
                          className="bg-blue-700 hover:bg-blue-800 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
                        >
                          Mark Reviewed
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleReviewSubmission(sub.id, 'Needs Revision')}
                          className="bg-amber-600 hover:bg-amber-700 text-white font-bold text-xs px-4 py-2 rounded-xl transition"
                        >
                          Needs Revision
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleResetSubmissionReview(sub.id)}
                          className="bg-slate-200 hover:bg-slate-300 text-slate-800 font-bold text-xs px-4 py-2 rounded-xl transition"
                          title="Undo grading and clear instructor feedback"
                        >
                          Clear Review / Undo
                        </button>
                        <button
                          type="button"
                          disabled={reviewingId === sub.id}
                          onClick={() => handleDeleteSubmission(sub.id)}
                          className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 font-bold text-xs px-4 py-2 rounded-xl transition inline-flex items-center gap-1"
                          title="Delete this submission record"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          <span>Delete Submission</span>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* 2B. INDEPENDENT STUDENT PROJECTS REVIEW */}
          {subTab === 'projects' && (
            <AdminStudentProjectsSection
              token={token}
              onAuthExpired={onAuthExpired}
              showToast={showToast}
            />
          )}

          {/* 3. CATALOG TOGGLES, ANNOUNCEMENTS & WAITLIST */}
          {subTab === 'catalog' && (
            <div className="space-y-6">
              {/* Course Availability Toggles */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="text-base font-black text-slate-900">Course Catalog Availability Controls</h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {courses.map((c) => (
                    <div
                      key={c.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-extrabold text-sm text-slate-900">{c.title}</div>
                        <div className="text-xs text-slate-500">
                          {c.duration} &bull; {c.is_available ? 'Available for Enrollment' : 'Not Available / Coming Soon'}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleToggleCourse(c.id)}
                        className={`px-3 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition shrink-0 ${
                          c.is_available
                            ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {c.is_available ? (
                          <ToggleRight className="w-4 h-4 text-emerald-700" />
                        ) : (
                          <ToggleLeft className="w-4 h-4 text-slate-500" />
                        )}
                        <span>{c.is_available ? 'Available' : 'Coming Soon'}</span>
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Announcements Manager */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Bell className="w-5 h-5 text-gold-600" />
                  <span>Post Announcement to Student Portal</span>
                </h3>
                <form onSubmit={handlePostAnnouncement} className="space-y-3">
                  <input
                    type="text"
                    required
                    placeholder="Announcement Title (e.g. Week 3 Live Session Link & Schedule)"
                    value={newAnnTitle}
                    onChange={(e) => setNewAnnTitle(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                  <textarea
                    rows={2}
                    required
                    placeholder="Write announcement message..."
                    value={newAnnMsg}
                    onChange={(e) => setNewAnnMsg(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                  <button
                    type="submit"
                    disabled={postingAnn}
                    className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{postingAnn ? 'Publishing...' : 'Publish Announcement'}</span>
                  </button>
                </form>

                <div className="space-y-2 pt-2">
                  {announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex items-start justify-between gap-3"
                    >
                      <div>
                        <div className="font-bold text-xs sm:text-sm text-slate-900">{a.title}</div>
                        <p className="text-xs text-slate-600 mt-0.5">{a.message}</p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        className="text-slate-400 hover:text-red-600 p-1"
                        title="Delete announcement"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Upcoming Class Schedule Synced to Student Portal */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Upcoming Live Class Schedule (Synced to /portal)
                    </h3>
                    <p className="text-xs text-slate-500">
                      Let approved students see upcoming live sessions &amp; mentor reviews on their Portal Dashboard.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setClassSchedule((prev) => [
                        ...prev,
                        {
                          id: `sched-${Date.now()}`,
                          title: 'New Live Python Session',
                          week_label: 'Week 1–8',
                          day_time: 'Saturdays • 4:00 PM WAT',
                          mode: 'Live Interactive',
                        },
                      ])
                    }
                    className="bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold px-3 py-2 rounded-xl inline-flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Add Session</span>
                  </button>
                </div>

                <div className="space-y-2.5">
                  {classSchedule.map((item, idx) => (
                    <div key={item.id} className="grid grid-cols-1 sm:grid-cols-4 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
                      <input
                        type="text"
                        value={item.title}
                        onChange={(e) =>
                          setClassSchedule((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, title: e.target.value } : x))
                          )
                        }
                        placeholder="Session Title"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={item.week_label}
                        onChange={(e) =>
                          setClassSchedule((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, week_label: e.target.value } : x))
                          )
                        }
                        placeholder="Week Label"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <input
                        type="text"
                        value={item.day_time}
                        onChange={(e) =>
                          setClassSchedule((prev) =>
                            prev.map((x, i) => (i === idx ? { ...x, day_time: e.target.value } : x))
                          )
                        }
                        placeholder="Day & Time"
                        className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                      />
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          value={item.mode}
                          onChange={(e) =>
                            setClassSchedule((prev) =>
                              prev.map((x, i) => (i === idx ? { ...x, mode: e.target.value } : x))
                            )
                          }
                          placeholder="Mode"
                          className="flex-1 px-3 py-1.5 rounded-lg border border-slate-300 text-xs bg-white"
                        />
                        <button
                          type="button"
                          onClick={() => setClassSchedule((prev) => prev.filter((_, i) => i !== idx))}
                          className="text-red-500 hover:text-red-700 p-1.5"
                          title="Remove session"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={savingGrowthCfg}
                  onClick={async () => {
                    setSavingGrowthCfg(true);
                    try {
                      const res = await fetch('/api/growth/admin/schedule', {
                        method: 'POST',
                        headers: {
                          'Content-Type': 'application/json',
                          Authorization: `Bearer ${token}`,
                        },
                        body: JSON.stringify({ class_schedule: classSchedule }),
                      });
                      const data = await res.json();
                      if (res.ok) showToast(data.message || 'Class schedule saved!');
                    } finally {
                      setSavingGrowthCfg(false);
                    }
                  }}
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow transition"
                >
                  {savingGrowthCfg ? 'Saving...' : 'Save Class Schedule to /portal'}
                </button>
              </div>

              {/* Waitlist Signups */}
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand-700" />
                  <span>Upcoming Course Waitlist Signups ({waitlist.length})</span>
                </h3>
                {waitlist.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">No waitlist signups yet.</p>
                ) : (
                  <div className="space-y-2">
                    {waitlist.map((w) => (
                      <div
                        key={w.id}
                        className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div>
                          <strong className="text-slate-900">{w.full_name}</strong> &bull;{' '}
                          <span className="text-brand-800 font-semibold">{w.email}</span>
                          {w.phone && <span className="text-slate-500 ml-2">({w.phone})</span>}
                        </div>
                        <span className="bg-amber-100 text-amber-900 font-bold px-2.5 py-0.5 rounded-full self-start sm:self-auto">
                          {w.course_title}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* 4. QUIZ & POLL MANAGER */}
          {subTab === 'quiz' && (
            <div className="space-y-6">
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h3 className="text-base font-black text-slate-900">
                      Multi-Stage Python Challenge (/quiz &bull; {quizQuestions.length} Total Questions)
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Organized into 4 progressive stages. Each quiz round picks{' '}
                      <strong>{questionsPerRound}</strong> questions from the selected stage.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      navigator.clipboard?.writeText('https://miratymz-python-academy.vercel.app/quiz');
                      showToast('Copied https://miratymz-python-academy.vercel.app/quiz to clipboard!');
                    }}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow transition inline-flex items-center gap-1.5 shrink-0"
                  >
                    <Copy className="w-4 h-4" />
                    <span>Copy /quiz Link</span>
                  </button>
                </div>

                <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs font-bold text-slate-700">
                    Questions Displayed Per Quiz Round:
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    {[10, 15, 20, 25, 30, 50].map((num) => (
                      <button
                        key={num}
                        type="button"
                        disabled={savingQuizSettings}
                        onClick={() => handleSaveQuizRoundSettings(num)}
                        className={`px-3 py-1.5 rounded-xl text-xs font-black transition ${
                          questionsPerRound === num
                            ? 'bg-brand-800 text-white shadow'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        {num} Qs
                      </button>
                    ))}
                  </div>
                </div>

                {/* Daily & Weekly Competition Controls */}
                <div className="pt-3 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex flex-1 items-center gap-2">
                    <input
                      type="text"
                      value={weeklyTitle}
                      onChange={(e) => setWeeklyTitle(e.target.value)}
                      placeholder="Weekly Competition Title"
                      className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-semibold"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await fetch('/api/growth/admin/competition', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ weekly_config: { title: weeklyTitle } }),
                        });
                        if (res.ok) showToast('Weekly Competition title updated!');
                      }}
                      className="bg-brand-800 text-white text-xs font-bold px-3.5 py-2 rounded-xl"
                    >
                      Save Weekly Title
                    </button>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm("Reset today's Daily Leaderboard?")) return;
                        const res = await fetch('/api/growth/admin/competition', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ action: 'reset_daily' }),
                        });
                        if (res.ok) showToast("Today's Daily Leaderboard cleared.");
                      }}
                      className="bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 text-xs font-bold px-3 py-2 rounded-xl"
                    >
                      Reset Daily Board
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm("Reset this week's Weekly Cup Leaderboard?")) return;
                        const res = await fetch('/api/growth/admin/competition', {
                          method: 'POST',
                          headers: {
                            'Content-Type': 'application/json',
                            Authorization: `Bearer ${token}`,
                          },
                          body: JSON.stringify({ action: 'reset_weekly' }),
                        });
                        if (res.ok) showToast('Weekly Cup Leaderboard cleared.');
                      }}
                      className="bg-red-50 hover:bg-red-100 text-red-700 border border-red-200 text-xs font-bold px-3 py-2 rounded-xl"
                    >
                      Reset Weekly Board
                    </button>
                  </div>
                </div>
              </div>

              {/* Add / Edit Question Form */}
              <form
                onSubmit={handleSaveQuizQuestion}
                className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4"
              >
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-black text-slate-900 flex items-center gap-1.5">
                    <Plus className="w-4 h-4 text-brand-700" />
                    <span>{editingQuizId ? 'Edit Poll Question' : 'Add New Poll Question'}</span>
                  </h4>
                  {editingQuizId && (
                    <button
                      type="button"
                      onClick={resetQuizForm}
                      className="text-xs font-bold text-slate-500 hover:text-slate-800 underline"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Question *</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. What will print(len([10, 20, 30])) output?"
                    value={qText}
                    onChange={(e) => setQText(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Option A *</label>
                    <input
                      type="text"
                      required
                      value={qOptA}
                      onChange={(e) => setQOptA(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Option B *</label>
                    <input
                      type="text"
                      required
                      value={qOptB}
                      onChange={(e) => setQOptB(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Option C (Optional)</label>
                    <input
                      type="text"
                      value={qOptC}
                      onChange={(e) => setQOptC(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Option D (Optional)</label>
                    <input
                      type="text"
                      value={qOptD}
                      onChange={(e) => setQOptD(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Stage</label>
                    <select
                      value={qStage}
                      onChange={(e) => setQStage(Number(e.target.value) || 1)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                    >
                      <option value={1}>Stage 1 (Foundations)</option>
                      <option value={2}>Stage 2 (Loops &amp; Collections)</option>
                      <option value={3}>Stage 3 (OOP &amp; Files)</option>
                      <option value={4}>Stage 4 (Advanced &amp; APIs)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Correct Option</label>
                    <select
                      value={qCorrectIdx}
                      onChange={(e) => setQCorrectIdx(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm bg-white"
                    >
                      <option value={0}>Option A</option>
                      <option value={1}>Option B</option>
                      <option value={2}>Option C</option>
                      <option value={3}>Option D</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Points</label>
                    <input
                      type="number"
                      min={1}
                      value={qPoints}
                      onChange={(e) => setQPoints(Number(e.target.value) || 10)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Topic Tag</label>
                    <input
                      type="text"
                      value={qTopic}
                      onChange={(e) => setQTopic(e.target.value)}
                      className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Explanation (Shown after answering)</label>
                  <input
                    type="text"
                    placeholder="Explain why the answer is correct..."
                    value={qExplanation}
                    onChange={(e) => setQExplanation(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm"
                  />
                </div>

                <button
                  type="submit"
                  disabled={savingQuiz}
                  className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-xs px-5 py-2.5 rounded-xl shadow transition"
                >
                  {savingQuiz ? 'Saving...' : editingQuizId ? 'Update Poll Question' : 'Add Poll Question'}
                </button>
              </form>

              {/* Stage Filter Tabs & Existing Questions List */}
              <div className="space-y-3">
                <div className="flex flex-wrap gap-2">
                  {[
                    { stage: 1, label: 'Stage 1' },
                    { stage: 2, label: 'Stage 2' },
                    { stage: 3, label: 'Stage 3' },
                    { stage: 4, label: 'Stage 4' },
                    { stage: 0, label: 'All Stages' },
                  ].map((tab) => {
                    const count =
                      tab.stage === 0
                        ? quizQuestions.length
                        : quizQuestions.filter((q) => (q.stage || 1) === tab.stage).length;
                    return (
                      <button
                        key={tab.stage}
                        type="button"
                        onClick={() => setAdminQuizStageFilter(tab.stage)}
                        className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                          adminQuizStageFilter === tab.stage
                            ? 'bg-brand-800 text-white shadow'
                            : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
                        }`}
                      >
                        {tab.label} ({count})
                      </button>
                    );
                  })}
                </div>

                {quizQuestions
                  .filter((q) => adminQuizStageFilter === 0 || (q.stage || 1) === adminQuizStageFilter)
                  .map((q, idx) => (
                  <div
                    key={q.id}
                    className="bg-white border border-slate-200 rounded-2xl p-4 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <div className="text-[11px] font-black text-brand-700">
                        Stage {q.stage || 1} &bull; Q{idx + 1} &bull; {q.topic} &bull; +{q.points} pts
                      </div>
                      <div className="font-bold text-sm text-slate-900">{q.question}</div>
                      <div className="text-xs text-slate-500">
                        Correct: <strong className="text-emerald-700">{q.options?.[q.correct_index]}</strong>
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingQuizId(q.id);
                          setQStage(q.stage || 1);
                          setQText(q.question || '');
                          setQOptA(q.options?.[0] || '');
                          setQOptB(q.options?.[1] || '');
                          setQOptC(q.options?.[2] || '');
                          setQOptD(q.options?.[3] || '');
                          setQCorrectIdx(q.correct_index || 0);
                          setQPoints(q.points || 10);
                          setQTopic(q.topic || 'Python Challenge');
                          setQExplanation(q.explanation || '');
                        }}
                        className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-3 py-1.5 rounded-xl"
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteQuizQuestion(q.id)}
                        className="bg-red-50 hover:bg-red-100 text-red-600 p-2 rounded-xl"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
