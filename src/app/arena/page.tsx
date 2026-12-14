'use client';

import { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import {
  Swords,
  Bot,
  Play,
  RotateCcw,
  Timer,
  CheckCircle2,
  XCircle,
  Loader2,
  ShieldAlert,
  Share2,
  Check,
  Lock,
  Sparkles,
  Code2,
  Trophy,
  ArrowLeft,
} from 'lucide-react';
import PythonCodeEditor from '@/components/PythonCodeEditor';
import {
  ARENA_TASKS,
  computeArenaScore,
  type ArenaTask,
  type ArenaQualityBreakdown,
} from '@/lib/arenaTasks';

declare global {
  interface Window {
    loadPyodide?: (opts?: { indexURL?: string }) => Promise<any>;
  }
}

interface TestRunResult {
  label: string;
  hidden?: boolean;
  passed: boolean;
  expected: string;
  actual: string;
}

type ArenaMode = 'solo' | 'practice';

export default function CodingArenaPage() {
  const [selectedTask, setSelectedTask] = useState<ArenaTask>(ARENA_TASKS[0]);
  const [mode, setMode] = useState<ArenaMode>('solo');
  const [started, setStarted] = useState(false);
  const [code, setCode] = useState<string>(ARENA_TASKS[0].starterCode);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [tabSwitches, setTabSwitches] = useState(0);
  const [incomingTarget, setIncomingTarget] = useState<number | null>(null);

  const [pyReady, setPyReady] = useState(false);
  const [pyLoading, setPyLoading] = useState(false);
  const [running, setRunning] = useState(false);
  const [runError, setRunError] = useState('');
  const [results, setResults] = useState<TestRunResult[] | null>(null);
  const [score, setScore] = useState<ArenaQualityBreakdown | null>(null);
  const [copiedDuel, setCopiedDuel] = useState(false);

  const pyodideRef = useRef<any>(null);

  // Parse ?task=...&target=... from shared Duel links
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const taskId = params.get('task');
    const targetParam = Number(params.get('target'));
    if (taskId) {
      const found = ARENA_TASKS.find((t) => t.id === taskId);
      if (found) {
        setSelectedTask(found);
        setCode(found.starterCode);
      }
    }
    if (targetParam > 0 && targetParam <= 100) {
      setIncomingTarget(targetParam);
    }
  }, []);

  // Round timer + Simulated Bot progress (only in Solo timed mode)
  useEffect(() => {
    if (!started || mode !== 'solo' || score !== null) return;
    const interval = setInterval(() => {
      setElapsedSec((s) => {
        if (s + 1 >= selectedTask.timeLimitSec) {
          clearInterval(interval);
          return selectedTask.timeLimitSec;
        }
        return s + 1;
      });
    }, 1000);
    return () => clearInterval(interval);
  }, [started, mode, selectedTask.timeLimitSec, score]);

  // Transparent tab-switch / focus-loss awareness during timed Solo/Duel rounds
  useEffect(() => {
    if (!started || mode !== 'solo' || score !== null) return;
    const onVis = () => {
      if (document.visibilityState === 'hidden') {
        setTabSwitches((c) => c + 1);
      }
    };
    document.addEventListener('visibilitychange', onVis);
    return () => document.removeEventListener('visibilitychange', onVis);
  }, [started, mode, score]);

  const ensurePyodide = async () => {
    if (pyodideRef.current) return pyodideRef.current;
    setPyLoading(true);
    try {
      if (!window.loadPyodide) {
        await new Promise<void>((resolve, reject) => {
          const s = document.createElement('script');
          s.src = 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/pyodide.js';
          s.async = true;
          s.onload = () => resolve();
          s.onerror = () => reject(new Error('Could not load Python sandbox (Pyodide). Check your internet connection.'));
          document.head.appendChild(s);
        });
      }
      const instance = await window.loadPyodide!({
        indexURL: 'https://cdn.jsdelivr.net/pyodide/v0.26.2/full/',
      });
      pyodideRef.current = instance;
      setPyReady(true);
      return instance;
    } finally {
      setPyLoading(false);
    }
  };

  const handleSelectTask = (task: ArenaTask) => {
    setSelectedTask(task);
    setCode(task.starterCode);
    setElapsedSec(0);
    setTabSwitches(0);
    setResults(null);
    setScore(null);
    setRunError('');
    setStarted(false);
  };

  const handleStartRound = () => {
    setElapsedSec(0);
    setTabSwitches(0);
    setResults(null);
    setScore(null);
    setRunError('');
    setStarted(true);
    ensurePyodide().catch(() => {});
  };

  const handleEvaluate = async () => {
    setRunning(true);
    setRunError('');
    try {
      const py = await ensurePyodide();
      const t0 = performance.now();

      await py.runPythonAsync(code);

      const testResults: TestRunResult[] = [];
      for (const tc of selectedTask.testCases) {
        try {
          const raw = await py.runPythonAsync(`repr(${tc.call})`);
          const actual = String(raw);
          testResults.push({
            label: tc.label,
            hidden: tc.hidden,
            passed: actual === tc.expected,
            expected: tc.hidden ? 'Hidden' : tc.expected,
            actual: tc.hidden && actual !== tc.expected ? 'Mismatch' : actual,
          });
        } catch (err: any) {
          testResults.push({
            label: tc.label,
            hidden: tc.hidden,
            passed: false,
            expected: tc.hidden ? 'Hidden' : tc.expected,
            actual: err?.message ? String(err.message).split('\n').slice(-1)[0] : 'Runtime error',
          });
        }
      }

      const execMs = Math.round(performance.now() - t0);
      const passedCount = testResults.filter((r) => r.passed).length;
      setResults(testResults);
      setScore(computeArenaScore(passedCount, testResults.length, execMs, code));
    } catch (err: any) {
      setRunError(err?.message ? String(err.message).split('\n').slice(-3).join('\n') : 'Syntax or runtime error.');
    } finally {
      setRunning(false);
    }
  };

  const handleCopyDuelLink = async () => {
    if (typeof window === 'undefined') return;
    const url = new URL(window.location.href);
    url.searchParams.set('task', selectedTask.id);
    if (score) url.searchParams.set('target', String(score.totalPts));
    try {
      await navigator.clipboard.writeText(url.toString());
      setCopiedDuel(true);
      setTimeout(() => setCopiedDuel(false), 2500);
    } catch {}
  };

  const timeRemaining = Math.max(0, selectedTask.timeLimitSec - elapsedSec);
  const botProgress = Math.min(100, Math.round((elapsedSec / selectedTask.botTargetSeconds) * 100));
  const passedCount = results ? results.filter((r) => r.passed).length : 0;

  return (
    <div className="min-h-screen bg-slate-50 pb-16">
      {/* Arena Hero */}
      <section className="bg-slate-950 text-white border-b border-slate-800 py-10 sm:py-12 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-3 min-w-0">
            <Link
              href="/quiz"
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Python Quiz</span>
            </Link>
            <div className="inline-flex items-center gap-2 ml-3 bg-gold-500/15 border border-gold-400/40 text-gold-300 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
              <Swords className="w-3.5 h-3.5" />
              <span>Stage 6 &bull; Coding Arena</span>
            </div>
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
              Python <span className="text-emerald-400">Coding Arena</span>
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 max-w-2xl leading-relaxed">
              Solve real Python challenges directly in your browser against automated test cases. Scored fairly on <strong>Correctness (70%)</strong>, <strong>Efficiency (15%)</strong>, and <strong>Readability (15%)</strong> — never shortest-code-wins.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setMode('solo')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black border transition inline-flex items-center gap-1.5 ${
                mode === 'solo'
                  ? 'bg-emerald-600 border-emerald-400 text-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Bot className="w-4 h-4" />
              <span>Solo vs Bot [SIMULATED]</span>
            </button>
            <button
              type="button"
              onClick={() => setMode('practice')}
              className={`px-4 py-2.5 rounded-xl text-xs font-black border transition inline-flex items-center gap-1.5 ${
                mode === 'practice'
                  ? 'bg-brand-700 border-emerald-400 text-white shadow'
                  : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
              }`}
            >
              <Code2 className="w-4 h-4" />
              <span>Untimed Practice</span>
            </button>
          </div>
        </div>
      </section>

      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 space-y-6">
        {incomingTarget !== null && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 font-bold">
            <span className="inline-flex items-center gap-2">
              <Trophy className="w-4 h-4 text-amber-600 shrink-0" />
              Incoming Duel Challenge: Beat <strong>{incomingTarget} / 100</strong> on <strong>{selectedTask.title}</strong>!
            </span>
          </div>
        )}

        {/* Task Selector Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ARENA_TASKS.map((t) => {
            const active = t.id === selectedTask.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => handleSelectTask(t)}
                className={`text-left p-4 rounded-2xl border-2 transition ${
                  active
                    ? 'bg-white border-emerald-600 shadow-md ring-2 ring-emerald-500/20'
                    : 'bg-white border-slate-200 hover:border-brand-300'
                }`}
              >
                <div className="flex items-center justify-between gap-2 mb-1">
                  <span
                    className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                      t.difficulty === 'Beginner'
                        ? 'bg-emerald-50 text-emerald-700'
                        : t.difficulty === 'Intermediate'
                        ? 'bg-sky-50 text-sky-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {t.difficulty}
                  </span>
                  <span className="text-[11px] font-mono text-slate-500">{Math.round(t.timeLimitSec / 60)}m</span>
                </div>
                <div className="text-sm font-black text-slate-900">{t.title}</div>
                <p className="text-[11px] text-slate-500 mt-0.5 line-clamp-2">{t.summary}</p>
              </button>
            );
          })}
        </div>

        {/* Main Split Arena Workspace */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Prompt, Simulated Opponent Bar, Test Cases & Fair Rules */}
          <div className="lg:col-span-5 min-w-0 space-y-4">
            <div className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-black text-slate-900">{selectedTask.title}</h2>
                {mode === 'solo' && (
                  <span className="inline-flex items-center gap-1.5 font-mono text-xs font-black px-3 py-1 rounded-xl bg-slate-900 text-gold-400">
                    <Timer className="w-3.5 h-3.5" />
                    {Math.floor(timeRemaining / 60)}:{String(timeRemaining % 60).padStart(2, '0')}
                  </span>
                )}
              </div>

              <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{selectedTask.prompt}</p>

              {/* Clearly Labeled Simulated Bot Opponent Progress */}
              {mode === 'solo' && (
                <div className="bg-slate-950 text-white rounded-2xl p-3.5 space-y-2 border border-slate-800">
                  <div className="flex items-center justify-between gap-2 text-[11px]">
                    <span className="font-black text-sky-300 inline-flex items-center gap-1.5">
                      <Bot className="w-3.5 h-3.5" />
                      {selectedTask.botName}
                    </span>
                    <span className="font-mono text-slate-400">{botProgress}% est.</span>
                  </div>
                  <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-sky-400 transition-all duration-700"
                      style={{ width: `${botProgress}%` }}
                    />
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Simulated computer pace for solo practice — not a live human opponent.
                  </p>
                </div>
              )}

              {/* Test Cases List */}
              <div className="space-y-2">
                <div className="text-[11px] font-black uppercase tracking-wider text-slate-500">
                  Automated Test Cases ({selectedTask.testCases.length})
                </div>
                {selectedTask.testCases.map((tc, i) => {
                  const res = results?.[i];
                  return (
                    <div
                      key={tc.label}
                      className={`rounded-xl border p-3 text-xs flex items-center justify-between gap-2 ${
                        res
                          ? res.passed
                            ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                            : 'bg-red-50 border-red-200 text-red-950'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="font-bold inline-flex items-center gap-1.5">
                          {tc.hidden && <Lock className="w-3 h-3 text-slate-400 shrink-0" />}
                          <span className="truncate">{tc.label}</span>
                        </div>
                        {!tc.hidden && (
                          <div className="font-mono text-[11px] text-slate-500 truncate mt-0.5">
                            {tc.call} &rarr; {tc.expected}
                          </div>
                        )}
                      </div>
                      {res ? (
                        res.passed ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        ) : (
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                        )
                      ) : (
                        <span className="text-[10px] font-bold text-slate-400 shrink-0">Pending</span>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Transparent Anti-Cheat & Fairness Notice */}
              <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3.5 text-[11px] text-slate-600 space-y-1">
                <div className="font-black text-slate-800 flex items-center gap-1.5">
                  <ShieldAlert className="w-3.5 h-3.5 text-amber-600" />
                  Fair Play &amp; Browser Limitations
                </div>
                <p>
                  Tab switches detected this round: <strong>{tabSwitches}</strong>. Note that websites cannot detect external devices or second screens — focus on honest practice.
                </p>
              </div>
            </div>
          </div>

          {/* Right: Editor, Controls & Score Breakdown */}
          <div className="lg:col-span-7 min-w-0 space-y-4">
            <div className="bg-slate-900 border border-slate-800 rounded-3xl p-4 sm:p-5 shadow-xl space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  {selectedTask.id}.py &bull; {pyReady ? 'Python Ready' : pyLoading ? 'Loading Sandbox...' : 'In-Browser Python'}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setCode(selectedTask.starterCode)}
                    className="text-[11px] font-bold text-slate-300 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    Reset
                  </button>
                  <button
                    type="button"
                    onClick={handleCopyDuelLink}
                    className="text-[11px] font-bold text-gold-300 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg inline-flex items-center gap-1"
                  >
                    {copiedDuel ? <Check className="w-3 h-3 text-emerald-400" /> : <Share2 className="w-3 h-3" />}
                    {copiedDuel ? 'Duel Link Copied!' : 'Share Duel Link'}
                  </button>
                </div>
              </div>

              <PythonCodeEditor
                value={code}
                onChange={setCode}
                rows={12}
                ariaLabel="Coding Arena Python Editor"
              />

              <div className="flex flex-wrap items-center gap-3">
                {!started && mode === 'solo' ? (
                  <button
                    type="button"
                    onClick={handleStartRound}
                    className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition inline-flex items-center gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Start Timed Solo Challenge</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleEvaluate}
                    disabled={running || pyLoading}
                    className="bg-emerald-600 hover:bg-emerald-500 text-white font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition inline-flex items-center gap-2 disabled:opacity-50"
                  >
                    {running || pyLoading ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>{pyLoading ? 'Loading Python...' : 'Running Tests...'}</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Run Automated Tests &amp; Score</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {runError && (
                <pre className="bg-red-950/70 border border-red-500/40 text-red-200 rounded-2xl p-3.5 text-xs font-mono overflow-x-auto">
                  {runError}
                </pre>
              )}
            </div>

            {score && (
              <div className="bg-white border-2 border-emerald-500/50 rounded-3xl p-5 sm:p-6 shadow-md space-y-4 animate-in fade-in slide-in-from-bottom-2 duration-300">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-[10px] font-black uppercase tracking-widest text-emerald-700">
                      Fair Evaluation Complete
                    </span>
                    <h3 className="text-xl font-black text-slate-900">
                      Score: {score.totalPts} / 100 ({passedCount}/{selectedTask.testCases.length} tests passed)
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleCopyDuelLink}
                    className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-bold px-4 py-2 rounded-xl inline-flex items-center gap-1.5"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    Challenge a Friend
                  </button>
                </div>

                <div className="grid grid-cols-3 gap-3 text-center text-xs">
                  <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-3">
                    <div className="text-slate-500 font-bold">Correctness</div>
                    <div className="text-lg font-black text-emerald-700">{score.correctnessPts}/70</div>
                  </div>
                  <div className="bg-sky-50 border border-sky-200 rounded-2xl p-3">
                    <div className="text-slate-500 font-bold">Efficiency</div>
                    <div className="text-lg font-black text-sky-700">{score.efficiencyPts}/15</div>
                  </div>
                  <div className="bg-amber-50 border border-amber-200 rounded-2xl p-3">
                    <div className="text-slate-500 font-bold">Readability</div>
                    <div className="text-lg font-black text-amber-700">{score.readabilityPts}/15</div>
                  </div>
                </div>

                {score.notes.length > 0 && (
                  <ul className="text-xs text-slate-600 list-disc pl-5 space-y-1">
                    {score.notes.map((n) => (
                      <li key={n}>{n}</li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
