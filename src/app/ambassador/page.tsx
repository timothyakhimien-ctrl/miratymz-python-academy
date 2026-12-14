'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { Award, Check, Copy, Share2, Users, Sparkles, Loader2, ArrowRight, ShieldCheck } from 'lucide-react';

export default function AmbassadorPage() {
  const [nameInput, setNameInput] = useState('');
  const [lookupCode, setLookupCode] = useState('');
  const [ambassador, setAmbassador] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copiedLink, setCopiedLink] = useState<'home' | 'quiz' | null>(null);

  const loadAmbassadorByCode = async (code: string) => {
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch(`/api/growth/ambassador?code=${encodeURIComponent(code)}`, { cache: 'no-store' });
      const data = await res.json();
      if (data.exists && data.ambassador) {
        setAmbassador(data.ambassador);
        localStorage.setItem('miratymz_own_ambassador_code', data.ambassador.code);
      } else {
        setErrorMsg(`No Ambassador profile found for code "${code}". Create a new one below!`);
      }
    } catch {
      setErrorMsg('Could not check code right now.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const saved = localStorage.getItem('miratymz_own_ambassador_code');
    if (saved) {
      loadAmbassadorByCode(saved);
    }
  }, []);

  const handleClaim = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setLoading(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/growth/ambassador', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: nameInput.trim() }),
      });
      const data = await res.json();
      if (res.ok && data.ambassador) {
        setAmbassador(data.ambassador);
        localStorage.setItem('miratymz_own_ambassador_code', data.ambassador.code);
      } else {
        setErrorMsg(data.error || 'Could not create ambassador code.');
      }
    } catch {
      setErrorMsg('Network error creating ambassador code.');
    } finally {
      setLoading(false);
    }
  };

  const homeUrl = ambassador ? `https://miratymz-python-academy.vercel.app/?ref=${ambassador.code}` : '';
  const quizUrl = ambassador ? `https://miratymz-python-academy.vercel.app/quiz?ref=${ambassador.code}` : '';

  const copyUrl = (type: 'home' | 'quiz', url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedLink(type);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  return (
    <div className="min-h-screen bg-slate-50 pb-20">
      <section className="bg-gradient-to-br from-brand-950 via-slate-900 to-emerald-950 text-white py-12 sm:py-16 border-b border-slate-800">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center space-y-4">
          <span className="inline-flex items-center gap-2 bg-emerald-950/90 border border-emerald-500/40 px-3.5 py-1.5 rounded-full text-xs font-bold text-emerald-300">
            <Sparkles className="w-3.5 h-3.5 text-gold-400" />
            <span>MIRATYMZ CODE AMBASSADOR PROGRAMME</span>
          </span>
          <h1 className="text-3xl sm:text-5xl font-black tracking-tight">
            Share Python. Earn Recognition.
          </h1>
          <p className="text-sm sm:text-base text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Whether you are an enrolled student or a Python Quiz challenger, claim your personal Ambassador Code, invite classmates, and unlock verified rewards as they enrol.
          </p>
        </div>
      </section>

      <section className="max-w-4xl mx-auto px-4 sm:px-6 py-10 space-y-8">
        {/* Tier Roadmap */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {[
            {
              tier: 'Bronze Ambassador',
              req: '2 Verified Paid Enrolments',
              perk: 'Special Ambassador Tuition Perk / Bonus Study Pack',
              badgeImg: '/images/tiers/bronze.png',
              style: 'border-emerald-200 bg-emerald-50/70 text-emerald-950',
            },
            {
              tier: 'Silver Ambassador',
              req: '5 Verified Paid Enrolments',
              perk: 'Bonus Course Track Access + Certificate Highlight',
              badgeImg: '/images/tiers/silver.png',
              style: 'border-sky-200 bg-sky-50/70 text-sky-950',
            },
            {
              tier: 'Gold Code Ambassador',
              req: '10+ Verified Paid Enrolments',
              perk: 'Top Mentor Recognition + Portfolio Spotlight',
              badgeImg: '/images/tiers/gold.png',
              style: 'border-amber-300 bg-amber-50/80 text-amber-950',
            },
          ].map((item) => (
            <div key={item.tier} className={`rounded-2xl border border-b-4 p-5 space-y-2 shadow-sm ${item.style}`}>
              <div className="flex items-center justify-between gap-2">
                <div className="text-xs font-black uppercase tracking-wider opacity-75">{item.req}</div>
                <img src={item.badgeImg} alt={item.tier} className="w-9 h-9 object-contain shrink-0 drop-shadow-sm" />
              </div>
              <h3 className="text-base font-black">{item.tier}</h3>
              <p className="text-xs opacity-90 leading-relaxed">{item.perk}</p>
            </div>
          ))}
        </div>

        {/* Ambassador Dashboard / Claim Form */}
        <div className="bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-sm space-y-6">
          {loading && !ambassador ? (
            <div className="py-10 flex items-center justify-center gap-2 text-xs font-bold text-slate-500">
              <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
              <span>Loading Ambassador Dashboard...</span>
            </div>
          ) : ambassador ? (
            <div className="space-y-6">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-700">
                    {ambassador.tier?.title || 'Starter Ambassador'}
                  </span>
                  <h2 className="text-xl font-black text-slate-900">{ambassador.name}</h2>
                  <div className="text-xs font-mono font-bold text-brand-800 mt-0.5">
                    Ambassador Code: {ambassador.code}
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1 text-xs font-black px-3 py-1 rounded-full bg-white border border-emerald-200 text-emerald-800">
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Reward: {ambassador.reward_status || 'None'}</span>
                  </span>
                  {ambassador.reward_note && (
                    <div className="text-[11px] text-slate-600 mt-1">{ambassador.reward_note}</div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <span className="text-[11px] font-bold text-slate-500 block">Link Clicks</span>
                  <strong className="text-2xl font-black text-slate-900">{ambassador.clicks || 0}</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <span className="text-[11px] font-bold text-slate-500 block">Quiz Plays</span>
                  <strong className="text-2xl font-black text-sky-700">{ambassador.quiz_plays || 0}</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4">
                  <span className="text-[11px] font-bold text-slate-500 block">Registrations</span>
                  <strong className="text-2xl font-black text-amber-600">{ambassador.registrations || 0}</strong>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4">
                  <span className="text-[11px] font-bold text-emerald-700 block">Verified Paid</span>
                  <strong className="text-2xl font-black text-emerald-700">
                    {ambassador.verified_enrolments || 0}
                  </strong>
                </div>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  Your Personal Share Links
                </div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-xs font-mono text-slate-700 truncate flex-1">{quizUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyUrl('quiz', quizUrl)}
                    className="bg-brand-800 hover:bg-brand-900 text-white text-xs font-bold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 shrink-0"
                  >
                    {copiedLink === 'quiz' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink === 'quiz' ? 'Copied' : 'Copy Quiz Invite'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-3">
                  <span className="text-xs font-mono text-slate-700 truncate flex-1">{homeUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyUrl('home', homeUrl)}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-3.5 py-2 rounded-lg inline-flex items-center gap-1.5 shrink-0"
                  >
                    {copiedLink === 'home' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink === 'home' ? 'Copied' : 'Copy Academy Link'}</span>
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
                <span className="text-slate-500">{ambassador.tier?.rewardSummary}</span>
                <button
                  type="button"
                  onClick={() => {
                    localStorage.removeItem('miratymz_own_ambassador_code');
                    setAmbassador(null);
                  }}
                  className="text-slate-500 hover:text-slate-900 font-bold underline"
                >
                  Switch / Look Up Another Code
                </button>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
              <form onSubmit={handleClaim} className="space-y-4">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Award className="w-5 h-5 text-emerald-600" />
                  <span>Create New Ambassador Link</span>
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  No account required. Enter your name to get an instant referral code you can share on WhatsApp groups and Status.
                </p>
                <input
                  type="text"
                  required
                  placeholder="Your Full Name or Handle"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-4 py-3 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full bg-brand-800 hover:bg-brand-900 text-white font-black text-xs sm:text-sm py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2"
                >
                  <span>Claim My Ambassador Code</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </form>

              <div className="space-y-4 md:border-l md:border-slate-200 md:pl-8">
                <h2 className="text-lg font-black text-slate-900 flex items-center gap-2">
                  <Users className="w-5 h-5 text-brand-700" />
                  <span>Already Have a Code?</span>
                </h2>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Enrolled students can use their Tracking ID (or enter an existing Ambassador Code) to view live referral stats.
                </p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="e.g. MIRA-ADA123"
                    value={lookupCode}
                    onChange={(e) => setLookupCode(e.target.value)}
                    className="flex-1 px-4 py-3 rounded-xl border border-slate-300 text-sm font-mono uppercase"
                  />
                  <button
                    type="button"
                    onClick={() => lookupCode.trim() && loadAmbassadorByCode(lookupCode.trim())}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold text-xs px-4 rounded-xl"
                  >
                    Check
                  </button>
                </div>
                {errorMsg && <p className="text-xs text-red-600 font-semibold">{errorMsg}</p>}
              </div>
            </div>
          )}
        </div>

        <div className="text-center">
          <Link href="/quiz" className="text-xs font-extrabold text-brand-800 hover:underline">
            &larr; Play the Python Quiz &amp; Share Your Score Card
          </Link>
        </div>
      </section>
    </div>
  );
}
