'use client';

import { useState, useEffect } from 'react';
import {
  FolderPlus,
  Save,
  Send,
  Trash2,
  Loader2,
  MessageSquare,
  Clock,
  CheckCircle2,
  Code2,
} from 'lucide-react';
import PythonCodeEditor from './PythonCodeEditor';

interface StudentProject {
  id: number;
  title: string;
  description: string;
  code: string;
  status: string;
  instructor_feedback: string | null;
  created_at: string;
  updated_at: string;
  submitted_at: string | null;
  reviewed_at: string | null;
}

const DEFAULT_STARTER = `# Independent Python Project
# Practice anything here — no weekly deadline!

def greet(name):
    return f"Welcome to my project, {name}!"

print(greet("MiraTymz"))
`;

export default function StudentProjectWorkspace() {
  const [projects, setProjects] = useState<StudentProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [code, setCode] = useState(DEFAULT_STARTER);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState('');
  const [errorMsg, setErrorMsg] = useState('');

  const loadProjects = async () => {
    setLoading(true);
    try {
      const res = await fetch(`/api/lms/portal/projects?_t=${Date.now()}`, {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.projects)) {
        setProjects(data.projects);
        if (data.projects.length > 0 && selectedId === null) {
          const first = data.projects[0];
          setSelectedId(first.id);
          setTitle(first.title);
          setDescription(first.description || '');
          setCode(first.code || '');
        }
      }
    } catch {
      setErrorMsg('Could not load your projects.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const activeProject = projects.find((p) => p.id === selectedId) || null;

  const handleSelectProject = (p: StudentProject) => {
    setSelectedId(p.id);
    setTitle(p.title);
    setDescription(p.description || '');
    setCode(p.code || '');
    setNotice('');
    setErrorMsg('');
  };

  const handleNewProject = () => {
    setSelectedId(null);
    setTitle('My New Python Project');
    setDescription('');
    setCode(DEFAULT_STARTER);
    setNotice('');
    setErrorMsg('');
  };

  const handleSave = async (submitForReview: boolean) => {
    if (!title.trim()) {
      setErrorMsg('Please give your project a title.');
      return;
    }
    setSaving(true);
    setNotice('');
    setErrorMsg('');
    try {
      const res = await fetch('/api/lms/portal/projects', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: selectedId || undefined,
          title: title.trim(),
          description: description.trim(),
          code,
          submit: submitForReview,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not save project.');
      const saved: StudentProject = data.project;
      setProjects((prev) => {
        const idx = prev.findIndex((p) => p.id === saved.id);
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = saved;
          return next;
        }
        return [saved, ...prev];
      });
      setSelectedId(saved.id);
      setNotice(data.message || 'Project saved!');
    } catch (err: any) {
      setErrorMsg(err.message || 'Save failed.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    if (typeof window !== 'undefined' && !window.confirm('Delete this personal project permanently?')) {
      return;
    }
    setSaving(true);
    setNotice('');
    setErrorMsg('');
    try {
      const res = await fetch(`/api/lms/portal/projects/${id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not delete project.');
      const remaining = projects.filter((p) => p.id !== id);
      setProjects(remaining);
      if (remaining.length > 0) {
        handleSelectProject(remaining[0]);
      } else {
        handleNewProject();
      }
      setNotice('Project deleted.');
    } catch (err: any) {
      setErrorMsg(err.message || 'Delete failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 border-b-4 border-b-slate-300/80 rounded-3xl p-5 sm:p-6 shadow-md flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
            Independent Practice &bull; No Weekly Deadlines
          </span>
          <h2 className="text-xl sm:text-2xl font-black text-slate-900 mt-0.5">
            Personal Coding Workspace
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Build personal Python projects, experiment freely, save drafts, and submit for instructor feedback separately from weekly assignments.
          </p>
        </div>
        <button
          type="button"
          onClick={handleNewProject}
          className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-black px-4 py-2.5 rounded-xl shadow inline-flex items-center gap-1.5"
        >
          <FolderPlus className="w-4 h-4 text-gold-400" />
          New Project
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Saved Projects List */}
        <div className="lg:col-span-4 min-w-0 bg-white border border-slate-200 rounded-3xl p-4 shadow-sm space-y-3">
          <div className="text-[11px] font-black uppercase tracking-wider text-slate-500 px-1">
            My Projects ({projects.length})
          </div>
          {loading ? (
            <div className="py-8 flex items-center justify-center gap-2 text-xs text-slate-500">
              <Loader2 className="w-4 h-4 animate-spin" />
              Loading workspace...
            </div>
          ) : projects.length === 0 ? (
            <div className="p-4 rounded-2xl bg-slate-50 border border-dashed border-slate-300 text-xs text-slate-500 text-center">
              No saved projects yet. Write your code on the right and click <strong>Save Draft</strong>!
            </div>
          ) : (
            <div className="space-y-2 max-h-[420px] overflow-y-auto pr-1">
              {projects.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => handleSelectProject(p)}
                  className={`w-full text-left p-3.5 rounded-2xl border transition space-y-1 ${
                    selectedId === p.id
                      ? 'bg-emerald-50 border-emerald-500 shadow-sm'
                      : 'bg-slate-50 border-slate-200 hover:border-brand-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-black text-slate-900 truncate">{p.title}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-white border border-slate-200 text-slate-700 shrink-0">
                      {p.status}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-500 flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {new Date(p.updated_at).toLocaleDateString()}
                  </div>
                </button>
              ))}
            </div>
          )}

          <div className="p-3 rounded-2xl bg-slate-50 border border-slate-200 text-[10px] text-slate-500 leading-relaxed">
            <strong>Privacy Note:</strong> Live coding observation is strictly session-based when your instructor enables a teaching session — there is no undisclosed background monitoring.
          </div>
        </div>

        {/* Project Editor */}
        <div className="lg:col-span-8 min-w-0 bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
          {notice && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              {notice}
            </div>
          )}
          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700">
              {errorMsg}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Project Title *</label>
              <input
                type="text"
                maxLength={80}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g. Budget Tracker CLI"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-700 mb-1">Short Description</label>
              <input
                type="text"
                maxLength={400}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="What does this project do?"
                className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[11px] font-bold text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <Code2 className="w-3.5 h-3.5 text-emerald-600" />
                Python Code Editor
              </span>
              {activeProject && <span className="font-mono text-slate-400">Status: {activeProject.status}</span>}
            </div>
            <PythonCodeEditor
              value={code}
              onChange={setCode}
              rows={13}
              ariaLabel="Independent Student Project Code Editor"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(false)}
                className="bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                Save Draft
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={() => handleSave(true)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-black px-4 py-2.5 rounded-xl inline-flex items-center gap-1.5 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                Submit for Instructor Review
              </button>
            </div>
            {selectedId !== null && (
              <button
                type="button"
                disabled={saving}
                onClick={() => handleDelete(selectedId)}
                className="text-xs font-bold text-red-600 hover:text-red-800 px-3 py-2 rounded-xl hover:bg-red-50 inline-flex items-center gap-1"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Delete Project
              </button>
            )}
          </div>

          {activeProject?.instructor_feedback && (
            <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 space-y-1">
              <div className="text-[11px] font-black uppercase tracking-wider text-emerald-800 flex items-center gap-1.5">
                <MessageSquare className="w-3.5 h-3.5" />
                Instructor Feedback
              </div>
              <p className="text-xs sm:text-sm text-emerald-950 leading-relaxed">
                {activeProject.instructor_feedback}
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
