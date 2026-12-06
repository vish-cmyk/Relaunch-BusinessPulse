import React, { useState } from 'react';
import { CheckCircle2, Mail, RefreshCw, LogOut, AlertCircle } from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';

export const EmailVerificationScreen: React.FC = () => {
  const { currentUser, resendVerificationEmail, refreshCurrentUser, logout, authError, clearAuthError } = useAuth();
  const [notice, setNotice] = useState('We have sent a verification link to your email address. Please open that email and follow the link before entering BizPulse.');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleResend = async () => {
    setBusy(true);
    setError(null);
    setNotice('');
    clearAuthError();
    try {
      await resendVerificationEmail();
      setNotice('A new verification email has been sent. Check your inbox and spam folder.');
    } catch (err: any) {
      setError(err?.message || authError || 'We could not send the verification email. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const handleCheck = async () => {
    setBusy(true);
    setError(null);
    clearAuthError();
    try {
      const user = await refreshCurrentUser();
      if (user?.emailVerified) {
        setNotice('Your email is verified. Your BizPulse workspace is opening.');
      } else {
        setNotice('Verification has not been detected yet. Open the link in your email, then check again.');
      }
    } catch (err: any) {
      setError(err?.message || 'We could not check verification status. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] flex items-center justify-center px-4 py-10 text-[#0F172A]">
      <section className="w-full max-w-xl bg-white border border-[#0F172A]/12 rounded-lg shadow-sm p-7 sm:p-9 space-y-6">
        <div className="flex items-center gap-3">
          <span className="w-11 h-11 rounded bg-[#0A2E6E] text-white font-bold text-lg inline-flex items-center justify-center border-b-2 border-[#F5761A]">BP</span>
          <div>
            <div className="font-bold text-xl">BizPulse</div>
            <div className="text-xs font-semibold tracking-[0.14em] text-[#0F52BA]">RELAUNCH</div>
          </div>
        </div>
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-[#0F52BA]">
            <Mail className="w-5 h-5" />
            <span className="text-sm font-semibold">One step before your workspace</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold">Verify your email address</h1>
          <p className="text-[#475569] leading-relaxed">
            We sent a verification link to <strong className="text-[#0F172A]">{currentUser?.email || 'your email address'}</strong>. Please verify it to protect access to your private business information.
          </p>
        </div>
        {notice && <div className="rounded border border-[#A7F3D0] bg-[#ECFDF5] p-3 text-sm text-[#166534] flex gap-2"><CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" /><span>{notice}</span></div>}
        {error && <div className="rounded border border-[#FECACA] bg-[#FEF2F2] p-3 text-sm text-[#B91C1C] flex gap-2"><AlertCircle className="w-4 h-4 shrink-0 mt-0.5" /><span>{error}</span></div>}
        <div className="flex flex-col sm:flex-row gap-3">
          <button type="button" onClick={handleCheck} disabled={busy} className="flex-1 inline-flex justify-center items-center gap-2 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] disabled:opacity-60 px-4 py-3 text-white font-semibold">
            {busy ? <RefreshCw className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />} I have verified my email
          </button>
          <button type="button" onClick={handleResend} disabled={busy} className="flex-1 inline-flex justify-center items-center gap-2 rounded border border-[#0F52BA]/40 bg-white hover:bg-[#EDF3FD] disabled:opacity-60 px-4 py-3 text-[#0F52BA] font-semibold">
            <Mail className="w-4 h-4" /> Resend verification email
          </button>
        </div>
        <div className="pt-2 border-t border-[#0F172A]/10">
          <button type="button" onClick={logout} className="inline-flex items-center gap-2 text-sm text-[#475569] hover:text-[#0F172A] font-medium">
            <LogOut className="w-4 h-4" /> Sign out
          </button>
        </div>
      </section>
    </main>
  );
};
