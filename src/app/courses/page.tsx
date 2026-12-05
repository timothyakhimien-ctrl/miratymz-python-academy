'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  BookOpen,
  CheckCircle2,
  Clock,
  ArrowRight,
  Sparkles,
  Layers,
  Code2,
  Lock,
  Bell,
  X,
  Loader2,
  GraduationCap,
} from 'lucide-react';

interface CourseItem {
  id: number;
  slug: string;
  title: string;
  subtitle: string;
  description: string;
  category: string;
  level: string;
  duration: string;
  is_available: boolean;
  badge_text: string;
  lesson_count?: number;
}

export default function CoursesCatalogPage() {
  const [courses, setCourses] = useState<CourseItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'available' | 'upcoming'>('all');

  // Waitlist Modal State
  const [waitlistCourse, setWaitlistCourse] = useState<CourseItem | null>(null);
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [waitlistMsg, setWaitlistMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    async function loadCourses() {
      try {
        const res = await fetch('/api/lms/courses', { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.courses)) {
          setCourses(data.courses);
        }
      } catch (err) {
        console.error('Failed to load courses:', err);
      } finally {
        setLoading(false);
      }
    }
    loadCourses();
  }, []);

  const filteredCourses = courses.filter((c) => {
    if (filter === 'available') return c.is_available;
    if (filter === 'upcoming') return !c.is_available;
    return true;
  });

  const handleJoinWaitlist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!waitlistCourse) return;
    setSubmitting(true);
    setWaitlistMsg(null);

    try {
      const res = await fetch('/api/lms/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          course_id: waitlistCourse.id,
          full_name: fullName.trim(),
          email: email.trim(),
          phone: phone.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.detail || data.error || 'Could not join waitlist.');
      }
      setWaitlistMsg({ type: 'success', text: data.message });
      setFullName('');
      setEmail('');
      setPhone('');
    } catch (err: any) {
      setWaitlistMsg({ type: 'error', text: err.message || 'Failed to submit waitlist request.' });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Hero Banner */}
      <section className="bg-gradient-to-br from-brand-950 via-brand-900 to-slate-900 text-white py-12 sm:py-16 border-b border-brand-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
          <div className="inline-flex items-center gap-2 bg-brand-800/80 border border-brand-600/50 px-3.5 py-1.5 rounded-full text-xs font-bold text-gold-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>MIRATYMZ LEARNING TRACKS &amp; COURSE CATALOG</span>
          </div>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Structured Paths to Real Software Competence
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Explore our flagship 8-week Python Mastery track open for enrollment now, and join priority waitlists for upcoming web, full-stack, and data science programmes.
          </p>

          {/* Filter Pills */}
          <div className="flex flex-wrap items-center justify-center gap-2 pt-3">
            {[
              { id: 'all', label: `All Courses (${courses.length})` },
              { id: 'available', label: `Available Now (${courses.filter((c) => c.is_available).length})` },
              { id: 'upcoming', label: `Coming Soon (${courses.filter((c) => !c.is_available).length})` },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setFilter(tab.id as any)}
                className={`px-4 py-2 rounded-xl text-xs sm:text-sm font-extrabold transition ${
                  filter === tab.id
                    ? 'bg-gold-500 text-brand-950 shadow-lg'
                    : 'bg-white/10 hover:bg-white/15 text-slate-200 border border-white/15'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Course Cards Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-12">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-3">
            <Loader2 className="w-8 h-8 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading Course Catalog...</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filteredCourses.map((course) => (
              <div
                key={course.id}
                className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between transition shadow-sm border-2 ${
                  course.is_available
                    ? 'bg-white border-emerald-500 shadow-emerald-950/5'
                    : 'bg-white/80 border-slate-200'
                }`}
              >
                <div className="space-y-4">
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
                    <h2 className="text-xl sm:text-2xl font-black text-slate-900 leading-snug">
                      {course.title}
                    </h2>
                    <p className="text-xs sm:text-sm font-semibold text-brand-700 mt-1">
                      {course.subtitle}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {course.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-2 text-xs font-bold text-slate-600">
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
                        <span>{course.lesson_count || 8} Weekly Modules + Pyodide Lab</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-6 mt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-3">
                  {course.is_available ? (
                    <>
                      <Link
                        href="/register"
                        className="flex-1 bg-brand-800 hover:bg-brand-900 text-white font-black text-sm py-3.5 px-5 rounded-xl shadow transition flex items-center justify-center gap-2"
                      >
                        <span>Enroll Now</span>
                        <ArrowRight className="w-4 h-4" />
                      </Link>
                      <Link
                        href="/portal"
                        className="bg-emerald-50 hover:bg-emerald-100 border border-emerald-300 text-emerald-900 font-bold text-xs sm:text-sm py-3.5 px-4 rounded-xl transition flex items-center justify-center gap-1.5"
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
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white font-extrabold text-sm py-3.5 px-5 rounded-xl shadow transition flex items-center justify-center gap-2"
                    >
                      <Bell className="w-4 h-4 text-gold-400" />
                      <span>Join Priority Waitlist</span>
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Waitlist Modal */}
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
                <h3 className="text-lg font-black text-slate-900 mt-1.5">
                  {waitlistCourse.title}
                </h3>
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
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
                <input
                  type="email"
                  required
                  placeholder="e.g. name@gmail.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">WhatsApp Number (Optional)</label>
                <input
                  type="tel"
                  placeholder="e.g. 08123456789"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-600"
                />
              </div>
              <button
                type="submit"
                disabled={submitting}
                className="w-full bg-brand-800 hover:bg-brand-900 text-white font-extrabold text-sm py-3 rounded-xl shadow transition flex items-center justify-center gap-2 disabled:opacity-50"
              >
                {submitting ? (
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
