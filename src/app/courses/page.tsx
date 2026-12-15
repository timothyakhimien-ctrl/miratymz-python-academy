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
import { PageHeader } from '@/components/ui/PageHeader';
import { SurfaceCard } from '@/components/ui/SurfaceCard';
import { LoadingState, EmptyState, InlineAlert } from '@/components/ui/StateFeedback';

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
      <PageHeader
        variant="marketing"
        eyebrow="Learning Tracks & Course Catalog"
        title="Structured Paths to Real Software Competence"
        subtitle="Explore our flagship 8-week Python Mastery track open for enrollment now, and join priority waitlists for upcoming web, full-stack, and data science programmes."
      />

      {/* Filter Toolbar */}
      <section className="ui-container pt-8">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: 'all', label: `All Courses (${courses.length})` },
            { id: 'available', label: `Available Now (${courses.filter((c) => c.is_available).length})` },
            { id: 'upcoming', label: `Coming Soon (${courses.filter((c) => !c.is_available).length})` },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id as any)}
              className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold transition border ${
                filter === tab.id
                  ? 'bg-brand-800 text-white border-brand-800 shadow-xs'
                  : 'bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {/* Course Cards Grid */}
      <section className="ui-container py-6 sm:py-8">
        {loading ? (
          <LoadingState label="Loading Course Catalog..." className="py-16" />
        ) : filteredCourses.length === 0 ? (
          <EmptyState
            icon={<BookOpen className="w-5 h-5" />}
            title="No courses match this filter"
            description="Try switching back to All Courses to view every available and upcoming track."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {filteredCourses.map((course) => (
              <SurfaceCard
                key={course.id}
                variant="interactive"
                padding="lg"
                className={`flex flex-col justify-between ${
                  course.is_available ? 'border-brand-300 ring-1 ring-brand-500/15' : ''
                }`}
              >
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] font-semibold uppercase tracking-wider text-brand-700 bg-brand-50 border border-brand-200 px-2.5 py-0.5 rounded-md">
                      {course.category}
                    </span>

                    {course.is_available ? (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200 px-2.5 py-0.5 rounded-md">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>Available Now</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold bg-amber-50 text-amber-800 border border-amber-200 px-2.5 py-0.5 rounded-md">
                        <Lock className="w-3.5 h-3.5 text-amber-600" />
                        <span>Coming Soon</span>
                      </span>
                    )}
                  </div>

                  <div>
                    <h2 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                      {course.title}
                    </h2>
                    <p className="text-xs sm:text-sm font-medium text-brand-700 mt-1">
                      {course.subtitle}
                    </p>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {course.description}
                  </p>

                  <div className="flex flex-wrap items-center gap-2 pt-1 text-xs font-medium text-slate-600">
                    <span className="inline-flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-md">
                      <Clock className="w-3.5 h-3.5 text-slate-500" />
                      <span>{course.duration}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 bg-slate-100 px-2.5 py-1 rounded-md">
                      <Layers className="w-3.5 h-3.5 text-slate-500" />
                      <span>{course.level}</span>
                    </span>
                    {course.is_available && (
                      <span className="inline-flex items-center gap-1.5 bg-emerald-50 text-emerald-800 px-2.5 py-1 rounded-md border border-emerald-200">
                        <Code2 className="w-3.5 h-3.5" />
                        <span>{course.lesson_count || 8} Modules + Pyodide Lab</span>
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-5 mt-6 border-t border-slate-100 flex flex-col sm:flex-row gap-2.5">
                  {course.is_available ? (
                    <>
                      <Link
                        href="/register"
                        className="ui-btn-primary flex-1 justify-center"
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
              </SurfaceCard>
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
