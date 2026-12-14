'use client';

import { useState, useEffect } from 'react';
import { Loader2, Trash2, CheckCircle2, Code2, Send } from 'lucide-react';

interface AdminStudentProjectsSectionProps {
  token: string;
  onAuthExpired: () => void;
  showToast: (msg: string) => void;
}

export default function AdminStudentProjectsSection({
  token,
  onAuthExpired,
  showToast,
}: AdminStudentProjectsSectionProps) {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [feedbackMap, setFeedbackMap] = useState<Record<number, string>>({});
  const [busyId, setBusyId] = useState<number | null>(null);

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/lms/admin/projects', {
        headers: { Authorization: `Bearer ${token}` },
        cache: 'no-store',
      });
      if (res.status === 401) {
        onAuthExpired();
        return;
      }
      const data = await res.json();
      if (res.ok && Array.isArray(data.projects)) {
        setProjects(data.projects);
        const map: Record<number, string> = {};
        for (const p of data.projects) {
          map[p.id] = p.instructor_feedback || '';
        }
        setFeedbackMap(map);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, [token]);

  const handleReview = async (projectId: number, status: 'Passed' | 'Reviewed' | 'Needs Revision') => {
    setBusyId(projectId);
    try {
      const res = await fetch('/api/lms/admin/projects/review', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          project_id: projectId,
          status,
          instructor_feedback: feedbackMap[projectId] || '',
        }),
      });
      const data = await res.json();
      if (res.ok && data.project) {
        setProjects((prev) => prev.map((p) => (p.id === projectId ? data.project : p)));
        showToast(`Project marked ${status}!`);
      }
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (projectId: number) => {
    if (typeof window !== 'undefined' && !window.confirm('Safely delete this student project?')) {
      return;
    }
    setBusyId(projectId);
    try {
      const res = await fetch(`/api/lms/admin/projects/${projectId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        setProjects((prev) => prev.filter((p) => p.id !== projectId));
        showToast('Student project deleted.');
      }
    } finally {
      setBusyId(null);
    }
  };

  if (loading) {
    return (
      <div className="py-12 flex items-center justify-center gap-2 text-xs text-slate-500">
        <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
        Loading independent student projects...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <Code2 className="w-4 h-4 text-emerald-700" />
            Independent Student Projects ({projects.length})
          </h3>
          <p className="text-xs text-slate-500">
            Personal practice projects saved in students&apos; Coding Workspace (separate from weekly assignments).
          </p>
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="bg-slate-50 border border-dashed border-slate-300 rounded-2xl p-8 text-center text-xs text-slate-500">
          No independent student projects submitted yet.
        </div>
      ) : (
        <div className="space-y-4">
          {projects.map((p) => (
            <div key={p.id} className="bg-white border border-slate-200 rounded-2xl p-5 shadow-sm space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <div className="text-sm font-black text-slate-900">{p.title}</div>
                  <div className="text-[11px] text-slate-500">
                    {p.student_name} (<span className="font-mono">{p.tracking_id}</span>) &bull; Updated{' '}
                    {new Date(p.updated_at).toLocaleString()}
                  </div>
                  {p.description && <p className="text-xs text-slate-600 mt-1">{p.description}</p>}
                </div>
                <span className="text-[10px] font-black uppercase px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800">
                  {p.status}
                </span>
              </div>

              <pre className="bg-slate-950 text-emerald-300 font-mono text-xs p-3.5 rounded-xl overflow-x-auto max-h-56">
                <code>{p.code}</code>
              </pre>

              <div className="space-y-2 pt-1">
                <textarea
                  rows={2}
                  value={feedbackMap[p.id] || ''}
                  onChange={(e) => setFeedbackMap((prev) => ({ ...prev, [p.id]: e.target.value }))}
                  placeholder="Write instructor feedback for this project..."
                  className="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleReview(p.id, 'Passed')}
                      className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      Mark Passed
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleReview(p.id, 'Reviewed')}
                      className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                    >
                      <Send className="w-3.5 h-3.5" />
                      Send Feedback
                    </button>
                    <button
                      type="button"
                      disabled={busyId === p.id}
                      onClick={() => handleReview(p.id, 'Needs Revision')}
                      className="bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold px-3 py-1.5 rounded-lg"
                    >
                      Needs Revision
                    </button>
                  </div>
                  <button
                    type="button"
                    disabled={busyId === p.id}
                    onClick={() => handleDelete(p.id)}
                    className="text-xs font-bold text-red-600 hover:text-red-800 px-2.5 py-1.5 rounded-lg hover:bg-red-50 inline-flex items-center gap-1"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
