'use client';

import { useState, useEffect, useRef, useCallback, Fragment } from 'react';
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
} from 'lucide-react';
import ChristmasSnow, { isChristmasPeriod } from '@/components/ChristmasSnow';
import ConfettiCelebration from '@/components/ConfettiCelebration';

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  points: number;
  topic: string;
}

const SECONDS_PER_QUESTION = 30;

// Highlight Python syntax tokens & multi-line code blocks in crisp monospace code fonts
function renderQuizTextWithCode(text: string, isOption = false) {
  if (!text) return null;

  // Multi-line code block inside question
  if (text.includes('\n')) {
    const lines = text.split('\n');
    const firstLine = lines[0];
    const rest = lines.slice(1).join('\n');
    const firstLooksLikeProse = firstLine.endsWith('?') || firstLine.endsWith(':');
    if (firstLooksLikeProse && rest.trim()) {
      return (
        <div className="space-y-3">
          <div>{renderInlineCode(firstLine)}</div>
          <pre className="font-mono text-xs sm:text-sm bg-slate-950 text-emerald-300 border border-slate-800 rounded-2xl p-4 overflow-x-auto leading-relaxed shadow-inner">
            <code>{rest}</code>
          </pre>
        </div>
      );
    }
    return (
      <pre className="font-mono text-xs sm:text-sm bg-slate-950 text-emerald-300 border border-slate-800 rounded-2xl p-4 overflow-x-auto leading-relaxed shadow-inner">
        <code>{text}</code>
      </pre>
    );
  }

  // If an answer option is purely code / Python literal / expression, render in code font
  if (
    isOption &&
    (/^[\[\(\{].*[\]\)\}]$/.test(text.trim()) ||
      /^['"].*['"]$/.test(text.trim()) ||
      /^(True|False|None|\d+(\.\d+)?)$/.test(text.trim()) ||
      /[_=\(\)\[\]\{\}\*\/%<>]/.test(text) ||
      /\b(def|class|print|len|range|return|import|lambda|for|while|if|elif|else)\b/.test(text))
  ) {
    return (
      <code className="font-mono text-xs sm:text-sm font-bold tracking-tight">
        {text.replace(/^`|`$/g, '')}
      </code>
    );
  }

  return renderInlineCode(text);
}

function renderInlineCode(text: string) {
  // Split on backticked code OR common inline Python expressions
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
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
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

  const [snowBurst, setSnowBurst] = useState<{ x: number; y: number; id: number } | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [copiedScore, setCopiedScore] = useState(false);

  const bgAudioRef = useRef<HTMLAudioElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceConnectedRef = useRef(false);
  const beatRafRef = useRef<number>(0);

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
        // Average low-mid bass bins for punchy beat reaction
        const bass = (data[0] + data[1] + data[2] + data[3]) / (4 * 255);
        setBeatEnergy(bass);
        beatRafRef.current = requestAnimationFrame(tickBeat);
      };

      if (beatRafRef.current) cancelAnimationFrame(beatRafRef.current);
      beatRafRef.current = requestAnimationFrame(tickBeat);
    } catch {
      // CSS beat-dance fallback still animates cleanly
    }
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
      // Browser blocked unmuted autoplay before first user gesture
      setAutoplayBlocked(true);
      setMusicPlaying(false);
    }
  }, [soundEnabled, quizCompleted, startBeatAnalyzer]);

  // Start background music immediately when entering /quiz (and unlock on first tap if browser blocked autoplay)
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

  // Cleanup all audio when leaving /quiz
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
    async function loadQuiz() {
      try {
        const res = await fetch('/api/lms/quiz', { cache: 'no-store' });
        const data = await res.json();
        if (res.ok && Array.isArray(data.questions)) {
          setQuestions(data.questions);
        }
      } catch (err) {
        console.error('Failed to load quiz:', err);
      } finally {
        setLoading(false);
      }
    }
    loadQuiz();
  }, []);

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

  // Per-question persistent countdown timer (only runs after clicking Start)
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

  const handleStartQuiz = () => {
    setQuizStarted(true);
    tryPlayBackgroundMusic();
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

  const handleFinishQuiz = () => {
    stopBackgroundMusic();
    setQuizCompleted(true);
    if (scorePercent >= 50) {
      playEffectFile('/audio/quiz-win.mp3', 0.75);
    }
    speakCongratsVoiceover(scorePercent, answeredCount > 0);
    if (typeof window !== 'undefined') {
      setSnowBurst({ x: window.innerWidth / 2, y: 180, id: Date.now() });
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
    setQuizStarted(true);
    setCopiedScore(false);
    if (bgAudioRef.current) {
      bgAudioRef.current.currentTime = 0;
    }
    tryPlayBackgroundMusic();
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

  const handleShareChallenge = async () => {
    const url = 'https://miratymz-python-academy.vercel.app/quiz';
    const text = `Think you know Python? Take the MiraTymz Python Poll Challenge and see your score!\n${url}`;
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title: 'MiraTymz Python Challenge', text, url });
        return;
      } catch {}
    }
    navigator.clipboard?.writeText(url);
    setCopiedChallenge(true);
    setTimeout(() => setCopiedChallenge(false), 2500);
  };

  const handleShareScore = async () => {
    const rank = getRankBadge();
    const url = 'https://miratymz-python-academy.vercel.app/quiz';
    const formattedScore =
      `🏆 MiraTymz Python Challenge Result!\n` +
      `Score: ${earnedPoints}/${totalPossiblePoints} pts (${scorePercent}%)\n` +
      `Rank: ${rank.title} (${correctCount}/${questions.length} correct)\n\n` +
      `Think you can beat my score? Try it here:\n${url}`;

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
      {/* Falling 3D Paper Confetti Celebration Background on Quiz Completion */}
      {quizCompleted && <ConfettiCelebration />}

      {/* Header Banner with Seasonal Snowflakes, Fireworks & Fan-Bounce Headline */}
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
            <span>MIRATYMZ TIMED PYTHON CHALLENGE</span>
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

          {/* Compact Scoreboard, Beat-Synced Trophy, Sound Toggle & Share Challenge */}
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
                  onClick={handleResetQuiz}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Restart</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Main Quiz Arena: Loading -> Start Lobby -> Question Card -> Confetti Finale */}
      <section className="relative z-30 max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading Python Challenge...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-sm text-slate-500">
            No quiz questions available right now.
          </div>
        ) : !quizStarted ? (
          /* DEDICATED START LOBBY CARD */
          <div className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-2xl animate-in fade-in zoom-in-95 duration-300">
            <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-emerald-950 p-6 sm:p-8 text-white text-center space-y-3">
              <div
                style={beatScaleStyle}
                className={`w-16 h-16 rounded-2xl bg-gradient-to-br from-emerald-400 to-brand-600 text-brand-950 flex items-center justify-center mx-auto shadow-lg ${
                  musicPlaying ? 'animate-beat-dance' : 'animate-bounce'
                }`}
              >
                <Zap className="w-9 h-9" />
              </div>
              <h2 className="text-2xl sm:text-3xl font-black tracking-tight">
                Ready to Play?
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                Test your Python instincts across <strong>{questions.length}</strong> timed questions. Beat the clock, build a streak, and share your score!
              </p>
            </div>

            <div className="p-6 sm:p-8 space-y-6">
              <div className="grid grid-cols-3 gap-3 text-center">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <span className="text-[11px] font-bold text-slate-500 block">Questions</span>
                  <strong className="text-lg font-black text-brand-900">{questions.length}</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <span className="text-[11px] font-bold text-slate-500 block">Timer / Q</span>
                  <strong className="text-lg font-black text-emerald-700">{SECONDS_PER_QUESTION}s</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-3">
                  <span className="text-[11px] font-bold text-slate-500 block">Max Points</span>
                  <strong className="text-lg font-black text-amber-600">{totalPossiblePoints}</strong>
                </div>
              </div>

              <div className="flex items-center justify-center gap-2 text-xs text-slate-600 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-2.5">
                <Music className="w-4 h-4 text-emerald-600 shrink-0" />
                <span>
                  {musicPlaying
                    ? 'Game soundtrack playing! Click Start below to begin the timer.'
                    : 'Includes your upbeat quiz soundtrack, sound effects, and congratulatory voiceover!'}
                </span>
              </div>

              <button
                type="button"
                onClick={handleStartQuiz}
                className="w-full py-4 rounded-2xl bg-gradient-to-r from-emerald-600 via-brand-700 to-emerald-600 hover:brightness-110 text-white font-black text-base sm:text-lg shadow-xl hover:shadow-emerald-500/30 transition-all flex items-center justify-center gap-2.5 animate-beat-pulse"
              >
                <Play className="w-5 h-5 fill-current" />
                <span>Start Python Challenge</span>
              </button>
            </div>
          </div>
        ) : quizCompleted ? (
          /* ENCOURAGING CONGRATULATORY FINALE & PAPER CONFETTI CARD */
          <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-gold-500/60 text-center space-y-5 animate-in fade-in zoom-in-95 duration-500">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-400 to-amber-500 text-brand-950 flex items-center justify-center mx-auto shadow-lg animate-bounce">
              <Award className="w-9 h-9" />
            </div>

            <div className="space-y-1.5">
              <span className={`text-xs font-black uppercase tracking-widest ${rank.color}`}>
                {rank.headline} &bull; {rank.title}
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white">
                {earnedPoints} / {totalPossiblePoints} Points ({scorePercent}%)
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                {answeredCount === 0 ? (
                  <>
                    You stepped into the arena! {rank.msg}
                  </>
                ) : (
                  <>
                    You answered <strong>{correctCount} of {questions.length}</strong> questions correctly. {rank.msg}
                  </>
                )}
              </p>
            </div>

            {/* Formatted Performance Breakdown */}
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

            {/* Share My Score + Play Again */}
            <div className="flex flex-col sm:flex-row gap-2.5 justify-center">
              <button
                type="button"
                onClick={handleShareScore}
                className="bg-emerald-500 hover:bg-emerald-400 text-brand-950 font-black text-xs sm:text-sm px-5 py-3.5 rounded-xl shadow-lg transition inline-flex items-center justify-center gap-2"
              >
                {copiedScore ? <Check className="w-4 h-4" /> : <Share2 className="w-4 h-4" />}
                <span>{copiedScore ? 'Formatted Score Copied!' : 'Share My Score'}</span>
              </button>

              <button
                type="button"
                onClick={handleResetQuiz}
                className="bg-white/10 hover:bg-white/15 border border-white/20 text-white font-bold text-xs sm:text-sm px-5 py-3.5 rounded-xl transition inline-flex items-center justify-center gap-2"
              >
                <RotateCcw className="w-4 h-4" />
                <span>Play Again</span>
              </button>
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
        ) : currentQuestion ? (
          /* SINGLE TIMED QUESTION CARD WITH BEAT-DANCING HUD & CODE SYNTAX HIGHLIGHTING */
          <div
            key={currentQuestion.id}
            className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-300"
          >
            {/* Structured Quiz HUD Header */}
            <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 px-5 sm:px-7 py-4 border-b border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Beat-Dancing Question Index & Topic Pill */}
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
                    <span>{currentQuestion.topic}</span>
                  </span>
                </div>

                {/* High-Visibility Color-Coded Timer / Status */}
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

              {/* Live Countdown Bar */}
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
              {/* Question Text with Automatic Python Syntax Code Font Formatting */}
              <div className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                {renderQuizTextWithCode(currentQuestion.question)}
              </div>

              {/* Poll Options */}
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
                        <span className="break-words">{renderQuizTextWithCode(opt, true)}</span>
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

              {/* Answer / Timeout Feedback */}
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
                        Sign in or{' '}
                        <Link href="/register" className="underline font-black">
                          enroll in the 8-week course
                        </Link>{' '}
                        to master this concept!
                      </span>
                    </div>
                  )}
                </div>
              )}

              {/* Previous / Next Navigation Bar */}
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

                {/* Question Dots */}
                <div className="hidden sm:flex items-center gap-1.5">
                  {questions.map((q, idx) => (
                    <button
                      key={q.id}
                      type="button"
                      onClick={() => setCurrentIdx(idx)}
                      className={`w-2.5 h-2.5 rounded-full transition ${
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
