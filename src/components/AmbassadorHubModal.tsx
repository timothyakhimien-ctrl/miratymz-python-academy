'use client';

import { useState, useEffect } from 'react';
import { Award, Copy, Check, X, Share2, Users, Sparkles, Loader2 } from 'lucide-react';

interface AmbassadorHubModalProps {
  open: boolean;
  onClose: () => void;
  defaultName?: string;
  defaultTrackingId?: string;
}

export default function AmbassadorHubModal({
  open,
  onClose,
  defaultName = '',
  defaultTrackingId = '',
}: AmbassadorHubModalProps) {
  const [nameInput, setNameInput] = useState(defaultName);
  const [ambassador, setAmbassador] = useState<any>(null);
  const [loading, setLoading] = useState(false);
  const [copiedLink, setCopiedLink] = useState<'home' | 'quiz' | null>(null);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return;
    const savedCode = localStorage.getItem('miratymz_own_ambassador_code') || defaultTrackingId;
    if (savedCode) {
      setLoading(true);
      fetch(`/api/growth/ambassador?code=${encodeURIComponent(savedCode)}`, { cache: 'no-store' })
        .then((r) => r.json())
        .then((d) => {
          if (d.exists && d.ambassador) {
            setAmbassador(d.ambassador);
            localStorage.setItem('miratymz_own_ambassador_code', d.ambassador.code);
          }
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [open, defaultTrackingId]);

  if (!open) return null;

  const handleClaimCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nameInput.trim() && !defaultTrackingId) return;
    setLoading(true);
    try {
      const res = await fetch('/api/growth/ambassador', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: nameInput.trim() || defaultName,
          tracking_id: defaultTrackingId || undefined,
          code: defaultTrackingId || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ambassador) {
        setAmbassador(data.ambassador);
        localStorage.setItem('miratymz_own_ambassador_code', data.ambassador.code);
      }
    } catch {}
    setLoading(false);
  };

  const homeUrl = ambassador
    ? `https://miratymz-python-academy.vercel.app/?ref=${ambassador.code}`
    : '';
  const quizUrl = ambassador
    ? `https://miratymz-python-academy.vercel.app/quiz?ref=${ambassador.code}`
    : '';

  const copyUrl = (type: 'home' | 'quiz', url: string) => {
    navigator.clipboard?.writeText(url);
    setCopiedLink(type);
    setTimeout(() => setCopiedLink(null), 2500);
  };

  return (
    <div className="fixed inset-0 z-[9995] bg-black/75 backdrop-blur-sm p-4 flex items-center justify-center overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-3xl max-w-lg w-full overflow-hidden shadow-2xl">
        <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-emerald-950 p-5 sm:p-6 text-white flex items-start justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-gold-400">
              <Sparkles className="w-3.5 h-3.5" />
              <span>MiraTymz Code Ambassador Programme</span>
            </div>
            <h3 className="text-lg sm:text-xl font-black mt-1">
              Invite Friends &amp; Earn Recognition
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-xl bg-white/10 text-slate-300 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {loading && !ambassador ? (
            <div className="py-10 flex items-center justify-center gap-2 text-slate-500 text-xs font-bold">
              <Loader2 className="w-5 h-5 animate-spin text-brand-700" />
              <span>Loading Ambassador Profile...</span>
            </div>
          ) : !ambassador ? (
            <form onSubmit={handleClaimCode} className="space-y-4">
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                Generate your personal <strong>Code Ambassador</strong> link in seconds—no registration required. Share the Python Quiz or Academy link with classmates and track verified enrolments!
              </p>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Your Full Name or Nickname *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Chinedu Okafor"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-brand-700"
                />
              </div>
              <button
                type="submit"
                disabled={loading}
                className="w-full bg-brand-800 hover:bg-brand-900 text-white font-black text-xs sm:text-sm py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2"
              >
                <Award className="w-4 h-4 text-gold-400" />
                <span>Generate My Ambassador Link</span>
              </button>
            </form>
          ) : (
            <div className="space-y-4">
              <div className="bg-emerald-50 border border-emerald-200 rounded-2xl p-4 flex items-center justify-between gap-3">
                <div>
                  <span className="text-[10px] font-black uppercase tracking-wider text-emerald-700">
                    {ambassador.tier?.title || 'Starter Ambassador'}
                  </span>
                  <div className="text-base font-black text-slate-900">{ambassador.name}</div>
                  <div className="text-xs font-mono font-bold text-brand-800">Code: {ambassador.code}</div>
                </div>
                <div className="w-11 h-11 rounded-2xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Users className="w-5 h-5" />
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-bold text-slate-500 block">Link Clicks</span>
                  <strong className="text-base font-black text-slate-900">{ambassador.clicks || 0}</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-bold text-slate-500 block">Quiz Plays</span>
                  <strong className="text-base font-black text-sky-700">{ambassador.quiz_plays || 0}</strong>
                </div>
                <div className="bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-bold text-slate-500 block">Signups</span>
                  <strong className="text-base font-black text-amber-600">{ambassador.registrations || 0}</strong>
                </div>
                <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-2.5">
                  <span className="text-[10px] font-bold text-emerald-700 block">Verified Paid</span>
                  <strong className="text-base font-black text-emerald-700">
                    {ambassador.verified_enrolments || 0}
                  </strong>
                </div>
              </div>

              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-700">Your Shareable Links</div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <span className="text-[11px] font-mono text-slate-700 truncate flex-1">{quizUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyUrl('quiz', quizUrl)}
                    className="bg-brand-800 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedLink === 'quiz' ? <Check className="w-3.5 h-3.5" /> : <Share2 className="w-3.5 h-3.5" />}
                    <span>{copiedLink === 'quiz' ? 'Copied' : 'Quiz Link'}</span>
                  </button>
                </div>
                <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl p-2.5">
                  <span className="text-[11px] font-mono text-slate-700 truncate flex-1">{homeUrl}</span>
                  <button
                    type="button"
                    onClick={() => copyUrl('home', homeUrl)}
                    className="bg-emerald-600 text-white text-[11px] font-bold px-3 py-1.5 rounded-lg inline-flex items-center gap-1 shrink-0"
                  >
                    {copiedLink === 'home' ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedLink === 'home' ? 'Copied' : 'Academy Link'}</span>
                  </button>
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Only genuine, admin-verified paid enrolments count toward Ambassador Tier upgrades (Bronze at 2, Silver at 5, Gold at 10 verified enrolments).
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
