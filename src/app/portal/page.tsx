'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  LayoutDashboard,
  BookOpen,
  PlayCircle,
  StickyNote,
  Code2,
  ClipboardCheck,
  LogOut,
  CheckCircle2,
  Circle,
  Bell,
  MessageSquare,
  Menu,
  X,
  Lock,
  Loader2,
  ShieldCheck,
  Save,
  ExternalLink,
  PanelLeftClose,
  PanelLeftOpen,
  Award,
  Share2,
  Sparkles,
  FolderCode,
  Camera,
} from 'lucide-react';
import dynamic from 'next/dynamic';

const PyodideRunner = dynamic(() => import('@/components/PyodideRunner'), {
  ssr: false,
});
const AmbassadorHubModal = dynamic(() => import('@/components/AmbassadorHubModal'), {
  ssr: false,
});
const StudentProjectWorkspace = dynamic(() => import('@/components/StudentProjectWorkspace'), {
  ssr: false,
});
const StudentAvatarModal = dynamic(() => import('@/components/StudentAvatarModal'), {
  ssr: false,
});

interface StudentSession {
  tracking_id: string;
  full_name: string;
  email: string;
  category: string;
  institution: string;
  status: string;
  avatar_url?: string | null;
}

interface LessonItem {
  id: number;
  week_number: number;
  lesson_order: number;
  title: string;
  summary: string;
  youtube_url: string;
  youtube_video_id: string | null;
  lesson_notes: string;
  assignment_title: string;
  assignment_prompt: string;
  starter_code: string;
  completed: boolean;
  student_note: string;
  code_state: {
    draft_code: string;
    submitted_code: string | null;
    execution_output: string | null;
    execution_error: string | null;
    status: string;
    instructor_feedback: string | null;
  };
}

type PortalTab = 'dashboard' | 'curriculum' | 'classroom' | 'notepad' | 'codelab' | 'workspace' | 'assignments';

export default function StudentPortalPage() {
  const [student, setStudent] = useState<StudentSession | null>(null);
  const [authHydrated, setAuthHydrated] = useState(false);
  const [trackingInput, setTrackingInput] = useState('');
  const [contactInput, setContactInput] = useState('');
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState('');

  const [activeTab, setActiveTab] = useState<PortalTab>('dashboard');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(true);
  const [sidebarHovered, setSidebarHovered] = useState(false);
  const [lessons, setLessons] = useState<LessonItem[]>([]);
  const [selectedLessonId, setSelectedLessonId] = useState<number>(1);
  const [dashboardData, setDashboardData] = useState<any>(null);
  const [classSchedule, setClassSchedule] = useState<any[]>([]);
  const [studyStreak, setStudyStreak] = useState<number>(1);
  const [milestoneCopied, setMilestoneCopied] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [ambassadorModalOpen, setAmbassadorModalOpen] = useState(false);

  // Student Notepad
  const [noteText, setNoteText] = useState('');
  const [savingNote, setSavingNote] = useState(false);
  const [noteSavedMsg, setNoteSavedMsg] = useState('');

  // Student Profile Picture Modal & Toast
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);
  const [avatarToast, setAvatarToast] = useState('');

  const handleAvatarSuccess = (newUrl: string) => {
    setStudent((prev) => (prev ? { ...prev, avatar_url: newUrl } : prev));
    setDashboardData((prev: any) => (prev ? { ...prev, avatar_url: newUrl } : prev));
    setAvatarToast('Profile photo updated successfully.');
    setTimeout(() => setAvatarToast(''), 4000);
  };

  // Verify live HttpOnly signed session cookie on mount (never trust localStorage alone)
  useEffect(() => {
    let active = true;
    async function verifySession() {
      try {
        const res = await fetch('/api/lms/portal/session', {
          credentials: 'include',
          cache: 'no-store',
        });
        if (res.ok) {
          const data = await res.json();
          if (active && data.authenticated && data.student) {
            localStorage.setItem('miratymz_portal_student', JSON.stringify(data.student));
            setStudent(data.student);
            setAuthHydrated(true);
            return;
          }
        }
      } catch {}
      if (active) {
        localStorage.removeItem('miratymz_portal_student');
        setStudent(null);
        setAuthHydrated(true);
      }
    }
    verifySession();
    return () => {
      active = false;
    };
  }, []);

  // Notify SiteShell after hydration when student signs in/out
  useEffect(() => {
    if (authHydrated && typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('miratymz-portal-auth', { detail: { signedIn: Boolean(student) } }));
    }
  }, [student, authHydrated]);

  const loadPortalData = async (trackingId: string) => {
    setLoadingData(true);
    try {
      const [dashRes, currRes, schedRes] = await Promise.all([
        fetch(`/api/lms/portal/dashboard?tracking_id=${encodeURIComponent(trackingId)}&_t=${Date.now()}`, {
          credentials: 'include',
          cache: 'no-store',
        }),
        fetch(`/api/lms/portal/curriculum?tracking_id=${encodeURIComponent(trackingId)}&_t=${Date.now()}`, {
          credentials: 'include',
          cache: 'no-store',
        }),
        fetch(`/api/growth/schedule?_t=${Date.now()}`, { cache: 'no-store' }),
      ]);
      if (dashRes.status === 401 || currRes.status === 401 || dashRes.status === 403 || currRes.status === 403) {
        localStorage.removeItem('miratymz_portal_student');
        setStudent(null);
        setAuthError('Your portal session expired or is no longer active. Please sign in again.');
        return;
      }
      const dashJson = await dashRes.json();
      const currJson = await currRes.json();
      const schedJson = await schedRes.json();
      if (dashRes.ok) setDashboardData(dashJson);
      if (schedRes.ok && Array.isArray(schedJson.class_schedule)) {
        setClassSchedule(schedJson.class_schedule);
      }
      if (typeof window !== 'undefined') {
        const today = new Date().toISOString().slice(0, 10);
        const lastVisit = localStorage.getItem('miratymz_portal_last_day');
        let s = Number(localStorage.getItem('miratymz_portal_streak') || '1');
        if (lastVisit && lastVisit !== today) {
          const diffDays = Math.round((new Date(today).getTime() - new Date(lastVisit).getTime()) / 86400000);
          s = diffDays === 1 ? s + 1 : 1;
        }
        localStorage.setItem('miratymz_portal_last_day', today);
        localStorage.setItem('miratymz_portal_streak', String(s));
        setStudyStreak(s);
      }
      if (currRes.ok && Array.isArray(currJson.lessons)) {
        setLessons(currJson.lessons);
        if (currJson.lessons.length > 0 && !currJson.lessons.some((l: LessonItem) => l.id === selectedLessonId)) {
          setSelectedLessonId(currJson.lessons[0].id);
        }
      }
    } catch (err) {
      console.error('Error loading portal:', err);
    } finally {
      setLoadingData(false);
    }
  };

  useEffect(() => {
    if (student?.tracking_id) {
      loadPortalData(student.tracking_id);
    }
  }, [student?.tracking_id]);

  const activeLesson = lessons.find((l) => l.id === selectedLessonId) || lessons[0] || null;

  useEffect(() => {
    if (activeLesson) {
      setNoteText(activeLesson.student_note || '');
      setNoteSavedMsg('');
    }
  }, [activeLesson?.id]);

  // Sync ?tab= with browser history so Back/Swipe Back navigates between portal tabs
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const validTabs: PortalTab[] = ['dashboard', 'curriculum', 'classroom', 'notepad', 'codelab', 'workspace', 'assignments'];
    const readTabFromUrl = (): PortalTab => {
      const t = new URLSearchParams(window.location.search).get('tab') as PortalTab | null;
      return t && validTabs.includes(t) ? t : 'dashboard';
    };
    const initialTab = readTabFromUrl();
    setActiveTab(initialTab);
    window.history.replaceState({ portalTab: initialTab }, '', initialTab === 'dashboard' ? '/portal' : `/portal?tab=${initialTab}`);

    const onPopState = (e: PopStateEvent) => {
      const stateTab = e.state?.portalTab as PortalTab | undefined;
      const nextTab = stateTab && validTabs.includes(stateTab) ? stateTab : readTabFromUrl();
      setActiveTab(nextTab);
      setSidebarOpen(false);
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Lock background page scroll while mobile right-drawer is open
  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (sidebarOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [sidebarOpen]);

  const navigateTab = (tab: PortalTab, lessonId?: number) => {
    if (typeof lessonId === 'number') setSelectedLessonId(lessonId);
    setSidebarOpen(false);
    if (tab !== activeTab) {
      setActiveTab(tab);
      if (typeof window !== 'undefined') {
        window.history.pushState(
          { portalTab: tab },
          '',
          tab === 'dashboard' ? '/portal' : `/portal?tab=${tab}`
        );
      }
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthLoading(true);
    setAuthError('');
    try {
      const res = await fetch('/api/lms/portal/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracking_id: trackingInput.trim(),
          contact: contactInput.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || data.error || 'Could not sign in to Student Portal.');
      }
      localStorage.setItem('miratymz_portal_student', JSON.stringify(data.student));
      setStudent(data.student);
    } catch (err: any) {
      setAuthError(err.message || 'Authentication failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch('/api/lms/portal/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {}
    localStorage.removeItem('miratymz_portal_student');
    setStudent(null);
    setLessons([]);
    setDashboardData(null);
  };

  const handleToggleComplete = async (lesson: LessonItem) => {
    if (!student) return;
    const nextCompleted = !lesson.completed;
    setLessons((prev) => prev.map((l) => (l.id === lesson.id ? { ...l, completed: nextCompleted } : l)));
    try {
      const res = await fetch(`/api/lms/portal/progress/${lesson.id}/toggle`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracking_id: student.tracking_id, completed: nextCompleted }),
      });
      if (res.status === 401 || res.status === 403) {
        await handleLogout();
        return;
      }
      await loadPortalData(student.tracking_id);
    } catch {
      // ignore
    }
  };

  const handleSaveNote = async () => {
    if (!student || !activeLesson) return;
    setSavingNote(true);
    setNoteSavedMsg('');
    try {
      const res = await fetch(`/api/lms/portal/notes/${activeLesson.id}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tracking_id: student.tracking_id, content: noteText }),
      });
      if (res.status === 401 || res.status === 403) {
        await handleLogout();
        return;
      }
      if (res.ok) {
        setNoteSavedMsg('Note saved to your account!');
        setLessons((prev) => prev.map((l) => (l.id === activeLesson.id ? { ...l, student_note: noteText } : l)));
      }
    } finally {
      setSavingNote(false);
    }
  };

  // =================================================================
  // LOGIN GATE
  // =================================================================
  if (!student) {
    return (
      <div className="min-h-[82vh] bg-slate-50 flex items-center justify-center px-4 py-8 sm:py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 border-b-4 border-b-slate-300/80 rounded-3xl p-5 sm:p-8 shadow-xl space-y-5">
          {/* Top Callout Banner: Immediately visible on mobile & desktop without scrolling */}
          <div className="bg-gradient-to-r from-emerald-50 to-gold-50 border-2 border-emerald-300 rounded-2xl p-3.5 space-y-2">
            <div className="text-xs font-black text-emerald-950">
              Haven&apos;t registered yet?
            </div>
            <p className="text-[11px] text-slate-700 leading-relaxed">
              You need an approved <strong>Tracking ID</strong> to enter the Student Portal. Enroll now or check your existing admission status.
            </p>
            <div className="flex flex-wrap gap-2 pt-0.5">
              <Link
                href="/register"
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow-sm transition inline-flex items-center gap-1"
              >
                <span>Enroll Now &rarr;</span>
              </Link>
              <Link
                href="/status"
                className="bg-white hover:bg-slate-50 border border-slate-300 text-slate-800 text-xs font-bold px-3.5 py-2 rounded-xl transition"
              >
                Check Status
              </Link>
            </div>
          </div>

          <div className="text-center space-y-1.5">
            <div className="w-11 h-11 rounded-2xl bg-brand-900 text-gold-400 flex items-center justify-center mx-auto shadow">
              <Lock className="w-5 h-5" />
            </div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900">Student Learning Portal</h1>
            <p className="text-xs text-slate-500">
              Already approved? Sign in with your Tracking ID and Email or WhatsApp Number.
            </p>
          </div>

          {authError && (
            <div className="p-3.5 rounded-xl bg-red-50 border border-red-300 text-xs font-bold text-red-900">
              {authError}
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Tracking ID *</label>
              <input
                type="text"
                required
                placeholder="e.g. MTZ-XXXXX"
                value={trackingInput}
                onChange={(e) => setTrackingInput(e.target.value.toUpperCase())}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-mono uppercase focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">
                Registered Email or Phone Number *
              </label>
              <input
                type="text"
                required
                placeholder="e.g. student@gmail.com or 08123456789"
                value={contactInput}
                onChange={(e) => setContactInput(e.target.value)}
                className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
              />
            </div>

            <button
              type="submit"
              disabled={authLoading}
              className="w-full bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-sm py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {authLoading ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Verifying Admission...</span>
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Enter Student Portal</span>
                </>
              )}
            </button>
          </form>

          <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <Link href="/status" className="text-brand-700 font-bold hover:underline">
              Check Admission Status &rarr;
            </Link>
            <Link href="/register" className="text-emerald-700 font-bold hover:underline">
              New Student? Enroll
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const navItems: { id: PortalTab; label: string; icon: any }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'curriculum', label: 'My Curriculum', icon: BookOpen },
    { id: 'classroom', label: 'Video Classroom', icon: PlayCircle },
    { id: 'notepad', label: 'Student Notepad', icon: StickyNote },
    { id: 'codelab', label: 'Python Code Lab', icon: Code2 },
    { id: 'workspace', label: 'Project Workspace', icon: FolderCode },
    { id: 'assignments', label: 'Assignments & Status', icon: ClipboardCheck },
  ];

  const summary = dashboardData?.summary || {
    total_lessons: lessons.length || 8,
    completed_lessons: lessons.filter((l) => l.completed).length,
    progress_percent: 0,
    current_week: 1,
  };

  const isSidebarExpanded = sidebarPinned || sidebarHovered || sidebarOpen;

  const activeAvatarUrl = student.avatar_url || dashboardData?.avatar_url || null;
  const studentInitials =
    student.full_name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((n) => n[0]?.toUpperCase())
      .join('') || 'S';

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden bg-slate-100 flex flex-col lg:flex-row">
      {avatarToast && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-[9996] bg-slate-950 text-white border border-emerald-500/40 px-4 py-3 rounded-2xl shadow-2xl text-xs font-bold flex items-center gap-2 animate-in fade-in slide-in-from-bottom-3 duration-200"
        >
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{avatarToast}</span>
        </div>
      )}

      <StudentAvatarModal
        open={avatarModalOpen}
        currentAvatarUrl={activeAvatarUrl}
        studentName={student.full_name}
        onClose={() => setAvatarModalOpen(false)}
        onSuccess={handleAvatarSuccess}
      />

      {/* Mobile Portal Top Bar */}
      <div className="lg:hidden bg-brand-950 text-white px-4 py-3 flex items-center justify-between border-b border-brand-800 sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => setAvatarModalOpen(true)}
            title="Update profile photo"
            className="relative w-9 h-9 rounded-full overflow-hidden bg-gradient-to-br from-emerald-600 to-brand-700 border border-emerald-400/50 flex items-center justify-center shrink-0"
          >
            {activeAvatarUrl ? (
              <img src={activeAvatarUrl} alt={student.full_name} className="w-full h-full object-cover" />
            ) : (
              <span className="text-xs font-black text-white">{studentInitials}</span>
            )}
          </button>
          <div className="min-w-0">
            <div className="text-[10px] font-black text-gold-400 uppercase tracking-wider">Student Portal</div>
            <div className="text-sm font-bold truncate">{student.full_name}</div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setSidebarOpen((p) => !p)}
          className="p-2 rounded-xl bg-brand-900 border border-brand-700 text-white"
        >
          {sidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </div>

      {/* Mobile Backdrop Overlay */}
      {sidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="lg:hidden fixed inset-0 z-40 bg-black/60 backdrop-blur-sm"
          aria-hidden="true"
        />
      )}

      {/* CLAUDE-STYLE INDEPENDENT, COLLAPSIBLE & EXACT-ICON HOVER SIDEBAR (Fixed Right Slide-Over on Mobile) */}
      <aside
        onMouseLeave={() => setSidebarHovered(false)}
        className={`${
          sidebarOpen ? 'flex fixed inset-y-0 right-0 z-50 w-72 max-w-[85vw] shadow-2xl overflow-y-auto border-l border-brand-800' : 'hidden'
        } lg:static lg:z-auto lg:shadow-none lg:flex flex-col justify-between shrink-0 bg-brand-950 text-slate-200 lg:border-r lg:border-l-0 border-brand-900 lg:h-screen lg:overflow-y-auto transition-all duration-200 ${
          isSidebarExpanded ? 'lg:w-72' : 'lg:w-[76px]'
        }`}
      >
        <div className="p-4 space-y-5">
          {/* Mobile Drawer Close Header */}
          <div className="flex lg:hidden items-center justify-between gap-2 pb-2 border-b border-brand-900">
            <span className="text-xs font-black uppercase tracking-widest text-emerald-400">
              MiraTymz Portal Menu
            </span>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close portal menu"
              className="p-2 rounded-xl bg-brand-900 border border-brand-700 text-white hover:bg-brand-800 transition"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Collapse / Pin Toggle Header: button stays stationary on the left while sidebar expands rightward */}
          <div className="hidden lg:flex items-center justify-start gap-2.5">
            <button
              type="button"
              onMouseEnter={() => {
                if (!sidebarPinned) setSidebarHovered(true);
              }}
              onClick={() => {
                setSidebarPinned((p) => !p);
                setSidebarHovered(false);
              }}
              title={sidebarPinned ? 'Collapse sidebar' : 'Hover or click to pin sidebar open'}
              className="p-2 rounded-xl bg-brand-900/80 hover:bg-brand-800 border border-brand-800 text-slate-300 hover:text-white transition shrink-0"
            >
              {sidebarPinned ? <PanelLeftClose className="w-4 h-4" /> : <PanelLeftOpen className="w-4 h-4" />}
            </button>
            {isSidebarExpanded && (
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 truncate">
                MiraTymz Portal
              </span>
            )}
          </div>

          {/* Student Profile Card */}
          {isSidebarExpanded || sidebarOpen ? (
            <div className="bg-brand-900/70 border border-brand-800 rounded-2xl p-4 space-y-2">
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setAvatarModalOpen(true)}
                  title="Update profile photo"
                  className="relative w-12 h-12 rounded-full bg-gradient-to-br from-emerald-600 to-brand-800 border-2 border-emerald-400/50 flex items-center justify-center shrink-0 group focus:outline-none focus:ring-2 focus:ring-gold-400"
                >
                  {activeAvatarUrl ? (
                    <img
                      src={activeAvatarUrl}
                      alt={student.full_name}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : (
                    <span className="text-white font-black text-sm">{studentInitials}</span>
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white text-brand-950 border border-slate-200 shadow flex items-center justify-center group-hover:scale-110 transition">
                    <Camera className="w-3 h-3" />
                  </span>
                </button>
                <div className="min-w-0">
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-400 block">
                    Verified Student
                  </span>
                  <div className="font-extrabold text-sm text-white truncate">{student.full_name}</div>
                  <div className="text-xs font-mono text-gold-400">{student.tracking_id}</div>
                </div>
              </div>
              <div className="text-[11px] text-slate-400 truncate">{student.institution || student.category}</div>
            </div>
          ) : (
            <div className="hidden lg:flex justify-center" title={student.full_name}>
              <button
                type="button"
                onClick={() => setAvatarModalOpen(true)}
                className="relative w-10 h-10 rounded-full bg-gradient-to-br from-emerald-600 to-brand-800 border border-emerald-500/40 text-white font-black text-xs flex items-center justify-center"
              >
                {activeAvatarUrl ? (
                  <img
                    src={activeAvatarUrl}
                    alt={student.full_name}
                    className="w-full h-full rounded-full object-cover"
                  />
                ) : (
                  studentInitials
                )}
              </button>
            </div>
          )}

          {/* Sidebar Links */}
          <nav className="space-y-1.5">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={!isSidebarExpanded ? item.label : undefined}
                  onClick={() => navigateTab(item.id)}
                  className={`w-full flex items-center ${
                    isSidebarExpanded ? 'gap-3 px-4' : 'justify-center px-2'
                  } py-3 rounded-xl text-xs sm:text-sm font-bold transition text-left ${
                    isActive
                      ? 'bg-gold-500 text-brand-950 shadow-md font-black'
                      : 'text-slate-300 hover:bg-brand-900 hover:text-white'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {isSidebarExpanded && <span className="truncate">{item.label}</span>}
                </button>
              );
            })}
          </nav>

          {/* Active Week Quick Switcher */}
          {isSidebarExpanded && lessons.length > 0 && (
            <div className="pt-4 border-t border-brand-900 space-y-2">
              <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                Active Module
              </div>
              <select
                value={selectedLessonId}
                onChange={(e) => setSelectedLessonId(Number(e.target.value))}
                className="w-full bg-brand-900 border border-brand-700 text-white text-xs font-bold rounded-xl px-3 py-2.5 focus:outline-none focus:ring-2 focus:ring-gold-500"
              >
                {lessons.map((l) => (
                  <option key={l.id} value={l.id}>
                    Week {l.week_number}: {l.title}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className={`${isSidebarExpanded ? 'p-5' : 'p-3'} border-t border-brand-900 space-y-2`}>
          <Link
            href="/"
            title="Visit Main Site"
            onClick={() => setSidebarOpen(false)}
            className="w-full flex items-center justify-center gap-2 bg-brand-900/70 hover:bg-brand-800 border border-brand-800 text-emerald-300 hover:text-white text-xs font-bold py-2.5 rounded-xl transition"
          >
            <ExternalLink className="w-4 h-4 shrink-0" />
            {isSidebarExpanded && <span>Visit Main Site</span>}
          </Link>
          <button
            type="button"
            title="Sign Out of Portal"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 bg-brand-900 hover:bg-red-900/60 text-slate-200 hover:text-white text-xs font-bold py-2.5 rounded-xl transition"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            {isSidebarExpanded && <span>Sign Out of Portal</span>}
          </button>
        </div>
      </aside>

      {/* MAIN PORTAL WORKSPACE (Independent scroll container) */}
      <main className="flex-1 lg:h-screen lg:overflow-y-auto p-4 sm:p-6 lg:p-8 max-w-6xl w-full mx-auto space-y-6">
        {loadingData && lessons.length === 0 ? (
          <div className="flex items-center justify-center py-24 text-slate-500 gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading your classroom...</span>
          </div>
        ) : (
          <>
            {/* 1. DASHBOARD */}
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 border-b-4 border-b-slate-300/80 rounded-3xl p-6 shadow-md space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="flex items-center gap-4 min-w-0">
                      <button
                        type="button"
                        onClick={() => setAvatarModalOpen(true)}
                        title="Edit profile photo"
                        className="relative w-14 h-14 rounded-full bg-gradient-to-br from-emerald-600 to-brand-900 text-white font-black text-lg flex items-center justify-center shrink-0 border-2 border-slate-200 shadow-sm group"
                      >
                        {activeAvatarUrl ? (
                          <img
                            src={activeAvatarUrl}
                            alt={student.full_name}
                            className="w-full h-full rounded-full object-cover"
                          />
                        ) : (
                          studentInitials
                        )}
                        <span className="absolute -bottom-0.5 -right-0.5 w-5 h-5 rounded-full bg-white text-brand-900 border border-slate-300 shadow flex items-center justify-center group-hover:scale-110 transition">
                          <Camera className="w-3 h-3" />
                        </span>
                      </button>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-black uppercase tracking-wider text-emerald-700">
                            Python 8-Week Mastery Portal
                          </span>
                          {dashboardData?.cohort_settings && (
                            <span className="text-[10px] font-bold bg-emerald-50 border border-emerald-200 text-emerald-800 px-2.5 py-0.5 rounded-full">
                              {dashboardData.cohort_settings.batch_name} &bull; Weeks 1–{dashboardData.cohort_settings.unlocked_weeks}
                            </span>
                          )}
                        </div>
                        <h1 className="text-2xl font-black text-slate-900 mt-0.5 truncate">
                          Welcome back, {student.full_name}!
                        </h1>
                        <p className="text-xs sm:text-sm text-slate-500 mt-1">
                          Currently on <strong>Week {summary.current_week}</strong> &bull; {summary.completed_lessons} of {summary.total_lessons} modules completed
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => navigateTab('classroom')}
                      className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition inline-flex items-center gap-2 self-start sm:self-auto"
                    >
                      <PlayCircle className="w-4 h-4 text-gold-400" />
                      <span>Continue Learning</span>
                    </button>
                  </div>

                  {/* Progress Bar */}
                  <div className="space-y-1.5 pt-2">
                    <div className="flex justify-between text-xs font-bold text-slate-700">
                      <span>Overall Programme Progress</span>
                      <span className="text-emerald-700">{summary.progress_percent}%</span>
                    </div>
                    <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden border border-slate-200">
                      <div
                        className="h-full bg-gradient-to-r from-brand-700 to-emerald-500 transition-all duration-500"
                        style={{ width: `${summary.progress_percent}%` }}
                      />
                    </div>
                  </div>
                </div>

                {/* Learning Milestones & Code Ambassador Card */}
                <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                  <div className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                        <Award className="w-5 h-5 text-gold-500" />
                        <span>Learning Milestones &amp; {studyStreak}-Day Streak</span>
                      </h2>
                      <button
                        type="button"
                        onClick={() => {
                          const shareUrl = `https://miratymz-python-academy.vercel.app/quiz?ref=${encodeURIComponent(student.tracking_id)}`;
                          const text = `🚀 I'm ${summary.progress_percent}% through the MiraTymz 8-Week Python Mastery Track (${summary.completed_lessons}/${summary.total_lessons} modules completed, ${studyStreak}-day streak)! Try the Python Quiz here: ${shareUrl}`;
                          if (navigator.share) {
                            navigator.share({ title: 'My MiraTymz Python Progress', text, url: shareUrl }).catch(() => {});
                          } else {
                            navigator.clipboard?.writeText(text);
                            setMilestoneCopied(true);
                            setTimeout(() => setMilestoneCopied(false), 2500);
                          }
                        }}
                        className="text-xs font-extrabold text-brand-800 bg-brand-50 hover:bg-brand-100 border border-brand-200 px-3 py-1.5 rounded-xl transition inline-flex items-center gap-1.5"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                        <span>{milestoneCopied ? 'Copied!' : 'Share Progress'}</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                      {[
                        {
                          title: 'First Step',
                          desc: 'Complete 1+ module',
                          earned: summary.completed_lessons >= 1,
                        },
                        {
                          title: 'Code Builder',
                          desc: 'Submit in Code Lab',
                          earned: lessons.some((l) => l.code_state?.submitted_code || l.code_state?.status === 'Passed'),
                        },
                        {
                          title: 'Halfway Scholar',
                          desc: '50%+ course progress',
                          earned: summary.progress_percent >= 50,
                        },
                        {
                          title: '8-Week Finisher',
                          desc: '100% modules done',
                          earned: summary.progress_percent >= 100,
                        },
                      ].map((m) => (
                        <div
                          key={m.title}
                          className={`p-3.5 rounded-2xl border text-center space-y-1 transition ${
                            m.earned
                              ? 'bg-emerald-50 border-emerald-300 text-emerald-950 shadow-sm'
                              : 'bg-slate-50 border-slate-200 text-slate-400 opacity-75'
                          }`}
                        >
                          <div className="text-xs font-black">{m.title}</div>
                          <div className="text-[10px] font-semibold">{m.desc}</div>
                          <span
                            className={`inline-block text-[9px] font-black uppercase px-2 py-0.5 rounded-full ${
                              m.earned ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {m.earned ? 'Unlocked' : 'Locked'}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 shadow-sm flex flex-col justify-between gap-4 border border-emerald-500/30">
                    <div className="space-y-1.5">
                      <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>Code Ambassador</span>
                      </div>
                      <h3 className="text-base font-black">Invite Classmates</h3>
                      <p className="text-xs text-slate-300 leading-relaxed">
                        Share your personal quiz &amp; academy link using your Tracking ID and earn Ambassador recognition!
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setAmbassadorModalOpen(true)}
                      className="w-full bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs py-3 rounded-xl transition inline-flex items-center justify-center gap-2"
                    >
                      <Share2 className="w-4 h-4" />
                      <span>Open Ambassador Hub</span>
                    </button>
                  </div>
                </div>

                <AmbassadorHubModal
                  open={ambassadorModalOpen}
                  onClose={() => setAmbassadorModalOpen(false)}
                  defaultName={student.full_name}
                  defaultTrackingId={student.tracking_id}
                />

                {/* Upcoming Live Classes & Schedule */}
                {classSchedule.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-3">
                    <h2 className="text-base font-black text-slate-900">
                      Upcoming Live Classes &amp; Cohort Activities
                    </h2>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {classSchedule.map((item) => (
                        <div
                          key={item.id}
                          className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-col justify-between gap-1"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-black uppercase bg-emerald-100 text-emerald-800 px-2.5 py-0.5 rounded-full">
                              {item.week_label}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">{item.day_time}</span>
                          </div>
                          <div className="font-extrabold text-sm text-slate-900 mt-1">{item.title}</div>
                          <div className="text-[11px] text-slate-600">{item.mode}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Announcements & Feedback */}
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="bg-white border border-slate-200 border-b-4 border-b-slate-300/80 rounded-3xl p-6 shadow-md space-y-4">
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <Bell className="w-5 h-5 text-gold-600" />
                      <span>Academy Announcements</span>
                    </h2>
                    {(dashboardData?.announcements || []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic">No active announcements yet.</p>
                    ) : (
                      <div className="space-y-3">
                        {(dashboardData?.announcements || []).map((a: any) => (
                          <div key={a.id} className="p-3.5 rounded-2xl bg-brand-50/70 border border-brand-200 space-y-1">
                            <div className="font-extrabold text-xs sm:text-sm text-brand-950">{a.title}</div>
                            <p className="text-xs text-slate-700 leading-relaxed">{a.message}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="bg-white border border-slate-200 border-b-4 border-b-slate-300/80 rounded-3xl p-6 shadow-md space-y-4">
                    <h2 className="text-base font-black text-slate-900 flex items-center gap-2">
                      <MessageSquare className="w-5 h-5 text-emerald-700" />
                      <span>Recent Instructor Feedback</span>
                    </h2>
                    {(dashboardData?.recent_feedback || []).length === 0 ? (
                      <p className="text-xs text-slate-400 italic">
                        Submit your Python code in the Code Lab to receive personalized feedback from your instructor.
                      </p>
                    ) : (
                      <div className="space-y-3">
                        {(dashboardData?.recent_feedback || []).map((fb: any, idx: number) => (
                          <div key={idx} className="p-3.5 rounded-2xl bg-emerald-50 border border-emerald-200 space-y-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="font-extrabold text-xs text-emerald-950">
                                Week {fb.week_number}: {fb.lesson_title}
                              </span>
                              <span className="text-[10px] font-black uppercase bg-emerald-200 text-emerald-900 px-2 py-0.5 rounded-full">
                                {fb.status}
                              </span>
                            </div>
                            <p className="text-xs text-slate-700">{fb.instructor_feedback}</p>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* 2. MY CURRICULUM */}
            {activeTab === 'curriculum' && (
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-5">
                <div>
                  <h2 className="text-xl font-black text-slate-900">8-Week Python Curriculum</h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Click any week to open its Video Classroom, Notes, or Python Code Lab, and mark lessons complete as you progress.
                  </p>
                </div>

                <div className="space-y-3">
                  {lessons.map((lesson) => (
                    <div
                      key={lesson.id}
                      className={`p-4 rounded-2xl border-2 transition flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                        lesson.completed
                          ? 'bg-emerald-50/50 border-emerald-300'
                          : 'bg-slate-50/70 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start gap-3">
                        <button
                          type="button"
                          onClick={() => handleToggleComplete(lesson)}
                          className="mt-0.5 text-emerald-600 hover:scale-110 transition shrink-0"
                          title={lesson.completed ? 'Mark incomplete' : 'Mark complete'}
                        >
                          {lesson.completed ? (
                            <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                          ) : (
                            <Circle className="w-6 h-6 text-slate-400" />
                          )}
                        </button>
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-[11px] font-black uppercase bg-brand-900 text-gold-400 px-2.5 py-0.5 rounded-full">
                              Week {lesson.week_number}
                            </span>
                            <h3 className="font-extrabold text-sm sm:text-base text-slate-900">
                              {lesson.title}
                            </h3>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{lesson.summary}</p>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => navigateTab('classroom', lesson.id)}
                          className="text-xs font-bold bg-brand-800 hover:bg-brand-900 text-white px-3.5 py-2 rounded-xl transition"
                        >
                          Watch Lesson
                        </button>
                        <button
                          type="button"
                          onClick={() => navigateTab('codelab', lesson.id)}
                          className="text-xs font-bold bg-slate-900 hover:bg-slate-800 text-gold-400 px-3.5 py-2 rounded-xl transition"
                        >
                          Open Code Lab
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* 3. VIDEO CLASSROOM */}
            {activeTab === 'classroom' && activeLesson && (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black uppercase text-brand-700">
                        Week {activeLesson.week_number} Classroom
                      </span>
                      <h2 className="text-xl font-black text-slate-900">{activeLesson.title}</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleToggleComplete(activeLesson)}
                      className={`text-xs font-extrabold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
                        activeLesson.completed
                          ? 'bg-emerald-100 text-emerald-900 border border-emerald-300'
                          : 'bg-slate-100 hover:bg-emerald-50 text-slate-700'
                      }`}
                    >
                      <CheckCircle2 className="w-4 h-4" />
                      <span>{activeLesson.completed ? 'Completed' : 'Mark as Complete'}</span>
                    </button>
                  </div>

                  {activeLesson.youtube_video_id ? (
                    <div className="aspect-video w-full rounded-2xl overflow-hidden bg-black shadow-lg">
                      <iframe
                        src={`https://www.youtube.com/embed/${activeLesson.youtube_video_id}?rel=0`}
                        title={activeLesson.title}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : (
                    <div className="aspect-video w-full rounded-2xl bg-slate-900 text-slate-300 flex flex-col items-center justify-center p-6 text-center space-y-2 border border-slate-800">
                      <PlayCircle className="w-10 h-10 text-gold-400" />
                      <div className="font-bold text-sm text-white">
                        Video Lecture Pending Upload for Week {activeLesson.week_number}
                      </div>
                      <p className="text-xs text-slate-400 max-w-md">
                        Once your instructor pastes the YouTube Unlisted lecture link in the Admin Portal, the video player will appear automatically right here.
                      </p>
                    </div>
                  )}

                  {activeLesson.lesson_notes && (
                    <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 space-y-1.5">
                      <div className="text-xs font-extrabold uppercase tracking-wider text-slate-600">
                        Instructor Lesson Notes
                      </div>
                      <pre className="whitespace-pre-wrap font-sans text-xs sm:text-sm text-slate-700 leading-relaxed">
                        {activeLesson.lesson_notes}
                      </pre>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* 4. STUDENT NOTEPAD */}
            {activeTab === 'notepad' && activeLesson && (
              <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-black uppercase text-brand-700">
                      Personal Study Notepad &bull; Week {activeLesson.week_number}
                    </span>
                    <h2 className="text-xl font-black text-slate-900">{activeLesson.title}</h2>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveNote}
                    disabled={savingNote}
                    className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow transition inline-flex items-center gap-1.5 disabled:opacity-50"
                  >
                    {savingNote ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                    <span>{savingNote ? 'Saving...' : 'Save Study Note'}</span>
                  </button>
                </div>

                {noteSavedMsg && (
                  <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-300 text-emerald-900 text-xs font-bold flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                    <span>{noteSavedMsg}</span>
                  </div>
                )}

                <textarea
                  rows={14}
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder={`Write your personal notes, key Python syntax, and questions for Week ${activeLesson.week_number}...`}
                  className="w-full p-4 rounded-2xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600 leading-relaxed"
                />
              </div>
            )}

            {/* 5. INTERACTIVE PYTHON CODE LAB (PYODIDE) */}
            {activeTab === 'codelab' && activeLesson && (
              <div className="space-y-4">
                <div className="bg-white border border-slate-200 rounded-2xl p-4 sm:p-5 shadow-sm">
                  <div className="text-xs font-black uppercase text-brand-700">
                    Week {activeLesson.week_number} Assignment Prompt
                  </div>
                  <div className="font-extrabold text-sm sm:text-base text-slate-900 mt-0.5">
                    {activeLesson.assignment_title || activeLesson.title}
                  </div>
                  <p className="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed">
                    {activeLesson.assignment_prompt}
                  </p>
                </div>

                <PyodideRunner
                  lessonId={activeLesson.id}
                  lessonTitle={activeLesson.title}
                  weekNumber={activeLesson.week_number}
                  trackingId={student.tracking_id}
                  studentName={student.full_name}
                  initialCode={activeLesson.code_state.draft_code}
                  starterCode={activeLesson.starter_code}
                  initialStatus={activeLesson.code_state.status}
                  initialOutput={activeLesson.code_state.execution_output}
                  initialError={activeLesson.code_state.execution_error}
                  instructorFeedback={activeLesson.code_state.instructor_feedback}
                  onSubmissionSuccess={() => loadPortalData(student.tracking_id)}
                />
              </div>
            )}

            {/* 5B. INDEPENDENT PERSONAL CODING WORKSPACE */}
            {activeTab === 'workspace' && <StudentProjectWorkspace />}

            {/* 6. ASSIGNMENTS & ADMISSION STATUS */}
            {activeTab === 'assignments' && (
              <div className="space-y-6">
                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-black text-slate-900">Admission &amp; Paid Study Guide</h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Tracking ID: <strong className="font-mono text-brand-800">{student.tracking_id}</strong> &bull; Status: <strong className="text-emerald-700">{student.status}</strong>
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Link
                      href={`/status?q=${encodeURIComponent(student.tracking_id)}`}
                      className="bg-slate-100 hover:bg-slate-200 text-slate-800 font-bold text-xs px-4 py-2.5 rounded-xl transition inline-flex items-center gap-1.5"
                    >
                      <span>Open /status</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                    <a
                      href={`/api/course-guide/download?trackingId=${encodeURIComponent(student.tracking_id)}`}
                      className="bg-gold-500 hover:bg-gold-600 text-brand-950 font-black text-xs px-4 py-2.5 rounded-xl shadow transition"
                    >
                      Download Course Guide PDF
                    </a>
                  </div>
                </div>

                <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-3">
                  <h3 className="text-base font-black text-slate-900">Weekly Assignment Submissions</h3>
                  {lessons.map((l) => (
                    <div
                      key={l.id}
                      className="p-4 rounded-2xl border border-slate-200 bg-slate-50 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                    >
                      <div>
                        <div className="font-extrabold text-xs sm:text-sm text-slate-900">
                          Week {l.week_number}: {l.assignment_title || l.title}
                        </div>
                        <div className="text-xs text-slate-500 mt-0.5">{l.assignment_prompt}</div>
                        {l.code_state.instructor_feedback && (
                          <div className="text-xs text-emerald-800 font-semibold mt-1">
                            Instructor: {l.code_state.instructor_feedback}
                          </div>
                        )}
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-[11px] font-black px-2.5 py-1 rounded-full bg-white border border-slate-300 text-slate-700">
                          {l.code_state.status}
                        </span>
                        <button
                          type="button"
                          onClick={() => navigateTab('codelab', l.id)}
                          className="text-xs font-bold bg-brand-800 text-white px-3 py-1.5 rounded-xl"
                        >
                          Open Lab
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
