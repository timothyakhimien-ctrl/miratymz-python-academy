'use client';

import { useState, useEffect, useRef, useCallback, useMemo, Fragment } from 'react';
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
} from 'lucide-react';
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

interface DailyLeaderboardEntry {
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
  const [quizMode, setQuizMode] = useState<'stage' | 'daily'>('stage');
  const [selectedStage, setSelectedStage] = useState<number>(1);
  const [quizSeed, setQuizSeed] = useState<number>(202601);
  const [playerName, setPlayerName] = useState<string>('');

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
  const [beatEnergy, setBeatEnergy] = useState(0);
  const [streak, setStreak] = useState(0);

  // Daily Challenge & Leaderboard
  const todayKey = useMemo(() => new Date().toISOString().slice(0, 10), []);
  const [dailyLeaderboard, setDailyLeaderboard] = useState<DailyLeaderboardEntry[]>([]);
  const [dailyAlreadyPlayed, setDailyAlreadyPlayed] = useState(false);

  // Score Card & Review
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

  // Read ?stage=X&seed=Y&mode=daily & saved player name on mount
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const modeParam = params.get('mode');
    if (modeParam === 'daily') {
      setQuizMode('daily');
    }
    const stageParam = Number(params.get('stage'));
    const seedParam = Number(params.get('seed'));
    const initStage = stageParam >= 1 && stageParam <= 4 ? stageParam : 1;
    const initSeed = seedParam > 0 ? seedParam : generateRandomSeed();
    setSelectedStage(initStage);
    setQuizSeed(initSeed);

    const savedName = localStorage.getItem('miratymz_quiz_player') || '';
    if (savedName) setPlayerName(savedName);
    setDailyAlreadyPlayed(Boolean(localStorage.getItem(`miratymz_daily_done_${todayKey}`)));
  }, [todayKey]);

  // Keep URL query synced
  useEffect(() => {
    if (typeof window === 'undefined' || loading) return;
    const url = new URL(window.location.href);
    if (quizMode === 'daily') {
      url.searchParams.set('mode', 'daily');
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
        const sfx = new Audio(src);
        sfx.volume = volume;
        sfx.play().catch(() => {});
      } catch {}
    },
    [soundEnabled]
  );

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
    setBeatEnergy(0);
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
          setBeatEnergy(0);
          return;
        }
        analyser.getByteFrequencyData(data);
        const bass = (data[0] + data[1] + data[2] + data[3]) / (4 * 255);
        setBeatEnergy(bass);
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
    async function loadQuizAndDaily() {
      try {
        const [qRes, dRes] = await Promise.all([
          fetch('/api/lms/quiz', { cache: 'no-store' }),
          fetch('/api/growth/daily', { cache: 'no-store' }),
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
      } catch (err) {
        console.error('Failed to load quiz:', err);
      } finally {
        setLoading(false);
      }
    }
    loadQuizAndDaily();
  }, []);

  const stagePool = useMemo(() => {
    return allQuestions.filter((q) => (q.stage || 1) === selectedStage);
  }, [allQuestions, selectedStage]);

  const questions = useMemo(() => {
    if (quizMode === 'daily') {
      if (allQuestions.length === 0) return [];
      const dailyShuffled = seededShuffle(allQuestions, getDateSeed(todayKey));
      return dailyShuffled.slice(0, Math.min(DAILY_QUESTION_COUNT, dailyShuffled.length));
    }
    if (stagePool.length === 0) return [];
    const shuffled = seededShuffle(stagePool, quizSeed + selectedStage * 97);
    return shuffled.slice(0, Math.min(questionsPerRound, shuffled.length));
  }, [quizMode, allQuestions, todayKey, stagePool, quizSeed, selectedStage, questionsPerRound]);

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

  // Missed topics for personalized learning recommendations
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

  const startSession = (mode: 'stage' | 'daily') => {
    if (typeof window !== 'undefined' && playerName.trim()) {
      localStorage.setItem('miratymz_quiz_player', playerName.trim());
    }
    setQuizMode(mode);
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setCurrentIdx(0);
    setStreak(0);
    setQuizCompleted(false);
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
      setStreak((s) => s + 1);
      playEffectFile('/audio/quiz-correct.wav', 0.65);
    } else {
      setStreak(0);
      playEffectFile('/audio/quiz-wrong.wav', 0.55);
    }
  };

  const handleFinishQuiz = async () => {
    stopBackgroundMusic();
    setQuizCompleted(true);
    if (scorePercent >= 50) {
      playEffectFile('/audio/quiz-win.mp3', 0.75);
    }
    speakCongratsVoiceover(scorePercent, answeredCount > 0);
    if (typeof window !== 'undefined') {
      setSnowBurst({ x: window.innerWidth / 2, y: 180, id: Date.now() });
      localStorage.setItem('miratymz_journey_quiz_done', JSON.stringify({ scorePercent, at: Date.now() }));
    }

    const refCode = typeof window !== 'undefined' ? localStorage.getItem('miratymz_ref') : null;
    trackGrowthEvent('quiz_complete', {
      mode: quizMode,
      stage: selectedStage,
      missed_topics: missedTopicCounts.map(([t]) => t),
      ref_code: refCode,
    });

    // Submit once per day to Official Daily Challenge Leaderboard
    if (quizMode === 'daily' && !dailyAlreadyPlayed && typeof window !== 'undefined') {
      localStorage.setItem(`miratymz_daily_done_${todayKey}`, '1');
      setDailyAlreadyPlayed(true);
      try {
        const res = await fetch('/api/growth/daily', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            player_name: playerName.trim() || 'Python Challenger',
            score: earnedPoints,
            total_points: totalPossiblePoints,
            correct_count: correctCount,
            total_questions: questions.length,
          }),
        });
        const data = await res.json();
        if (res.ok && Array.isArray(data.leaderboard)) {
          setDailyLeaderboard(data.leaderboard);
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

  const getShareableQuizUrl = () => {
    const base =
      quizMode === 'daily'
        ? `https://miratymz-python-academy.vercel.app/quiz?mode=daily`
        : `https://miratymz-python-academy.vercel.app/quiz?stage=${selectedStage}&seed=${quizSeed}`;
    if (typeof window !== 'undefined') {
      const ownCode = localStorage.getItem('miratymz_own_ambassador_code');
      if (ownCode) return `${base}&ref=${encodeURIComponent(ownCode)}`;
    }
    return base;
  };

  const handleShareChallenge = async () => {
    const url = getShareableQuizUrl();
    const label = quizMode === 'daily' ? "Today's Daily Python Challenge" : `Stage ${selectedStage} (${questions.length} questions)`;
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
    const url = getShareableQuizUrl();
    const stageText = quizMode === 'daily' ? `Daily Challenge (${todayKey})` : `Stage ${selectedStage}`;
    const formattedScore =
      `🏆 ${playerName.trim() || 'MiraTymz'} Python Challenge Result (${stageText})!\n` +
      `Score: ${earnedPoints}/${totalPossiblePoints} pts (${scorePercent}%)\n` +
      `Rank: ${rank.title} (${correctCount}/${questions.length} correct)\n\n` +
      `Play this exact same ${questions.length}-question challenge here:\n${url}`;

    trackGrowthEvent('quiz_share');
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'My MiraTymz Python Quiz Score', text: formattedScore, url });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(formattedScore);
    setCopiedScore(true);
    setTimeout(() => setCopiedScore(false), 3000);
  };

  const rank = getRankBadge();
  const beatScaleStyle = musicPlaying
    ? { transform: `scale(${(1 + beatEnergy * 0.1).toFixed(3)})` }
    : undefined;

  return (
    <div className="min-h-screen bg-slate-50 pb-20 relative overflow-x-hidden">
      {quizCompleted && <ConfettiCelebration />}

      <QuizScoreCardModal
        open={showScoreCardModal}
        onClose={() => setShowScoreCardModal(false)}
        playerName={playerName.trim() || 'Python Challenger'}
        stageLabel={quizMode === 'daily' ? `Daily Challenge • ${todayKey}` : `Stage ${selectedStage} • ${activeStageMeta?.level || ''}`}
        rankTitle={rank.title}
        earnedPoints={earnedPoints}
        totalPoints={totalPossiblePoints}
        scorePercent={scorePercent}
        correctCount={correctCount}
        totalQuestions={questions.length}
        shareUrl={getShareableQuizUrl()}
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
                : `MIRATYMZ TIMED PYTHON CHALLENGE • STAGE ${selectedStage}`}
            </span>
          </div>

          <div>
            <h1 className="animate-instinct-fan text-2xl sm:text-4xl font-black tracking-tight text-white drop-shadow">
              Test Your Python Instincts
            </h1>
          </div>

          {isChristmasPeriod() && (
            <p className="text-[11px] text-emerald-300/90 font-semibold">
              Tap anywhere on this banner for festive fireworks &amp; snow!
            </p>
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
                  <div className="text-[11px] text-slate-300 font-semibold">Live Points</div>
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
        ) : !quizStarted ? (
          /* DEDICATED START LOBBY: DAILY CHALLENGE + 4 STAGES + PLAYER NAME */
          <div className="space-y-5">
            {/* Today's Official Daily Challenge Card */}
            <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-5 sm:p-6 shadow-xl border border-emerald-500/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
                  <Calendar className="w-3.5 h-3.5" />
                  <span>Official Daily Challenge &bull; {todayKey}</span>
                </div>
                <h2 className="text-lg sm:text-xl font-black">5-Question Daily Sprint</h2>
                <p className="text-xs text-slate-300">
                  {dailyAlreadyPlayed
                    ? 'You already submitted today’s official score! You can still practice or play stages below.'
                    : 'One official attempt per day—rank on today’s public leaderboard!'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => startSession('daily')}
                className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow-lg transition inline-flex items-center justify-center gap-2 shrink-0"
              >
                <Zap className="w-4 h-4" />
                <span>{dailyAlreadyPlayed ? 'Practice Daily' : 'Play Daily'}</span>
              </button>
            </div>

            {/* Main Stage Lobby */}
            <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-300">
              <div className="p-5 sm:p-8 space-y-5">
                {/* Player Display Name */}
                <div>
                  <label className="block text-xs font-extrabold uppercase tracking-wider text-slate-500 mb-1.5">
                    Your Display Name (For Score Card &amp; Leaderboard)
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

            {/* Today's Official Daily Leaderboard Preview */}
            {dailyLeaderboard.length > 0 && (
              <div className="bg-white border border-slate-200 rounded-3xl p-5 shadow-sm space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                    <Trophy className="w-4 h-4 text-amber-500" />
                    <span>Today&apos;s Daily Leaderboard ({todayKey})</span>
                  </h3>
                  <span className="text-[11px] font-bold text-slate-500">Top Challengers</span>
                </div>
                <div className="space-y-2">
                  {dailyLeaderboard.slice(0, 5).map((entry, idx) => (
                    <div
                      key={entry.id}
                      className="flex items-center justify-between text-xs bg-slate-50 border border-slate-100 rounded-xl px-3.5 py-2"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="font-black text-brand-800 w-5">#{idx + 1}</span>
                        <span className="font-bold text-slate-900">{entry.player_name}</span>
                      </div>
                      <span className="font-black text-emerald-700">
                        {entry.score} pts ({entry.percent}%)
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : quizCompleted ? (
          /* EXPRESSIVE COMPLETION SCREEN + SCORE CARD PNG + WEAK TOPIC RECOMMENDATIONS + ANSWER ANALYSIS */
          <div className="space-y-5 animate-in fade-in zoom-in-95 duration-500">
            <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-gold-500/60 text-center space-y-5">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-400 to-amber-500 text-brand-950 flex items-center justify-center mx-auto shadow-lg animate-bounce">
                <Award className="w-9 h-9" />
              </div>

              <div className="space-y-1.5">
                <span className={`text-xs font-black uppercase tracking-widest ${rank.color}`}>
                  {quizMode === 'daily' ? 'Daily Challenge' : `Stage ${selectedStage}`} &bull; {rank.headline} &bull; {rank.title}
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

              {/* Performance Breakdown */}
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
                  <span className="text-slate-400 block">Rank</span>
                  <strong className="text-xs sm:text-sm font-black text-white">{rank.title}</strong>
                </div>
              </div>

              {/* Score Card PNG + Share My Score + Take Another Quiz + Replay */}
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

              {/* Personalized Topic Recommendations */}
              {missedTopicCounts.length > 0 && (
                <div className="bg-white/5 border border-white/10 rounded-2xl p-4 text-left space-y-2.5">
                  <div className="text-xs font-black uppercase tracking-wider text-gold-400 flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Recommended Topics to Master Next</span>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {missedTopicCounts.slice(0, 5).map(([topic, count]) => (
                      <span
                        key={topic}
                        className="text-[11px] font-bold bg-amber-500/20 border border-amber-400/40 text-amber-200 px-2.5 py-1 rounded-full"
                      >
                        {topic} ({count} missed)
                      </span>
                    ))}
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Our 8-week live &amp; video-guided Python cohort walks through these exact concepts step by step with real assignments and mentor feedback.
                  </p>
                </div>
              )}

              {/* Quick Stage Switcher */}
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

              {/* Conversion Hook */}
              <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3">
                <Link
                  href="/register"
                  className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-xs sm:text-sm px-6 py-3.5 rounded-xl shadow transition inline-flex items-center justify-center gap-2"
                >
                  <span>Register for Full 8-Week Course</span>
                  <ArrowRight className="w-4 h-4" />
                </Link>
                <Link
                  href="/portal"
                  className="bg-brand-800 hover:bg-brand-700 text-white font-bold text-xs sm:text-sm px-5 py-3.5 rounded-xl transition inline-flex items-center justify-center gap-2"
                >
                  <Code2 className="w-4 h-4 text-gold-400" />
                  <span>Open Student Portal</span>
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
          /* SINGLE TIMED QUESTION CARD */
          <div
            key={currentQuestion.id}
            className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-300"
          >
            <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 px-5 sm:px-7 py-4 border-b border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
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
                      {quizMode === 'daily' ? 'Daily' : `Stage ${selectedStage}`} &bull; {currentQuestion.topic}
                    </span>
                  </span>
                </div>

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
                        Master <strong>{currentQuestion.topic}</strong> in our{' '}
                        <Link href="/register" className="underline font-black">
                          8-week Python cohort
                        </Link>
                        !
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
                    onClick={() => setCurrentIdx((i) => Math.min(questions.length - 1, i + 1))}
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
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
