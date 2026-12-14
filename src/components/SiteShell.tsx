'use client';

import { useState, useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';
import { Terminal, ShieldCheck, Mail, Phone, MapPin, MessageCircle, Flame, Clock, Menu, X, FileText, ChevronDown, Code2, User as UserIcon } from 'lucide-react';
import type { PublicPromoData } from '@/lib/promo';
import { getBrowserSupabase } from '@/lib/supabase';
import BrandIntroOverlay from './BrandIntroOverlay';
import DraggableWhatsApp from './DraggableWhatsApp';
import { SantaCapIcon, isChristmasPeriod } from './ChristmasSnow';
import AmbassadorHubModal from './AmbassadorHubModal';
import PwaInstallPrompt from './PwaInstallPrompt';

export default function SiteShell({
  children,
  initialPromo,
}: {
  children: React.ReactNode;
  initialPromo?: PublicPromoData;
}) {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith('/miraadmintymz') || pathname?.startsWith('/admin');
  const isPortalRoute = pathname?.startsWith('/portal');
  const [isPortalSignedIn, setIsPortalSignedIn] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [resourcesOpen, setResourcesOpen] = useState(false);
  const resourcesRef = useRef<HTMLDivElement | null>(null);
  const [generalUser, setGeneralUser] = useState<{ email: string; name: string } | null>(null);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (resourcesRef.current && !resourcesRef.current.contains(e.target as Node)) {
        setResourcesOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setResourcesOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDocClick);
      document.removeEventListener('keydown', onKey);
    };
  }, []);
  const [ambassadorModalOpen, setAmbassadorModalOpen] = useState(false);
  const [journeyNudge, setJourneyNudge] = useState<{ text: string; href: string; cta: string } | null>(null);

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    let active = true;
    const syncUser = (u: any) => {
      if (!active) return;
      if (u) {
        const name = String(u.user_metadata?.display_name || u.user_metadata?.full_name || u.email?.split('@')[0] || 'Account');
        setGeneralUser({ email: u.email || '', name });
      } else {
        setGeneralUser(null);
      }
    };
    supabase.auth.getSession().then(({ data }) => syncUser(data.session?.user || null));
    const { data: sub } = supabase.auth.onAuthStateChange((_ev, session) => syncUser(session?.user || null));
    return () => {
      active = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  // Close mobile menu on route change, sync portal auth, track referral & page_view, and compute smart nudge
  useEffect(() => {
    setMobileMenuOpen(false);
    setResourcesOpen(false);
    if (typeof window === 'undefined') return;
    setIsPortalSignedIn(Boolean(localStorage.getItem('miratymz_portal_student')));

    // 1. Capture ?ref=AMB_CODE
    const params = new URLSearchParams(window.location.search);
    const refParam = params.get('ref');
    if (refParam && refParam.trim()) {
      const cleanRef = refParam.trim().toUpperCase().replace(/[^A-Z0-9-]/g, '').slice(0, 20);
      if (cleanRef) {
        localStorage.setItem('miratymz_ref', cleanRef);
        const refKey = `miratymz_ref_clicked_${cleanRef}`;
        if (!sessionStorage.getItem(refKey)) {
          sessionStorage.setItem(refKey, '1');
          fetch('/api/growth/track', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ event: 'referral_click', ref_code: cleanRef }),
          }).catch(() => {});
        }
      }
    }

    // 2. Deduplicated privacy-first page_view tracking per route per session
    const routePath = pathname || '/';
    const pvKey = `miratymz_pv_${routePath}`;
    if (!sessionStorage.getItem(pvKey)) {
      sessionStorage.setItem(pvKey, '1');
      const isReturning = Boolean(localStorage.getItem('miratymz_visited_before'));
      localStorage.setItem('miratymz_visited_before', '1');
      fetch('/api/growth/track', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ event: 'page_view', route: routePath, returning: isReturning }),
      }).catch(() => {});
    }

    // 3. Context-aware, non-spammy Journey Nudge (only on /, /courses, or /quiz)
    const dismissed = sessionStorage.getItem('miratymz_nudge_dismissed');
    const alreadyReg = localStorage.getItem('miratymz_journey_registered');
    if (dismissed || alreadyReg || !['/', '/courses'].includes(routePath)) {
      setJourneyNudge(null);
      return;
    }
    if (localStorage.getItem('miratymz_journey_reg_started')) {
      setJourneyNudge({
        text: 'Left off on your Python registration?',
        href: '/register',
        cta: 'Resume Enrollment',
      });
    } else if (localStorage.getItem('miratymz_journey_quiz_done')) {
      setJourneyNudge({
        text: 'Enjoyed the Python Quiz? Join our 8-week cohort!',
        href: '/register',
        cta: 'Enroll Now',
      });
    } else {
      setJourneyNudge(null);
    }
  }, [pathname]);

  useEffect(() => {
    const handler = (e: Event) => {
      const custom = e as CustomEvent<{ signedIn?: boolean }>;
      setIsPortalSignedIn(Boolean(custom.detail?.signedIn));
    };
    window.addEventListener('miratymz-portal-auth', handler);
    return () => window.removeEventListener('miratymz-portal-auth', handler);
  }, []);

  // Promotional Urgency & Countdown State - initialized from server data to prevent flash of wrong content
  const [promo, setPromo] = useState<{
    enabled: boolean;
    slots: number;
    unibenFee: number;
    expiresAt: string;
  }>({
    enabled: initialPromo ? initialPromo.isOfferActive : true,
    slots: initialPromo?.limitedOfferSlots || 7,
    unibenFee: initialPromo ? initialPromo.unibenFee : 5950,
    expiresAt: initialPromo?.expiresAt || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
  });

  const [timeLeft, setTimeLeft] = useState<{
    days: number;
    hours: number;
    minutes: number;
    seconds: number;
    isExpired: boolean;
  }>(() => {
    if (initialPromo && !initialPromo.isOfferActive) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
    }
    const diff =
      (initialPromo?.expiresAt ? new Date(initialPromo.expiresAt).getTime() : Date.now() + 72 * 3600 * 1000) -
      Date.now();
    if (diff <= 0) {
      return { days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true };
    }
    return {
      days: Math.floor(diff / (1000 * 60 * 60 * 24)),
      hours: Math.floor((diff / (1000 * 60 * 60)) % 24),
      minutes: Math.floor((diff / 1000 / 60) % 60),
      seconds: Math.floor((diff / 1000) % 60),
      isExpired: false,
    };
  });

  // Fetch live promo settings on mount to catch any background updates
  useEffect(() => {
    async function loadSettings() {
      try {
        const res = await fetch('/api/admin/settings');
        const data = await res.json();
        if (data.promoSettings) {
          const isOfferActive = data.isOfferActive !== false;
          setPromo({
            enabled: isOfferActive,
            slots: Number(data.promoSettings.limitedOfferSlots) || 7,
            unibenFee: Number(data.effectiveFees?.uniben || data.promoSettings.unibenDiscountFee) || 5950,
            expiresAt: data.promoSettings.expiresAt || new Date(Date.now() + 72 * 3600 * 1000).toISOString(),
          });
        }
      } catch {
        // Fall back to default
      }
    }
    loadSettings();
  }, []);

  // Live countdown timer interval
  useEffect(() => {
    const calculateTime = () => {
      const difference = new Date(promo.expiresAt).getTime() - Date.now();
      if (difference <= 0 || !promo.enabled) {
        setTimeLeft({ days: 0, hours: 0, minutes: 0, seconds: 0, isExpired: true });
        return;
      }
      const days = Math.floor(difference / (1000 * 60 * 60 * 24));
      const hours = Math.floor((difference / (1000 * 60 * 60)) % 24);
      const minutes = Math.floor((difference / 1000 / 60) % 60);
      const seconds = Math.floor((difference / 1000) % 60);
      setTimeLeft({ days, hours, minutes, seconds, isExpired: false });
    };

    calculateTime();
    const interval = setInterval(calculateTime, 1000);
    return () => clearInterval(interval);
  }, [promo.expiresAt, promo.enabled]);

  // WhatsApp DM prefilled URL
  const whatsappUrl =
    'https://wa.me/2348168575186?text=Hello%20MiraTymz%20Academy%2C%20I%20have%20an%20inquiry%20regarding%20the%20Python%20Mastery%20Training.';

  const hidePublicChrome = isAdminRoute || (isPortalRoute && isPortalSignedIn);

  return (
    <>
      {isAdminRoute ? (
        <BrandIntroOverlay variant="admin" />
      ) : !hidePublicChrome ? (
        <BrandIntroOverlay variant="student" />
      ) : null}

      {!hidePublicChrome && (
        <>
          {/* Top Notification Bar with Live Urgency Countdown */}
      <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-brand-950 text-brand-300 text-xs py-2 px-3 text-center font-medium border-b border-brand-900/60 flex flex-wrap items-center justify-center gap-1.5 sm:gap-2 leading-tight">
        {!timeLeft.isExpired ? (
          <>
            <span className="bg-amber-500 text-brand-950 text-[10px] font-black px-2.5 py-0.5 rounded-full uppercase tracking-wider inline-flex items-center gap-1 shrink-0 animate-pulse">
              <Flame className="w-3.5 h-3.5 text-red-700 animate-pulse" />
              <span>🔥 ONLY {promo.slots} SEATS LEFT</span>
            </span>
            <span className="text-slate-200">
              UNIBEN 30% Subsidy Active (₦{promo.unibenFee.toLocaleString()}) &bull; Ends In:
            </span>
            <span className="font-mono font-black text-gold-400 bg-brand-900/90 px-2 py-0.5 rounded border border-brand-700/60 text-[11px] tracking-wider shrink-0">
              {String(timeLeft.days).padStart(2, '0')}d : {String(timeLeft.hours).padStart(2, '0')}h :{' '}
              {String(timeLeft.minutes).padStart(2, '0')}m : {String(timeLeft.seconds).padStart(2, '0')}s
            </span>
            <Link
              href="/register"
              className="text-gold-400 hover:text-white font-extrabold underline transition whitespace-nowrap ml-1"
            >
              Claim Offer &rarr;
            </Link>
          </>
        ) : (
          <>
            <span className="bg-emerald-500 text-brand-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider shrink-0">
              Enrollment Open
            </span>
            <span>
              Cohort Admission Open &bull; Register Now to Join Early
            </span>
            <Link href="/register" className="text-gold-400 font-bold underline hover:text-white transition whitespace-nowrap">
              Enroll Now &rarr;
            </Link>
          </>
        )}
      </div>

      {/* Navigation Header — Option A Clean Modern Academy Layout */}
      <header className="sticky top-0 z-50 w-full bg-white/95 backdrop-blur-md border-b border-slate-200/90">
        {/* Subtle Secondary Utility Row (Desktop only) */}
        <div className="hidden lg:block bg-slate-50/90 border-b border-slate-200/70">
          <div className="max-w-7xl mx-auto px-6 lg:px-8 h-9 flex items-center justify-end gap-5 text-xs font-medium text-slate-600">
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 hover:text-emerald-700 transition whitespace-nowrap"
              title="Chat with Admissions on WhatsApp"
            >
              <img src="/images/whatsapp-official.svg" alt="WhatsApp" className="w-3.5 h-3.5 shrink-0" />
              <span>WhatsApp</span>
            </a>
            <Link
              href="/status"
              className="inline-flex items-center gap-1.5 hover:text-brand-700 transition whitespace-nowrap"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-brand-600 shrink-0" />
              <span>Check Status</span>
            </Link>
            <Link
              href="/account"
              className="inline-flex items-center gap-1.5 hover:text-brand-800 font-semibold text-slate-700 transition whitespace-nowrap"
              title={generalUser ? `Signed in as ${generalUser.email}` : 'Sign in or create a free account'}
            >
              <UserIcon className="w-3.5 h-3.5 text-brand-700 shrink-0" />
              <span className="max-w-[140px] truncate">{generalUser ? generalUser.name : 'Sign In'}</span>
            </Link>
          </div>
        </div>

        {/* Main Header Row */}
        <div className="max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4 min-w-0">
          {/* Left: Official Logo & Academy Name */}
          <Link href="/" className="flex items-center gap-2.5 group min-w-0">
            <div className="relative w-9 h-9 sm:w-10 sm:h-10 rounded-xl overflow-visible shrink-0">
              {isChristmasPeriod() && (
                <SantaCapIcon className="w-6 h-6 absolute -top-3 -right-2 rotate-12 pointer-events-none drop-shadow z-10" />
              )}
              <img
                src="/images/miratymz-logo.jpg"
                alt="MiraTymz Programming Academy Logo"
                className="w-9 h-9 sm:w-10 sm:h-10 rounded-xl object-cover border border-brand-700/40 shadow-sm group-hover:scale-105 transition"
              />
            </div>
            <div className="flex flex-col min-w-0">
              <span className="font-bold text-sm sm:text-lg tracking-tight text-slate-900 leading-none truncate">
                MiraTymz
              </span>
              <span className="text-[9px] sm:text-[10px] uppercase font-semibold tracking-wider text-brand-700 truncate mt-0.5">
                Programming Academy
              </span>
            </div>
          </Link>

          {/* Center: Clean Desktop Navigation + Resources Dropdown */}
          <nav className="hidden lg:flex items-center gap-7 text-sm font-medium text-slate-600 whitespace-nowrap">
            <Link href="/courses" className="hover:text-brand-800 transition">
              Courses
            </Link>
            <Link href="/quiz" className="hover:text-brand-800 transition">
              Python Quiz
            </Link>
            <Link href="/#curriculum" className="hover:text-brand-800 transition">
              Curriculum
            </Link>

            <div ref={resourcesRef} className="relative">
              <button
                type="button"
                onClick={() => setResourcesOpen((o) => !o)}
                aria-expanded={resourcesOpen}
                aria-haspopup="menu"
                className="inline-flex items-center gap-1 hover:text-brand-800 transition py-2"
              >
                <span>Resources</span>
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ${
                    resourcesOpen ? 'rotate-180 text-brand-700' : ''
                  }`}
                />
              </button>

              {resourcesOpen && (
                <div
                  role="menu"
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 w-56 rounded-2xl bg-white border border-slate-200 shadow-xl py-2 z-50 animate-in fade-in slide-in-from-top-1 duration-150"
                >
                  <Link
                    role="menuitem"
                    href="/arena"
                    onClick={() => setResourcesOpen(false)}
                    className="block px-4 py-2.5 text-sm font-semibold text-brand-800 hover:bg-brand-50 transition"
                  >
                    Coding Arena
                  </Link>
                  <Link
                    role="menuitem"
                    href="/#revision-videos"
                    onClick={() => setResourcesOpen(false)}
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-brand-800 transition"
                  >
                    Class Recordings
                  </Link>
                  <Link
                    role="menuitem"
                    href="/#pricing"
                    onClick={() => setResourcesOpen(false)}
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-brand-800 transition"
                  >
                    Fees &amp; Offers
                  </Link>
                  <Link
                    role="menuitem"
                    href="/ambassador"
                    onClick={() => setResourcesOpen(false)}
                    className="block px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50 hover:text-brand-800 transition"
                  >
                    Ambassadors
                  </Link>
                  <div className="my-1.5 border-t border-slate-100" />
                  <Link
                    role="menuitem"
                    href="/portal"
                    onClick={() => setResourcesOpen(false)}
                    className="flex items-center justify-between px-4 py-2.5 text-sm font-semibold text-emerald-800 hover:bg-emerald-50 transition"
                  >
                    <span>Student Portal</span>
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  </Link>
                  <Link
                    role="menuitem"
                    href="/#faq"
                    onClick={() => setResourcesOpen(false)}
                    className="block px-4 py-2 text-xs text-slate-500 hover:bg-slate-50 hover:text-slate-800 transition"
                  >
                    FAQ &amp; Help
                  </Link>
                </div>
              )}
            </div>
          </nav>

          {/* Right: Primary Highlighted CTA + Mobile Menu Trigger */}
          <div className="flex items-center gap-2 shrink-0">
            <Link
              href="/register"
              className="bg-brand-800 hover:bg-brand-900 text-white text-xs sm:text-sm font-semibold px-4 sm:px-5 py-2 sm:py-2.5 rounded-xl shadow-sm hover:shadow transition inline-flex items-center gap-1.5 whitespace-nowrap"
            >
              <span>Enroll Now</span>
              <span className="hidden sm:inline">&rarr;</span>
            </Link>

            <button
              type="button"
              onClick={() => setMobileMenuOpen((prev) => !prev)}
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileMenuOpen}
              className="lg:hidden px-2.5 py-2 rounded-xl border border-brand-200 bg-brand-50 text-brand-900 hover:bg-brand-100 transition flex items-center gap-1 text-xs font-extrabold"
            >
              {mobileMenuOpen ? (
                <X className="w-4 h-4" />
              ) : (
                <>
                  <Menu className="w-4 h-4" />
                  <span>Menu</span>
                  <ChevronDown className="w-3.5 h-3.5 text-brand-700 animate-bounce" />
                </>
              )}
            </button>
          </div>
        </div>

        {/* Mobile Quick-Access Strip (Always visible on phones so Portal & Catalog are unmistakable) */}
        <div className="lg:hidden w-full max-w-full border-t border-slate-100 bg-slate-50/95 px-3 py-2 flex items-center gap-2 overflow-x-auto no-scrollbar">
          <Link
            href="/portal"
            className="inline-flex items-center gap-1.5 bg-emerald-600 text-white text-[11px] font-black px-3 py-1.5 rounded-full shadow-sm whitespace-nowrap shrink-0"
          >
            <span className="relative flex h-2 w-2">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-white opacity-80" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-white" />
            </span>
            <Code2 className="w-3 h-3" />
            <span>Student Portal</span>
          </Link>
          <Link
            href="/courses"
            className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-800 text-[11px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
          >
            <span>Course Catalog</span>
          </Link>
          <Link
            href="/quiz"
            className="inline-flex items-center gap-1 bg-gold-50 border border-gold-300 text-amber-900 text-[11px] font-extrabold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
          >
            <span>Python Quiz</span>
          </Link>
          <Link
            href="/status"
            className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-800 text-[11px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
          >
            <span>Check Status</span>
          </Link>
          <Link
            href="/#curriculum"
            className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-800 text-[11px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
          >
            <span>8-Week Roadmap</span>
          </Link>
          <Link
            href="/#revision-videos"
            className="inline-flex items-center gap-1 bg-white border border-slate-200 text-slate-800 text-[11px] font-bold px-3 py-1.5 rounded-full whitespace-nowrap shrink-0"
          >
            <span>Class Recordings</span>
          </Link>
        </div>

        {/* Compact 2-Column Mobile Navigation Drawer */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-white border-t border-slate-200 px-3.5 py-3.5 space-y-2.5 shadow-xl animate-in fade-in slide-in-from-top-2 duration-200">
            <div className="grid grid-cols-2 gap-2">
              <Link
                href="/courses"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-brand-900 bg-brand-50 border border-brand-100 hover:bg-brand-100 transition text-center"
              >
                Course Catalog
              </Link>
              <Link
                href="/portal"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition text-center"
              >
                Student Portal
              </Link>
              <Link
                href="/quiz"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-amber-900 bg-amber-50 border border-amber-200 hover:bg-amber-100 transition text-center"
              >
                Python Quiz
              </Link>
              <Link
                href="/#pricing"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-center"
              >
                Fees &amp; Tracks
              </Link>
              <Link
                href="/#curriculum"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-center"
              >
                8-Week Syllabus
              </Link>
              <Link
                href="/arena"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-sky-900 bg-sky-50 border border-sky-200 hover:bg-sky-100 transition text-center"
              >
                Coding Arena
              </Link>
              <Link
                href="/#revision-videos"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-center"
              >
                Class Recordings
              </Link>
              <Link
                href="/#faq"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-bold text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 transition text-center"
              >
                FAQ
              </Link>
              <Link
                href="/ambassador"
                onClick={() => setMobileMenuOpen(false)}
                className="px-3 py-2.5 rounded-xl text-xs font-extrabold text-emerald-900 bg-emerald-50 border border-emerald-200 hover:bg-emerald-100 transition text-center"
              >
                Ambassadors
              </Link>
            </div>

            <div className="grid grid-cols-3 gap-2 pt-1.5 border-t border-slate-100">
              <Link
                href="/account"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center text-xs font-bold py-2 px-2 rounded-xl border border-brand-200 bg-brand-50 text-brand-900 hover:bg-brand-100 transition truncate"
              >
                {generalUser ? generalUser.name : 'Sign In'}
              </Link>
              <Link
                href="/status"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center text-xs font-bold py-2 px-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-slate-50 transition"
              >
                Status
              </Link>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setMobileMenuOpen(false)}
                className="text-center text-xs font-bold py-2 px-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition"
              >
                WhatsApp
              </a>
            </div>
          </div>
        )}
      </header>
        </>
      )}

      {/* Main Content (always rendered in the same tree position to prevent remounting on auth change) */}
      <main className={hidePublicChrome ? 'flex-1 bg-slate-100 min-h-screen' : 'flex-1'}>
        {children}
      </main>

      {!hidePublicChrome && (
        <>
          {/* ============================================================ */}
          {/* DRAGGABLE FLOATING WHATSAPP CHAT WIDGET                      */}
          {/* ============================================================ */}
          <DraggableWhatsApp whatsappUrl={whatsappUrl} />

          {/* Context-Aware, Dismissible Journey Nudge (Positioned above bottom bar on mobile to never collide with WhatsApp widget) */}
          {journeyNudge && (
            <div className="fixed bottom-20 left-3 right-3 sm:right-auto sm:bottom-5 sm:left-6 z-40 sm:max-w-xs bg-brand-950/95 backdrop-blur border border-emerald-500/40 text-white rounded-2xl px-3.5 py-2.5 shadow-2xl flex items-center justify-between gap-2.5 text-xs">
              <span className="text-slate-200 font-semibold leading-snug">{journeyNudge.text}</span>
              <Link
                href={journeyNudge.href}
                className="bg-emerald-500 hover:bg-emerald-400 text-brand-950 font-black px-2.5 py-1.5 rounded-xl whitespace-nowrap shrink-0 transition"
              >
                {journeyNudge.cta}
              </Link>
              <button
                type="button"
                aria-label="Dismiss tip"
                onClick={() => {
                  sessionStorage.setItem('miratymz_nudge_dismissed', '1');
                  setJourneyNudge(null);
                }}
                className="text-slate-400 hover:text-white p-0.5 shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          <AmbassadorHubModal
            open={ambassadorModalOpen}
            onClose={() => setAmbassadorModalOpen(false)}
          />

          {/* Footer */}
      <footer className="bg-brand-950 text-slate-300 border-t border-brand-900 pt-16 pb-12 mt-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-4 gap-10 pb-12 border-b border-brand-900/60">
            <div className="space-y-4 md:col-span-2">
              <div className="flex items-center gap-3">
                <img
                  src="/images/miratymz-logo.jpg"
                  alt="MiraTymz Programming Academy"
                  className="w-10 h-10 rounded-xl object-cover border border-brand-700 shrink-0"
                />
                <div className="flex flex-col">
                  <span className="font-extrabold text-lg text-white">MiraTymz Programming Academy</span>
                  <span className="text-[10px] uppercase font-bold tracking-widest text-brand-400">
                    Empowering Tech Leaders
                  </span>
                </div>
              </div>
              <p className="text-sm text-slate-400 max-w-sm leading-relaxed">
                Transforming curious beginners into job-ready software developers through disciplined coding fundamentals, architecture, and live mentor-led project delivery.
              </p>
              <div className="text-xs text-gold-400 font-bold flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span>Special University of Benin 30% Subsidy Active</span>
              </div>
            </div>

            <div>
              <h4 className="text-xs uppercase font-extrabold tracking-wider text-white mb-4">
                Curriculum Tracks
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400 font-medium">
                <li>Core Syntax &amp; Logic</li>
                <li>Object-Oriented Programming</li>
                <li>Data Structures &amp; Algorithms</li>
                <li>File Automation &amp; APIs</li>
                <li>Database Engineering (SQL)</li>
                <li>Web Apps &amp; Capstone Project</li>
              </ul>
            </div>

            <div>
              <h4 className="text-xs uppercase font-extrabold tracking-wider text-white mb-4">
                Admissions &amp; Support
              </h4>
              <ul className="space-y-2.5 text-xs text-slate-400">
                <li className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-brand-400 shrink-0" />
                  <a href="mailto:miraclemira231@gmail.com" className="hover:text-white transition">
                    miraclemira231@gmail.com
                  </a>
                </li>
                <li>
                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex flex-wrap items-center gap-2 text-slate-300 hover:text-emerald-400 transition group"
                  >
                    <img src="/images/whatsapp-official.svg" alt="WhatsApp" className="w-4 h-4 shrink-0 group-hover:scale-110 transition" />
                    <span>+234 816 8575 186</span>
                    <span className="text-[10px] font-black text-emerald-400 bg-emerald-950/80 px-2 py-0.5 rounded-full border border-emerald-800 whitespace-nowrap">
                      WhatsApp DM &rarr;
                    </span>
                  </a>
                </li>
                <li className="flex items-center gap-2">
                  <MapPin className="w-4 h-4 text-brand-400 shrink-0" />
                  <span>University of Benin, Benin City</span>
                </li>
                <li className="pt-2">
                  <Link
                    href="/status"
                    className="inline-block bg-brand-900 hover:bg-brand-800 text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-brand-700 transition"
                  >
                    Check Admission Status &rarr;
                  </Link>
                </li>
              </ul>
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500 gap-4">
            <p>&copy; {new Date().getFullYear()} MiraTymz Academy. All rights reserved.</p>
            <div className="flex flex-wrap items-center justify-center sm:justify-end gap-x-5 gap-y-2">
              <Link href="/#curriculum" className="hover:text-slate-300 transition">
                Curriculum
              </Link>
              <Link href="/#pricing" className="hover:text-slate-300 transition">
                Fees
              </Link>
              <Link href="/status" className="hover:text-slate-300 transition">
                Verification Portal
              </Link>
              <button
                type="button"
                onClick={() => setAmbassadorModalOpen(true)}
                className="text-emerald-400 hover:text-emerald-300 font-bold transition"
              >
                Code Ambassador Programme
              </button>
            </div>
          </div>
        </div>
      </footer>
        </>
      )}
      {!isAdminRoute && <PwaInstallPrompt />}
    </>
  );
}
