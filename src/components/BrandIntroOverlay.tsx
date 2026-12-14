'use client';

import { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';

interface BrandIntroOverlayProps {
  variant?: 'student' | 'admin';
}

const CODE_TOKENS = [
  { text: 'import python', pos: 'top-[14%] left-[6%] sm:left-[14%]', delay: '0ms' },
  { text: 'def build_future():', pos: 'top-[22%] right-[6%] sm:right-[15%]', delay: '180ms' },
  { text: '<MiraTymz />', pos: 'bottom-[22%] left-[8%] sm:left-[16%]', delay: '320ms' },
  { text: 'print("Ready")', pos: 'bottom-[16%] right-[8%] sm:right-[14%]', delay: '120ms' },
];

export default function BrandIntroOverlay({ variant = 'student' }: BrandIntroOverlayProps) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);
  const [phase, setPhase] = useState<0 | 1 | 2>(0);

  useEffect(() => {
    const storageKey = variant === 'admin' ? 'miratymz_admin_intro_seen' : 'miratymz_site_intro_seen';
    try {
      if (sessionStorage.getItem(storageKey)) {
        return;
      }
      sessionStorage.setItem(storageKey, '1');
    } catch {
      // ignore storage errors
    }

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setVisible(true);
      setPhase(2);
      const quickFade = setTimeout(() => setFading(true), 350);
      const quickHide = setTimeout(() => setVisible(false), 600);
      return () => {
        clearTimeout(quickFade);
        clearTimeout(quickHide);
      };
    }

    setVisible(true);
    const p1 = setTimeout(() => setPhase(1), 120);
    const p2 = setTimeout(() => setPhase(2), 900);
    const fadeTimer = setTimeout(() => setFading(true), 2350);
    const hideTimer = setTimeout(() => setVisible(false), 2800);

    return () => {
      clearTimeout(p1);
      clearTimeout(p2);
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [variant]);

  if (!visible) return null;

  return (
    <div
      role="status"
      aria-label="MiraTymz Programming Academy loading introduction"
      className={`fixed inset-0 z-[100] overflow-hidden bg-slate-950 flex flex-col items-center justify-center px-4 sm:px-6 transition-all duration-500 motion-reduce:duration-200 ${
        fading ? 'opacity-0 scale-[1.03] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Engineering grid & emerald/gold aura */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-20"
        style={{
          backgroundImage:
            'linear-gradient(to right, rgba(16,185,129,0.12) 1px, transparent 1px), linear-gradient(to bottom, rgba(16,185,129,0.12) 1px, transparent 1px)',
          backgroundSize: '36px 36px',
        }}
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute w-72 h-72 sm:w-96 sm:h-96 rounded-full bg-emerald-500/15 blur-3xl animate-pulse motion-reduce:animate-none"
      />

      {/* Ambient floating Python syntax tokens */}
      {variant !== 'admin' &&
        CODE_TOKENS.map((tok) => (
          <span
            key={tok.text}
            aria-hidden="true"
            style={{ animationDelay: tok.delay }}
            className={`hidden sm:inline-block pointer-events-none absolute ${tok.pos} font-mono text-[11px] font-semibold text-emerald-400/50 bg-slate-900/70 border border-emerald-500/20 px-2.5 py-1 rounded-lg animate-intro-token`}
          >
            {tok.text}
          </span>
        ))}

      {/* Immediate Skip Intro button */}
      <button
        type="button"
        onClick={() => {
          setFading(true);
          setTimeout(() => setVisible(false), 200);
        }}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 z-20 text-[11px] font-bold text-slate-300 hover:text-white bg-slate-900/80 border border-slate-700 px-3 py-1.5 rounded-full transition"
      >
        Skip Intro &rarr;
      </button>

      {/* Center Stage: 5-Stage Python Snake Coil + MiraTymz Logo */}
      <div className="relative flex flex-col items-center text-center space-y-5 max-w-md w-full">
        <div
          className={`relative w-44 h-44 sm:w-52 sm:h-52 flex items-center justify-center transition-all duration-500 ${
            phase >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
          }`}
        >
          {/* Stage 1-4: Blue & Yellow 3D-shaded Python Snake Coiling Ring */}
          {variant !== 'admin' && (
            <svg
              viewBox="0 0 220 220"
              className="absolute inset-0 w-full h-full pointer-events-none animate-intro-snake-coil"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="pythonSnakeBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="50%" stopColor="#1d68c4" />
                  <stop offset="100%" stopColor="#0f3d82" />
                </linearGradient>
                <linearGradient id="pythonSnakeGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fde047" />
                  <stop offset="55%" stopColor="#f59e0b" />
                  <stop offset="100%" stopColor="#ca8a04" />
                </linearGradient>
              </defs>

              {/* Outer glowing coil track */}
              <circle
                cx="110"
                cy="110"
                r="86"
                fill="none"
                stroke="rgba(16,185,129,0.18)"
                strokeWidth="2"
              />

              {/* Yellow underbelly coil */}
              <circle
                cx="110"
                cy="110"
                r="86"
                fill="none"
                stroke="url(#pythonSnakeGold)"
                strokeWidth="12"
                strokeLinecap="round"
                className="animate-intro-orbit-draw"
                style={{ transform: 'translate(2px, 3px)' }}
              />

              {/* Blue dorsal snake body coil */}
              <circle
                cx="110"
                cy="110"
                r="82"
                fill="none"
                stroke="url(#pythonSnakeBlue)"
                strokeWidth="11"
                strokeLinecap="round"
                className="animate-intro-orbit-draw"
              />
            </svg>
          )}

          {/* Core Official MiraTymz Logo (stays visible after snake retreats) */}
          {variant === 'admin' ? (
            <div className="w-24 h-24 rounded-2xl bg-gradient-to-br from-brand-800 to-emerald-700 border border-emerald-400/50 flex items-center justify-center shadow-2xl">
              <Shield className="w-12 h-12 text-gold-400" />
            </div>
          ) : (
            <img
              src="/images/miratymz-logo.jpg"
              alt="MiraTymz Programming Academy"
              className="relative z-10 w-24 h-24 sm:w-28 sm:h-28 rounded-2xl object-cover border-2 border-emerald-400/70 shadow-2xl shadow-emerald-950/90"
            />
          )}

          {/* Stage 3-4: Python Snake Head Moving Toward Viewer, Then Retreating */}
          {variant !== 'admin' && (
            <svg
              viewBox="0 0 120 120"
              className="absolute z-20 w-24 h-24 sm:w-28 sm:h-28 pointer-events-none drop-shadow-[0_14px_24px_rgba(0,0,0,0.75)] animate-intro-snake-head"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="snakeHeadBlue" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#38bdf8" />
                  <stop offset="55%" stopColor="#1d68c4" />
                  <stop offset="100%" stopColor="#0b3675" />
                </linearGradient>
                <linearGradient id="snakeJawGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="100%" stopColor="#eab308" />
                </linearGradient>
              </defs>
              {/* Neck */}
              <path
                d="M20 88 C32 72, 46 62, 58 54"
                fill="none"
                stroke="url(#snakeHeadBlue)"
                strokeWidth="16"
                strokeLinecap="round"
              />
              {/* Yellow lower jaw */}
              <path
                d="M44 64 C56 76, 82 74, 92 58 C82 52, 56 54, 44 64 Z"
                fill="url(#snakeJawGold)"
              />
              {/* Sculpted blue snake head */}
              <path
                d="M40 52 C44 32, 76 26, 94 44 C100 50, 98 60, 88 62 C70 64, 52 62, 40 52 Z"
                fill="url(#snakeHeadBlue)"
              />
              {/* Eye */}
              <circle cx="76" cy="44" r="4.5" fill="#ffffff" />
              <circle cx="77" cy="44" r="2.2" fill="#0f172a" />
              {/* Forked tongue */}
              <path
                d="M93 57 L107 62 M107 62 L113 58 M107 62 L112 67"
                fill="none"
                stroke="#facc15"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
            </svg>
          )}
        </div>

        {/* Brand Typography & Terminal Prompt */}
        <div
          className={`space-y-2 transition-all duration-500 ${
            phase >= 1 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <div className="text-xl sm:text-3xl font-black tracking-tight text-white">
            MiraTymz{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-400 via-emerald-300 to-emerald-400">
              {variant === 'admin' ? 'Admin Console' : 'Programming Academy'}
            </span>
          </div>
          <p className="text-[11px] sm:text-xs text-slate-400 font-bold tracking-widest uppercase">
            {variant === 'admin' ? 'Admissions & Instructor Control' : 'Learn Today. Build Tomorrow.'}
          </p>
        </div>

        <div
          className={`w-full max-w-xs space-y-2 transition-all duration-500 ${
            phase >= 2 ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-2'
          }`}
        >
          <div className="bg-slate-900/90 border border-slate-800 rounded-xl px-3 py-2 font-mono text-[11px] text-left flex items-center justify-between gap-2">
            <span className="text-emerald-400 truncate">
              <span className="text-slate-500 mr-1.5">&gt;&gt;&gt;</span>
              {variant === 'admin' ? 'init_admin_console()' : 'import miratymz_python'}
            </span>
            <span className="text-[10px] font-black text-gold-400 shrink-0">READY</span>
          </div>

          <div className="w-full h-1.5 bg-slate-800 rounded-full overflow-hidden">
            <div className="h-full w-full bg-gradient-to-r from-emerald-500 via-gold-400 to-emerald-400 animate-intro-progress" />
          </div>
        </div>
      </div>
    </div>
  );
}
