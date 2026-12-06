'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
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
} from 'lucide-react';
import ChristmasSnow, { isChristmasPeriod } from '@/components/ChristmasSnow';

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

export default function PythonQuizPage() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showOpeningCurtain, setShowOpeningCurtain] = useState(true);
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [timedOutIds, setTimedOutIds] = useState<Record<number, boolean>>({});
  const [questionTimers, setQuestionTimers] = useState<Record<number, number>>({});
  const [quizCompleted, setQuizCompleted] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);

  const [snowBurst, setSnowBurst] = useState<{ x: number; y: number; id: number } | null>(null);
  const [copiedChallenge, setCopiedChallenge] = useState(false);
  const [copiedScore, setCopiedScore] = useState(false);

  const audioCtxRef = useRef<AudioContext | null>(null);

  const playSound = useCallback(
    (type: 'welcome' | 'tick' | 'correct' | 'wrong' | 'complete') => {
      if (!soundEnabled || typeof window === 'undefined') return;
      try {
        const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        if (!AudioCtx) return;
        if (!audioCtxRef.current) {
          audioCtxRef.current = new AudioCtx();
        }
        const ctx = audioCtxRef.current;
        if (ctx.state === 'suspended') {
          ctx.resume().catch(() => {});
        }

        const now = ctx.currentTime;
        const playNote = (freq: number, start: number, duration: number, wave: OscillatorType = 'sine', vol = 0.08) => {
          const osc = ctx.createOscillator();
          const gain = ctx.createGain();
          osc.type = wave;
          osc.frequency.setValueAtTime(freq, now + start);
          gain.gain.setValueAtTime(0.001, now + start);
          gain.gain.exponentialRampToValueAtTime(vol, now + start + 0.015);
          gain.gain.exponentialRampToValueAtTime(0.001, now + start + duration);
          osc.connect(gain);
          gain.connect(ctx.destination);
          osc.start(now + start);
          osc.stop(now + start + duration + 0.02);
        };

        if (type === 'welcome') {
          playNote(523.25, 0, 0.14, 'triangle', 0.07);
          playNote(659.25, 0.1, 0.14, 'triangle', 0.07);
          playNote(783.99, 0.2, 0.24, 'triangle', 0.08);
        } else if (type === 'tick') {
          playNote(880, 0, 0.09, 'sine', 0.06);
        } else if (type === 'correct') {
          playNote(587.33, 0, 0.12, 'triangle', 0.09);
          playNote(880, 0.09, 0.22, 'triangle', 0.09);
        } else if (type === 'wrong') {
          playNote(260, 0, 0.16, 'sawtooth', 0.04);
          playNote(210, 0.12, 0.2, 'sawtooth', 0.04);
        } else if (type === 'complete') {
          playNote(523.25, 0, 0.14, 'triangle', 0.08);
          playNote(659.25, 0.11, 0.14, 'triangle', 0.08);
          playNote(783.99, 0.22, 0.14, 'triangle', 0.08);
          playNote(1046.5, 0.33, 0.35, 'triangle', 0.1);
        }
      } catch {
        // Ignore audio context errors if blocked by browser autoplay policy
      }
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

  // Strategic smooth opening animation curtain when entering /quiz
  useEffect(() => {
    const timer = setTimeout(() => {
      setShowOpeningCurtain(false);
    }, 1150);
    return () => clearTimeout(timer);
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

  // Per-question persistent countdown timer (never resets on Next/Previous)
  useEffect(() => {
    if (loading || showOpeningCurtain || quizCompleted || !currentQuestion || isCurrentDone) return;

    const qId = currentQuestion.id;
    const timer = setInterval(() => {
      setQuestionTimers((prev) => {
        const currentRemaining = prev[qId] ?? SECONDS_PER_QUESTION;
        if (currentRemaining <= 1) {
          setTimedOutIds((old) => ({ ...old, [qId]: true }));
          playSound('wrong');
          return { ...prev, [qId]: 0 };
        }
        const nextRemaining = currentRemaining - 1;
        if (nextRemaining <= 5 && nextRemaining >= 1) {
          playSound('tick');
        }
        return { ...prev, [qId]: nextRemaining };
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [loading, showOpeningCurtain, quizCompleted, currentQuestion?.id, isCurrentDone, playSound]);

  const totalPossiblePoints = questions.reduce((sum, q) => sum + (q.points || 10), 0);
  const earnedPoints = questions.reduce((sum, q) => {
    const picked = answers[q.id];
    if (picked !== undefined && picked === q.correct_index) {
      return sum + (q.points || 10);
    }
    return sum;
  }, 0);
  const correctCount = questions.filter((q) => answers[q.id] === q.correct_index).length;
  const scorePercent = totalPossiblePoints > 0 ? Math.round((earnedPoints / totalPossiblePoints) * 100) : 0;

  const getRankBadge = () => {
    if (scorePercent >= 90) return { title: 'Python Legend', color: 'text-gold-400', msg: 'Outstanding mastery! You crushed almost every challenge.' };
    if (scorePercent >= 70) return { title: 'Python Scholar', color: 'text-emerald-400', msg: 'Impressive logic! You are ready to build real automation & APIs.' };
    if (scorePercent >= 50) return { title: 'Rising Coder', color: 'text-sky-400', msg: 'Solid start! Guided video lessons will sharpen your fundamentals fast.' };
    return { title: 'Future Engineer', color: 'text-amber-300', msg: 'Great effort! Our beginner-friendly 8-week roadmap will take you from zero to confident.' };
  };

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    if (answers[questionId] !== undefined || timedOutIds[questionId]) return;
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
    const q = questions.find((item) => item.id === questionId);
    if (q && optionIndex === q.correct_index) {
      playSound('correct');
    } else {
      playSound('wrong');
    }
  };

  const handleFinishQuiz = () => {
    setQuizCompleted(true);
    playSound('complete');
    if (typeof window !== 'undefined') {
      setSnowBurst({ x: window.innerWidth / 2, y: 180, id: Date.now() });
    }
  };

  const handleResetQuiz = () => {
    setAnswers({});
    setTimedOutIds({});
    setQuestionTimers({});
    setCurrentIdx(0);
    setQuizCompleted(false);
    setCopiedScore(false);
    playSound('welcome');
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

  return (
    <div className="min-h-screen bg-slate-50 pb-20 relative">
      {/* Strategic Quiz Opening Curtain Animation */}
      {showOpeningCurtain && (
        <div
          onClick={() => {
            setShowOpeningCurtain(false);
            playSound('welcome');
          }}
          className="fixed inset-0 z-[9990] bg-gradient-to-br from-brand-950 via-slate-950 to-emerald-950 flex flex-col items-center justify-center text-white px-6 text-center cursor-pointer animate-in fade-in duration-300"
        >
          <div className="relative mb-5">
            <div className="absolute -inset-4 rounded-full bg-emerald-500/20 blur-xl animate-ping" />
            <div className="relative w-20 h-20 rounded-3xl bg-gradient-to-br from-emerald-500 to-brand-700 border-2 border-gold-400/70 flex items-center justify-center shadow-2xl animate-bounce">
              <Zap className="w-10 h-10 text-gold-300" />
            </div>
          </div>
          <span className="text-[11px] font-black uppercase tracking-[0.28em] text-emerald-400 mb-2">
            MiraTymz Programming Academy
          </span>
          <h2 className="text-2xl sm:text-4xl font-black tracking-tight mb-3">
            Python Challenge Arena
          </h2>
          <div className="w-48 h-1.5 bg-white/10 rounded-full overflow-hidden">
            <div className="h-full bg-gradient-to-r from-gold-400 via-emerald-400 to-sky-400 animate-pulse w-full" />
          </div>
          <p className="text-xs text-slate-400 mt-3">Tap anywhere to start with sound</p>
        </div>
      )}

      {/* Header Banner with Seasonal Snowflakes & Interactive Fireworks */}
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

          <h1 className="text-2xl sm:text-4xl font-black tracking-tight">
            Test Your Python Instincts
          </h1>

          {isChristmasPeriod() && (
            <p className="text-[11px] text-emerald-300/90 font-semibold">
              Tap anywhere on this banner for festive fireworks &amp; snow!
            </p>
          )}

          {/* Compact Scoreboard, Sound Toggle & Share Challenge */}
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-3 sm:p-4 flex flex-wrap items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gold-500 text-brand-950 flex items-center justify-center font-black shrink-0 shadow">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="text-[11px] text-slate-300 font-semibold">Live Points</div>
                <div className="text-sm font-black text-white">
                  {earnedPoints} / {totalPossiblePoints} pts
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSoundEnabled((s) => !s)}
                title={soundEnabled ? 'Mute quiz sounds' : 'Enable quiz sounds'}
                className="bg-white/15 hover:bg-white/25 text-white text-xs font-bold px-2.5 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                {soundEnabled ? <Volume2 className="w-3.5 h-3.5 text-emerald-300" /> : <VolumeX className="w-3.5 h-3.5 text-slate-400" />}
                <span className="hidden sm:inline">{soundEnabled ? 'Sound On' : 'Muted'}</span>
              </button>
              <button
                type="button"
                onClick={handleShareChallenge}
                className="bg-white/15 hover:bg-white/20 text-white text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                {copiedChallenge ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedChallenge ? 'Link Copied!' : 'Share Challenge'}</span>
              </button>
              <button
                type="button"
                onClick={handleResetQuiz}
                className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Restart</span>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Main Single-Card Timed Quiz Player OR Congratulatory Summary */}
      <section className="max-w-2xl mx-auto px-4 sm:px-6 py-8">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading Python Challenge...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-sm text-slate-500">
            No quiz questions available right now.
          </div>
        ) : quizCompleted ? (
          /* PRO CONGRATULATORY SCORE & SHAREABLE CERTIFICATE CARD (Closing Finale) */
          <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border-2 border-gold-500/50 text-center space-y-5 animate-in fade-in zoom-in-95 duration-500">
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-gold-400 to-amber-500 text-brand-950 flex items-center justify-center mx-auto shadow-lg animate-bounce">
              <Award className="w-9 h-9" />
            </div>

            <div className="space-y-1.5">
              <span className={`text-xs font-black uppercase tracking-widest ${rank.color}`}>
                Congratulations &bull; {rank.title}
              </span>
              <h2 className="text-3xl sm:text-4xl font-black text-white">
                {earnedPoints} / {totalPossiblePoints} Points ({scorePercent}%)
              </h2>
              <p className="text-xs sm:text-sm text-slate-300 max-w-md mx-auto leading-relaxed">
                You answered <strong>{correctCount} of {questions.length}</strong> questions correctly. {rank.msg}
              </p>
            </div>

            {/* Formatted Performance Breakdown */}
            <div className="grid grid-cols-3 gap-2.5 bg-white/5 border border-white/10 rounded-2xl p-4 text-xs">
              <div>
                <span className="text-slate-400 block">Correct</span>
                <strong className="text-base font-black text-emerald-400">{correctCount}/{questions.length}</strong>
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
          /* SINGLE TIMED QUESTION CARD WITH STRUCTURED HUD & URGENT TIMER */
          <div
            key={currentQuestion.id}
            className="bg-white border border-slate-200 rounded-3xl overflow-hidden shadow-xl animate-in fade-in slide-in-from-bottom-3 duration-300"
          >
            {/* Structured Quiz HUD Header */}
            <div className="bg-gradient-to-r from-slate-900 via-brand-950 to-slate-900 px-5 sm:px-7 py-4 border-b border-slate-800 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-3">
                {/* Question Index & Topic Pill */}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 bg-emerald-500 text-brand-950 text-xs font-black px-3 py-1.5 rounded-xl shadow-sm">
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

              {/* Dual Progress Bar: Question Progress + Live Countdown Bar */}
              <div className="space-y-1.5">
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
            </div>

            <div className="p-5 sm:p-7 space-y-5">
              <h2 className="text-lg sm:text-xl font-black text-slate-900 leading-snug">
                {currentQuestion.question}
              </h2>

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
                    <p className="leading-relaxed opacity-90">{currentQuestion.explanation}</p>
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
