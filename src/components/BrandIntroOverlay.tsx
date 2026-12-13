'use client';

import { useState, useEffect } from 'react';
import { Shield } from 'lucide-react';

interface BrandIntroOverlayProps {
  variant?: 'student' | 'admin';
}

const CODE_TOKENS = [
  { text: 'import python', pos: 'top-[14%] left-[8%] sm:left-[15%]', delay: '0ms' },
  { text: 'def build_future():', pos: 'top-[22%] right-[8%] sm:right-[16%]', delay: '180ms' },
  { text: '<MiraTymz />', pos: 'bottom-[22%] left-[10%] sm:left-[18%]', delay: '320ms' },
  { text: 'print("Ready")', pos: 'bottom-[16%] right-[10%] sm:right-[15%]', delay: '120ms' },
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
      const quickFade = setTimeout(() => setFading(true), 300);
      const quickHide = setTimeout(() => setVisible(false), 550);
      return () => {
        clearTimeout(quickFade);
        clearTimeout(quickHide);
      };
    }

    setVisible(true);
    const p1 = setTimeout(() => setPhase(1), 140);
    const p2 = setTimeout(() => setPhase(2), 520);
    const fadeTimer = setTimeout(() => setFading(true), 1350);
    const hideTimer = setTimeout(() => setVisible(false), 1800);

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
        fading ? 'opacity-0 scale-[1.02] pointer-events-none' : 'opacity-100 scale-100'
      }`}
    >
      {/* Subtle engineering grid + radial aura */}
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

      {/* Skip button for immediate access */}
      <button
        type="button"
        onClick={() => {
          setFading(true);
          setTimeout(() => setVisible(false), 200);
        }}
        className="absolute top-4 right-4 sm:top-6 sm:right-6 text-[11px] font-bold text-slate-400 hover:text-white bg-slate-900/80 border border-slate-800 px-3 py-1.5 rounded-full transition"
      >
        Skip Intro &rarr;
      </button>

      {/* Center Stage: Orbiting Python Ring + Official MiraTymz Logo */}
      <div className="relative flex flex-col items-center text-center space-y-5 max-w-md w-full">
        <div
          className={`relative w-32 h-32 sm:w-36 sm:h-36 flex items-center justify-center transition-all duration-500 ${
            phase >= 1 ? 'opacity-100 scale-100' : 'opacity-0 scale-90'
          }`}
        >
          {/* Drawn SVG Orbit Ring */}
          <svg
            viewBox="0 0 160 160"
            className="absolute inset-0 w-full h-full pointer-events-none"
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="miratymzOrbitGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                <stop offset="0%" stopColor="#10b981" />
                <stop offset="50%" stopColor="#facc15" />
                <stop offset="100%" stopColor="#38bdf8" />
              </linearGradient>
            </defs>
            <circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              stroke="rgba(16,185,129,0.16)"
              strokeWidth="2"
            />
            <circle
              cx="80"
              cy="80"
              r="70"
              fill="none"
              stroke="url(#miratymzOrbitGrad)"
              strokeWidth="3"
              strokeLinecap="round"
              className="animate-intro-orbit-draw"
            />
          </svg>

          {/* Orbiting Official Python Emblem / Snake Motion */}
          {variant !== 'admin' && (
            <div className="absolute inset-0 animate-intro-spin pointer-events-none">
              <div className="w-8 h-8 rounded-full bg-slate-950 border border-emerald-400/70 shadow-lg shadow-emerald-500/30 flex items-center justify-center -mt-3 mx-auto">
                <img
                  src="/images/python-official.svg"
                  alt=""
                  className="w-5 h-5"
                />
              </div>
            </div>
          )}

          {/* Core Emblem */}
          {variant === 'admin' ? (
            <div className="w-20 h-20 rounded-2xl bg-gradient-to-br from-brand-800 to-emerald-700 border border-emerald-400/50 flex items-center justify-center shadow-2xl">
              <Shield className="w-10 h-10 text-gold-400" />
            </div>
          ) : (
            <img
              src="/images/miratymz-logo.jpg"
              alt="MiraTymz Programming Academy"
              className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-emerald-400/60 shadow-2xl shadow-emerald-950/90"
            />
          )}
        </div>

        {/* Brand Typography & Terminal Status */}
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

        {/* Coordinated Terminal Prompt + Progress Sweep */}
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
