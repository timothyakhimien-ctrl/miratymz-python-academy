'use client';

import { useState, useRef, useEffect } from 'react';
import { Dices, CheckCircle2, XCircle, Sparkles, Clock } from 'lucide-react';
import {
  BONUS_DICE_TASKS,
  saveTemporaryBonusBadge,
  type BonusTask,
  type TemporaryBonusBadge,
} from '@/lib/gamification';

interface BonusDiceChallengeProps {
  onBadgeEarned?: (badge: TemporaryBonusBadge) => void;
}

const DIE_FACES = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];

export default function BonusDiceChallenge({ onBadgeEarned }: BonusDiceChallengeProps) {
  const [dice, setDice] = useState<[number, number, number]>([1, 3, 5]);
  const [rolling, setRolling] = useState(false);
  const [task, setTask] = useState<BonusTask | null>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [earnedBadge, setEarnedBadge] = useState<TemporaryBonusBadge | null>(null);
  const rollIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    return () => {
      if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
    };
  }, []);

  const handleRoll = () => {
    if (rolling) return;
    setRolling(true);
    setTask(null);
    setPicked(null);
    setEarnedBadge(null);

    let ticks = 0;
    if (rollIntervalRef.current) clearInterval(rollIntervalRef.current);
    rollIntervalRef.current = setInterval(() => {
      const next: [number, number, number] = [
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
        Math.floor(Math.random() * 6) + 1,
      ];
      setDice(next);
      ticks += 1;
      if (ticks >= 10) {
        if (rollIntervalRef.current) {
          clearInterval(rollIntervalRef.current);
          rollIntervalRef.current = null;
        }
        const total = next[0] + next[1] + next[2];
        const chosen = BONUS_DICE_TASKS[total % BONUS_DICE_TASKS.length];
        setTask(chosen);
        setRolling(false);
      }
    }, 85);
  };

  const handlePick = (idx: number) => {
    if (!task || picked !== null) return;
    setPicked(idx);
    if (idx === task.correctIndex) {
      const badge = saveTemporaryBonusBadge(task.badgeTitle, task.id);
      setEarnedBadge(badge);
      onBadgeEarned?.(badge);
    }
  };

  return (
    <div className="bg-slate-900 border border-emerald-500/30 rounded-3xl p-5 sm:p-6 text-left space-y-4 shadow-xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
            <Sparkles className="w-3.5 h-3.5" />
            <span>End-of-Quiz Bonus Challenge</span>
          </span>
          <h3 className="text-base sm:text-lg font-black text-white mt-0.5">
            Roll 3 Dice for a Time-Limited Bonus Badge
          </h3>
          <p className="text-[11px] text-slate-400">
            Bonus badges last 7 days and do not alter normal Daily/Weekly leaderboard scores.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {dice.map((val, i) => (
            <div
              key={i}
              aria-label={`Die ${i + 1}: ${val}`}
              className={`w-11 h-11 sm:w-12 sm:h-12 rounded-xl bg-slate-950 border border-gold-400/50 text-gold-300 text-2xl sm:text-3xl flex items-center justify-center shadow-inner transition-transform ${
                rolling ? 'animate-bounce scale-105' : ''
              }`}
            >
              {DIE_FACES[val - 1]}
            </div>
          ))}
        </div>
      </div>

      {!task && (
        <button
          type="button"
          onClick={handleRoll}
          disabled={rolling}
          className="w-full sm:w-auto bg-gradient-to-r from-gold-500 to-amber-500 hover:brightness-110 text-brand-950 font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition inline-flex items-center justify-center gap-2 disabled:opacity-60"
        >
          <Dices className={`w-4 h-4 ${rolling ? 'animate-spin' : ''}`} />
          <span>{rolling ? 'Rolling 3 Dice...' : 'Roll 3 Dice to Reveal Bonus Task'}</span>
        </button>
      )}

      {task && (
        <div className="bg-slate-950/90 border border-slate-800 rounded-2xl p-4 space-y-3 animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black text-emerald-400">{task.title}</span>
            <span className="inline-flex items-center gap-1 text-[10px] font-bold text-gold-300 bg-gold-500/10 border border-gold-500/30 px-2.5 py-0.5 rounded-full">
              <Clock className="w-3 h-3" />
              Reward: {task.badgeTitle}
            </span>
          </div>

          <p className="text-xs sm:text-sm font-bold text-white">{task.prompt}</p>

          {task.code && (
            <pre className="font-mono text-xs bg-slate-900 text-emerald-300 border border-slate-800 rounded-xl p-3 overflow-x-auto">
              <code>{task.code}</code>
            </pre>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {task.options.map((opt, idx) => {
              const isPicked = picked === idx;
              const isRight = idx === task.correctIndex;
              let cls = 'bg-slate-900 hover:bg-slate-800 border-slate-700 text-slate-200';
              if (picked !== null) {
                if (isRight) cls = 'bg-emerald-950 border-emerald-400 text-emerald-200';
                else if (isPicked) cls = 'bg-red-950 border-red-400 text-red-200';
                else cls = 'bg-slate-900/50 border-slate-800 text-slate-500';
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={picked !== null}
                  onClick={() => handlePick(idx)}
                  className={`text-left px-3.5 py-2.5 rounded-xl border text-xs font-bold transition flex items-center justify-between gap-2 ${cls}`}
                >
                  <span>{opt}</span>
                  {picked !== null && isRight && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
                  {picked !== null && isPicked && !isRight && <XCircle className="w-4 h-4 text-red-400 shrink-0" />}
                </button>
              );
            })}
          </div>

          {picked !== null && (
            <div className="pt-2 border-t border-slate-800 space-y-2 text-xs">
              <p className="text-slate-300 leading-relaxed">
                <strong className={picked === task.correctIndex ? 'text-emerald-400' : 'text-amber-300'}>
                  {picked === task.correctIndex ? 'Bonus Unlocked! ' : 'Good try! '}
                </strong>
                {task.explanation}
              </p>
              {earnedBadge && (
                <div className="inline-flex items-center gap-2 bg-emerald-500/15 border border-emerald-400/40 text-emerald-300 px-3 py-1.5 rounded-xl font-black">
                  <img src="/images/tiers/gold.png" alt="" className="w-4 h-4 object-contain" />
                  <span>Unlocked Temporary Badge: {earnedBadge.title}</span>
                </div>
              )}
              <div>
                <button
                  type="button"
                  onClick={handleRoll}
                  className="text-[11px] font-bold text-gold-400 hover:underline mt-1"
                >
                  Roll again for another bonus task &rarr;
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
