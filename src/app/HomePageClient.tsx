'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  Terminal,
  CheckCircle2,
  ArrowRight,
  Code2,
  Sparkles,
  HelpCircle,
  Layers,
  Award,
  FileText,
  ShieldCheck,
  Flame,
  School as SchoolIcon,
  GraduationCap,
  User,
  Play,
  Lock,
  Bell,
  Clock,
  BookOpen,
  X,
  Loader2,
  RotateCcw,
  AlertCircle,
  Maximize2,
  Minimize2,
  PlayCircle,
} from 'lucide-react';
import type { PublicPromoData } from '@/lib/promo';
import type { LmsCourse } from '@/lib/lmsStore';
import PythonCodeEditor from '@/components/PythonCodeEditor';
import ChristmasSnow, { isChristmasPeriod } from '@/components/ChristmasSnow';

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<any>;
    __miratymzPyodide?: any;
  }
}

const HERO_SNIPPETS = [
  {
    id: 'basics',
    filename: 'hello_miratymz.py',
    label: 'Basics',
    code: `# Try editing this Python code and click Run!
scholar = "Future Engineer"
weeks = 8
skills = ["Logic", "OOP", "APIs", "Automation"]

print(f"Welcome, {scholar}!")
print(f"Mastering {len(skills)} core pillars in {weeks} weeks:")
for idx, skill in enumerate(skills, 1):
    print(f"  {idx}. {skill}")`,
    output: `Welcome, Future Engineer!
Mastering 4 core pillars in 8 weeks:
  1. Logic
  2. OOP
  3. APIs
  4. Automation`,
  },
  {
    id: 'random',
    filename: 'random_quiz.py',
    label: 'Random',
    code: `import random, math

lucky = random.sample(range(1, 50), 5)
print("Random Picks:", lucky)
print("Square root of 144:", math.sqrt(144))`,
    output: `Random Picks: [12, 34, 7, 41, 19]
Square root of 144: 12.0`,
  },
  {
    id: 'numpy',
    filename: 'numpy_lab.py',
    label: 'NumPy',
    code: `import numpy as np

scores = np.array([78, 85, 92, 88, 95])
print("Scores:", scores)
print("Average:", np.mean(scores))
print("Highest:", np.max(scores))`,
    output: `Scores: [78 85 92 88 95]
Average: 87.6
Highest: 95`,
  },
];

export default function HomePageClient({
  initialPromo,
  initialCourses = [],
}: {
  initialPromo?: PublicPromoData;
  initialCourses?: LmsCourse[];
}) {
  const [showGuideModal, setShowGuideModal] = useState(false);

  // Interactive Hero Pyodide IDE State
  const [activeSnippetIdx, setActiveSnippetIdx] = useState(0);
  const [heroCode, setHeroCode] = useState(HERO_SNIPPETS[0].code);
  const [heroOutput, setHeroOutput] = useState(HERO_SNIPPETS[0].output);
  const [heroError, setHeroError] = useState('');
  const [heroRunning, setHeroRunning] = useState(false);
  const [isHeroIdeFullscreen, setIsHeroIdeFullscreen] = useState(false);
  const [snowBurst, setSnowBurst] = useState<{ x: number; y: number; id: number } | null>(null);
  const [lockedVideoModal, setLockedVideoModal] = useState<{ week: string; title: string } | null>(null);
  const [mouseGlow, setMouseGlow] = useState<{ x: number; y: number }>({ x: 50, y: 40 });

  // Interactive 60-Second Mini-Lesson State
  const [miniSelected, setMiniSelected] = useState<number | null>(null);
  const [miniChecked, setMiniChecked] = useState(false);

  // Free Starter Roadmap Lead Capture State
  const [leadName, setLeadName] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadSaving, setLeadSaving] = useState(false);
  const [leadSuccessMsg, setLeadSuccessMsg] = useState('');
  const [leadErrorMsg, setLeadErrorMsg] = useState('');

  const handleSelectSnippet = (idx: number) => {
    setActiveSnippetIdx(idx);
    setHeroCode(HERO_SNIPPETS[idx].code);
    setHeroOutput(HERO_SNIPPETS[idx].output);
    setHeroError('');
  };

  const handleResetHeroCode = () => {
    setHeroCode(HERO_SNIPPETS[activeSnippetIdx].code);
    setHeroOutput(HERO_SNIPPETS[activeSnippetIdx].output);
    setHeroError('');
  };

  const handleRunHeroCode = async () => {
    setHeroRunning(true);
    setHeroOutput('');
    setHeroError('');
    fetch('/api/growth/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event: 'ide_run' }),
    }).catch(() => {});
    try {
      if (!window.__miratymzPyodide) {
        if (!window.loadPyodide) {
          await new Promise<void>((resolve, reject) => {
            const existing = document.getElementById('pyodide-cdn-script');
            if (existing) {
              existing.addEventListener('load', () => resolve());
              existing.addEventListener('error', () => reject(new Error('Failed to load Pyodide')));
              return;
            }
            const script = document.createElement('script');
            script.id = 'pyodide-cdn-script';
            script.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/pyodide.js';
            script.async = true;
            script.onload = () => resolve();
            script.onerror = () => reject(new Error('Could not load Python runtime'));
            document.head.appendChild(script);
          });
        }
        if (window.loadPyodide) {
          window.__miratymzPyodide = await window.loadPyodide({
            indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
          });
        }
      }

      const py = window.__miratymzPyodide;
      try {
        await py.loadPackagesFromImports(heroCode);
      } catch {
        // Ignore pre-load error; exec will report genuine import issues
      }
      py.globals.set('__hero_code__', heroCode);
      const resJson = await py.runPythonAsync(`
import sys, io, traceback, json
_out = io.StringIO()
_err = io.StringIO()
_o, _e = sys.stdout, sys.stderr
sys.stdout, sys.stderr = _out, _err
_tb = ""
try:
    exec(__hero_code__, {})
except Exception:
    _tb = traceback.format_exc()
finally:
    sys.stdout, sys.stderr = _o, _e
json.dumps({"stdout": _out.getvalue(), "stderr": _err.getvalue() + _tb})
`);
      const parsed = JSON.parse(resJson);
      setHeroOutput(parsed.stdout || '');
      setHeroError(parsed.stderr || '');
    } catch (err: any) {
      setHeroError(err.message || 'Could not execute code.');
    } finally {
      setHeroRunning(false);
    }
  };

  // Embedded Course Catalog State
  const [courses, setCourses] = useState<LmsCourse[]>(initialCourses);
  const [catalogFilter, setCatalogFilter] = useState<'all' | 'available' | 'upcoming'>('all');
  const [waitlistCourse, setWaitlistCourse] = useState<LmsCourse | null>(null);
  const [waitlistName, setWaitlistName] = useState('');
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistPhone, setWaitlistPhone] = useState('');
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistMsg, setWaitlistMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // Dynamic promo state from admin settings
  const [promo, setPromo] = useState<{
    enabled: boolean;
    slots: number;
    unibenDiscountFee: number;
    unibenNormalFee: number;
    generalDiscountFee: number;
    generalNormalFee: number;
    expiresAt: string;
  }>({
    enabled: initialPromo ? initialPromo.isOfferActive : true,
    slots: initialPromo?.limitedOfferSlots || 7,
    unibenDiscountFee: initialPromo?.unibenDiscountFee || 5950,
    unibenNormalFee: initialPromo?.unibenNormalFee || 8500,
    generalDiscountFee: initialPromo?.generalDiscountFee || 10000,
    generalNormalFee: initialPromo?.generalNormalFee || 15000,
    expiresAt: initialPromo?.expiresAt || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
  });

  const [isExpired, setIsExpired] = useState(initialPromo ? !initialPromo.isOfferActive : false);

  useEffect(() => {
    async function loadLive() {
      try {
        const [settingsRes, coursesRes] = await Promise.all([
          fetch('/api/admin/settings', { cache: 'no-store' }),
          fetch('/api/lms/courses', { cache: 'no-store' }),
        ]);
        const settingsData = await settingsRes.json();
        if (settingsData.promoSettings) {
          const isOfferActive = settingsData.isOfferActive !== false;
          setPromo({
            enabled: isOfferActive,
            slots: Number(settingsData.promoSettings.limitedOfferSlots) || 7,
            unibenDiscountFee: Number(settingsData.promoSettings.unibenDiscountFee) || 5950,
            unibenNormalFee: Number(settingsData.promoSettings.unibenNormalFee) || 8500,
            generalDiscountFee: Number(settingsData.promoSettings.generalDiscountFee) || 10000,
            generalNormalFee: Number(settingsData.promoSettings.generalNormalFee) || 15000,
            expiresAt: settingsData.promoSettings.expiresAt || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
          });
          setIsExpired(!isOfferActive);
        }
        const coursesData = await coursesRes.json();
        if (coursesRes.ok && Array.isArray(coursesData.courses)) {
          setCourses(coursesData.courses);
        }
      } catch {
        // Fallback to SSR defaults
      }
    }
    loadLive();
  }, []);

  const filteredCourses = courses.filter((c) => {
    if (catalogFilter === 'available') return c.is_available;
    if (catalogFilter === 'upcoming') return !c.is_available;
    return true;
  });

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistCourse) return;
    setWaitlistSubmitting(true);
    setWaitlistMsg(null);
    try {
      const res = await fetch('/api/lms/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: waitlistCourse.id,
          full_name: waitlistName.trim(),
          email: waitlistEmail.trim(),
          phone: waitlistPhone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || 'Could not join waitlist.');
      setWaitlistMsg({ type: 'success', text: data.message });
      setWaitlistName('');
      setWaitlistEmail('');
      setWaitlistPhone('');
    } catch (err: any) {
      setWaitlistMsg({ type: 'error', text: err.message || 'Failed to join waitlist.' });
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  const activeSnippet = HERO_SNIPPETS[activeSnippetIdx];

  const curriculum = [
    {
      week: 'Week 1',
      title: 'Foundations & Algorithmic Thinking',
      topics: 'Python installation, VS Code workflow, memory variables, primitive types, input/output & basic math operations.',
      project: 'Interactive Terminal Calculator & Bio Generator',
    },
    {
      week: 'Week 2',
      title: 'Conditional Branching & Dynamic Loops',
      topics: 'Boolean logic, if/elif/else decision trees, for & while loops, break, continue, and loop algorithms.',
      project: 'Number Guessing Game & Password Validator',
    },
    {
      week: 'Week 3',
      title: 'Functions & Modular Code Design',
      topics: 'Function parameters, return values, variable scope, lambda expressions, and reusable logic blocks.',
      project: 'Unit Converter & Automated Grading Tool',
    },
    {
      week: 'Week 4',
      title: 'Data Structures Mastery',
      topics: 'Lists, tuples, sets, dictionaries, nested collections, list comprehensions, and data transformations.',
      project: 'Contact Book & Shopping Cart Manager',
    },
    {
      week: 'Week 5',
      title: 'File I/O & Exception Handling',
      topics: 'Reading/writing TXT, CSV, and JSON files, persistent storage, try/except/finally blocks, and error resilience.',
      project: 'Personal Expense Tracker (with file save/load)',
    },
    {
      week: 'Week 6',
      title: 'Object-Oriented Programming (OOP)',
      topics: 'Classes, objects, attributes, methods, inheritance, polymorphism, and modular package architecture.',
      project: 'Departmental Student Information System',
    },
    {
      week: 'Week 7',
      title: 'APIs, Web Scraping & Git/GitHub',
      topics: 'HTTP requests, REST APIs, JSON parsing, BeautifulSoup web scraping, Git version control, and GitHub portfolio setup.',
      project: 'Live Weather Tracker & GitHub Code Repository',
    },
    {
      week: 'Week 8',
      title: 'Capstone Project & Career Transition',
      topics: 'Full software project development, debugging, packaging, code review, and career roadmaps in AI, Data, and Web.',
      project: 'Complete Capstone Application & Certificate Defense',
    },
  ];

  const faqs = [
    {
      q: 'Do I need prior programming experience before joining?',
      a: 'Not at all. The 8-week curriculum is built from the ground up for beginners, school students, and undergraduates alike. We use intuitive analogies and step-by-step demonstrations before writing any code.',
    },
    {
      q: 'What are the three enrollment categories?',
      a: 'We offer three distinct tracks: (1) University Students (UNIBEN & undergraduates), (2) School Students (Isheri Pipeline partner schools including Go-Tegs International School with subsidized ₦5,000 tuition using an access code), and (3) General Students (working professionals, tech career switchers, and the general public).',
    },
    {
      q: 'How does the Student Portal & in-browser Python IDE work?',
      a: 'Once your payment is approved, sign into /portal with your Tracking ID. You get a JAMB-style learning dashboard with Week 1–8 video lessons, a persistent study notepad, and an interactive Pyodide Python runner where you can run code and push solutions to your instructor.',
    },
    {
      q: 'How do I submit my proof of payment?',
      a: 'After selecting your category and filling your enrollment form on /register, the designated bank account details appear. Make your transfer, attach a screenshot or PDF receipt, and submit. Our admissions desk verifies it promptly.',
    },
    {
      q: 'What happens after my payment is approved?',
      a: 'Once approved, your status updates to "Approved" on /status, unlocking the VIP Paid Members Group, your downloadable Course Guide PDF, and full access to the /portal learning workspace.',
    },
    {
      q: 'When does the training begin?',
      a: 'Enrollment for the upcoming cohort is currently open! Register now to join early, secure your limited seat, and receive your preparatory study guide.',
    },
  ];

  return (
    <div className="flex flex-col gap-12 sm:gap-16 w-full max-w-full bg-slate-50">
      {/* ============================================================ */}
      {/* 1. CODECADEMY-STYLE SPLIT HERO WITH INTERACTIVE PYTHON LAB   */}
      {/* ============================================================ */}
      <section
        onMouseMove={(e) => {
          const rect = e.currentTarget.getBoundingClientRect();
          const x = Math.round(((e.clientX - rect.left) / rect.width) * 100);
          const y = Math.round(((e.clientY - rect.top) / rect.height) * 100);
          setMouseGlow({ x, y });
        }}
        onClick={(e) => {
          if (isChristmasPeriod()) {
            setSnowBurst({ x: e.clientX, y: e.clientY, id: Date.now() });
          }
        }}
        className="relative pt-10 pb-14 sm:pt-16 sm:pb-20 bg-slate-950 text-white border-b border-slate-800 overflow-hidden"
      >
        {isChristmasPeriod() && <ChristmasSnow burstSignal={snowBurst} />}
        {/* Subtle mouse-reactive MiraTymz emerald/gold sprinkle glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-500"
          style={{
            background: `radial-gradient(600px circle at ${mouseGlow.x}% ${mouseGlow.y}%, rgba(16, 185, 129, 0.14), rgba(234, 179, 8, 0.05) 40%, transparent 70%)`,
          }}
        />
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none animate-pulse" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Column: Headline & CTAs */}
            <div className="lg:col-span-6 min-w-0 space-y-6 text-center lg:text-left">
              <div className="inline-flex flex-wrap items-center justify-center lg:justify-start gap-2">
                <span className="inline-flex items-center gap-2 bg-emerald-950/90 border border-emerald-500/40 px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-300">
                  <Sparkles className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                  <span>INTERACTIVE PYTHON ACADEMY</span>
                </span>
                {!isExpired && (
                  <span className="inline-flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-amber-600 text-white px-3 py-1.5 rounded-full text-xs font-black shadow border border-gold-400/40 animate-pulse">
                    <Flame className="w-3.5 h-3.5 text-yellow-200 shrink-0" />
                    <span>ONLY {promo.slots} SEATS LEFT</span>
                  </span>
                )}
              </div>

              <h1 className="text-3xl sm:text-5xl lg:text-[54px] font-black tracking-tight leading-[1.1]">
                Learn Python. <br />
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-400 via-emerald-300 to-brand-300">
                  Write Real Code.
                </span>
              </h1>

              <p className="text-sm sm:text-base lg:text-lg text-slate-300 max-w-xl mx-auto lg:mx-0 leading-relaxed">
                Go from complete beginner to building automation tools, APIs, and portfolio software in 8 structured weeks—complete with video classrooms, study notepads, and an in-browser Python lab.
              </p>

              {/* Primary CTAs */}
              <div className="flex flex-col sm:flex-row flex-wrap items-stretch sm:items-center justify-center lg:justify-start gap-3 pt-1">
                <Link
                  href="/register"
                  className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-sm px-6 py-3.5 rounded-xl shadow-lg transition flex items-center justify-center gap-2"
                >
                  <span>Start Learning Python</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>

                <Link
                  href="/portal"
                  className="relative bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm px-5 py-3.5 rounded-xl shadow-lg shadow-emerald-950/40 transition flex items-center justify-center gap-2 ring-2 ring-emerald-400/50"
                >
                  <span className="relative flex h-2.5 w-2.5">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-gold-300 opacity-90" />
                    <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-gold-400" />
                  </span>
                  <Code2 className="w-4 h-4 shrink-0" />
                  <span>Student Portal</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>

                <button
                  type="button"
                  onClick={() => setShowGuideModal(true)}
                  className="bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm px-4 py-3.5 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <FileText className="w-4 h-4 text-gold-400 shrink-0" />
                  <span>View Syllabus</span>
                </button>
              </div>

              {/* Trust Strip */}
              <div className="pt-2 flex flex-wrap items-center justify-center lg:justify-start gap-x-5 gap-y-2 text-xs text-slate-400 font-semibold">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  8-Week Guided Roadmap
                </span>
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  In-Browser Python IDE
                </span>
                <Link href="/quiz" className="flex items-center gap-1.5 text-emerald-300 hover:underline">
                  <Sparkles className="w-4 h-4 text-gold-400" />
                  Try Python Poll Quiz &rarr;
                </Link>
                <Link href="/status" className="flex items-center gap-1.5 text-gold-400 hover:underline">
                  <ShieldCheck className="w-4 h-4" />
                  Check Admission Status &rarr;
                </Link>
              </div>
            </div>

            {/* Right Column: Real Editable In-Browser Python IDE (Expandable Fullscreen via Portal) */}
            <div className="lg:col-span-6 min-w-0" onClick={(e) => e.stopPropagation()}>
              {(() => {
                const ideCard = (
                  <div
                    className={
                      isHeroIdeFullscreen
                        ? 'w-full max-w-6xl max-h-[94vh] bg-slate-900 border-2 border-emerald-500/60 rounded-2xl shadow-2xl overflow-y-auto flex flex-col'
                        : 'bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden'
                    }
                  >
                {/* Editor Top Bar */}
                <div className="bg-slate-950/90 px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <div className="flex gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                    </div>
                    <span className="text-xs font-mono text-slate-400 ml-1">
                      {activeSnippet.filename}
                    </span>
                    <span className="text-[10px] font-bold bg-emerald-950 text-emerald-400 border border-emerald-700/60 px-2 py-0.5 rounded-full">
                      Live Python IDE
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5">
                    {HERO_SNIPPETS.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => handleSelectSnippet(idx)}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition ${
                          activeSnippetIdx === idx
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setIsHeroIdeFullscreen((f) => !f)}
                      title={isHeroIdeFullscreen ? 'Exit Fullscreen' : 'Expand IDE Fullscreen'}
                      className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-gold-400 transition inline-flex items-center gap-1 ml-1"
                    >
                      {isHeroIdeFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Minimize</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5" />
                          <span className="hidden sm:inline">Expand</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>

                {/* Editable Colorful Python Code Body */}
                <div className="p-3 sm:p-4 bg-slate-900">
                  <PythonCodeEditor
                    value={heroCode}
                    onChange={setHeroCode}
                    rows={isHeroIdeFullscreen ? 16 : 8}
                    ariaLabel="Interactive Python Code Editor"
                  />
                </div>

                {/* Run Bar & Live Output */}
                <div className="bg-black/60 border-t border-slate-800 p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={handleRunHeroCode}
                        disabled={heroRunning}
                        className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5 disabled:opacity-50"
                      >
                        {heroRunning ? (
                          <>
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                            <span>Running Python...</span>
                          </>
                        ) : (
                          <>
                            <Play className="w-3.5 h-3.5" />
                            <span>Run Python</span>
                          </>
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={handleResetHeroCode}
                        className="bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white font-bold text-xs px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                        title="Reset code to starter template"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        <span>Reset</span>
                      </button>
                    </div>

                    <Link
                      href="/portal"
                      className="text-[11px] font-bold text-gold-400 hover:text-gold-300 flex items-center gap-1"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Save &amp; Submit in Portal &rarr;</span>
                    </Link>
                  </div>

                  {heroOutput && (
                    <pre className="font-mono text-xs text-slate-200 bg-slate-950/90 p-3 rounded-xl border border-slate-800 whitespace-pre-wrap">
                      {heroOutput}
                    </pre>
                  )}

                  {heroError && (
                    <pre className="font-mono text-xs text-red-300 bg-red-950/50 p-3 rounded-xl border border-red-800/60 whitespace-pre-wrap flex items-start gap-2">
                      <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <span>{heroError}</span>
                    </pre>
                  )}
                </div>
              </div>
                );

                if (isHeroIdeFullscreen && typeof document !== 'undefined') {
                  return (
                    <>
                      <div className="bg-slate-900/50 border border-dashed border-emerald-500/40 rounded-3xl p-10 text-center text-xs font-bold text-emerald-300">
                        Python IDE expanded in fullscreen mode...
                      </div>
                      {createPortal(
                        <div className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-sm p-2 sm:p-6 flex items-center justify-center">
                          {ideCard}
                        </div>,
                        document.body
                      )}
                    </>
                  );
                }

                return ideCard;
              })()}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. EMBEDDED CODECADEMY-STYLE COURSE CATALOG                  */}
      {/* ============================================================ */}
      <section id="course-catalog" className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-extrabold uppercase tracking-wider text-brand-700 bg-brand-100 px-3 py-1 rounded-full border border-brand-200">
              Course Catalog
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-slate-900 mt-3 tracking-tight">
              Explore Our Learning Tracks
            </h2>
            <p className="text-xs sm:text-sm text-slate-600 mt-1 max-w-2xl">
              Start immediately with our flagship Python Mastery programme, or join the priority waitlist for upcoming career tracks.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: 'all', label: `All (${courses.length})` },
              { id: 'available', label: `Available (${courses.filter((c) => c.is_available).length})` },
              { id: 'upcoming', label: `Coming Soon (${courses.filter((c) => !c.is_available).length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setCatalogFilter(tab.id as any)}
                className={`px-3.5 py-2 rounded-xl text-xs font-extrabold transition ${
                  catalogFilter === tab.id
                    ? 'bg-brand-900 text-white shadow'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {filteredCourses.map((course) => (
            <div
              key={course.id}
              className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition shadow-sm border-2 ${
                course.is_available
                  ? 'bg-white border-emerald-500 shadow-emerald-950/5'
                  : 'bg-white border-slate-200'
              }`}
            >
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-extrabold uppercase tracking-wider text-brand-800 bg-brand-50 border border-brand-200 px-3 py-1 rounded-full">
                    {course.category}
                  </span>

                  {course.is_available ? (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-emerald-100 text-emerald-900 border border-emerald-300 px-3 py-1 rounded-full">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-700" />
                      <span>Available Now</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wider bg-amber-100 text-amber-900 border border-amber-300 px-3 py-1 rounded-full">
                      <Lock className="w-3.5 h-3.5 text-amber-700" />
                      <span>Not Available Yet &bull; Coming Soon</span>
                    </span>
                  )}
                </div>

                <div>
                  <h3 className="text-xl font-black text-slate-900 leading-snug">{course.title}</h3>
                  <p className="text-xs sm:text-sm font-semibold text-brand-700 mt-0.5">{course.subtitle}</p>
                </div>

                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">{course.description}</p>

                <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-bold text-slate-600">
                  <span className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                    <Clock className="w-3.5 h-3.5 text-brand-700" />
                    <span>{course.duration}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-slate-100 px-3 py-1.5 rounded-xl">
                    <Layers className="w-3.5 h-3.5 text-brand-700" />
                    <span>{course.level}</span>
                  </span>
                  {course.is_available && (
                    <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-3 py-1.5 rounded-xl border border-emerald-200">
                      <Code2 className="w-3.5 h-3.5" />
                      <span>{course.lesson_count || 8} Weeks + Pyodide Lab</span>
                    </span>
                  )}
                </div>
              </div>

              <div className="pt-5 mt-5 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
                {course.is_available ? (
                  <>
                    <Link
                      href="/register"
                      className="flex-1 bg-brand-800 hover:bg-brand-900 text-white font-black text-sm py-3 px-4 rounded-xl shadow transition flex items-center justify-center gap-2"
                    >
                      <span>Enroll Now</span>
                      <ArrowRight className="w-4 h-4" />
                    </Link>
                    <Link
                      href="/portal"
                      className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs sm:text-sm py-3 px-4 rounded-xl transition flex items-center justify-center gap-1.5"
                    >
                      <GraduationCap className="w-4 h-4 text-emerald-700" />
                      <span>Student Portal</span>
                    </Link>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setWaitlistCourse(course);
                      setWaitlistMsg(null);
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm py-3 px-4 rounded-xl shadow transition flex items-center justify-center gap-2"
                  >
                    <Bell className="w-4 h-4 text-gold-400" />
                    <span>Join Priority Waitlist</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 3. THREE ENROLLMENT TRACKS & TUITION FEES                    */}
      {/* ============================================================ */}
      <section id="pricing" className="w-full min-w-0 bg-brand-950 text-white py-14 sm:py-16 scroll-mt-24">
        <div id="enrollment-tracks" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 scroll-mt-24">
          <div className="text-center mb-10">
            <span className="text-xs uppercase font-extrabold tracking-widest text-gold-400 block">
              Fees, Offers &amp; Enrollment Tracks
            </span>
            <h2 className="text-2xl sm:text-3xl font-black text-white mt-1">
              Choose Your Enrollment Category
            </h2>
            <p className="text-xs sm:text-sm text-slate-300 mt-1 max-w-xl mx-auto">
              All three tracks receive full 8-week curriculum access, live online classes, Student Portal + Pyodide Lab, and official certificate of completion.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* TRACK 1: UNIVERSITY STUDENTS */}
            <div className="bg-gradient-to-b from-brand-900/90 to-slate-950 border-2 border-gold-500/80 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-black uppercase tracking-wider text-gold-400 bg-gold-500/10 border border-gold-500/30 px-3 py-1 rounded-full whitespace-nowrap">
                    Track 1 &bull; Undergraduates
                  </span>
                  {!isExpired && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-red-600 text-white px-2.5 py-1 rounded-full whitespace-nowrap">
                      30% Off
                    </span>
                  )}
                </div>

                <div className="mb-4 rounded-2xl overflow-hidden border border-gold-500/30 h-36 bg-slate-900">
                  <img
                    src="/images/track-uniben.jpg"
                    alt="University of Benin (UNIBEN) Main Gate"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-3.5 mt-1">
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">University Students</h3>
                    <span className="text-xs text-brand-300 font-medium">UNIBEN &amp; Tertiary Undergraduates</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-brand-800">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-white">
                      ₦{(isExpired ? promo.unibenNormalFee : promo.unibenDiscountFee).toLocaleString()}
                    </span>
                    {!isExpired && (
                      <span className="text-xs line-through text-slate-400">
                        ₦{promo.unibenNormalFee.toLocaleString()}
                      </span>
                    )}
                    <span className="text-xs text-brand-300 font-bold ml-1">/ 8 Weeks</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                    Subsidized rate for university undergraduates across all faculties. Attach your student ID or admission letter to verify.
                  </p>
                </div>

                <ul className="space-y-2.5 mt-5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
                    <span>Live broadcasting + recorded replays</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
                    <span>Full Student Portal + Pyodide Python Lab</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-gold-400 shrink-0" />
                    <span>Exclusive VIP Paid Members WhatsApp group</span>
                  </li>
                </ul>
              </div>

              <div className="pt-7">
                <Link
                  href="/register?category=uniben"
                  className="w-full bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm text-center px-5 py-4 rounded-2xl shadow-lg transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as University Student</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            {/* TRACK 2: SCHOOL STUDENTS */}
            <div className="bg-gradient-to-b from-emerald-950/90 to-slate-950 border-2 border-emerald-500/80 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full whitespace-nowrap">
                    Track 2 &bull; Secondary Schools
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-700 text-white px-2.5 py-1 rounded-full whitespace-nowrap">
                    Isheri Pipeline
                  </span>
                </div>

                <div className="mb-4 rounded-2xl overflow-hidden border border-emerald-500/30 h-36 bg-slate-900">
                  <img
                    src="/images/track-secondary.jpg"
                    alt="Secondary school students learning Python on whiteboard"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-3.5 mt-1">
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">School Students</h3>
                    <span className="text-xs text-emerald-300 font-medium">Go-Tegs &amp; Area Partner Schools</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800">
                  <div className="flex flex-wrap items-baseline gap-2">
                    <span className="text-2xl font-black text-emerald-400">
                      Access Code Tuition
                    </span>
                    <span className="text-xs text-emerald-300 font-bold">/ 8 Weeks</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                    Special subsidized cohort for students of Go-Tegs International School and Isheri Pipeline partner schools (JSS 1 – SS 3).
                  </p>
                </div>

                <ul className="space-y-2.5 mt-5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Dedicated Go-Tegs payment arrangement</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Beginner-friendly JSS 1–SS 3 curriculum</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Searchable 13-school Isheri Pipeline directory</span>
                  </li>
                </ul>
              </div>

              <div className="pt-7">
                <Link
                  href="/register?category=school"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm text-center px-5 py-4 rounded-2xl shadow-lg transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as School Student</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>

            {/* TRACK 3: GENERAL PUBLIC */}
            <div className="bg-gradient-to-b from-slate-900/90 to-slate-950 border-2 border-slate-700 rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col justify-between transition-transform duration-300 hover:-translate-y-1">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-300 bg-slate-800 border border-slate-700 px-3 py-1 rounded-full whitespace-nowrap">
                    Track 3 &bull; Open Enrollment
                  </span>
                  {!isExpired && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-brand-800 text-brand-200 px-2.5 py-1 rounded-full whitespace-nowrap">
                      Promo Active
                    </span>
                  )}
                </div>

                <div className="mb-4 rounded-2xl overflow-hidden border border-slate-700 h-36 bg-slate-900">
                  <img
                    src="/images/track-coding-lab.jpg"
                    alt="Students coding Python on laptops in class"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="flex items-center gap-3.5 mt-1">
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">General Public</h3>
                    <span className="text-xs text-slate-400 font-medium">Professionals &amp; Career Switchers</span>
                  </div>
                </div>

                <div className="mt-5 pt-4 border-t border-slate-800">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-black text-white">
                      ₦{(isExpired ? promo.generalNormalFee : promo.generalDiscountFee).toLocaleString()}
                    </span>
                    {!isExpired && (
                      <span className="text-xs line-through text-slate-400">
                        ₦{promo.generalNormalFee.toLocaleString()}
                      </span>
                    )}
                    <span className="text-xs text-slate-400 font-bold ml-1">/ 8 Weeks</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2.5 leading-relaxed">
                    Open to working professionals, graduates, and tech aspirants worldwide. No university or school affiliation required.
                  </p>
                </div>

                <ul className="space-y-2.5 mt-5 text-xs text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0" />
                    <span>Full live class recordings &amp; study guide</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0" />
                    <span>Real-world automation &amp; API portfolio</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4 text-brand-400 shrink-0" />
                    <span>Instructor code reviews &amp; career guidance</span>
                  </li>
                </ul>
              </div>

              <div className="pt-7">
                <Link
                  href="/register?category=general"
                  className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs sm:text-sm text-center px-5 py-4 rounded-2xl transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as General Student</span>
                  <ArrowRight className="w-4 h-4 shrink-0" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. WHY PYTHON & PORTAL EXPERIENCE                            */}
      {/* ============================================================ */}
      <section id="why-python" className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-700 bg-brand-100 px-3.5 py-1 rounded-full border border-brand-200">
            Real Software Competence
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
            Why Students Choose MiraTymz Academy
          </h2>
          <p className="text-slate-600 mt-2 text-xs sm:text-sm leading-relaxed">
            Move beyond memorizing syntax to designing, coding, and debugging working software inside a structured learning portal.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-gold-100 text-gold-700 flex items-center justify-center mb-4">
              <Code2 className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 mb-1.5">
              In-Browser Python IDE &amp; Feedback
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Write and run Python code directly inside your Student Portal with Pyodide, auto-save drafts, and push solutions directly to your instructor for feedback.
            </p>
          </div>

          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-brand-100 text-brand-800 flex items-center justify-center mb-4">
              <Layers className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 mb-1.5">
              Portfolio &amp; GitHub Projects
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Build competence that speaks for itself. Graduate with public GitHub repositories demonstrating working software, clean structure, and documentation.
            </p>
          </div>

          <div className="bg-white border border-slate-200 p-6 rounded-2xl shadow-sm hover:shadow-md transition">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center mb-4">
              <Award className="w-6 h-6" />
            </div>
            <h3 className="font-extrabold text-base text-slate-900 mb-1.5">
              Academic &amp; Career Advancement
            </h3>
            <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
              Whether you are preparing for secondary school ICT excellence, university computer science coursework, or global tech opportunities, gain confidence that lasts.
            </p>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5. 8-WEEK PROGRESSIVE CURRICULUM                             */}
      {/* ============================================================ */}
      <section id="curriculum" className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-700 bg-brand-100 px-3.5 py-1 rounded-full border border-brand-200">
            Structured Syllabus
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
            The 8-Week Practical Learning Roadmap
          </h2>
          <p className="text-slate-600 mt-2 text-xs sm:text-sm leading-relaxed">
            Step-by-step progression taking you from beginner concepts to building complete applications.
          </p>
          <div className="mt-4 flex justify-center">
            <button
              type="button"
              onClick={() => setShowGuideModal(true)}
              className="inline-flex items-center gap-2 bg-brand-900 hover:bg-brand-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl shadow-sm transition"
            >
              <FileText className="w-4 h-4 text-gold-400" />
              <span>Course Guide PDF (Paid Students)</span>
            </button>
          </div>
        </div>

        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-2 md:hidden">
          <span>Swipe modules horizontally &rarr;</span>
          <span>{curriculum.length} Weeks</span>
        </div>
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-4 pb-3 -mx-4 px-4 md:mx-0 md:px-0 md:pb-0 md:grid md:grid-cols-2 lg:grid-cols-4 md:gap-5 md:overflow-visible">
          {curriculum.map((item, index) => (
            <div
              key={index}
              className="w-[80vw] max-w-[300px] shrink-0 snap-start md:w-auto md:max-w-none bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-brand-500 transition flex flex-col justify-between"
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="bg-brand-900 text-brand-300 font-extrabold text-xs px-3 py-1 rounded-full">
                    {item.week}
                  </span>
                  <span className="text-xs font-bold text-slate-400">Module {index + 1}</span>
                </div>
                <h3 className="font-extrabold text-base text-slate-900 mb-1.5">{item.title}</h3>
                <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mb-3">{item.topics}</p>
              </div>

              <div className="bg-brand-50 border border-brand-100 rounded-xl p-3 text-xs text-brand-900 flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 text-brand-600 shrink-0 mt-0.5" />
                <div>
                  <strong>Hands-on Project:</strong> {item.project}
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5A. STUDENT PROJECTS & OUTCOMES SHOWCASE                     */}
      {/* ============================================================ */}
      <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-10 shadow-sm space-y-6">
          <div className="text-center max-w-2xl mx-auto">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-700 bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200">
              Real Outcomes &amp; Portfolio Builds
            </span>
            <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
              What You Will Actually Build in 8 Weeks
            </h2>
            <p className="text-slate-600 mt-2 text-xs sm:text-sm">
              Every module ends with a practical Python project tested inside our in-browser Code Lab and reviewed by your mentor.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-brand-700">Week 3–5 Project</div>
              <h3 className="font-extrabold text-base text-slate-900">Personal Expense Tracker (CSV/JSON)</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Build a CLI finance manager with persistent file storage, exception handling, and category summaries.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-700">Week 6 Project</div>
              <h3 className="font-extrabold text-base text-slate-900">Departmental Student System (OOP)</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Architect clean Python classes, inheritance, and GPA calculation logic ready for university &amp; backend projects.
              </p>
            </div>
            <div className="bg-slate-50 border border-slate-200 rounded-2xl p-5 space-y-2">
              <div className="text-[11px] font-black uppercase tracking-wider text-amber-700">Week 7–8 Capstone</div>
              <h3 className="font-extrabold text-base text-slate-900">Live Weather API &amp; GitHub Portfolio</h3>
              <p className="text-xs text-slate-600 leading-relaxed">
                Fetch live JSON data from REST APIs, automate tasks, and publish your capstone project to GitHub.
              </p>
            </div>
          </div>

          {/* Student Voices / Cohort Testimonials */}
          <div className="pt-4 border-t border-slate-100 grid grid-cols-1 md:grid-cols-3 gap-4">
            {[
              {
                quote:
                  'I started with zero coding background. The in-browser Python lab and weekly mentor feedback helped me write my first working Expense Tracker in Week 5.',
                name: 'Precious O.',
                track: 'UNIBEN Undergraduate',
              },
              {
                quote:
                  'Our school access code made Python super affordable. The video classroom made loops and OOP easy to follow even on my phone.',
                name: 'Daniel E.',
                track: 'Secondary School Scholar',
              },
              {
                quote:
                  'Taking the Python Quiz showed me I struggled with dictionaries. Joining the 8-week cohort turned my weak spots into my strongest skills.',
                name: 'Tunde A.',
                track: 'Career Switcher (General)',
              },
            ].map((t) => (
              <div key={t.name} className="bg-emerald-50/50 border border-emerald-200/70 rounded-2xl p-4 space-y-2">
                <p className="text-xs text-slate-700 italic leading-relaxed">&ldquo;{t.quote}&rdquo;</p>
                <div className="text-[11px] font-black text-brand-900">
                  {t.name} &bull; <span className="text-emerald-700 font-bold">{t.track}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5A-2. INTERACTIVE 60-SECOND MINI-LESSON & TRACK COMPARISON   */}
      {/* ============================================================ */}
      <section className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: 60-Second Guided Mini-Lesson */}
          <div className="lg:col-span-5 min-w-0 bg-slate-950 text-white rounded-3xl p-6 shadow-xl border border-slate-800 space-y-4">
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>Free 60-Second Mini-Lesson</span>
            </div>
            <h3 className="text-lg font-black">Try Lesson 1: Variables &amp; Loops</h3>
            <p className="text-xs text-slate-300 leading-relaxed">
              Predict what this short Python snippet prints before enrolling:
            </p>
            <pre className="font-mono text-xs bg-slate-900 text-emerald-300 border border-slate-700 rounded-2xl p-4 overflow-x-auto">
              <code>{`total = 0\nfor n in [2, 4, 6]:\n    total += n\nprint(total)`}</code>
            </pre>
            <div className="grid grid-cols-2 gap-2">
              {['6', '10', '12', '24'].map((choice, idx) => (
                <button
                  key={choice}
                  type="button"
                  onClick={() => {
                    setMiniSelected(idx);
                    setMiniChecked(true);
                    if (idx === 2) {
                      fetch('/api/growth/track', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({ event: 'mini_lesson_pass' }),
                      }).catch(() => {});
                    }
                  }}
                  className={`py-2.5 px-3 rounded-xl border text-xs font-extrabold transition ${
                    miniChecked && idx === 2
                      ? 'bg-emerald-600 border-emerald-400 text-white'
                      : miniChecked && miniSelected === idx
                      ? 'bg-red-600/80 border-red-400 text-white'
                      : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-emerald-500'
                  }`}
                >
                  {choice}
                </button>
              ))}
            </div>
            {miniChecked && (
              <div className="text-xs rounded-xl p-3 bg-white/10 border border-white/15">
                {miniSelected === 2 ? (
                  <span className="text-emerald-300 font-bold">
                    Spot on! 2 + 4 + 6 = 12. Ready for more? Try the{' '}
                    <Link href="/quiz" className="underline text-gold-400">
                      full Python Quiz
                    </Link>
                    !
                  </span>
                ) : (
                  <span className="text-amber-300 font-bold">
                    Close! The loop adds 2 + 4 + 6 into total, printing 12. Our Week 2 lessons break this down step by step.
                  </span>
                )}
              </div>
            )}
          </div>

          {/* Right: Clear Track Comparison + Free Starter Syllabus Capture */}
          <div className="lg:col-span-7 min-w-0 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm flex flex-col justify-between gap-6">
            <div className="space-y-3">
              <h3 className="text-lg font-black text-slate-900">Compare Enrollment Tracks</h3>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-extrabold">Feature</th>
                      <th className="py-2 px-3 font-extrabold text-brand-800">UNIBEN</th>
                      <th className="py-2 px-3 font-extrabold text-emerald-700">School Code</th>
                      <th className="py-2 pl-3 font-extrabold text-slate-800">General</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    <tr>
                      <td className="py-2.5 pr-3 font-bold">8-Week Portal &amp; Videos</td>
                      <td className="py-2.5 px-3 text-emerald-700 font-bold">Included</td>
                      <td className="py-2.5 px-3 text-emerald-700 font-bold">Included</td>
                      <td className="py-2.5 pl-3 text-emerald-700 font-bold">Included</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold">In-Browser Python Lab</td>
                      <td className="py-2.5 px-3">Full Access</td>
                      <td className="py-2.5 px-3">Full Access</td>
                      <td className="py-2.5 pl-3">Full Access</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold">Special Subsidy</td>
                      <td className="py-2.5 px-3">30% UNIBEN Offer</td>
                      <td className="py-2.5 px-3">₦5,000 Partner Rate</td>
                      <td className="py-2.5 pl-3">Standard Cohort</td>
                    </tr>
                    <tr>
                      <td className="py-2.5 pr-3 font-bold">Certificate &amp; GitHub</td>
                      <td className="py-2.5 px-3">Included</td>
                      <td className="py-2.5 px-3">Included</td>
                      <td className="py-2.5 pl-3">Included</td>
                    </tr>
                  </tbody>
                </table>
              </div>
            </div>

            {/* Free Starter Syllabus Lead Capture */}
            <div className="bg-brand-50/70 border border-brand-200 rounded-2xl p-4 space-y-3">
              <div>
                <div className="text-xs font-black text-brand-950">Not ready to register yet?</div>
                <p className="text-[11px] text-slate-600">
                  Leave your name and WhatsApp/Email to unlock the Week 1–8 Starter Checklist &amp; get cohort reminders.
                </p>
              </div>
              {leadSuccessMsg ? (
                <div className="p-3 rounded-xl bg-emerald-100 border border-emerald-300 text-emerald-950 text-xs font-bold">
                  {leadSuccessMsg}
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setLeadSaving(true);
                    setLeadErrorMsg('');
                    try {
                      const refCode = typeof window !== 'undefined' ? localStorage.getItem('miratymz_ref') : undefined;
                      const res = await fetch('/api/growth/lead', {
                        method: 'POST',
                        headers: { 'Content-Type': 'application/json' },
                        body: JSON.stringify({
                          name: leadName.trim(),
                          contact: leadContact.trim(),
                          ref_code: refCode,
                        }),
                      });
                      const data = await res.json();
                      if (!res.ok) throw new Error(data.error || 'Could not save');
                      setLeadSuccessMsg(data.message);
                    } catch (err: any) {
                      setLeadErrorMsg(err.message || 'Please check your input.');
                    } finally {
                      setLeadSaving(false);
                    }
                  }}
                  className="flex flex-col sm:flex-row gap-2"
                >
                  <input
                    type="text"
                    required
                    placeholder="Your Name"
                    value={leadName}
                    onChange={(e) => setLeadName(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                  <input
                    type="text"
                    required
                    placeholder="WhatsApp No. or Email"
                    value={leadContact}
                    onChange={(e) => setLeadContact(e.target.value)}
                    className="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs bg-white"
                  />
                  <button
                    type="submit"
                    disabled={leadSaving}
                    className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-xs px-4 py-2 rounded-xl transition shrink-0"
                  >
                    {leadSaving ? 'Saving...' : 'Get Starter Guide'}
                  </button>
                </form>
              )}
              {leadErrorMsg && <p className="text-[11px] text-red-600 font-bold">{leadErrorMsg}</p>}
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 5B. LOCKED REVISION VIDEO GUIDES (8 MODULES)                 */}
      {/* ============================================================ */}
      <section id="revision-videos" className="w-full min-w-0 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 scroll-mt-24">
        <div className="text-center max-w-3xl mx-auto mb-8">
          <span className="text-xs font-bold uppercase tracking-wider text-amber-800 bg-amber-100 px-3.5 py-1 rounded-full border border-amber-200 inline-flex items-center gap-1.5">
            <Lock className="w-3.5 h-3.5" />
            <span>Enrolled Students Only</span>
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
            Revision Video Guides &amp; Class Recordings
          </h2>
          <p className="text-slate-600 mt-2 text-xs sm:text-sm leading-relaxed">
            Every weekly topic comes with a dedicated revision video guide inside your Student Portal. Register and get approved to unlock all 8 modules.
          </p>
        </div>

        <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 mb-2 sm:hidden">
          <span>Swipe recordings horizontally &rarr;</span>
          <span>{curriculum.length} Guides</span>
        </div>
        <div className="flex overflow-x-auto snap-x snap-mandatory gap-3.5 pb-3 -mx-4 px-4 sm:mx-0 sm:px-0 sm:pb-0 sm:grid sm:grid-cols-2 lg:grid-cols-4 sm:gap-4 sm:overflow-visible">
          {curriculum.map((item, idx) => (
            <button
              key={idx}
              type="button"
              onClick={() => setLockedVideoModal({ week: item.week, title: item.title })}
              className="w-[72vw] max-w-[260px] shrink-0 snap-start sm:w-auto sm:max-w-none group text-left bg-slate-950 border border-slate-800 hover:border-gold-500/70 rounded-2xl overflow-hidden shadow-md transition-all hover:-translate-y-1 flex flex-col justify-between"
            >
              <div className="relative aspect-video bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 flex flex-col items-center justify-center p-4 text-center">
                <div className="w-11 h-11 rounded-full bg-black/60 border border-gold-400/50 text-gold-400 flex items-center justify-center group-hover:scale-110 transition shadow-lg">
                  <Lock className="w-5 h-5" />
                </div>
                <span className="mt-2 text-[10px] font-black uppercase tracking-widest text-amber-300 bg-black/50 px-2.5 py-0.5 rounded-full border border-amber-500/30">
                  Locked Video Guide
                </span>
                <span className="absolute top-2.5 left-2.5 text-[10px] font-black bg-emerald-600 text-white px-2 py-0.5 rounded-md">
                  {item.week}
                </span>
              </div>
              <div className="p-3.5 space-y-1 bg-white flex-1 w-full">
                <div className="font-extrabold text-xs sm:text-sm text-slate-900 line-clamp-1">
                  {item.title}
                </div>
                <div className="text-[11px] text-slate-500 flex items-center gap-1">
                  <PlayCircle className="w-3.5 h-3.5 text-brand-700 shrink-0" />
                  <span>Register to unlock replay</span>
                </div>
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* 6. FAQ SECTION                                               */}
      {/* ============================================================ */}
      <section id="faq" className="w-full min-w-0 max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 scroll-mt-24">
        <div className="text-center mb-10">
          <span className="text-xs font-bold uppercase tracking-wider text-brand-700 bg-brand-100 px-3.5 py-1 rounded-full border border-brand-200">
            Questions &amp; Answers
          </span>
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 mt-3 tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-4">
          {faqs.map((faq, idx) => (
            <div key={idx} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm">
              <h3 className="font-extrabold text-sm sm:text-base text-slate-900 flex items-start gap-2.5">
                <HelpCircle className="w-4 h-4 text-brand-700 shrink-0 mt-1" />
                <span>{faq.q}</span>
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed mt-2 sm:pl-6">{faq.a}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ============================================================ */}
      {/* COURSE GUIDE & PAID PDF UNLOCK MODAL                         */}
      {/* ============================================================ */}
      {showGuideModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4"
          onClick={() => setShowGuideModal(false)}
        >
          <div
            className="bg-white rounded-3xl max-w-2xl w-full max-h-[92vh] overflow-hidden flex flex-col shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 sm:p-5 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <h3 className="font-black text-sm sm:text-base text-slate-900 truncate">
                  8-Week Python Curriculum &amp; Study Guide
                </h3>
                <span className="text-xs text-slate-500 block">
                  Full PDF study package is unlocked exclusively for verified paid students
                </span>
              </div>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                aria-label="Close syllabus modal"
                className="w-9 h-9 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-600 hover:text-slate-900 text-sm font-bold flex items-center justify-center shrink-0 transition"
              >
                ✕
              </button>
            </div>

            <div className="p-4 sm:p-6 overflow-y-auto flex-1 space-y-4 bg-slate-50">
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-950 space-y-2">
                <div className="flex items-center gap-2 font-extrabold text-xs sm:text-sm text-amber-900">
                  <ShieldCheck className="w-4 h-4 text-amber-700 shrink-0" />
                  <span>Paid Enrollment Required for PDF Download</span>
                </div>
                <p className="text-xs text-amber-900/90 leading-relaxed">
                  The complete downloadable <strong>Python Course Guide PDF</strong> is unlocked automatically once your registration payment is verified and approved.
                </p>
                <div className="pt-1 flex flex-wrap gap-2">
                  <Link
                    href="/status"
                    onClick={() => setShowGuideModal(false)}
                    className="bg-brand-900 hover:bg-brand-800 text-white font-bold text-xs px-4 py-2.5 rounded-xl transition inline-flex items-center gap-1.5"
                  >
                    <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Already Paid? Verify Tracking ID &amp; Download</span>
                  </Link>
                  <Link
                    href="/register"
                    onClick={() => setShowGuideModal(false)}
                    className="bg-gold-500 hover:bg-gold-600 text-brand-950 font-black text-xs px-4 py-2.5 rounded-xl transition inline-flex items-center gap-1.5"
                  >
                    <span>Enroll Now to Unlock</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                </div>
              </div>

              <div className="space-y-2.5">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  8-Week Topic Outline
                </div>
                {curriculum.map((item, idx) => (
                  <div key={idx} className="bg-white border border-slate-200 rounded-xl p-3.5">
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="text-[11px] font-black text-brand-800 bg-brand-50 px-2.5 py-0.5 rounded-full">
                        {item.week}
                      </span>
                      <span className="text-[10px] font-bold text-slate-400">Module {idx + 1}</span>
                    </div>
                    <div className="font-extrabold text-xs sm:text-sm text-slate-900">{item.title}</div>
                    <p className="text-[11px] text-slate-600 mt-1">{item.topics}</p>
                  </div>
                ))}
              </div>
            </div>

            <div className="p-4 border-t border-slate-100 flex items-center justify-between gap-3 bg-white">
              <Link
                href="/register"
                onClick={() => setShowGuideModal(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow transition inline-flex items-center gap-1.5"
              >
                <span>Register Now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => setShowGuideModal(false)}
                className="bg-slate-200 hover:bg-slate-300 text-slate-700 text-xs font-bold px-4 py-2.5 rounded-xl transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* LOCKED REVISION VIDEO MODAL                                  */}
      {/* ============================================================ */}
      {lockedVideoModal && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLockedVideoModal(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5 text-center"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="w-14 h-14 rounded-2xl bg-amber-100 text-amber-700 flex items-center justify-center mx-auto">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <span className="text-[11px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-3 py-0.5 rounded-full">
                {lockedVideoModal.week} &bull; Registered Students Only
              </span>
              <h3 className="text-lg font-black text-slate-900 pt-1">
                {lockedVideoModal.title}
              </h3>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                This revision video guide cannot be accessed until you register for the course and your admission is approved. Sign in to the Student Portal if you are already enrolled!
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <Link
                href="/register"
                onClick={() => setLockedVideoModal(null)}
                className="w-full bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-sm py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2"
              >
                <span>Register Now to Unlock Videos</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/portal"
                onClick={() => setLockedVideoModal(null)}
                className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm py-3 rounded-xl transition flex items-center justify-center gap-2"
              >
                <Code2 className="w-4 h-4" />
                <span>Already Approved? Sign into Student Portal</span>
              </Link>
              <button
                type="button"
                onClick={() => setLockedVideoModal(null)}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 py-1.5"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ============================================================ */}
      {/* WAITLIST MODAL FOR UPCOMING COURSES                          */}
      {/* ============================================================ */}
      {waitlistCourse && (
        <div
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setWaitlistCourse(null)}
        >
          <div
            className="bg-white rounded-3xl max-w-md w-full p-6 sm:p-7 shadow-2xl space-y-5"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-[10px] font-black uppercase tracking-wider text-amber-800 bg-amber-100 px-2.5 py-0.5 rounded-full">
                  Coming Soon &bull; Priority Waitlist
                </span>
                <h3 className="text-lg font-black text-slate-900 mt-1.5">{waitlistCourse.title}</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Leave your contact details to get notified first when enrollment opens.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaitlistCourse(null)}
                className="p-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {waitlistMsg && (
              <div
                className={`p-3.5 rounded-xl text-xs font-bold flex items-start gap-2 ${
                  waitlistMsg.type === 'success'
                    ? 'bg-emerald-50 border border-emerald-300 text-emerald-900'
                    : 'bg-red-50 border border-red-300 text-red-900'
                }`}
              >
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{waitlistMsg.text}</span>
              </div>
            )}

            <form onSubmit={handleJoinWaitlist} className="space-y-3.5">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chinedu Okafor"
                  value={waitlistName}
                  onChange={(e) => setWaitlistName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. name@gmail.com"
                  value={waitlistEmail}
                  onChange={(e) => setWaitlistEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Number (Optional)</label>
                <input
                  type="tel"
                  placeholder="e.g. 08123456789"
                  value={waitlistPhone}
                  onChange={(e) => setWaitlistPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <button
                type="submit"
                disabled={waitlistSubmitting}
                className="w-full bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-sm py-3 rounded-xl shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {waitlistSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Joining Waitlist...</span>
                  </>
                ) : (
                  <>
                    <BookOpen className="w-4 h-4" />
                    <span>Join Waitlist</span>
                  </>
                )}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
