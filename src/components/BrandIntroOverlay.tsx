'use client';

import { useState, useEffect } from 'react';
import { Terminal, Shield } from 'lucide-react';

interface BrandIntroOverlayProps {
  variant?: 'student' | 'admin';
}

export default function BrandIntroOverlay({ variant = 'student' }: BrandIntroOverlayProps) {
  const [visible, setVisible] = useState(false);
  const [fading, setFading] = useState(false);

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

    setVisible(true);
    const fadeTimer = setTimeout(() => setFading(true), 850);
    const hideTimer = setTimeout(() => setVisible(false), 1250);

    return () => {
      clearTimeout(fadeTimer);
      clearTimeout(hideTimer);
    };
  }, [variant]);

  if (!visible) return null;

  return (
    <div
      className={`fixed inset-0 z-[100] bg-slate-950 flex flex-col items-center justify-center px-6 transition-opacity duration-400 ${
        fading ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle geometric glow */}
      <div className="absolute w-72 h-72 rounded-full bg-emerald-500/15 blur-3xl animate-pulse pointer-events-none" />

      <div className="relative flex flex-col items-center text-center space-y-4">
        <div className="relative flex items-center justify-center animate-in zoom-in-95 duration-300">
          {variant === 'admin' ? (
            <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-brand-800 to-emerald-700 border border-emerald-400/40 flex items-center justify-center shadow-2xl shadow-emerald-950/60">
              <Shield className="w-8 h-8 text-gold-400" />
            </div>
          ) : (
            <div className="relative">
              <img
                src="/images/miratymz-logo.jpg"
                alt="MiraTymz Programming Academy"
                className="w-20 h-20 sm:w-24 sm:h-24 rounded-2xl object-cover border-2 border-emerald-400/50 shadow-2xl shadow-emerald-950/80"
              />
              <img
                src="/images/python-official.svg"
                alt="Python"
                className="w-8 h-8 absolute -bottom-2 -right-2 bg-slate-950 rounded-full p-1 border border-emerald-500/50 shadow-lg animate-bounce"
              />
            </div>
          )}
        </div>

        <div className="space-y-1">
          <div className="text-xl sm:text-2xl font-black tracking-tight text-white">
            MiraTymz{' '}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-gold-400 to-emerald-400">
              {variant === 'admin' ? 'Admin Console' : 'Programming Academy'}
            </span>
          </div>
          <p className="text-xs text-slate-400 font-semibold tracking-widest uppercase">
            {variant === 'admin' ? 'Admissions & Instructor Control' : 'Learn Today. Build Tomorrow.'}
          </p>
        </div>

        {/* Sleek loading bar */}
        <div className="w-44 h-1 bg-slate-800 rounded-full overflow-hidden mt-2">
          <div className="h-full bg-gradient-to-r from-emerald-400 via-gold-400 to-emerald-400 w-full animate-pulse" />
        </div>
      </div>
    </div>
  );
}
