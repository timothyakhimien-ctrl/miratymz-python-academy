'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import {
  Sparkles,
  CheckCircle2,
  XCircle,
  Trophy,
  ArrowRight,
  RotateCcw,
  Share2,
  Check,
  Code2,
  Loader2,
  Lock,
} from 'lucide-react';

interface QuizQuestion {
  id: number;
  question: string;
  options: string[];
  correct_index: number;
  explanation: string;
  points: number;
  topic: string;
}

export default function PythonQuizPage() {
  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [loading, setLoading] = useState(true);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [copiedLink, setCopiedLink] = useState(false);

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

  const answeredCount = Object.keys(answers).length;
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
  const isFinished = questions.length > 0 && answeredCount === questions.length;

  const handleSelectOption = (questionId: number, optionIndex: number) => {
    if (answers[questionId] !== undefined) return; // Lock answer once polled
    setAnswers((prev) => ({ ...prev, [questionId]: optionIndex }));
  };

  const handleResetQuiz = () => {
    setAnswers({});
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleShareQuiz = () => {
    const url = typeof window !== 'undefined' ? window.location.href : 'https://miratymz-python-academy.vercel.app/quiz';
    navigator.clipboard?.writeText(url);
    setCopiedLink(true);
    setTimeout(() => setCopiedLink(false), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      {/* Header Banner */}
      <section className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white py-10 sm:py-14 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <div className="inline-flex items-center gap-2 bg-emerald-950/90 border border-emerald-500/40 px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5 text-gold-400" />
            <span>MIRATYMZ PYTHON POLL CHALLENGE</span>
          </div>

          <h1 className="text-3xl sm:text-4xl font-black tracking-tight">
            Test Your Python Instincts &amp; Earn Points
          </h1>
          <p className="text-xs sm:text-sm text-slate-300 max-w-xl mx-auto leading-relaxed">
            Tap an option on each poll card to see instant results, earn points, and unlock deeper explanations inside the MiraTymz Student Portal.
          </p>

          {/* Live Scoreboard Strip */}
          <div className="max-w-xl mx-auto bg-white/10 backdrop-blur border border-white/15 rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gold-500 text-brand-950 flex items-center justify-center font-black">
                <Trophy className="w-5 h-5" />
              </div>
              <div className="text-left">
                <div className="text-[11px] text-slate-300 font-semibold">Live Score</div>
                <div className="text-sm sm:text-base font-black text-white">
                  {earnedPoints} / {totalPossiblePoints} pts ({correctCount}/{questions.length} correct)
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleShareQuiz}
                className="bg-white/15 hover:bg-white/20 text-white text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Share2 className="w-3.5 h-3.5" />}
                <span>{copiedLink ? 'Link Copied!' : 'Share Challenge'}</span>
              </button>
              {answeredCount > 0 && (
                <button
                  type="button"
                  onClick={handleResetQuiz}
                  className="bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-bold px-3 py-2 rounded-xl transition inline-flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>Retry</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Poll Questions */}
      <section className="max-w-3xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-5">
        {loading ? (
          <div className="flex flex-col items-center justify-center py-20 text-slate-500 gap-2">
            <Loader2 className="w-7 h-7 animate-spin text-brand-700" />
            <span className="text-sm font-bold">Loading Python Poll Questions...</span>
          </div>
        ) : questions.length === 0 ? (
          <div className="bg-white border border-slate-200 rounded-3xl p-10 text-center text-sm text-slate-500">
            No quiz questions available right now. Check back soon!
          </div>
        ) : (
          questions.map((q, qIdx) => {
            const picked = answers[q.id];
            const isAnswered = picked !== undefined;
            const isCorrect = picked === q.correct_index;

            return (
              <div
                key={q.id}
                className="bg-white border border-slate-200 rounded-3xl p-5 sm:p-6 shadow-sm space-y-4 transition hover:shadow-md"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-brand-800 bg-brand-50 border border-brand-200 px-3 py-1 rounded-full">
                    Question {qIdx + 1} &bull; {q.topic}
                  </span>
                  <span className="text-xs font-extrabold text-gold-700 bg-gold-50 border border-gold-200 px-2.5 py-0.5 rounded-full">
                    +{q.points} pts
                  </span>
                </div>

                <h2 className="text-base sm:text-lg font-extrabold text-slate-900 leading-snug">
                  {q.question}
                </h2>

                {/* WhatsApp Poll-Style Options */}
                <div className="space-y-2.5">
                  {q.options.map((opt, oIdx) => {
                    const isThisPicked = picked === oIdx;
                    const isThisCorrect = oIdx === q.correct_index;

                    let cardClass =
                      'border-slate-200 bg-slate-50/70 hover:bg-brand-50/60 hover:border-brand-400 text-slate-800 cursor-pointer';
                    if (isAnswered) {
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
                        disabled={isAnswered}
                        onClick={() => handleSelectOption(q.id, oIdx)}
                        className={`w-full text-left px-4 py-3 rounded-2xl border-2 transition flex items-center justify-between gap-3 text-xs sm:text-sm ${cardClass}`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span
                            className={`w-6 h-6 rounded-full flex items-center justify-center text-[11px] font-black shrink-0 ${
                              isAnswered && isThisCorrect
                                ? 'bg-emerald-600 text-white'
                                : isAnswered && isThisPicked
                                ? 'bg-red-600 text-white'
                                : 'bg-white border border-slate-300 text-slate-700'
                            }`}
                          >
                            {String.fromCharCode(65 + oIdx)}
                          </span>
                          <span className="break-words">{opt}</span>
                        </div>

                        {isAnswered && isThisCorrect && (
                          <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                        )}
                        {isAnswered && isThisPicked && !isThisCorrect && (
                          <XCircle className="w-5 h-5 text-red-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Instant Explanation & Portal Hook */}
                {isAnswered && (
                  <div
                    className={`p-4 rounded-2xl border text-xs sm:text-sm space-y-2 animate-in fade-in duration-200 ${
                      isCorrect
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-950'
                        : 'bg-amber-50 border-amber-200 text-amber-950'
                    }`}
                  >
                    <div className="font-black flex items-center gap-1.5">
                      {isCorrect ? (
                        <>
                          <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                          <span>Spot on! +{q.points} points earned</span>
                        </>
                      ) : (
                        <>
                          <XCircle className="w-4 h-4 text-red-600" />
                          <span>Not quite — here is why:</span>
                        </>
                      )}
                    </div>
                    {q.explanation && <p className="leading-relaxed opacity-90">{q.explanation}</p>}
                    {!isCorrect && (
                      <div className="pt-1 flex items-center gap-2 text-[11px] font-bold text-brand-800">
                        <Lock className="w-3.5 h-3.5" />
                        <span>
                          Master this topic step-by-step inside the{' '}
                          <Link href="/register" className="underline font-black">
                            8-Week Python Programme
                          </Link>
                          .
                        </span>
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })
        )}

        {/* Final Score & Conversion Card */}
        {isFinished && (
          <div className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-2xl border border-emerald-500/40 text-center space-y-4">
            <div className="w-14 h-14 rounded-2xl bg-gold-500 text-brand-950 flex items-center justify-center mx-auto shadow-lg">
              <Trophy className="w-8 h-8" />
            </div>
            <div className="space-y-1">
              <span className="text-xs font-black uppercase tracking-widest text-gold-400">
                Challenge Complete &bull; {scorePercent}% Score
              </span>
              <h3 className="text-2xl font-black">
                {scorePercent >= 80
                  ? 'Python Scholar Level! Ready to Build Real Projects?'
                  : scorePercent >= 50
                  ? 'Great Start! Unlock Full Mastery in 8 Weeks'
                  : 'Good Effort! Let Us Guide You From Scratch'}
              </h3>
              <p className="text-xs sm:text-sm text-slate-300 max-w-lg mx-auto leading-relaxed">
                {scorePercent < 70
                  ? 'Want full video walkthroughs, beginner notes, and live instructor feedback on your Python code? Join our next 8-week cohort or sign into the Student Portal.'
                  : 'Take your skills from quick quizzes to building real automation scripts, OOP systems, and APIs in our 8-week mastery cohort.'}
              </p>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
              <Link
                href="/register"
                className="bg-gold-500 hover:bg-gold-400 text-brand-950 font-black text-sm px-6 py-3.5 rounded-xl shadow-lg transition inline-flex items-center justify-center gap-2"
              >
                <span>Register Now &amp; Join Early</span>
                <ArrowRight className="w-4 h-4" />
              </Link>
              <Link
                href="/portal"
                className="bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-sm px-5 py-3.5 rounded-xl transition inline-flex items-center justify-center gap-2"
              >
                <Code2 className="w-4 h-4" />
                <span>Open Student Portal</span>
              </Link>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
