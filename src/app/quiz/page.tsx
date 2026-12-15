'use client';

import { useState, useEffect, useRef, useCallback, useMemo, Fragment } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  ArrowRight,
  ArrowLeft,
  RotateCcw,
  Share2,
  Check,
  Code2,
  Loader2,
  Lock,
  Timer,
  Award,
  Volume2,
  VolumeX,
  Zap,
  Clock,
  Play,
  Flame,
  Music,
  Shuffle,
  Layers,
  Calendar,
  Image as ImageIcon,
  BookOpen,
  ChevronDown,
  ChevronUp,
  Swords,
  Target,
  Maximize2,
  Minimize2,
  Keyboard,
  UserCheck,
} from 'lucide-react';
import { getBrowserSupabase } from '@/lib/supabase';
import {
  computeRankProgress,
  loadActiveBonusBadge,
  type TemporaryBonusBadge,
} from '@/lib/gamification';
import BonusDiceChallenge from '@/components/BonusDiceChallenge';
import ChristmasSnow, { isChristmasPeriod } from '@/components/ChristmasSnow';
import ConfettiCelebration from '@/components/ConfettiCelebration';
import QuizScoreCardModal from '@/components/QuizScoreCardModal';

interface QuizQuestion {
  id: number;
  stage?: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  points: number;
  topic: string;
}

interface StageMeta {
  stage: number;
  title: string;
  subtitle: string;
  level: string;
  badgeColor: string;
}

interface LeaderboardEntry {
  id: string;
  player_name: string;
  score: number;
  total_points: number;
  percent: number;
  correct_count: number;
  total_questions: number;
}

const DEFAULT_STAGES: StageMeta[] = [
  {
    stage: 1,
    title: 'Stage 1: Foundations & Core Syntax',
    subtitle: 'Variables, Data Types, Operators, Strings & Conditionals',
    level: 'Beginner',
    badgeColor: 'emerald',
  },
  {
    stage: 2,
    title: 'Stage 2: Loops, Functions & Collections',
    subtitle: 'Loops, Lists, Tuples, Sets, Dictionaries & Functions',
    level: 'Intermediate',
    badgeColor: 'sky',
  },
  {
    stage: 3,
    title: 'Stage 3: OOP, Files & Error Handling',
    subtitle: 'Classes, Inheritance, Try/Except, File I/O & Functional Tools',
    level: 'Upper-Intermediate',
    badgeColor: 'amber',
  },
  {
    stage: 4,
    title: 'Stage 4: Advanced Python & Mastery',
    subtitle: 'Generators, Decorators, Memory, Complexity & APIs',
    level: 'Pro / Mastery',
    badgeColor: 'rose',
  },
];

const SECONDS_PER_QUESTION = 30;
const DAILY_QUESTION_COUNT = 5;
const WEEKLY_QUESTION_COUNT = 10;

function seededShuffle<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let a = seed >>> 0 || 1;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function generateRandomSeed(): number {
  return Math.floor(100000 + Math.random() * 899999);
}

function getDateSeed(dateKey: string): number {
  let hash = 2166136261;
  for (let i = 0; i < dateKey.length; i++) {
    hash ^= dateKey.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash) || 202612;
}

function getCurrentWeekKey(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const days = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const week = Math.ceil((days + start.getDay() + 1) / 7);
  return `${now.getFullYear()}-W${String(week).padStart(2, '0')}`;
}

function getCurriculumAdviceForTopic(topic: string): { week: string; tip: string } {
  const t = topic.toLowerCase();
  if (t.includes('operator') || t.includes('string') || t.includes('variable') || t.includes('type') || t.includes('bool') || t.includes('syntax')) {
    return {
      week: 'Week 1: Python Fundamentals & Operators',
      tip: 'Practice operator precedence (**, //, %) and string slicing step-by-step.',
    };
  }
  if (t.includes('loop') || t.includes('control') || t.includes('flow') || t.includes('condition')) {
    return {
      week: 'Week 2: Control Flow & Loops',
      tip: 'Trace loop iterations on paper and review break, continue, and range() boundaries.',
    };
  }
  if (t.includes('function') || t.includes('scope') || t.includes('list') || t.includes('dict') || t.includes('tuple') || t.includes('set') || t.includes('comprehension')) {
    return {
      week: 'Week 3–4: Functions & Data Structures',
      tip: 'Distinguish mutable lists/dicts from immutable tuples and practice return vs print.',
    };
  }
  if (t.includes('oop') || t.includes('file') || t.includes('exception') || t.includes('dunder') || t.includes('inherit')) {
    return {
      week: 'Week 5–6: Files, Exceptions & OOP',
      tip: 'Review class vs instance attributes, self, super(), and try/except/finally blocks.',
    };
  }
  return {
    week: 'Week 7–8: APIs, Generators & Mastery',
    tip: 'Focus on memory references, closures, generators (yield), and REST API patterns.',
  };
}

function renderQuizTextWithCode(text: string) {
  if (!text) return null;

  if (text.includes('\n')) {
    const lines = text.split('\n');
    const firstLine = lines[0];
    const rest = lines.slice(1).join('\n');
    const cleanedRest = rest.replace(/^```python\s*\n?/i, '').replace(/```\s*$/, '');
    const firstLooksLikeProse = firstLine.endsWith('?') || firstLine.endsWith(':');
    if (firstLooksLikeProse && cleanedRest.trim()) {
      return (
        <div className="space-y-3">
          <div>{renderInlineCode(firstLine)}</div>
          <pre className="font-mono text-xs sm:text-sm bg-slate-950 text-emerald-300 border border-slate-800 rounded-2xl p-4 overflow-x-auto leading-relaxed shadow-inner">
            <code>{cleanedRest}</code>
          </pre>
        </div>
      );
    }
    return (
      <pre className="font-mono text-xs sm:text-sm bg-slate-950 text-emerald-300 border border-slate-800 rounded-2xl p-4 overflow-x-auto leading-relaxed shadow-inner">
        <code>{text.replace(/^```python\s*\n?/i, '').replace(/```\s*$/, '')}</code>
      </pre>
    );
  }

  return renderInlineCode(text);
}

function renderInlineCode(text: string) {
  const pattern =
    /(`[^`]+`|\b(?:print|len|range|type|int|str|float|list|dict|set|tuple|input|def|return|import)\s*\([^)]*\)|\b[a-zA-Z_]\w*\s*(?:\*\*|\/\/|==|!=|<=|>=|=|\+=)\s*[^\s,?]+|\[[^\]]+\]|\b(?:def|elif|None|True|False)\b)/g;
  const parts = text.split(pattern);

  return (
    <>
      {parts.map((part, idx) => {
        if (!part) return null;
        const isCode =
          (part.startsWith('`') && part.endsWith('`')) ||
          /^(print|len|range|type|int|str|float|list|dict|set|tuple|input|def|return|import)\s*\(/.test(part) ||
          /\*\*|\/\/|==|!=|<=|>=|\+=/.test(part) ||
          (/^\[.*\]$/.test(part) && part.length > 2) ||
          /^(def|elif|None|True|False)$/.test(part);

        if (isCode) {
          return (
            <code
              key={idx}
              className="font-mono text-[0.9em] bg-slate-900 text-emerald-300 px-2 py-0.5 rounded-lg mx-0.5 border border-slate-700/80 inline-block align-baseline"
            >
              {part.replace(/^`|`$/g, '')}
            </code>
          );
        }
        return <Fragment key={idx}>{part}</Fragment>;
      })}
    </>
  );
}

export default function PythonQuizPage() {
  const [allQuestions, setAllQuestions] = useState<QuizQuestion[]>([]);
  const [stages, setStages] = useState<StageMeta[]>(DEFAULT_STAGES);
  const [questionsPerRound, setQuestionsPerRound] = useState<number>(20);
  const [quizMode, setQuizMode] = useState<'stage' | 'daily' | 'weekly' | 'blitz'>('stage');
  const [blitzType, setBlitzType] = useState<'output' | 'traps'>('output');
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [quizSeed, setQuizSeed] = useState<number>(202601);
  const [playerName, setPlayerName] = useState<string>('');
  const [authUser, setAuthUser] = useState<{ id: string; name: string; email: string } | null>(null);
  const [isQuizFullscreen, setIsQuizFullscreen] = useState(false);
  const [showPreviewGate, setShowPreviewGate] = useState(false);
  const PREVIEW_LIMIT = 3;

  // Challenge-a-Friend incoming target
  const [incomingChallenge, setIncomingChallenge] = useState<{ name: string; target: number } | null>(null);

  // XP, Ranks, Milestones & Official Badges
  const [practiceXp, setPracticeXp] = useState<number>(0);
  const [bestAccuracy, setBestAccuracy] = useState<number>(0);
  const [roundsCompleted, setRoundsCompleted] = useState<number>(0);
  const [activeBonusBadge, setActiveBonusBadge] = useState<TemporaryBonusBadge | null>(null);
  const [milestoneToast, setMilestoneToast] = useState<string>('');
  const [officialBadges, setOfficialBadges] = useState<string[]>([]);

  const showMilestone = useCallback((msg: string) => {
    setMilestoneToast(msg);
    setTimeout(() => {
      setMilestoneToast((curr) => (curr === msg ? '' : curr));
    }, 4200);
  }, []);

  const rankProgress = useMemo(
    () => computeRankProgress({ xp: practiceXp, bestAccuracy, roundsCompleted }),
    [practiceXp, bestAccuracy, roundsCompleted]
  );

  const [loading, setLoading] = useState(true);
  const [quizStarted, setQuizStarted] = useState(false);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timedOutIds, setTimedOutIds] = useState<Record<number, boolean>>({});
  const [questionTimers, setQuestionTimers] = useState<Record<number, number>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [streak, setStreak] = useState(0);

  // Daily & Weekly Leaderboards
  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const weekKey = useMemo(() => getCurrentWeekKey(), []);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [weeklyLeaderboard, setWeeklyLeaderboard] = useState<LeaderboardEntry[]>([]);
  const [weeklyTitle, setWeeklyTitle] = useState('Weekly Python Mastery Cup');
  const [dailyAlreadyPlayed, setDailyAlreadyPlayed] = useState(false);
  const [weeklyAlreadyPlayed, setWeeklyAlreadyPlayed] = useState(false);

  const [showScoreCardModal, setShowScoreCardModal] = useState(false);
  const [showAnswerAnalysis, setShowAnswerAnalysis] = useState(false);

  const [snowBurst, setSnowBurst] = useState<{ x: number; y: number; id: number } | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [copiedScore, setCopiedScore] = useState(false);

  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const beatRafRef = useRef<number>(0);
  const quizRootRef = useRef<HTMLDivElement | null>(null);
  const sfxCacheRef = useRef<Record<string, HTMLAudioElement>>({});

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'daily' || modeParam === 'weekly' || modeParam === 'blitz') {
      setQuizMode(modeParam);
    }
    const stageParam = Number(params.get('stage'));
    const seedParam = Number(params.get('seed'));
    const initStage = stageParam >= 1 && stageParam <= 4 ? stageParam : 1;
    const initSeed = seedParam > 0 ? seedParam : generateRandomSeed();
    setSelectedStage(initStage);
    setQuizSeed(initSeed);

    const challenger = params.get('challenger');
    const target = Number(params.get('target'));
    if (challenger && target > 0) {
      setIncomingChallenge({ name: challenger.slice(0, 28), target: Math.min(100, target) });
    }

    const savedName = localStorage.getItem('miratymz_quiz_player') || '';
    if (savedName) setPlayerName(savedName);
    setDailyAlreadyPlayed(Boolean(localStorage.getItem(`miratymz_daily_done_${todayKey}`)));
    setWeeklyAlreadyPlayed(Boolean(localStorage.getItem(`miratymz_weekly_done_${weekKey}`)));
    setPracticeXp(Number(localStorage.getItem('miratymz_quiz_xp') || '0'));
    setBestAccuracy(Number(localStorage.getItem('miratymz_quiz_best_acc') || '0'));
    setRoundsCompleted(Number(localStorage.getItem('miratymz_quiz_rounds') || '0'));
    setActiveBonusBadge(loadActiveBonusBadge());
    try {
      const b = JSON.parse(localStorage.getItem('miratymz_quiz_badges') || '[]');
      if (Array.isArray(b)) setOfficialBadges(b);
    } catch {}
  }, [todayKey, weekKey]);

  // Sync Supabase General Account identity so signed-in users don't re-enter their name
  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    let active = true;
    const applyUser = (u: any) => {
      if (!active) return;
      if (u) {
        const displayName = String(
          u.user_metadata?.display_name ||
            u.user_metadata?.full_name ||
            u.email?.split('@')[0] ||
            'Python Challenger'
        );
        setAuthUser({ id: u.id, name: displayName, email: u.email || '' });
        setPlayerName((prev) => prev.trim() || displayName);
        setShowPreviewGate(false);
      } else {
        setAuthUser(null);
      }
    };
    supabase.auth.getSession().then(({ data }) => applyUser(data.session?.user || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, s) => applyUser(s?.user || null));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (typeof window === 'undefined' || loading) return;
    const url = new URL(window.location.href);
    if (quizMode === 'daily' || quizMode === 'weekly' || quizMode === 'blitz') {
      url.searchParams.set('mode', quizMode);
      url.searchParams.delete('stage');
      url.searchParams.delete('seed');
    } else {
      url.searchParams.delete('mode');
      url.searchParams.set('stage', String(selectedStage));
      url.searchParams.set('seed', String(quizSeed));
    }
    window.history.replaceState({}, '', url.toString());
  }, [quizMode, selectedStage, quizSeed, loading]);

  const trackGrowthEvent = useCallback((event: string, extra?: Record<string, any>) => {
    fetch('/api/growth/track', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event, ...extra }),
    }).catch(() => {});
  }, []);

  const playEffectFile = useCallback(
    (src: string, volume = 0.65) => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        let base = sfxCacheRef.current[src];
        if (!base) {
          base = new Audio(src);
          base.preload = 'auto';
          sfxCacheRef.current[src] = base;
        }
        // Clone cached element when already playing so rapid clicks never block or drop
        const sfx = base.paused ? base : (base.cloneNode(true) as HTMLAudioElement);
        sfx.currentTime = 0;
        sfx.volume = volume;
        sfx.play().catch(() => {});
      } catch {}
    },
    [soundEnabled]
  );

  // Preload quiz sound effects once on mount so first click plays instantaneously
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const sfxPaths = [
      '/audio/sfx-correct.mp3',
      '/audio/sfx-wrong.mp3',
      '/audio/sfx-win.mp3',
      '/audio/sfx-lowscore.mp3',
    ];
    for (const p of sfxPaths) {
      if (!sfxCacheRef.current[p]) {
        const a = new Audio(p);
        a.preload = 'auto';
        sfxCacheRef.current[p] = a;
      }
    }
  }, []);

  const stopVoiceover = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {}
    }
  }, []);

  const stopBackgroundMusic = useCallback(() => {
    if (beatRafRef.current) {
      cancelAnimationFrame(beatRafRef.current);
      beatRafRef.current = 0;
    }
    if (bgAudioRef.current) {
      bgAudioRef.current.pause();
    }
    setMusicPlaying(false);
    if (quizRootRef.current) {
      quizRootRef.current.style.setProperty('--beat-scale', '1');
    }
  }, []);

  const startBeatAnalyzer = useCallback(() => {
    if (typeof window === 'undefined' || !bgAudioRef.current) return;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return;

      if (!audioCtxRef.current) {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }

      if (!sourceConnectedRef.current) {
        const source = ctx.createMediaElementSource(bgAudioRef.current);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 64;
        source.connect(analyser);
        analyser.connect(ctx.destination);
        analyserRef.current = analyser;
        sourceConnectedRef.current = true;
      }

      const analyser = analyserRef.current;
      if (!analyser) return;
      const data = new Uint8Array(analyser.frequencyBinCount);

      const tickBeat = () => {
        if (!bgAudioRef.current || bgAudioRef.current.paused) {
          if (quizRootRef.current) {
            quizRootRef.current.style.setProperty('--beat-scale', '1');
          }
          return;
        }
        analyser.getByteFrequencyData(data);
        const bass = (data[0] + data[1] + data[2] + data[3]) / (4 * 255);
        if (quizRootRef.current) {
          quizRootRef.current.style.setProperty('--beat-scale', (1 + bass * 0.1).toFixed(3));
        }
        beatRafRef.current = requestAnimationFrame(tickBeat);
      };

      if (beatRafRef.current) cancelAnimationFrame(beatRafRef.current);
      beatRafRef.current = requestAnimationFrame(tickBeat);
    } catch {}
  }, []);

  const tryPlayBackgroundMusic = useCallback(async () => {
    if (!soundEnabled || quizCompleted || typeof window === 'undefined') return;
    if (!bgAudioRef.current) {
      const audio = new Audio('/audio/quiz-bg.mp3');
      audio.loop = true;
      audio.volume = 0.35;
      audio.preload = 'auto';
      bgAudioRef.current = audio;
    }

    try {
      await bgAudioRef.current.play();
      setMusicPlaying(true);
      setAutoplayBlocked(false);
      startBeatAnalyzer();
    } catch {
      setAutoplayBlocked(true);
      setMusicPlaying(false);
    }
  }, [soundEnabled, quizCompleted, startBeatAnalyzer]);

  useEffect(() => {
    if (!soundEnabled || quizCompleted) {
      stopBackgroundMusic();
      return;
    }

    tryPlayBackgroundMusic();

    const unlockOnGesture = () => {
      if (soundEnabled && !quizCompleted) {
        tryPlayBackgroundMusic();
      }
    };

    window.addEventListener('pointerdown', unlockOnGesture, { once: true });
    window.addEventListener('keydown', unlockOnGesture, { once: true });

    return () => {
      window.removeEventListener('pointerdown', unlockOnGesture);
      window.removeEventListener('keydown', unlockOnGesture);
    };
  }, [soundEnabled, quizCompleted, tryPlayBackgroundMusic, stopBackgroundMusic]);

  useEffect(() => {
    return () => {
      stopBackgroundMusic();
      stopVoiceover();
    };
  }, [stopBackgroundMusic, stopVoiceover]);

  const speakCongratsVoiceover = useCallback(
    (pct: number, answeredAny: boolean) => {
      if (!soundEnabled || typeof window === 'undefined' || !('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        let message =
          'Great job stepping up to the MiraTymz Python Challenge! Every expert started at step one. Keep practicing and join our 8-week mastery cohort!';
        if (answeredAny && pct >= 75) {
          message =
            'Congratulations! Outstanding performance on the MiraTymz Python Challenge! You have sharp coding instincts. Keep building!';
        } else if (answeredAny && pct >= 50) {
          message =
            'Well done! You passed the MiraTymz Python Challenge! Every line of code brings you closer to Python mastery!';
        }
        const utterance = new SpeechSynthesisUtterance(message);
        utterance.rate = 1.02;
        utterance.pitch = 1.05;
        utterance.volume = 0.9;
        setTimeout(() => {
          try {
            window.speechSynthesis.speak(utterance);
          } catch {}
        }, pct >= 50 ? 1100 : 350);
      } catch {}
    },
    [soundEnabled]
  );

  useEffect(() => {
    async function loadQuizAndLeaderboards() {
      try {
        const [qRes, dRes, wRes] = await Promise.all([
          fetch('/api/lms/quiz', { cache: 'no-store' }),
          fetch('/api/growth/daily', { cache: 'no-store' }),
          fetch('/api/growth/weekly', { cache: 'no-store' }),
        ]);
        const data = await qRes.json();
        if (qRes.ok && Array.isArray(data.questions)) {
          setAllQuestions(data.questions);
        }
        if (qRes.ok && Array.isArray(data.stages) && data.stages.length > 0) {
          setStages(data.stages);
        }
        if (qRes.ok && data.questions_per_round) {
          setQuestionsPerRound(Number(data.questions_per_round) || 20);
        }
        const dData = await dRes.json();
        if (dRes.ok && Array.isArray(dData.leaderboard)) {
          setDailyLeaderboard(dData.leaderboard);
        }
        const wData = await wRes.json();
        if (wRes.ok && Array.isArray(wData.leaderboard)) {
          setWeeklyLeaderboard(wData.leaderboard);
        }
        if (wRes.ok && wData.weekly_config?.title) {
          setWeeklyTitle(wData.weekly_config.title);
        }
      } catch (err) {
        console.error('Failed to load quiz:', err);
      } finally {
        setLoading(false);
      }
    }
    loadQuizAndLeaderboards();
  }, []);

  const stagePool = useMemo(() => {
    return allQuestions.filter((q) => (q.stage || 1) === selectedStage);
  }, [allQuestions, selectedStage]);

  const questions = useMemo(() => {
    if (allQuestions.length === 0) return [];
    if (quizMode === 'daily') {
      const dailyShuffled = seededShuffle(allQuestions, getDateSeed(todayKey));
      return dailyShuffled.slice(0, Math.min(DAILY_QUESTION_COUNT, dailyShuffled.length));
    }
    if (quizMode === 'weekly') {
      const weeklyShuffled = seededShuffle(allQuestions, getDateSeed(weekKey));
      return weeklyShuffled.slice(0, Math.min(WEEKLY_QUESTION_COUNT, weeklyShuffled.length));
    }
    if (quizMode === 'blitz') {
      const pool = allQuestions.filter((q) =>
        blitzType === 'output'
          ? q.question.toLowerCase().includes('output') || q.question.includes('print(')
          : q.topic.toLowerCase().includes('trap') ||
            q.topic.toLowerCase().includes('exception') ||
            q.topic.toLowerCase().includes('memory') ||
            q.topic.toLowerCase().includes('debug') ||
            q.question.toLowerCase().includes('error')
      );
      const source = pool.length >= 10 ? pool : allQuestions;
      return seededShuffle(source, quizSeed + 77).slice(0, Math.min(10, source.length));
    }
    if (stagePool.length === 0) return [];
    const shuffled = seededShuffle(stagePool, quizSeed + selectedStage * 97);
    return shuffled.slice(0, Math.min(questionsPerRound, shuffled.length));
  }, [quizMode, blitzType, allQuestions, todayKey, weekKey, stagePool, quizSeed, selectedStage, questionsPerRound]);

  const activeStageMeta = stages.find((s) => s.stage === selectedStage) || stages[0];

  const currentQuestion = questions[currentIdx] || null;
  const isCurrentAnswered = currentQuestion ? answers[currentQuestion.id] !== undefined : false;
  const isCurrentTimedOut = currentQuestion ? Boolean(timedOutIds[currentQuestion.id]) : false;
  const isCurrentDone = isCurrentAnswered || isCurrentTimedOut;
  const timeLeft = currentQuestion
    ? isCurrentDone
      ? 0
      : questionTimers[currentQuestion.id] ?? SECONDS_PER_QUESTION
    : SECONDS_PER_QUESTION;

  const isUrgent = !isCurrentDone && timeLeft <= 5 && timeLeft > 0;

  useEffect(() => {
    if (loading || !quizStarted || quizCompleted || !currentQuestion || isCurrentDone) return;

    const qId = currentQuestion.id;
    const timer = setInterval(() => {
      setQuestionTimers((prev) => {
        const currentRemaining = prev[qId] ?? SECONDS_PER_QUESTION;
        if (currentRemaining <= 1) {
          setTimedOutIds((old) => ({ ...old, [qId]: true }));
          setStreak(0);
          playEffectFile('/audio/quiz-wrong.wav', 0.55);
          return { ...prev, [qId]: 0 };
        }
        const nextRemaining = currentRemaining - 1;
        if (nextRemaining === 5) {
          playEffectFile('/audio/quiz-tick.mp3', 0.55);
        }
        return { ...prev, [qId]: nextRemaining };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, quizStarted, quizCompleted, currentQuestion?.id, isCurrentDone, playEffectFile]);

  const totalPossiblePoints = questions.reduce((sum, q) => sum + (q.points || 10), 0);
  const earnedPoints = questions.reduce((sum, q) => {
    const picked = answers[q.id];
    if (picked !== undefined && picked === q.correct_index) {
      return sum + (q.points || 10);
    }
    return sum;
  }, 0);
  const correctCount = questions.filter((q) => answers[q.id] === q.correct_index).length;
  const answeredCount = Object.keys(answers).length;
  const scorePercent = totalPossiblePoints > 0 ? Math.round((earnedPoints / totalPossiblePoints) * 100) : 0;

  const missedTopicCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const q of questions) {
      const picked = answers[q.id];
      if (picked !== q.correct_index) {
        counts[q.topic] = (counts[q.topic] || 0) + 1;
      }
    }
    return Object.entries(counts).sort((a, b) => b[1] - a[1]);
  }, [questions, answers]);

  const getRankBadge = () => {
    if (scorePercent >= 90) {
      return {
        title: 'Python Legend',
        headline: 'Outstanding Mastery!',
        color: 'text-gold-400',
        msg: 'Incredible instincts! You crushed almost every challenge on the board.',
      };
    }
    if (scorePercent >= 70) {
      return {
        title: 'Python Scholar',
        headline: 'Impressive Logic!',
        color: 'text-emerald-400',
        msg: 'Strong coding foundation! You are ready to build real automation and APIs.',
      };
    }
    if (scorePercent >= 50) {
      return {
        title: 'Rising Coder',
        headline: 'Solid Pass!',
        color: 'text-sky-400',
        msg: 'Nice effort! You passed the average mark — guided video lessons will sharpen your speed even further.',
      };
    }
    return {
      title: 'Brave Challenger',
      headline: 'Great First Step!',
      color: 'text-amber-300',
      msg: 'You showed up and tested yourself—every top engineer started right here! Our beginner-friendly 8-week roadmap will guide you step by step.',
    };
  };

  const handleBackToLobby = useCallback(() => {
    setIsQuizFullscreen(false);
    setShowPreviewGate(false);
    setQuizStarted(false);
    setQuizCompleted(false);
    setCurrentIdx(0);
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setStreak(0);
    stopBackgroundMusic();
    if (typeof document !== 'undefined') {
      document.body.style.overflow = '';
    }
  }, [stopBackgroundMusic]);

  const startSession = (mode: 'stage' | 'daily' | 'weekly' | 'blitz', customBlitz?: 'output' | 'traps') => {
    if (!authUser && mode !== 'stage') {
      setIsQuizFullscreen(false);
      setShowPreviewGate(true);
      return;
    }
    if (typeof window !== 'undefined' && playerName.trim()) {
      localStorage.setItem('miratymz_quiz_player', playerName.trim());
    }
    if (customBlitz) setBlitzType(customBlitz);
    setQuizMode(mode);
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setCurrentIdx(0);
    setStreak(0);
    setQuizCompleted(false);
    setShowPreviewGate(false);
    setShowAnswerAnalysis(false);
    setQuizStarted(true);
    tryPlayBackgroundMusic();
    trackGrowthEvent('quiz_start', { mode, stage: selectedStage });
  };

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    if (answers[questionId] !== undefined || timedOutIds[questionId]) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    const q = questions.find((item) => item.id === questionId);
    if (q && optionIndex === q.correct_index) {
      const nextStreak = streak + 1;
      setStreak(nextStreak);
      if (nextStreak === 3) showMilestone('🔥 3-Answer Streak! Keep going!');
      else if (nextStreak === 5) showMilestone('⚡ 5-Answer Unstoppable Streak!');
      else if (nextStreak === 10) showMilestone('🏆 10-Answer Perfection Streak!');
      playEffectFile('/audio/quiz-correct.mp3', 0.65);
    } else {
      setStreak(0);
      playEffectFile('/audio/quiz-wrong.wav', 0.55);
    }
  };

  const handleFinishQuiz = async () => {
    stopBackgroundMusic();
    setIsQuizFullscreen(false);
    setQuizCompleted(true);
    if (scorePercent >= 50) {
      playEffectFile('/audio/quiz-win.mp3', 0.75);
    } else {
      playEffectFile('/audio/quiz-encourage.mp3', 0.7);
    }
    speakCongratsVoiceover(scorePercent, answeredCount > 0);
    if (typeof window !== 'undefined') {
      setSnowBurst({ x: window.innerWidth / 2, y: 180, id: Date.now() });
      localStorage.setItem('miratymz_journey_quiz_done', JSON.stringify({ scorePercent, at: Date.now() }));

      // Award Practice XP (capped cleanly per run), update Rank stats & Official Competition Badges
      const prevRankId = rankProgress.current.id;
      const nextXp = practiceXp + Math.min(earnedPoints, 300);
      const nextBestAcc = Math.max(bestAccuracy, scorePercent);
      const nextRounds = roundsCompleted + 1;
      setPracticeXp(nextXp);
      setBestAccuracy(nextBestAcc);
      setRoundsCompleted(nextRounds);
      localStorage.setItem('miratymz_quiz_xp', String(nextXp));
      localStorage.setItem('miratymz_quiz_best_acc', String(nextBestAcc));
      localStorage.setItem('miratymz_quiz_rounds', String(nextRounds));

      const nextRank = computeRankProgress({
        xp: nextXp,
        bestAccuracy: nextBestAcc,
        roundsCompleted: nextRounds,
      }).current;
      if (nextRank.id !== prevRankId) {
        showMilestone(`🏆 Rank Up! You reached ${nextRank.title}!`);
      }

      const nextBadges = new Set(officialBadges);
      if (quizMode === 'daily' && !dailyAlreadyPlayed && scorePercent >= 60) {
        nextBadges.add(`Daily Finisher (${todayKey})`);
      }
      if (quizMode === 'weekly' && !weeklyAlreadyPlayed && scorePercent >= 60) {
        nextBadges.add(`Weekly Competitor (${weekKey})`);
      }
      if (incomingChallenge && scorePercent > incomingChallenge.target) {
        nextBadges.add(`Beat ${incomingChallenge.name}`);
      }
      const badgeArr = Array.from(nextBadges).slice(-6);
      setOfficialBadges(badgeArr);
      localStorage.setItem('miratymz_quiz_badges', JSON.stringify(badgeArr));
    }

    const refCode = typeof window !== 'undefined' ? localStorage.getItem('miratymz_ref') : null;
    trackGrowthEvent('quiz_complete', {
      mode: quizMode,
      stage: selectedStage,
      missed_topics: missedTopicCounts.map(([t]) => t),
      ref_code: refCode,
    });

    if (quizMode === 'daily' && !dailyAlreadyPlayed && typeof window !== 'undefined') {
      localStorage.setItem(`miratymz_daily_done_${todayKey}`, '1');
      setDailyAlreadyPlayed(true);
      try {
        const res = await fetch('/api/growth/daily', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            player_name: playerName.trim() || authUser?.name || 'Python Challenger',
            user_id: authUser?.id,
            submitted_answers: questions.map((q) => ({ id: q.id, picked: answers[q.id] ?? -1 })),
          }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.leaderboard)) {
          setDailyLeaderboard(data.leaderboard);
        }
      } catch {}
    }

    if (quizMode === 'weekly' && !weeklyAlreadyPlayed && typeof window !== 'undefined') {
      localStorage.setItem(`miratymz_weekly_done_${weekKey}`, '1');
      setWeeklyAlreadyPlayed(true);
      try {
        const res = await fetch('/api/growth/weekly', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            player_name: playerName.trim() || authUser?.name || 'Python Challenger',
            user_id: authUser?.id,
            submitted_answers: questions.map((q) => ({ id: q.id, picked: answers[q.id] ?? -1 })),
          }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.leaderboard)) {
          setWeeklyLeaderboard(data.leaderboard);
        }
      } catch {}
    }
  };

  const handleResetQuiz = () => {
    stopVoiceover();
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setCurrentIdx(0);
    setStreak(0);
    setQuizCompleted(false);
    setShowAnswerAnalysis(false);
    setQuizStarted(true);
    setCopiedScore(false);
    if (bgAudioRef.current) {
      bgAudioRef.current.currentTime = 0;
    }
    tryPlayBackgroundMusic();
  };

  const handleTakeAnotherQuiz = (targetStage?: number) => {
    stopVoiceover();
    setQuizMode('stage');
    if (targetStage !== undefined) {
      setSelectedStage(targetStage);
    }
    setQuizSeed(generateRandomSeed());
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setCurrentIdx(0);
    setStreak(0);
    setQuizCompleted(false);
    setShowAnswerAnalysis(false);
    setQuizStarted(true);
    setCopiedScore(false);
    if (bgAudioRef.current) {
      bgAudioRef.current.currentTime = 0;
    }
    tryPlayBackgroundMusic();
    trackGrowthEvent('quiz_start', { mode: 'stage', stage: targetStage || selectedStage });
  };

  const handleToggleSound = () => {
    setSoundEnabled((prev) => {
      if (prev) {
        stopBackgroundMusic();
        stopVoiceover();
      }
      return !prev;
    });
  };

  const getShareableQuizUrl = (includeMyScore = false) => {
    const base =
      quizMode === 'daily'
        ? `https://miratymz-python-academy.vercel.app/quiz?mode=daily`
        : quizMode === 'weekly'
        ? `https://miratymz-python-academy.vercel.app/quiz?mode=weekly`
        : `https://miratymz-python-academy.vercel.app/quiz?stage=${selectedStage}&seed=${quizSeed}`;
    const url = new URL(base);
    if (typeof window !== 'undefined') {
      const ownCode = localStorage.getItem('miratymz_own_ambassador_code');
      if (ownCode) url.searchParams.set('ref', ownCode);
    }
    if (includeMyScore) {
      url.searchParams.set('challenger', playerName.trim() || 'A Friend');
      url.searchParams.set('target', String(scorePercent));
    }
    return url.toString();
  };

  // Keyboard shortcuts: N = Next, P = Previous, 1-4 = Select Option, F = Fullscreen, Esc = Exit Fullscreen
  useEffect(() => {
    if (!quizStarted || quizCompleted || showPreviewGate) return;
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      const key = e.key.toLowerCase();
      if (key === 'n') {
        e.preventDefault();
        if (!authUser && quizMode === 'stage' && currentIdx >= PREVIEW_LIMIT - 1) {
          setIsQuizFullscreen(false);
          setShowPreviewGate(true);
          return;
        }
        if (currentIdx < questions.length - 1) {
          setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
        }
      } else if (key === 'p') {
        e.preventDefault();
        setCurrentIdx((i) => Math.max(0, i - 1));
      } else if (key === 'f') {
        e.preventDefault();
        setIsQuizFullscreen((f) => !f);
      } else if (key === 'escape' && isQuizFullscreen) {
        e.preventDefault();
        setIsQuizFullscreen(false);
      } else if (['1', '2', '3', '4'].includes(key) && currentQuestion && !isCurrentDone) {
        const idx = Number(key) - 1;
        if (idx < currentQuestion.options.length) {
          e.preventDefault();
          handleSelectOption(currentQuestion.id, idx);
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    quizStarted,
    quizCompleted,
    showPreviewGate,
    authUser,
    quizMode,
    currentIdx,
    questions.length,
    isQuizFullscreen,
    currentQuestion,
    isCurrentDone,
  ]);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    if (isQuizFullscreen && quizStarted && !quizCompleted && !showPreviewGate) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [isQuizFullscreen, quizStarted, quizCompleted, showPreviewGate]);

  const handleShareChallenge = async () => {
    const url = getShareableQuizUrl(false);
    const label =
      quizMode === 'daily'
        ? "Today's Daily Python Challenge"
        : quizMode === 'weekly'
        ? weeklyTitle
        : `Stage ${selectedStage} (${questions.length} questions)`;
    const text = `Think you know Python? Take ${label} on MiraTymz Academy and try to beat my score:\n${url}`;
    trackGrowthEvent('quiz_share');
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: `MiraTymz Python Challenge`, text, url });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(url);
    setCopiedChallenge(true);
    setTimeout(() => setCopiedChallenge(false), 2500);
  };

  const handleShareScore = async () => {
    const rank = getRankBadge();
    const url = getShareableQuizUrl(true);
    const stageText =
      quizMode === 'daily'
        ? `Daily Challenge (${todayKey})`
        : quizMode === 'weekly'
        ? weeklyTitle
        : `Stage ${selectedStage}`;
    const formattedScore =
      `🏆 ${playerName.trim() || 'MiraTymz'} scored ${scorePercent}% (${earnedPoints}/${totalPossiblePoints} pts) — "${rank.title}" on ${stageText}!\n\n` +
      `Think you can beat this ${scorePercent}% score on the exact same questions?\n${url}`;

    trackGrowthEvent('quiz_share');
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'Beat My MiraTymz Python Score!', text: formattedScore, url });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(formattedScore);
    setCopiedScore(true);
    setTimeout(() => setCopiedScore(false), 3000);
  };

  const rank = getRankBadge();
  const beatScaleStyle = musicPlaying
    ? { transform: 'scale(var(--beat-scale, 1))' }
    : undefined;

  return (
    <div ref={quizRootRef} className="min-h-screen bg-slate-50 pb-20 relative overflow-x-hidden">
      {quizCompleted && <ConfettiCelebration />}
      {milestoneToast && (
        <div
          role="status"
          className="fixed top-20 right-4 z-[9996] max-w-xs bg-slate-950/95 text-white border border-gold-400/60 rounded-2xl px-4 py-3 shadow-2xl text-xs font-black flex items-center gap-2 animate-in fade-in slide-in-from-right-4 duration-300"
        >
          <Sparkles className="w-4 h-4 text-gold-400 shrink-0" />
          <span>{milestoneToast}</span>
        </div>
      )}

      <QuizScoreCardModal
        open={showScoreCardModal}
        onClose={() => setShowScoreCardModal(false)}
        playerName={playerName.trim() || 'Python Challenger'}
        stageLabel={
          quizMode === 'daily'
            ? `Daily Challenge • ${todayKey}`
            : quizMode === 'weekly'
            ? `${weeklyTitle} • ${weekKey}`
            : quizMode === 'blitz'
            ? `Topic Blitz • ${blitzType === 'output' ? 'Predict Output' : 'Debugging & Traps'}`
            : `Stage ${selectedStage} • ${activeStageMeta?.level || ''}`
        }
        rankTitle={rank.title}
        earnedPoints={earnedPoints}
        totalPoints={totalPossiblePoints}
        scorePercent={scorePercent}
        correctCount={correctCount}
        totalQuestions={questions.length}
        shareUrl={getShareableQuizUrl(true)}
        onShared={() => trackGrowthEvent('quiz_share')}
      />

      {/* Header Banner */}
      <section
        onClick={(e) => {
          if (isChristmasPeriod()) {
            setSnowBurst({ x: e.clientX, y: e.clientY, id: Date.now() });
          }
        }}
        className="relative overflow-hidden bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white py-8 sm:py-12 border-b border-slate-800 cursor-pointer"
      >
        {isChristmasPeriod() && <ChristmasSnow fireworks burstSignal={snowBurst} />}
        <div className="relative z-10 max-w-3xl mx-auto px-4 sm:px-6 text-center space-y-3">
          <div className="inline-flex items-center gap-2 bg-emerald-950/90 border border-emerald-500/40 px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5 text-gold-400" />
            <span>
              {quizMode === 'daily'
                ? `DAILY PYTHON CHALLENGE • ${todayKey}`
                : quizMode === 'weekly'
                ? `WEEKLY COMPETITION • ${weekKey}`
                : quizMode === 'blitz'
                ? `TOPIC BLITZ • ${blitzType === 'output' ? 'PREDICT OUTPUT' : 'DEBUGGING & TRAPS'}`
                : `MIRATYMZ TIMED PYTHON CHALLENGE • STAGE ${selectedStage}`}
            </span>
          </div>

          <div>
            <h1 className="animate-instinct-fan text-2xl sm:text-4xl font-black tracking-tight text-white drop-shadow">
              Test Your Python Instincts
            </h1>
          </div>

          {/* Incoming Challenge-a-Friend Banner */}
          {incomingChallenge && (
            <div className="inline-flex items-center gap-2 bg-amber-500/20 border border-gold-400/60 text-gold-300 px-4 py-1.5 rounded-full text-xs font-black">
              <Swords className="w-4 h-4 text-gold-400" />
              <span>
                Challenge from {incomingChallenge.name}: Beat {incomingChallenge.target}%!
              </span>
            </div>
          )}

          {/* Compact Scoreboard */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  style={beatScaleStyle}
                  className={`w-9 h-9 rounded-xl bg-gold-500 text-brand-950 flex items-center justify-center font-black shrink-0 shadow transition-transform duration-75 ${
                    musicPlaying ? 'animate-beat-dance' : ''
                  }`}
                >
                  <Trophy className="w-5 h-5" />
                </div>
                <div className="text-left">
                  <div className="text-[11px] text-slate-300 font-semibold">Live Points &bull; {practiceXp} XP</div>
                  <div className="text-sm font-black text-white">
                    {earnedPoints} / {totalPossiblePoints} pts
                  </div>
                </div>
              </div>

              {streak >= 2 && (
                <span className="inline-flex items-center gap-1 bg-amber-500/20 border border-amber-400/50 text-gold-300 text-xs font-black px-2.5 py-1 rounded-full animate-beat-dance">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>{streak}x Streak!</span>
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (autoplayBlocked && soundEnabled) {
                    tryPlayBackgroundMusic();
                  } else {
                    handleToggleSound();
                  }
                }}
                title={soundEnabled ? 'Mute quiz music & sound effects' : 'Enable quiz music & sound effects'}
                className={`text-xs font-bold px-2.5 py-2 rounded-xl transition inline-flex items-center gap-1.5 ${
                  autoplayBlocked && soundEnabled
                    ? 'bg-emerald-500 text-brand-950 animate-pulse font-black'
                    : 'bg-white/15 hover:bg-white/25 text-white'
                }`}
              >
                {soundEnabled ? (
                  <Volume2 className="w-3.5 h-3.5 text-emerald-300" />
                ) : (
                  <VolumeX className="w-3.5 h-3.5 text-slate-400" />
                )}
                <span className="hidden sm:inline">
                  {autoplayBlocked && soundEnabled ? 'Tap for Music' : soundEnabled ? 'Sound On' : 'Muted'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleShareChallenge}
                className="bg-white/15 hover:bg-white/20 text-white text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                {copiedChallenge ? (
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                ) : (
                  <Share2 className="w-3.5 h-3.5" />
                )}
                <span>{copiedChallenge ? 'Link Copied!' : 'Share Challenge'}</span>
              </button>
              {quizStarted && (
                <button
                  type="button"
                  onClick={() => handleTakeAnotherQuiz()}
                  className="bg-emerald-600/90 hover:bg-emerald-500 text-white text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                  title="Load a fresh set of 20 questions"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">New Quiz</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Quiz Arena */}
      <section className="relative z-30 max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading 4-Stage Python Arena...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-sm text-slate-500">
            No quiz questions available right now.
          </div>
        ) : showPreviewGate ? (
          /* 3-QUESTION PREVIEW GATE -> PROMPT GENERAL ACCOUNT SIGN IN */
          <div className="bg-white border-2 border-emerald-500/40 rounded-3xl p-6 sm:p-8 shadow-2xl text-center space-y-5 animate-in fade-in zoom-in-95 duration-300">
            <div className="w-14 h-14 rounded-2xl bg-brand-900 text-gold-400 flex items-center justify-center mx-auto shadow">
              <Lock className="w-7 h-7" />
            </div>
            <div className="space-y-2 max-w-md mx-auto">
              <span className="text-[11px] font-black uppercase tracking-widest text-emerald-700 bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-full">
                {quizStarted ? `Preview Complete (${PREVIEW_LIMIT} Questions)` : 'Free Account Required'}
              </span>
              <h2 className="text-2xl font-black text-slate-900 pt-1">
                Sign In to Unlock the Full Quiz
              </h2>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Create a free MiraTymz website account (or sign in) to unlock all {questionsPerRound} stage questions, Daily Sprint, Weekly Mastery Cup, and official leaderboard rankings.
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <Link
                href="/account?mode=signup"
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-sm px-6 py-3 rounded-xl shadow transition"
              >
                Create Free Account &rarr;
              </Link>
              <Link
                href="/account?mode=signin"
                className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-sm px-5 py-3 rounded-xl transition"
              >
                Sign In
              </Link>
              <button
                type="button"
                onClick={handleBackToLobby}
                className="text-xs font-bold text-slate-500 hover:text-slate-800 px-3 py-2 rounded-xl hover:bg-slate-100 transition"
              >
                Back to Lobby
              </button>
            </div>
          </div>
        ) : !quizStarted ? (
          /* DEDICATED START LOBBY: DAILY + WEEKLY + TOPIC BLITZ + 4 STAGES */
          <div className="space-y-5">
            {/* Official Daily & Weekly Competitions Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-5 shadow-lg border border-emerald-500/40 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Official Daily &bull; {todayKey}</span>
                  </div>
                  <h2 className="text-base font-black">5-Question Daily Sprint</h2>
                  <p className="text-[11px] text-slate-300">
                    {dailyAlreadyPlayed
                      ? 'Official daily score submitted! Practice anytime.'
                      : '1 official attempt today — earn Official Daily Badge!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startSession('daily')}
                  className="w-full bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs py-2.5 rounded-xl shadow transition inline-flex items-center justify-center gap-1.5"
                >
                  <Zap className="w-3.5 h-3.5" />
                  <span>{dailyAlreadyPlayed ? 'Practice Daily' : 'Play Daily Sprint'}</span>
                </button>
              </div>

              <div className="bg-gradient-to-br from-slate-900 via-brand-950 to-slate-900 text-white rounded-3xl p-5 shadow-lg border border-sky-500/40 flex flex-col justify-between gap-3">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-sky-400">
                    <Trophy className="w-3.5 h-3.5" />
                    <span>Official Weekly &bull; {weekKey}</span>
                  </div>
                  <h2 className="text-base font-black truncate">{weeklyTitle}</h2>
                  <p className="text-[11px] text-slate-300">
                    {weeklyAlreadyPlayed
                      ? 'Weekly entry recorded! Practice or replay.'
                      : '10 mixed questions — rank on the Weekly Cup!'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => startSession('weekly')}
                  className="w-full bg-sky-400 hover:bg-sky-300 text-slate-950 font-black text-xs py-2.5 rounded-xl shadow transition inline-flex items-center justify-center gap-1.5"
                >
                  <Target className="w-3.5 h-3.5" />
                  <span>{weeklyAlreadyPlayed ? 'Practice Weekly' : 'Enter Weekly Cup'}</span>
                </button>
              </div>
            </div>

            {/* Coding Arena Entry Banner */}
            <Link
              href="/arena"
              className="flex flex-wrap items-center justify-between gap-3 bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 text-white border border-emerald-500/40 rounded-2xl px-5 py-4 shadow-md hover:border-gold-400/70 transition group"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-gold-500/20 text-gold-300 flex items-center justify-center shrink-0">
                  <Swords className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="text-xs sm:text-sm font-black text-white">
                    Ready to Write Real Python Under the Clock?
                  </div>
                  <div className="text-[11px] text-slate-300">
                    Try the <strong className="text-emerald-300">Coding Arena</strong> — Solo vs Bot [SIMULATED], automated test cases &amp; Duel links.
                  </div>
                </div>
              </div>
              <span className="text-xs font-black text-gold-400 group-hover:translate-x-0.5 transition whitespace-nowrap">
                Enter Arena &rarr;
              </span>
            </Link>

            {/* Official Badges & Practice XP Bar */}
            {(practiceXp > 0 || officialBadges.length > 0) && (
              <div className="bg-white border border-slate-200 rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2 text-xs shadow-sm">
                <div>
                  <span className="font-black text-brand-900">Practice XP: {practiceXp}</span>
                  <span className="text-slate-400 ml-2">(Practice runs build XP)</span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {officialBadges.map((b) => (
                    <span
                      key={b}
                      className="bg-amber-50 border border-amber-300 text-amber-900 text-[10px] font-black px-2.5 py-0.5 rounded-full"
                    >
                      🏅 {b}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {/* Main Stage & Topic Blitz Lobby */}
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-300">
              <div className="p-5 sm:p-8 space-y-5">
                {/* Performance-Based Rank & Progress Bar */}
                <div className="bg-slate-950 text-white rounded-2xl p-4 border border-emerald-500/30 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <img
                        src={rankProgress.current.badgeImg}
                        alt={rankProgress.current.title}
                        className="w-8 h-8 object-contain shrink-0"
                      />
                      <div>
                        <div className="text-[10px] font-black uppercase tracking-widest text-emerald-400">
                          Current Academy Rank
                        </div>
                        <div className="text-sm font-black text-white">{rankProgress.current.title}</div>
                      </div>
                    </div>
                    <div className="text-right text-[11px] font-bold text-slate-300">
                      <span className="text-gold-400 font-black">{practiceXp} XP</span> &bull; Best{' '}
                      <span className="text-emerald-400 font-black">{bestAccuracy}%</span> &bull; {roundsCompleted} rounds
                    </div>
                  </div>
                  <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-emerald-500 via-gold-400 to-sky-400 transition-all duration-500"
                      style={{ width: `${rankProgress.progressPercent}%` }}
                    />
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-400 font-semibold">
                    <span>{rankProgress.requirementsMet}</span>
                    {activeBonusBadge && (
                      <span className="text-gold-300 bg-gold-500/10 border border-gold-500/30 px-2 py-0.5 rounded-full font-black">
                        Bonus Active: {activeBonusBadge.title}
                      </span>
                    )}
                  </div>
                </div>
                {authUser ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-emerald-50 border border-emerald-200 rounded-2xl p-3.5">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <UserCheck className="w-5 h-5 text-emerald-700 shrink-0" />
                      <div className="min-w-0">
                        <div className="text-xs font-black text-emerald-950 truncate">
                          Signed in as {authUser.name}
                        </div>
                        <div className="text-[11px] text-emerald-700 truncate">
                          Full 20-question quiz &amp; official leaderboard enabled
                        </div>
                      </div>
                    </div>
                    <Link
                      href="/account"
                      className="text-[11px] font-bold text-emerald-800 hover:underline shrink-0"
                    >
                      Manage Account &rarr;
                    </Link>
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3 bg-amber-50 border border-amber-200 rounded-2xl p-3.5">
                    <div className="min-w-0">
                      <div className="text-xs font-black text-amber-950">
                        3-Question Free Preview Mode
                      </div>
                      <p className="text-[11px] text-amber-800">
                        Sign in to a free MiraTymz account to unlock all 20 questions, Daily/Weekly Cups &amp; Leaderboards.
                      </p>
                    </div>
                    <Link
                      href="/account?mode=signup"
                      className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-black px-3.5 py-2 rounded-xl transition shrink-0"
                    >
                      Sign In / Join Free
                    </Link>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    {authUser ? 'Leaderboard Display Name' : 'Your Display Name (For Preview)'}
                  </label>
                  <input
                    type="text"
                    maxLength={32}
                    placeholder="e.g. Chinedu, Ada, Future Dev..."
                    value={playerName}
                    onChange={(e) => setPlayerName(e.target.value)}
                    className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm font-semibold focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>

                {/* Special Topic Blitz */}
                <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <span className="text-xs font-extrabold text-slate-700">Special 10-Q Blitz:</span>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => startSession('blitz', 'output')}
                      className="bg-brand-900 hover:bg-brand-800 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl transition"
                    >
                      Predict Output Blitz
                    </button>
                    <button
                      type="button"
                      onClick={() => startSession('blitz', 'traps')}
                      className="bg-amber-600 hover:bg-amber-700 text-white text-[11px] font-bold px-3 py-1.5 rounded-xl transition"
                    >
                      Debugging &amp; Traps Blitz
                    </button>
                  </div>
                </div>

                {/* 4-Stage Selector Grid */}
                <div className="space-y-2">
                  <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-brand-700" />
                    <span>Select Stage (50+ Questions Each &bull; {questionsPerRound} Per Round)</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {stages.map((st) => {
                      const countInStage = allQuestions.filter((q) => (q.stage || 1) === st.stage).length;
                      const isSelected = selectedStage === st.stage && quizMode === 'stage';
                      return (
                        <button
                          key={st.stage}
                          type="button"
                          onClick={() => {
                            setQuizMode('stage');
                            setSelectedStage(st.stage);
                          }}
                          className={`text-left p-3.5 rounded-2xl border-2 transition-all ${
                            isSelected
                              ? 'border-emerald-600 bg-emerald-50/90 shadow-md ring-2 ring-emerald-500/20'
                              : 'border-slate-200 bg-slate-50/70 hover:border-brand-300 hover:bg-white'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2 mb-1">
                            <span
                              className={`text-[10px] font-black uppercase px-2 py-0.5 rounded-full ${
                                isSelected ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-700'
                              }`}
                            >
                              {st.level}
                            </span>
                            <span className="text-[11px] font-bold text-slate-500">{countInStage} Qs Bank</span>
                          </div>
                          <div className="text-xs sm:text-sm font-black text-slate-900">{st.title}</div>
                          <div className="text-[11px] text-slate-600 mt-0.5 line-clamp-1">{st.subtitle}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="flex items-center justify-center gap-2 text-xs text-slate-600 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                  <Music className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    {musicPlaying
                      ? `Game soundtrack playing! Ready for ${activeStageMeta?.title}.`
                      : 'Includes your upbeat quiz soundtrack, sound effects, and congratulatory voiceover!'}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => startSession('stage')}
                  className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-brand-700 to-emerald-600 hover:brightness-110 text-white font-black text-base sm:text-lg shadow-xl hover:shadow-emerald-500/30 transition-all flex items-center justify-center gap-2.5 animate-beat-pulse"
                >
                  <Play className="w-5 h-5 fill-current" />
                  <span>Start Stage {selectedStage} Challenge ({questionsPerRound} Qs)</span>
                </button>
              </div>
            </div>

            {/* Official Daily & Weekly Leaderboards */}
            {(dailyLeaderboard.length > 0 || weeklyLeaderboard.length > 0) && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {dailyLeaderboard.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
                      <Calendar className="w-4 h-4 text-amber-500" />
                      <span>Daily Leaderboard ({todayKey})</span>
                    </h3>
                    <div className="space-y-1.5">
                      {dailyLeaderboard.slice(0, 5).map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between text-xs bg-slate-50 border border-slate-100 rounded-xl px-3 py-2"
                        >
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                            {idx === 0 ? (
                              <img src="/images/tiers/gold.png" alt="Gold" className="w-4 h-4 object-contain" />
                            ) : idx === 1 ? (
                              <img src="/images/tiers/silver.png" alt="Silver" className="w-4 h-4 object-contain" />
                            ) : idx === 2 ? (
                              <img src="/images/tiers/bronze.png" alt="Bronze" className="w-4 h-4 object-contain" />
                            ) : null}
                            <span>
                              #{idx + 1} {entry.player_name}
                            </span>
                          </span>
                          <span className="font-black text-emerald-700">
                            {entry.score} pts ({entry.percent}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {weeklyLeaderboard.length > 0 && (
                  <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
                    <h3 className="text-xs sm:text-sm font-black text-slate-900 flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-sky-500" />
                      <span>Weekly Cup ({weekKey})</span>
                    </h3>
                    <div className="space-y-1.5">
                      {weeklyLeaderboard.slice(0, 5).map((entry, idx) => (
                        <div
                          key={entry.id}
                          className="flex items-center justify-between text-xs bg-slate-50 border border-slate-100 rounded-xl px-3 py-2"
                        >
                          <span className="font-bold text-slate-900 inline-flex items-center gap-1.5">
                            {idx === 0 ? (
                              <img src="/images/tiers/gold.png" alt="Gold" className="w-4 h-4 object-contain" />
                            ) : idx === 1 ? (
                              <img src="/images/tiers/silver.png" alt="Silver" className="w-4 h-4 object-contain" />
                            ) : idx === 2 ? (
                              <img src="/images/tiers/bronze.png" alt="Bronze" className="w-4 h-4 object-contain" />
                            ) : null}
                            <span>
                              #{idx + 1} {entry.player_name}
                            </span>
                          </span>
                          <span className="font-black text-sky-700">
                            {entry.score} pts ({entry.percent}%)
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        ) : quizCompleted ? (
          /* EXPRESSIVE COMPLETION SCREEN + CHALLENGE RESULT + SCORE CARD PNG + ACTIONABLE RECOMMENDATIONS */
          <div className="space-y-5 animate-in fade-in zoom-in-95 duration-500">
            <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-gold-500/60 text-center space-y-5">
              <div className="flex items-center justify-center gap-3">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-400 to-amber-500 text-brand-950 flex items-center justify-center shadow-lg animate-bounce">
                  <Award className="w-9 h-9" />
                </div>
                <div className="flex flex-col items-center bg-white/10 border border-white/15 rounded-2xl px-3.5 py-2">
                  <img
                    src={
                      scorePercent >= 80
                        ? '/images/tiers/gold.png'
                        : scorePercent >= 50
                        ? '/images/tiers/silver.png'
                        : '/images/tiers/bronze.png'
                    }
                    alt={scorePercent >= 80 ? 'Gold Tier' : scorePercent >= 50 ? 'Silver Tier' : 'Bronze Tier'}
                    className="w-8 h-8 object-contain"
                  />
                  <span className="text-[10px] font-black uppercase tracking-wider text-gold-300 mt-0.5">
                    {scorePercent >= 80 ? 'Gold Tier' : scorePercent >= 50 ? 'Silver Tier' : 'Bronze Tier'}
                  </span>
                </div>
              </div>

              {incomingChallenge && (
                <div
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-black border ${
                    scorePercent > incomingChallenge.target
                      ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                      : 'bg-amber-500/20 border-amber-400 text-amber-200'
                  }`}
                >
                  <Swords className="w-4 h-4" />
                  <span>
                    {scorePercent > incomingChallenge.target
                      ? `Victory! You BEAT ${incomingChallenge.name}'s ${incomingChallenge.target}% score!`
                      : scorePercent === incomingChallenge.target
                      ? `Tied with ${incomingChallenge.name} at ${incomingChallenge.target}%!`
                      : `${incomingChallenge.name} scored ${incomingChallenge.target}% — replay or study to beat it!`}
                  </span>
                </div>
              )}

              <div className="space-y-1.5">
                <span className={`text-xs font-black uppercase tracking-widest ${rank.color}`}>
                  {quizMode === 'daily'
                    ? 'Official Daily Sprint'
                    : quizMode === 'weekly'
                    ? weeklyTitle
                    : quizMode === 'blitz'
                    ? 'Topic Blitz'
                    : `Stage ${selectedStage}`}{' '}
                  &bull; {rank.headline} &bull; {rank.title}
                </span>
                <h2 className="text-3xl sm:text-4xl font-black text-white">
                  {earnedPoints} / {totalPossiblePoints} Points ({scorePercent}%)
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                  {answeredCount === 0 ? (
                    <>You stepped into the arena! {rank.msg}</>
                  ) : (
                    <>
                      {playerName.trim() ? `${playerName.trim()}, you` : 'You'} answered{' '}
                      <strong>{correctCount} of {questions.length}</strong> questions correctly. {rank.msg}
                    </>
                  )}
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2.5 bg-white/5 border border-white/10 rounded-2xl p-4 text-xs">
                <div>
                  <span className="text-slate-400 block">Correct</span>
                  <strong className="text-base font-black text-emerald-400">
                    {correctCount}/{questions.length}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Accuracy</span>
                  <strong className="text-base font-black text-gold-400">{scorePercent}%</strong>
                </div>
                <div>
                  <span className="text-slate-400 block">Total XP</span>
                  <strong className="text-base font-black text-sky-400">{practiceXp} XP</strong>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowScoreCardModal(true)}
                  className="bg-emerald-500 hover:bg-emerald-400 text-brand-950 font-black text-xs sm:text-sm px-4 py-3.5 rounded-xl shadow-lg transition inline-flex items-center justify-center gap-2"
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>Download Score Card (PNG)</span>
                </button>

                <button
                  type="button"
                  onClick={handleShareScore}
                  className="bg-white/15 hover:bg-white/25 text-white font-black text-xs sm:text-sm px-4 py-3.5 rounded-xl shadow transition inline-flex items-center justify-center gap-2"
                >
                  {copiedScore ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
                  <span>{copiedScore ? 'Copied Challenge!' : 'Challenge a Friend'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleTakeAnotherQuiz()}
                  className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-4 py-3.5 rounded-xl shadow-lg transition inline-flex items-center justify-center gap-2"
                >
                  <Shuffle className="w-4 h-4" />
                  <span>Take Another Quiz</span>
                </button>

                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm px-4 py-3.5 rounded-xl transition inline-flex items-center justify-center gap-2"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Replay Same Set</span>
                </button>
              </div>

              {/* Rank Progression Summary */}
              <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-black text-white inline-flex items-center gap-2">
                    <img
                      src={rankProgress.current.badgeImg}
                      alt={rankProgress.current.title}
                      className="w-5 h-5 object-contain"
                    />
                    Rank: {rankProgress.current.title}
                  </span>
                  <span className="font-bold text-gold-300">{rankProgress.progressPercent}% to next rank</span>
                </div>
                <div className="w-full h-2 bg-slate-800 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-emerald-500 via-gold-400 to-sky-400 transition-all duration-500"
                    style={{ width: `${rankProgress.progressPercent}%` }}
                  />
                </div>
                <p className="text-[11px] text-slate-300">{rankProgress.requirementsMet}</p>
              </div>

              {/* Animated 3-Dice Bonus Challenge */}
              <BonusDiceChallenge
                onBadgeEarned={(badge) => {
                  setActiveBonusBadge(badge);
                  showMilestone(`🎲 Bonus Badge Unlocked: ${badge.title}`);
                }}
              />

              {/* Actionable Learning Recommendations */}
              {missedTopicCounts.length > 0 && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left space-y-3">
                  <div className="text-xs font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Personalised Study Recommendations</span>
                  </div>
                  <div className="space-y-2">
                    {missedTopicCounts.slice(0, 3).map(([topic, count]) => {
                      const advice = getCurriculumAdviceForTopic(topic);
                      return (
                        <div key={topic} className="bg-black/25 border border-white/10 rounded-xl p-3 text-xs space-y-1">
                          <div className="flex items-center justify-between gap-2 font-black text-amber-300">
                            <span>{topic} ({count} missed)</span>
                            <span className="text-[10px] text-emerald-300">{advice.week}</span>
                          </div>
                          <p className="text-slate-300 leading-relaxed">{advice.tip}</p>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="pt-3 border-t border-white/10 space-y-2">
                <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
                  Switch Stage
                </div>
                <div className="flex flex-wrap justify-center gap-2">
                  {stages.map((st) => (
                    <button
                      key={st.stage}
                      type="button"
                      onClick={() => handleTakeAnotherQuiz(st.stage)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition ${
                        selectedStage === st.stage && quizMode === 'stage'
                          ? 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                          : 'bg-white/10 hover:bg-white/20 text-slate-200'
                      }`}
                    >
                      Stage {st.stage}: {st.level}
                    </button>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <Link
                  href="/register"
                  className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-6 py-3.5 rounded-xl shadow transition inline-flex items-center justify-center gap-2"
                >
                  <span>Register for Full 8-Week Course</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/ambassador"
                  className="bg-brand-800 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm px-5 py-3.5 rounded-xl transition inline-flex items-center justify-center gap-2"
                >
                  <Award className="w-4 h-4 text-gold-400" />
                  <span>Become a Code Ambassador</span>
                </Link>
              </div>
            </div>

            {/* Collapsible Answer Analysis */}
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-sm">
              <button
                type="button"
                onClick={() => setShowAnswerAnalysis((v) => !v)}
                className="w-full px-6 py-4 flex items-center justify-between text-xs sm:text-sm font-black text-slate-900 hover:bg-slate-50 transition"
              >
                <span>Review All {questions.length} Answers &amp; Explanations</span>
                {showAnswerAnalysis ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
              </button>
              {showAnswerAnalysis && (
                <div className="px-6 pb-6 space-y-3 border-t border-slate-100 pt-4">
                  {questions.map((q, idx) => {
                    const picked = answers[q.id];
                    const isRight = picked === q.correct_index;
                    return (
                      <div
                        key={q.id}
                        className={`p-4 rounded-2xl border text-xs space-y-1.5 ${
                          isRight ? 'bg-emerald-50/70 border-emerald-200' : 'bg-amber-50/70 border-amber-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2 font-black">
                          <span className="text-slate-900">
                            Q{idx + 1} ({q.topic})
                          </span>
                          <span className={isRight ? 'text-emerald-700' : 'text-amber-700'}>
                            {isRight ? 'Correct' : picked === undefined ? 'Time Elapsed' : 'Missed'}
                          </span>
                        </div>
                        <div className="font-bold text-slate-800">{renderQuizTextWithCode(q.question)}</div>
                        <div className="text-slate-600">
                          Correct Answer: <strong className="text-emerald-800">{q.options[q.correct_index]}</strong>
                        </div>
                        {q.explanation && <p className="text-slate-600 leading-relaxed">{q.explanation}</p>}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        ) : currentQuestion ? (
          (() => {
            const questionCard = (
              <div
                className={
                  isQuizFullscreen
                    ? 'fixed inset-0 z-[9995] bg-slate-950/95 backdrop-blur-md overflow-y-auto p-3 sm:p-6 flex items-start sm:items-center justify-center'
                    : ''
                }
              >
                <div
                  key={currentQuestion.id}
                  className={`bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-300 ${
                    isQuizFullscreen ? 'w-full max-w-3xl my-auto border-emerald-500/40 shadow-2xl' : ''
                  }`}
                >
              <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 px-5 sm:px-7 py-4 border-b border-slate-800 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                  <span
                    style={beatScaleStyle}
                    className={`inline-flex items-center gap-1.5 bg-emerald-500 text-brand-950 text-xs font-black px-3 py-1.5 rounded-xl shadow-sm transition-transform duration-75 ${
                      musicPlaying ? 'animate-beat-dance' : ''
                    }`}
                  >
                    <span>Question {currentIdx + 1}</span>
                    <span className="opacity-70">/ {questions.length}</span>
                  </span>
                  <span className="inline-flex items-center gap-1.5 bg-white/10 border border-white/15 text-gold-300 text-xs font-bold px-3 py-1.5 rounded-xl">
                    <Code2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      {quizMode === 'daily'
                        ? 'Daily'
                        : quizMode === 'weekly'
                        ? 'Weekly'
                        : quizMode === 'blitz'
                        ? 'Blitz'
                        : `Stage ${selectedStage}`}{' '}
                      &bull; {currentQuestion.topic}
                    </span>
                  </span>
                </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsQuizFullscreen((f) => !f)}
                      title={isQuizFullscreen ? 'Exit Fullscreen (Esc)' : 'Expand Fullscreen (F)'}
                      className="inline-flex items-center gap-1 bg-white/10 hover:bg-white/20 border border-white/15 text-slate-200 text-xs font-bold px-2.5 py-1.5 rounded-xl transition"
                    >
                      {isQuizFullscreen ? (
                        <>
                          <Minimize2 className="w-3.5 h-3.5 text-gold-400" />
                          <span className="hidden sm:inline">Exit Fullscreen</span>
                        </>
                      ) : (
                        <>
                          <Maximize2 className="w-3.5 h-3.5 text-emerald-400" />
                          <span className="hidden sm:inline">Fullscreen</span>
                        </>
                      )}
                    </button>

                    <div
                      className={`inline-flex items-center gap-1.5 font-mono font-black px-3.5 py-1.5 rounded-xl border transition-all duration-200 ${
                    isCurrentDone
                      ? isCurrentAnswered
                        ? 'bg-emerald-950/90 text-emerald-300 border-emerald-500/40 text-xs'
                        : 'bg-amber-950/90 text-amber-300 border-amber-500/40 text-xs'
                      : isUrgent
                      ? 'bg-red-600 text-white border-red-300 text-base sm:text-lg scale-110 shadow-lg shadow-red-600/50 animate-bounce'
                      : timeLeft <= 10
                      ? 'bg-amber-500 text-brand-950 border-amber-300 text-sm shadow'
                      : 'bg-sky-500/20 text-sky-300 border-sky-400/50 text-sm'
                  }`}
                >
                  {isCurrentDone ? (
                    isCurrentAnswered ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        <span>Answer Recorded</span>
                      </>
                    ) : (
                      <>
                        <Clock className="w-3.5 h-3.5 text-amber-400" />
                        <span>Time Elapsed</span>
                      </>
                    )
                  ) : (
                    <>
                      <Timer className={`w-4 h-4 ${isUrgent ? 'animate-spin' : ''}`} />
                      <span>{timeLeft}s</span>
                    </>
                  )}
                    </div>
                  </div>
                </div>

              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div
                  className={`h-full transition-all duration-500 ${
                    isUrgent
                      ? 'bg-red-500'
                      : timeLeft <= 10
                      ? 'bg-amber-400'
                      : 'bg-gradient-to-r from-sky-400 via-emerald-400 to-gold-400'
                  }`}
                  style={{
                    width: isCurrentDone ? '100%' : `${(timeLeft / SECONDS_PER_QUESTION) * 100}%`,
                  }}
                />
              </div>
            </div>

            <div className="p-5 sm:p-7 space-y-5">
              <div className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                {renderQuizTextWithCode(currentQuestion.question)}
              </div>

              <div className="space-y-2.5">
                {currentQuestion.options.map((opt, oIdx) => {
                  const picked = answers[currentQuestion.id];
                  const isThisPicked = picked === oIdx;
                  const isThisCorrect = oIdx === currentQuestion.correct_index;

                  let cardClass =
                    'border-slate-200 bg-slate-50/70 hover:bg-brand-50/60 hover:border-brand-400 hover:-translate-y-0.5 text-slate-800 cursor-pointer shadow-sm';
                  if (isCurrentDone) {
                    if (isThisCorrect) {
                      cardClass = 'border-emerald-500 bg-emerald-50 text-emerald-950 font-bold cursor-default';
                    } else if (isThisPicked) {
                      cardClass = 'border-red-400 bg-red-50 text-red-950 font-bold cursor-default';
                    } else {
                      cardClass = 'border-slate-200 bg-slate-50 text-slate-400 opacity-75 cursor-default';
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      disabled={isCurrentDone}
                      onClick={() => handleSelectOption(currentQuestion.id, oIdx)}
                      className={`w-full text-left px-4 py-3.5 rounded-2xl border-2 transition-all duration-150 flex items-center justify-between gap-3 text-xs sm:text-sm ${cardClass}`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span
                          className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                            isCurrentDone && isThisCorrect
                              ? 'bg-emerald-600 text-white'
                              : isCurrentDone && isThisPicked
                              ? 'bg-red-600 text-white'
                              : 'bg-white border border-slate-300 text-slate-700'
                          }`}
                        >
                          {String.fromCharCode(65 + oIdx)}
                        </span>
                        <span className="break-words">{opt}</span>
                      </div>

                      {isCurrentDone && isThisCorrect && (
                        <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                      )}
                      {isCurrentDone && isThisPicked && !isThisCorrect && (
                        <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                      )}
                    </button>
                  );
                })}
              </div>

              {isCurrentDone && (
                <div
                  className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-1.5 animate-in fade-in duration-200 ${
                    answers[currentQuestion.id] === currentQuestion.correct_index
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                      : 'bg-amber-50 border-amber-200 text-amber-950'
                  }`}
                >
                  <div className="font-black">
                    {isCurrentTimedOut && !isCurrentAnswered
                      ? "Time's up!"
                      : answers[currentQuestion.id] === currentQuestion.correct_index
                      ? `Correct! +${currentQuestion.points} points`
                      : 'Not quite — here is why:'}
                  </div>
                  {currentQuestion.explanation && (
                    <p className="leading-relaxed opacity-90">{renderInlineCode(currentQuestion.explanation)}</p>
                  )}
                  {answers[currentQuestion.id] !== currentQuestion.correct_index && (
                    <div className="pt-1 flex items-center gap-1.5 text-[11px] font-bold text-brand-800">
                      <Lock className="w-3.5 h-3.5" />
                      <span>
                        {getCurriculumAdviceForTopic(currentQuestion.topic).week}:{' '}
                        <Link href="/register" className="underline font-black">
                          Enroll in the 8-week course
                        </Link>
                      </span>
                    </div>
                  )}
                </div>
              )}

              <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={currentIdx === 0}
                  onClick={() => setCurrentIdx((i) => Math.max(0, i - 1))}
                  className="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 font-bold text-xs sm:text-sm hover:bg-slate-50 transition inline-flex items-center gap-1.5 disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" />
                  <span>Previous</span>
                </button>

                <div className="hidden sm:flex items-center gap-1 flex-wrap justify-center max-w-[220px]">
                  {questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-2 h-2 rounded-full transition ${
                        idx === currentIdx
                          ? 'bg-brand-800 scale-125 ring-2 ring-brand-300'
                          : answers[q.id] === q.correct_index
                          ? 'bg-emerald-500'
                          : answers[q.id] !== undefined || timedOutIds[q.id]
                          ? 'bg-amber-400'
                          : 'bg-slate-300'
                      }`}
                      title={`Question ${idx + 1}`}
                    />
                  ))}
                </div>

                {currentIdx < questions.length - 1 ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!authUser && quizMode === 'stage' && currentIdx >= PREVIEW_LIMIT - 1) {
                        setIsQuizFullscreen(false);
                        setShowPreviewGate(true);
                        return;
                      }
                      setCurrentIdx((i) => Math.min(questions.length - 1, i + 1));
                    }}
                    className={`px-5 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm shadow transition-all inline-flex items-center gap-1.5 ${
                      isCurrentDone
                        ? 'bg-gradient-to-r from-emerald-600 to-brand-700 text-white scale-105 ring-4 ring-emerald-400/40 animate-pulse shadow-lg'
                        : 'bg-brand-800 hover:bg-brand-900 text-white'
                    }`}
                  >
                    <span>Next Question</span>
                    <ArrowRight className={`w-4 h-4 ${isCurrentDone ? 'animate-bounce' : ''}`} />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleFinishQuiz}
                    className={`px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm shadow transition-all inline-flex items-center gap-1.5 ${
                      isCurrentDone ? 'scale-105 ring-4 ring-gold-400/50 animate-pulse shadow-lg' : ''
                    }`}
                  >
                    <span>View Final Score</span>
                    <Trophy className={`w-4 h-4 ${isCurrentDone ? 'animate-bounce' : ''}`} />
                  </button>
                )}
              </div>

              {/* Keyboard Shortcut Guide */}
              <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-500">
                <span className="inline-flex items-center gap-1 font-bold text-slate-600">
                  <Keyboard className="w-3.5 h-3.5 text-brand-700" />
                  Shortcuts:
                </span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px]">1-4</kbd> Answer</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px]">N</kbd> Next</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px]">P</kbd> Prev</span>
                <span><kbd className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 font-mono text-[10px]">F</kbd> Fullscreen</span>
              </div>
            </div>
          </div>
          </div>
            );
            if (isQuizFullscreen && typeof document !== 'undefined') {
              return createPortal(questionCard, document.body);
            }
            return questionCard;
          })()
        ) : null}
      </section>
    </div>
  );
}
