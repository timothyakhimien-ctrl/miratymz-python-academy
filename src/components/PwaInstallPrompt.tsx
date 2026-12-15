'use client';

import { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Download, X, Share, PlusSquare } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

const DISMISS_KEY = 'miratymz_pwa_dismissed_at';
const DISMISS_COOLDOWN_MS = 7 * 24 * 60 * 60 * 1000;
const HIDDEN_ROUTE_PREFIXES = ['/quiz', '/arena', '/portal', '/register', '/admin'];

export default function PwaInstallPrompt() {
  const pathname = usePathname() || '';
  const isWorkspaceOrFormRoute = HIDDEN_ROUTE_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix)
  );
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [showBanner, setShowBanner] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const isStandalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as { standalone?: boolean }).standalone);
    if (isStandalone) return;

    try {
      const dismissedAt = Number(localStorage.getItem(DISMISS_KEY) || '0');
      if (dismissedAt && Date.now() - dismissedAt < DISMISS_COOLDOWN_MS) {
        return;
      }
    } catch {}

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !(window as { MSStream?: unknown }).MSStream;

    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
      setTimeout(() => setShowBanner(true), 4500);
    };

    const handleAppInstalled = () => {
      setShowBanner(false);
      setDeferredPrompt(null);
    };

    window.addEventListener('beforeinstallprompt', handleBeforeInstall);
    window.addEventListener('appinstalled', handleAppInstalled);

    let iosTimer: ReturnType<typeof setTimeout> | undefined;
    if (iosDevice) {
      setIsIos(true);
      iosTimer = setTimeout(() => setShowBanner(true), 6000);
    }

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleAppInstalled);
      if (iosTimer) clearTimeout(iosTimer);
    };
  }, []);

  const dismiss = () => {
    setShowBanner(false);
    setShowIosGuide(false);
    try {
      localStorage.setItem(DISMISS_KEY, String(Date.now()));
    } catch {}
  };

  const handleInstallClick = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      const { outcome } = await deferredPrompt.userChoice;
      if (outcome === 'accepted') {
        setShowBanner(false);
      }
      setDeferredPrompt(null);
    } else if (isIos) {
      setShowIosGuide((p) => !p);
    }
  };

  if (!showBanner || isWorkspaceOrFormRoute) return null;

  return (
    <div className="fixed bottom-20 sm:bottom-4 left-3 right-3 sm:right-auto sm:left-5 z-30 sm:max-w-sm bg-slate-950/95 backdrop-blur-md text-white border border-emerald-500/40 rounded-2xl p-3.5 shadow-2xl animate-in fade-in slide-in-from-bottom-4 duration-300">
      <div className="flex items-start gap-3">
        <img
          src="/images/miratymz-logo.jpg"
          alt="MiraTymz App"
          className="w-10 h-10 rounded-xl object-cover border border-emerald-400/40 shrink-0"
        />
        <div className="flex-1 min-w-0">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-black text-white truncate">Install MiraTymz App</span>
            <button
              type="button"
              onClick={dismiss}
              aria-label="Dismiss install prompt"
              className="text-slate-400 hover:text-white p-0.5 rounded transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          <p className="text-[11px] text-slate-300 leading-snug mt-0.5">
            Quick access to your Python Portal, Code Lab &amp; Daily Quiz from your home screen.
          </p>

          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={handleInstallClick}
              className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-black px-3 py-1.5 rounded-lg transition"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{isIos && !deferredPrompt ? 'How to Install' : 'Install App'}</span>
            </button>
            <button
              type="button"
              onClick={dismiss}
              className="text-[11px] font-semibold text-slate-400 hover:text-slate-200 px-2 py-1.5"
            >
              Not now
            </button>
          </div>

          {showIosGuide && (
            <div className="mt-2.5 pt-2 border-t border-slate-800 text-[11px] text-slate-300 space-y-1">
              <div className="flex items-center gap-1.5">
                <Share className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>1. Tap the <strong>Share</strong> icon in Safari.</span>
              </div>
              <div className="flex items-center gap-1.5">
                <PlusSquare className="w-3.5 h-3.5 text-gold-400 shrink-0" />
                <span>2. Select <strong>Add to Home Screen</strong>.</span>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
