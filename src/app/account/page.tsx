'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import type { User } from '@supabase/supabase-js';
import {
  User as UserIcon,
  Mail,
  Lock,
  LogOut,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Save,
  ShieldCheck,
  Sparkles,
  ArrowRight,
  KeyRound,
  Award,
  Code2,
  Eye,
  EyeOff,
} from 'lucide-react';
import { getBrowserSupabase } from '@/lib/supabase';

type AuthMode = 'signin' | 'signup' | 'forgot' | 'recovery';

export default function GeneralAccountPage() {
  const [user, setUser] = useState<User | null>(null);
  const [loadingSession, setLoadingSession] = useState(true);
  const [mode, setMode] = useState<AuthMode>('signin');

  // Auth form fields
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [signupFullName, setSignupFullName] = useState('');
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState('');
  const [authMessage, setAuthMessage] = useState('');
  const [needsVerificationEmail, setNeedsVerificationEmail] = useState(false);
  const [resendingEmail, setResendingEmail] = useState(false);

  const getSiteOrigin = () => {
    if (typeof window !== 'undefined' && window.location.origin) {
      return window.location.origin;
    }
    return process.env.NEXT_PUBLIC_SITE_URL || 'https://miratymz-python-academy.vercel.app';
  };

  // Profile fields
  const [fullName, setFullName] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [phone, setPhone] = useState('');
  const [bio, setBio] = useState('');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState('');
  const [profileError, setProfileError] = useState('');

  const loadUserProfile = async (currentUser: User) => {
    const meta = currentUser.user_metadata || {};
    setFullName(String(meta.full_name || ''));
    setDisplayName(String(meta.display_name || ''));
    setPhone(String(meta.phone || ''));
    setBio(String(meta.bio || ''));

    const supabase = getBrowserSupabase();
    if (!supabase) return;
    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('full_name, display_name, phone, bio')
        .eq('id', currentUser.id)
        .maybeSingle();

      if (!error && data) {
        if (data.full_name) setFullName(data.full_name);
        if (data.display_name) setDisplayName(data.display_name);
        if (data.phone) setPhone(data.phone);
        if (data.bio) setBio(data.bio);
      }
    } catch {
      // Gracefully fall back to user_metadata if profiles migration is not yet applied
    }
  };

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const urlMode = params.get('mode');
      if (urlMode === 'signup' || urlMode === 'signin' || urlMode === 'forgot' || urlMode === 'recovery') {
        setMode(urlMode);
      }
      if (params.get('verified') === '1') {
        setAuthMessage('Your email has been verified! Welcome to MiraTymz.');
      }
    }

    const supabase = getBrowserSupabase();
    if (!supabase) {
      setLoadingSession(false);
      return;
    }

    let mounted = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!mounted) return;
      const sessionUser = data.session?.user || null;
      setUser(sessionUser);
      if (sessionUser) {
        loadUserProfile(sessionUser);
      }
      setLoadingSession(false);
    });

    const { data: sub } = supabase.auth.onAuthStateChange((event, session) => {
      if (!mounted) return;
      const nextUser = session?.user || null;
      setUser(nextUser);
      if (event === 'PASSWORD_RECOVERY') {
        setMode('recovery');
      }
      if (nextUser) {
        loadUserProfile(nextUser);
      }
    });

    return () => {
      mounted = false;
      sub.subscription.unsubscribe();
    };
  }, []);

  const formatAuthError = (err: any, fallback: string) => {
    const raw = String(err?.message || fallback);
    const lower = raw.toLowerCase();
    if (lower.includes('rate limit') || lower.includes('429') || lower.includes('too many requests')) {
      return 'Email rate limit reached (Supabase default mailer only allows ~2 emails/hour). Configure Custom SMTP in Supabase or wait a few minutes before retrying.';
    }
    if (lower.includes('redirect') && lower.includes('not allowed')) {
      return 'This website URL is not in Supabase Redirect URLs allowlist yet. Add it in Supabase Auth → URL Configuration.';
    }
    if (lower.includes('error sending') || lower.includes('smtp') || lower.includes('unexpected_failure')) {
      return 'Email delivery is currently failing on the auth server (Custom SMTP needs to be verified in Supabase). Please try again shortly or contact admissions.';
    }
    return raw;
  };

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setAuthError('Authentication service is not configured on this environment.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    setNeedsVerificationEmail(false);
    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      setAuthMessage('Signed in successfully!');
    } catch (err: any) {
      const msg = formatAuthError(err, 'Invalid email or password.');
      if (msg.toLowerCase().includes('email not confirmed')) {
        setNeedsVerificationEmail(true);
        setAuthError('Your email is not verified yet. Please check your inbox or resend the verification link below.');
      } else {
        setAuthError(msg);
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleResendVerification = async () => {
    const supabase = getBrowserSupabase();
    if (!supabase || !email.trim()) {
      setAuthError('Enter your email address first so we can resend the verification link.');
      return;
    }
    setResendingEmail(true);
    setAuthError('');
    setAuthMessage('');
    try {
      const { error } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: `${getSiteOrigin()}/auth/callback` },
      });
      if (error) throw error;
      setAuthMessage('A fresh verification link has been sent! Check your inbox and spam folder.');
    } catch (err: any) {
      setAuthError(formatAuthError(err, 'Could not resend verification email right now.'));
    } finally {
      setResendingEmail(false);
    }
  };

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setAuthError('Authentication service is not configured on this environment.');
      return;
    }

    if (!signupFullName.trim() || signupFullName.trim().length < 2) {
      setAuthError('Please enter your full name.');
      return;
    }
    if (password.length < 6) {
      setAuthError('Password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      const redirectTo = `${getSiteOrigin()}/auth/callback`;
      const { data, error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: redirectTo,
          data: {
            full_name: signupFullName.trim(),
            display_name: signupFullName.trim().split(' ')[0],
            account_type: 'general',
          },
        },
      });
      if (error) throw error;

      if (data.session) {
        setAuthMessage('Account created and signed in!');
      } else {
        setNeedsVerificationEmail(true);
        setAuthMessage(
          'Account created! Please check your email inbox (and spam folder) for the verification link before signing in.'
        );
        setMode('signin');
      }
    } catch (err: any) {
      setAuthError(formatAuthError(err, 'Could not create account.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setAuthError('Authentication service is not configured on this environment.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      const redirectTo = `${getSiteOrigin()}/auth/callback?type=recovery`;
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
      if (error) throw error;
      setAuthMessage('Password reset instructions have been sent to your email address.');
    } catch (err: any) {
      setAuthError(formatAuthError(err, 'Could not send password reset email.'));
    } finally {
      setAuthBusy(false);
    }
  };

  const handleUpdatePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase) return;
    if (newPassword.length < 6) {
      setAuthError('New password must be at least 6 characters.');
      return;
    }

    setAuthBusy(true);
    setAuthError('');
    setAuthMessage('');
    try {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw error;
      setNewPassword('');
      setMode('signin');
      setAuthMessage('Your password has been updated successfully!');
      setProfileMsg('Your password has been updated successfully!');
    } catch (err: any) {
      setAuthError(err.message || 'Could not update password.');
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    const supabase = getBrowserSupabase();
    if (!supabase || !user) return;

    setSavingProfile(true);
    setProfileMsg('');
    setProfileError('');
    try {
      const cleanFull = fullName.trim();
      const cleanDisp = displayName.trim();
      const cleanPhone = phone.trim();
      const cleanBio = bio.trim();

      const { error: metaErr } = await supabase.auth.updateUser({
        data: {
          full_name: cleanFull,
          display_name: cleanDisp,
          phone: cleanPhone,
          bio: cleanBio,
        },
      });
      if (metaErr) throw metaErr;

      // Sync to public.profiles if the migration table exists (protected by RLS auth.uid() = id)
      const { error: tableErr } = await supabase.from('profiles').upsert(
        {
          id: user.id,
          full_name: cleanFull,
          display_name: cleanDisp,
          phone: cleanPhone,
          bio: cleanBio,
          account_type: 'general',
        },
        { onConflict: 'id' }
      );
      if (tableErr && !tableErr.message.includes('schema cache') && !tableErr.message.includes('does not exist')) {
        throw tableErr;
      }

      setProfileMsg('Profile saved successfully!');
    } catch (err: any) {
      setProfileError(err.message || 'Could not update profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSignOut = async () => {
    const supabase = getBrowserSupabase();
    if (supabase) {
      await supabase.auth.signOut();
    }
    setUser(null);
    setAuthMessage('You have been signed out.');
  };

  if (loadingSession) {
    return (
      <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center">
        <Loader2 className="w-7 h-7 animate-spin text-brand-700" />
      </div>
    );
  }

  // PASSWORD RECOVERY VIEW (even when temporary recovery session is active)
  if (mode === 'recovery' && user) {
    return (
      <div className="min-h-[80vh] bg-slate-50 flex items-center justify-center px-4 py-12">
        <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
          <div className="text-center space-y-1.5">
            <div className="w-12 h-12 rounded-2xl bg-brand-900 text-gold-400 flex items-center justify-center mx-auto">
              <KeyRound className="w-6 h-6" />
            </div>
            <h1 className="text-xl font-black text-slate-900">Set New Password</h1>
            <p className="text-xs text-slate-500">Enter a new password for {user.email}.</p>
          </div>

          {authError && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{authError}</span>
            </div>
          )}

          <form onSubmit={handleUpdatePassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">New Password (min 6 chars)</label>
              <div className="relative">
                <input
                  type={showNewPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowNewPassword((p) => !p)}
                  aria-label={showNewPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  {showNewPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full bg-brand-800 hover:bg-brand-900 text-white font-black text-sm py-3 rounded-xl shadow transition"
            >
              {authBusy ? 'Updating...' : 'Save New Password'}
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setAuthError('');
              }}
              className="w-full text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              Cancel &amp; Return to Account
            </button>
          </form>
        </div>
      </div>
    );
  }

  // AUTHENTICATED GENERAL USER PROFILE AREA
  if (user) {
    const isVerified = Boolean(user.email_confirmed_at);
    return (
      <div className="min-h-screen bg-slate-50 py-10 px-4 sm:px-6">
        <div className="max-w-4xl mx-auto space-y-6">
          {/* Header Card */}
          <div className="bg-gradient-to-r from-brand-950 via-slate-900 to-emerald-950 text-white rounded-3xl p-6 sm:p-8 shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[10px] font-black uppercase tracking-widest px-3 py-1 rounded-full">
                <UserIcon className="w-3.5 h-3.5" />
                <span>General Website Account</span>
              </div>
              <h1 className="text-2xl sm:text-3xl font-black">
                Welcome, {fullName || displayName || user.email?.split('@')[0]}
              </h1>
              <div className="flex flex-wrap items-center gap-3 text-xs text-slate-300">
                <span>{user.email}</span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black uppercase ${
                    isVerified ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
                  }`}
                >
                  {isVerified ? 'Email Verified' : 'Pending Email Verification'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSignOut}
              className="bg-white/10 hover:bg-red-500/20 border border-white/20 text-white text-xs font-bold px-4 py-2.5 rounded-xl transition inline-flex items-center gap-2 self-start sm:self-auto"
            >
              <LogOut className="w-4 h-4" />
              <span>Sign Out</span>
            </button>
          </div>

          {/* Account Separation Notice */}
          <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
            <div className="space-y-1">
              <div className="font-black text-amber-950 flex items-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-amber-700" />
                <span>General Account vs. Enrolled Student Portal</span>
              </div>
              <p className="text-amber-900/90 leading-relaxed">
                This is your free general website account. To unlock the paid <strong>8-Week Student Portal (/portal)</strong>, class recordings, and course PDFs, submit an academy registration and await payment approval.
              </p>
            </div>
            <div className="flex flex-wrap gap-2 shrink-0">
              <Link
                href="/register"
                className="bg-brand-800 hover:bg-brand-900 text-white font-extrabold px-4 py-2 rounded-xl transition inline-flex items-center gap-1.5"
              >
                <span>Enroll in 8-Week Course</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </Link>
              <Link
                href="/portal"
                className="bg-white border border-amber-300 text-amber-950 font-bold px-4 py-2 rounded-xl hover:bg-amber-100 transition"
              >
                Already Approved? Open /portal
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Profile Editor */}
            <form
              onSubmit={handleSaveProfile}
              className="lg:col-span-2 bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4"
            >
              <h2 className="text-base font-black text-slate-900">Your Profile Information</h2>

              {profileMsg && (
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-800 font-bold flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0" />
                  <span>{profileMsg}</span>
                </div>
              )}
              {profileError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-bold flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{profileError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Your full name"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Display Name (Quiz / Community)</label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. AdaDev"
                    className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Phone / WhatsApp (Optional)</label>
                <input
                  type="text"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 08123456789"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Short Bio / Learning Goal</label>
                <textarea
                  rows={3}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="What are you excited to build with Python?"
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs sm:text-sm px-5 py-3 rounded-xl shadow transition inline-flex items-center gap-2"
              >
                {savingProfile ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
                <span>{savingProfile ? 'Saving...' : 'Save Profile'}</span>
              </button>
            </form>

            {/* Quick Explorer Card */}
            <div className="bg-white border border-slate-200 rounded-3xl p-6 shadow-sm space-y-4">
              <h2 className="text-base font-black text-slate-900">Explore MiraTymz</h2>
              <div className="space-y-2.5">
                <Link
                  href="/quiz"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-400 transition text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-amber-500" />
                    <span>Play Python Quiz Arena</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </Link>
                <Link
                  href="/ambassador"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-400 transition text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <Award className="w-4 h-4 text-emerald-600" />
                    <span>Code Ambassador Hub</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </Link>
                <Link
                  href="/courses"
                  className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 border border-slate-200 hover:border-emerald-400 transition text-xs font-bold text-slate-800"
                >
                  <span className="flex items-center gap-2">
                    <Code2 className="w-4 h-4 text-brand-700" />
                    <span>Browse Course Catalog</span>
                  </span>
                  <ArrowRight className="w-4 h-4 text-slate-400" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // SIGN IN / SIGN UP / FORGOT PASSWORD GATE
  return (
    <div className="min-h-[82vh] bg-slate-50 flex items-center justify-center px-4 py-10">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-6 sm:p-8 shadow-xl space-y-5">
        <div className="text-center space-y-2">
          <div className="w-12 h-12 rounded-2xl bg-brand-900 text-gold-400 flex items-center justify-center mx-auto shadow">
            <UserIcon className="w-6 h-6" />
          </div>
          <h1 className="text-2xl font-black text-slate-900">
            {mode === 'signup'
              ? 'Create General Account'
              : mode === 'forgot'
              ? 'Reset Password'
              : 'Sign In to MiraTymz'}
          </h1>
          <p className="text-xs text-slate-500">
            {mode === 'signup'
              ? 'Save your profile, quiz progress, and ambassador activity.'
              : mode === 'forgot'
              ? 'Enter your email and we will send a password reset link.'
              : 'Sign in with your general website account.'}
          </p>
        </div>

        {/* Mode Switch Tabs */}
        <div className="grid grid-cols-2 bg-slate-100 p-1 rounded-xl text-xs font-bold">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setAuthError('');
              setAuthMessage('');
            }}
            className={`py-2 rounded-lg transition ${
              mode === 'signin' ? 'bg-white text-brand-900 shadow-sm font-black' : 'text-slate-600'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setAuthError('');
              setAuthMessage('');
            }}
            className={`py-2 rounded-lg transition ${
              mode === 'signup' ? 'bg-white text-brand-900 shadow-sm font-black' : 'text-slate-600'
            }`}
          >
            Create Account
          </button>
        </div>

        {authMessage && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 font-bold space-y-2">
            <div className="flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{authMessage}</span>
            </div>
            {needsVerificationEmail && mode === 'signin' && (
              <button
                type="button"
                disabled={resendingEmail}
                onClick={handleResendVerification}
                className="text-emerald-950 underline font-black hover:text-emerald-700 disabled:opacity-50"
              >
                {resendingEmail ? 'Resending verification email...' : 'Didn’t receive it? Resend Verification Email →'}
              </button>
            )}
          </div>
        )}

        {authError && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-semibold space-y-2">
            <div className="flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-600 shrink-0 mt-0.5" />
              <span>{authError}</span>
            </div>
            {needsVerificationEmail && (
              <button
                type="button"
                disabled={resendingEmail}
                onClick={handleResendVerification}
                className="text-brand-800 underline font-black hover:text-brand-950 disabled:opacity-50"
              >
                {resendingEmail ? 'Resending verification email...' : 'Resend Verification Email →'}
              </button>
            )}
          </div>
        )}

        {mode === 'forgot' ? (
          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Account Email *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="w-full bg-brand-800 hover:bg-brand-900 text-white font-black text-sm py-3 rounded-xl shadow transition"
            >
              {authBusy ? 'Sending...' : 'Send Password Reset Link'}
            </button>
            <button
              type="button"
              onClick={() => setMode('signin')}
              className="w-full text-xs font-bold text-slate-500 hover:text-slate-800"
            >
              &larr; Back to Sign In
            </button>
          </form>
        ) : (
          <form onSubmit={mode === 'signup' ? handleSignUp : handleSignIn} className="space-y-4">
            {mode === 'signup' && (
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Full Name *</label>
                <div className="relative">
                  <UserIcon className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                  <input
                    type="text"
                    required
                    placeholder="e.g. Chinedu Okafor"
                    value={signupFullName}
                    onChange={(e) => setSignupFullName(e.target.value)}
                    className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                  />
                </div>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Email Address *</label>
              <div className="relative">
                <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-xs font-bold text-slate-700">Password *</label>
                {mode === 'signin' && (
                  <button
                    type="button"
                    onClick={() => {
                      setMode('forgot');
                      setAuthError('');
                      setAuthMessage('');
                    }}
                    className="text-[11px] font-bold text-brand-700 hover:underline"
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-3" />
                <input
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={authBusy}
              className="w-full bg-brand-800 hover:bg-brand-900 text-white font-black text-sm py-3.5 rounded-xl shadow transition flex items-center justify-center gap-2"
            >
              {authBusy ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Please wait...</span>
                </>
              ) : (
                <span>{mode === 'signup' ? 'Create General Account' : 'Sign In'}</span>
              )}
            </button>
          </form>
        )}

        <div className="pt-3 border-t border-slate-100 text-center space-y-1 text-xs text-slate-500">
          <div>Already an approved academy student?</div>
          <Link href="/portal" className="text-emerald-700 font-extrabold hover:underline inline-block">
            Open Enrolled Student Portal (/portal) &rarr;
          </Link>
        </div>
      </div>
    </div>
  );
}
