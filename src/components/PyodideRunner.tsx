'use client';

import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import {
  Play,
  Send,
  RotateCcw,
  Loader2,
  CheckCircle2,
  AlertCircle,
  Terminal,
  MessageSquare,
  Save,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import PythonCodeEditor from './PythonCodeEditor';

declare global {
  interface Window {
    loadPyodide?: (config?: { indexURL?: string }) => Promise<any>;
    __miratymzPyodide?: any;
  }
}

interface PyodideRunnerProps {
  lessonId: number;
  lessonTitle: string;
  weekNumber: number;
  trackingId: string;
  studentName: string;
  initialCode: string;
  starterCode: string;
  initialStatus: string;
  initialOutput?: string | null;
  initialError?: string | null;
  instructorFeedback?: string | null;
  onSubmissionSuccess?: () => void;
}

export default function PyodideRunner({
  lessonId,
  lessonTitle,
  weekNumber,
  trackingId,
  studentName,
  initialCode,
  starterCode,
  initialStatus,
  initialOutput,
  initialError,
  instructorFeedback,
  onSubmissionSuccess,
}: PyodideRunnerProps) {
  const [code, setCode] = useState(initialCode || starterCode || '');
  const [output, setOutput] = useState(initialOutput || '');
  const [errorOut, setErrorOut] = useState(initialError || '');
  const [pyodideReady, setPyodideReady] = useState(false);
  const [loadingPyodide, setLoadingPyodide] = useState(true);
  const [running, setRunning] = useState(false);
  const [saveState, setSaveState] = useState<'idle' | 'saving' | 'saved'>('idle');
  const [submitting, setSubmitting] = useState(false);
  const [status, setStatus] = useState(initialStatus || 'Not Started');
  const [submitMsg, setSubmitMsg] = useState('');
  const [isFullscreen, setIsFullscreen] = useState(false);

  const lastSavedRef = useRef(initialCode || starterCode || '');

  // Sync when switching lessons
  useEffect(() => {
    const nextCode = initialCode || starterCode || '';
    setCode(nextCode);
    lastSavedRef.current = nextCode;
    setOutput(initialOutput || '');
    setErrorOut(initialError || '');
    setStatus(initialStatus || 'Not Started');
    setSubmitMsg('');
    setSaveState('idle');
  }, [lessonId, initialCode, starterCode, initialOutput, initialError, initialStatus]);

  // Load Pyodide once in browser
  useEffect(() => {
    let mounted = true;
    async function initPyodide() {
      if (window.__miratymzPyodide) {
        if (mounted) {
          setPyodideReady(true);
          setLoadingPyodide(false);
        }
        return;
      }

      try {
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
            script.onerror = () => reject(new Error('Could not load Pyodide runtime'));
            document.head.appendChild(script);
          });
        }

        if (window.loadPyodide && !window.__miratymzPyodide) {
          window.__miratymzPyodide = await window.loadPyodide({
            indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.4/full/',
          });
        }

        if (mounted) {
          setPyodideReady(true);
          setLoadingPyodide(false);
        }
      } catch (err) {
        console.error('Pyodide init error:', err);
        if (mounted) {
          setLoadingPyodide(false);
          setErrorOut('Could not load in-browser Python engine. Check your internet connection and refresh.');
        }
      }
    }
    initPyodide();
    return () => {
      mounted = false;
    };
  }, []);

  // Auto-save draft after 1.5s of inactivity
  useEffect(() => {
    if (code === lastSavedRef.current) return;
    setSaveState('saving');
    const timer = setTimeout(async () => {
      try {
        const res = await fetch(`/api/lms/portal/code/${lessonId}`, {
          method: 'PUT',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            tracking_id: trackingId,
            student_name: studentName,
            draft_code: code,
          }),
        });
        if (res.ok) {
          lastSavedRef.current = code;
          setSaveState('saved');
        } else {
          setSaveState('idle');
        }
      } catch {
        setSaveState('idle');
      }
    }, 1500);

    return () => clearTimeout(timer);
  }, [code, lessonId, trackingId, studentName]);

  const handleRunCode = async () => {
    if (!window.__miratymzPyodide) return;
    setRunning(true);
    setOutput('');
    setErrorOut('');
    setSubmitMsg('');

    try {
      const py = window.__miratymzPyodide;
      // Automatically load supported packages like numpy, pandas, scipy, etc. when imported
      try {
        await py.loadPackagesFromImports(code);
      } catch {
        // Ignore package pre-load warnings; exec will report any genuine ModuleNotFoundError
      }
      py.globals.set('__student_code__', code);
      const resultJson = await py.runPythonAsync(`
import sys, io, traceback, json
_stdout = io.StringIO()
_stderr = io.StringIO()
_old_out, _old_err = sys.stdout, sys.stderr
sys.stdout, sys.stderr = _stdout, _stderr
_err_msg = ""
try:
    exec(__student_code__, {})
except Exception:
    _err_msg = traceback.format_exc()
finally:
    sys.stdout, sys.stderr = _old_out, _old_err
json.dumps({"stdout": _stdout.getvalue(), "stderr": _stderr.getvalue() + _err_msg})
`);
      const parsed = JSON.parse(resultJson);
      setOutput(parsed.stdout || '');
      setErrorOut(parsed.stderr || '');
    } catch (err: any) {
      setErrorOut(err.message || 'Execution error');
    } finally {
      setRunning(false);
    }
  };

  const handleSubmitToInstructor = async () => {
    setSubmitting(true);
    setSubmitMsg('');
    try {
      const res = await fetch(`/api/lms/portal/code/${lessonId}/submit`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tracking_id: trackingId,
          student_name: studentName,
          code,
          execution_output: output,
          execution_error: errorOut,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || data.error || 'Submission failed');
      setStatus(data.status || 'Submitted');
      setSubmitMsg(data.message || 'Pushed to instructor for review!');
      lastSavedRef.current = code;
      setSaveState('saved');
      if (onSubmissionSuccess) onSubmissionSuccess();
    } catch (err: any) {
      setSubmitMsg(err.message || 'Failed to submit code.');
    } finally {
      setSubmitting(false);
    }
  };

  const runnerCard = (
    <div
      className={
        isFullscreen
          ? 'w-full max-w-6xl max-h-[94vh] bg-slate-950 text-slate-100 rounded-2xl border-2 border-emerald-500/60 overflow-y-auto shadow-2xl flex flex-col'
          : 'bg-slate-950 text-slate-100 rounded-2xl border border-slate-800 overflow-hidden shadow-xl'
      }
    >
      {/* Toolbar */}
      <div className="bg-slate-900 px-4 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Terminal className="w-4 h-4 text-emerald-400 shrink-0" />
          <span className="text-xs sm:text-sm font-extrabold text-white truncate">
            Week {weekNumber} Python Lab &bull; {lessonTitle}
          </span>
          <span
            className={`text-[10px] font-black px-2 py-0.5 rounded-full uppercase ${
              status === 'Passed'
                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                : status === 'Needs Revision'
                ? 'bg-red-500/20 text-red-300 border border-red-500/40'
                : status === 'Submitted' || status === 'Reviewed'
                ? 'bg-blue-500/20 text-blue-300 border border-blue-500/40'
                : 'bg-slate-800 text-slate-300'
            }`}
          >
            {status}
          </span>
        </div>

        <div className="flex items-center gap-2">
          <span className="text-[11px] text-slate-400 flex items-center gap-1">
            <Save className="w-3 h-3" />
            {saveState === 'saving' ? 'Auto-saving...' : saveState === 'saved' ? 'Draft saved' : 'Ready'}
          </span>
          <button
            type="button"
            onClick={() => setCode(starterCode || '')}
            className="text-xs font-bold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg transition inline-flex items-center gap-1"
            title="Reset to starter code"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">Reset</span>
          </button>
          <button
            type="button"
            onClick={() => setIsFullscreen((f) => !f)}
            className="text-xs font-bold text-gold-400 hover:text-gold-300 bg-slate-800 hover:bg-slate-700 px-2.5 py-1.5 rounded-lg transition inline-flex items-center gap-1"
            title={isFullscreen ? 'Exit Fullscreen' : 'Expand IDE Fullscreen'}
          >
            {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span className="hidden sm:inline">{isFullscreen ? 'Exit Fullscreen' : 'Expand'}</span>
          </button>
        </div>
      </div>

      {/* Code Editor (VS Code / PyCharm-style Syntax Highlighting) */}
      <div className="p-3 sm:p-4">
        <PythonCodeEditor
          value={code}
          onChange={setCode}
          rows={isFullscreen ? 18 : 11}
          placeholder="# Write your Python code here..."
          ariaLabel="Student Portal Python Code Editor"
        />

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2.5 mt-3">
          <button
            type="button"
            onClick={handleRunCode}
            disabled={!pyodideReady || running}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs sm:text-sm px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 disabled:opacity-50"
          >
            {loadingPyodide ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Loading Python Engine...</span>
              </>
            ) : running ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Running...</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4" />
                <span>Run Python</span>
              </>
            )}
          </button>

          <button
            type="button"
            onClick={handleSubmitToInstructor}
            disabled={submitting}
            className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-4 py-2.5 rounded-xl transition flex items-center gap-1.5 disabled:opacity-50"
          >
            {submitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Pushing...</span>
              </>
            ) : (
              <>
                <Send className="w-4 h-4" />
                <span>Push / Submit Code to Instructor</span>
              </>
            )}
          </button>
        </div>

        {submitMsg && (
          <div className="mt-3 p-2.5 rounded-xl bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs font-semibold flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{submitMsg}</span>
          </div>
        )}
      </div>

      {/* Console Output */}
      <div className="bg-black/60 border-t border-slate-800 p-3 sm:p-4 space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Console Output
          </span>
          <span className="text-[10px] text-slate-500">
            Supported modules: <code className="text-emerald-400">random, math, datetime, json, statistics, numpy</code>
          </span>
        </div>
        {output ? (
          <pre className="font-mono text-xs text-slate-100 whitespace-pre-wrap break-words bg-slate-900/70 p-3 rounded-xl border border-slate-800">
            {output}
          </pre>
        ) : !errorOut ? (
          <div className="text-xs text-slate-500 italic">
            Click &quot;Run Python&quot; to execute your code safely in the browser.
          </div>
        ) : null}

        {errorOut && (
          <pre className="font-mono text-xs text-red-300 whitespace-pre-wrap break-words bg-red-950/40 p-3 rounded-xl border border-red-800/60 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
            <span>{errorOut}</span>
          </pre>
        )}
      </div>

      {/* Instructor Feedback Box */}
      {instructorFeedback && (
        <div className="bg-brand-950 border-t border-brand-800 p-4 space-y-1">
          <div className="text-xs font-black text-gold-400 flex items-center gap-1.5">
            <MessageSquare className="w-4 h-4" />
            <span>Instructor Feedback ({status})</span>
          </div>
          <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">{instructorFeedback}</p>
        </div>
      )}
    </div>
  );

  if (isFullscreen && typeof document !== 'undefined') {
    return (
      <>
        <div className="bg-slate-950/50 border border-dashed border-emerald-500/40 rounded-2xl p-8 text-center text-xs font-bold text-emerald-400">
          Python Lab expanded in fullscreen mode...
        </div>
        {createPortal(
          <div className="fixed inset-0 z-[9999] bg-slate-950/90 backdrop-blur-sm p-2 sm:p-6 flex items-center justify-center">
            {runnerCard}
          </div>,
          document.body
        )}
      </>
    );
  }

  return runnerCard;
}
