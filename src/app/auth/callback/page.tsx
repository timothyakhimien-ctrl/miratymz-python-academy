'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Loader2, CheckCircle2, AlertCircle } from 'lucide-react';
import { getBrowserSupabase } from '@/lib/supabase';

export default function AuthCallbackPage() {
  const router = useRouter();
  const [statusMsg, setStatusMsg] = useState('Completing authentication...');
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    const supabase = getBrowserSupabase();
    if (!supabase) {
      setErrorMsg('Authentication service is not configured.');
      return;
    }

    async function handleCallback() {
      try {
        const searchParams = new URLSearchParams(window.location.search);
        const hashParams = new URLSearchParams(
          window.location.hash.startsWith('#') ? window.location.hash.slice(1) : ''
        );

        const errDesc =
          searchParams.get('error_description') ||
          hashParams.get('error_description') ||
          searchParams.get('error') ||
          hashParams.get('error');

        if (errDesc) {
          throw new Error(decodeURIComponent(errDesc.replace(/\+/g, ' ')));
        }

        const code = searchParams.get('code');
        const tokenHash = searchParams.get('token_hash');
        const type = searchParams.get('type') || hashParams.get('type');
        const accessToken = hashParams.get('access_token');
        const refreshToken = hashParams.get('refresh_token');

        if (code) {
          const { error } = await supabase!.auth.exchangeCodeForSession(code);
          if (error) throw error;
        } else if (tokenHash && type) {
          const otpType = type === 'recovery' ? 'recovery' : type === 'email_change' ? 'email_change' : 'signup';
          const { error } = await supabase!.auth.verifyOtp({ token_hash: tokenHash, type: otpType });
          if (error) throw error;
        } else if (accessToken && refreshToken) {
          const { error } = await supabase!.auth.setSession({
            access_token: accessToken,
            refresh_token: refreshToken,
          });
          if (error) throw error;
        }

        const { data: sessionData, error: sessionErr } = await supabase!.auth.getSession();
        if (sessionErr) throw sessionErr;
        if (!sessionData.session) {
          throw new Error('Verification link is invalid or has expired. Please request a new link.');
        }

        setStatusMsg(
          type === 'recovery'
            ? 'Verified! Opening password reset...'
            : 'Email verified! Redirecting to your account...'
        );
        setTimeout(() => {
          if (type === 'recovery') {
            router.replace('/account?mode=recovery');
          } else {
            router.replace('/account?verified=1');
          }
        }, 650);
      } catch (err: any) {
        setErrorMsg(err.message || 'Verification link is invalid or expired.');
      }
    }

    handleCallback();
  }, [router]);

  return (
    <div className="min-h-[75vh] bg-slate-50 flex items-center justify-center px-4">
      <div className="max-w-md w-full bg-white border border-slate-200 rounded-3xl p-8 shadow-lg text-center space-y-4">
        {errorMsg ? (
          <>
            <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
            <h1 className="text-lg font-black text-slate-900">Verification Issue</h1>
            <p className="text-xs sm:text-sm text-slate-600">{errorMsg}</p>
            <button
              type="button"
              onClick={() => router.replace('/account')}
              className="bg-brand-800 hover:bg-brand-900 text-white font-bold text-xs px-5 py-2.5 rounded-xl"
            >
              Return to Account Sign In
            </button>
          </>
        ) : (
          <>
            {statusMsg.includes('Verified') || statusMsg.includes('verified') ? (
              <CheckCircle2 className="w-10 h-10 text-emerald-600 mx-auto" />
            ) : (
              <Loader2 className="w-10 h-10 text-brand-700 animate-spin mx-auto" />
            )}
            <h1 className="text-lg font-black text-slate-900">{statusMsg}</h1>
          </>
        )}
      </div>
    </div>
  );
}
