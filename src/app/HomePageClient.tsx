'use client';

import { useState, useEffect } from 'react';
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
} from 'lucide-react';
import type { PublicPromoData } from '@/lib/promo';
import type { LmsCourse } from '@/lib/lmsStore';

const HERO_SNIPPETS = [
  {
    id: 'basics',
    filename: 'hello_miratymz.py',
    label: 'Basics',
    code: `# Week 1: Python Foundations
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
    id: 'automation',
    filename: 'expense_tracker.py',
    label: 'Automation',
    code: `# Week 5: File & Data Automation
expenses = [2500, 1800, 4200, 1500]
total = sum(expenses)
average = total / len(expenses)

print(f"Processed {len(expenses)} transactions")
print(f"Total Spent: NGN {total:,}")
print(f"Average:     NGN {average:,.0f}")`,
    output: `Processed 4 transactions
Total Spent: NGN 10,000
Average:     NGN 2,500`,
  },
  {
    id: 'api',
    filename: 'portal_sync.py',
    label: 'APIs',
    code: `# Week 7: REST APIs & JSON
cohort = {
    "academy": "MiraTymz",
    "track": "Python Mastery",
    "in_browser_ide": True,
}
print("Status: Connected to FastAPI")
print(f"Track:  {cohort['track']}")
print(f"IDE:    {'Pyodide Ready' if cohort['in_browser_ide'] else 'Offline'}")`,
    output: `Status: Connected to FastAPI
Track:  Python Mastery
IDE:    Pyodide Ready`,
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

  // Interactive Hero Code Preview State
  const [activeSnippetIdx, setActiveSnippetIdx] = useState(0);
  const [hasRunSnippet, setHasRunSnippet] = useState(true);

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
    <div className="flex flex-col gap-14 sm:gap-20 overflow-hidden bg-slate-50">
      {/* ============================================================ */}
      {/* 1. CODECADEMY-STYLE SPLIT HERO WITH INTERACTIVE PYTHON LAB   */}
      {/* ============================================================ */}
      <section className="relative pt-10 pb-14 sm:pt-16 sm:pb-20 bg-slate-950 text-white border-b border-slate-800">
        <div className="absolute top-0 right-1/4 w-96 h-96 bg-emerald-500/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-10 w-80 h-80 bg-gold-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center">
            {/* Left Column: Headline & CTAs */}
            <div className="lg:col-span-6 space-y-6 text-center lg:text-left">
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
                  className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm px-5 py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2"
                >
                  <Code2 className="w-4 h-4 shrink-0" />
                  <span>Student Portal</span>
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
                <Link href="/status" className="flex items-center gap-1.5 text-gold-400 hover:underline">
                  <ShieldCheck className="w-4 h-4" />
                  Check Admission Status &rarr;
                </Link>
              </div>
            </div>

            {/* Right Column: Interactive Python Preview Terminal */}
            <div className="lg:col-span-6">
              <div className="bg-slate-900 border border-slate-700/80 rounded-3xl shadow-2xl overflow-hidden">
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
                  </div>

                  <div className="flex items-center gap-1">
                    {HERO_SNIPPETS.map((s, idx) => (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setActiveSnippetIdx(idx);
                          setHasRunSnippet(true);
                        }}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-lg transition ${
                          activeSnippetIdx === idx
                            ? 'bg-emerald-600 text-white'
                            : 'text-slate-400 hover:text-white hover:bg-slate-800'
                        }`}
                      >
                        {s.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Code Body */}
                <div className="p-4 sm:p-5 font-mono text-xs sm:text-[13px] leading-relaxed text-emerald-300 bg-slate-900 overflow-x-auto">
                  <pre className="whitespace-pre">{activeSnippet.code}</pre>
                </div>

                {/* Run Bar & Simulated Output */}
                <div className="bg-black/60 border-t border-slate-800 p-4 space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setHasRunSnippet(true)}
                      className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs px-3.5 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Run Preview</span>
                    </button>
                    <Link
                      href="/portal"
                      className="text-[11px] font-bold text-gold-400 hover:text-gold-300 flex items-center gap-1"
                    >
                      <Terminal className="w-3.5 h-3.5" />
                      <span>Full Pyodide IDE in Portal &rarr;</span>
                    </Link>
                  </div>

                  {hasRunSnippet && (
                    <pre className="font-mono text-xs text-slate-200 bg-slate-950/90 p-3 rounded-xl border border-slate-800 whitespace-pre-wrap">
                      {activeSnippet.output}
                    </pre>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 2. EMBEDDED CODECADEMY-STYLE COURSE CATALOG                  */}
      {/* ============================================================ */}
      <section id="course-catalog" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full scroll-mt-24">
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
      <section id="pricing" className="bg-brand-950 text-white py-14 sm:py-16 scroll-mt-24">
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
            <div className="bg-gradient-to-b from-brand-900/90 to-slate-950 border-2 border-gold-500/80 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-black uppercase tracking-wider text-gold-400 bg-gold-500/10 border border-gold-500/30 px-3 py-1 rounded-full">
                    Track 1 &bull; Undergraduates
                  </span>
                  {!isExpired && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-red-600 text-white px-2 py-0.5 rounded-full">
                      30% Off
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-1">
                  <div className="w-12 h-12 rounded-2xl bg-gold-500/20 text-gold-400 flex items-center justify-center shrink-0">
                    <GraduationCap className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">University Students</h3>
                    <span className="text-xs text-brand-300 font-medium">UNIBEN &amp; Tertiary Undergraduates</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-brand-800">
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
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    Subsidized rate for university undergraduates across all faculties. Attach your student ID or admission letter to verify.
                  </p>
                </div>

                <ul className="space-y-2 mt-4 text-xs text-slate-300">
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

              <div className="pt-6">
                <Link
                  href="/register?category=uniben"
                  className="w-full bg-gold-500 hover:bg-gold-600 text-brand-950 font-black text-xs sm:text-sm text-center py-3.5 rounded-xl shadow-lg transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as University Student</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* TRACK 2: SCHOOL STUDENTS */}
            <div className="bg-gradient-to-b from-emerald-950/90 to-slate-950 border-2 border-emerald-500/80 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-400 bg-emerald-500/10 border border-emerald-500/30 px-3 py-1 rounded-full">
                    Track 2 &bull; Secondary Schools
                  </span>
                  <span className="text-[10px] font-black uppercase tracking-wider bg-emerald-700 text-white px-2 py-0.5 rounded-full">
                    Isheri Pipeline
                  </span>
                </div>

                <div className="flex items-center gap-3 mt-1">
                  <div className="w-12 h-12 rounded-2xl bg-emerald-500/20 text-emerald-400 flex items-center justify-center shrink-0">
                    <SchoolIcon className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">School Students</h3>
                    <span className="text-xs text-emerald-300 font-medium">Go-Tegs &amp; Area Partner Schools</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
                  <div className="flex items-baseline gap-2">
                    <span className="text-2xl font-black text-emerald-400">
                      Access Code Tuition
                    </span>
                    <span className="text-xs text-emerald-300 font-bold ml-1">/ 8 Weeks</span>
                  </div>
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    Special subsidized cohort for students of Go-Tegs International School and Isheri Pipeline partner schools (JSS 1 – SS 3).
                  </p>
                </div>

                <ul className="space-y-2 mt-4 text-xs text-slate-300">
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

              <div className="pt-6">
                <Link
                  href="/register?category=school"
                  className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm text-center py-3.5 rounded-xl shadow-lg transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as School Student</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>

            {/* TRACK 3: GENERAL PUBLIC */}
            <div className="bg-gradient-to-b from-slate-900/90 to-slate-950 border-2 border-slate-700 rounded-3xl p-6 shadow-xl flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="text-[11px] font-black uppercase tracking-wider text-slate-300 bg-slate-800 border border-slate-700 px-3 py-1 rounded-full">
                    Track 3 &bull; Open Enrollment
                  </span>
                  {!isExpired && (
                    <span className="text-[10px] font-black uppercase tracking-wider bg-brand-800 text-brand-200 px-2 py-0.5 rounded-full">
                      Promo Active
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-3 mt-1">
                  <div className="w-12 h-12 rounded-2xl bg-slate-800 text-slate-300 flex items-center justify-center shrink-0">
                    <User className="w-6 h-6" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black text-white leading-tight">General Public</h3>
                    <span className="text-xs text-slate-400 font-medium">Professionals &amp; Career Switchers</span>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-800">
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
                  <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                    Open to working professionals, graduates, and tech aspirants worldwide. No university or school affiliation required.
                  </p>
                </div>

                <ul className="space-y-2 mt-4 text-xs text-slate-300">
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

              <div className="pt-6">
                <Link
                  href="/register?category=general"
                  className="w-full bg-slate-700 hover:bg-slate-600 text-white font-bold text-xs sm:text-sm text-center py-3.5 rounded-xl transition flex items-center justify-center gap-2"
                >
                  <span>Enroll as General Student</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================ */}
      {/* 4. WHY PYTHON & PORTAL EXPERIENCE                            */}
      {/* ============================================================ */}
      <section id="why-python" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 scroll-mt-24">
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
      <section id="curriculum" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-2 scroll-mt-24">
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

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {curriculum.map((item, index) => (
            <div
              key={index}
              className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm hover:border-brand-500 transition flex flex-col justify-between"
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
      {/* 6. FAQ SECTION                                               */}
      {/* ============================================================ */}
      <section id="faq" className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 pb-10 scroll-mt-24 w-full">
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
