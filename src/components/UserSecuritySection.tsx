import React, { useState, useEffect, useCallback } from 'react';
import {
  ShieldCheck,
  ShieldAlert,
  KeyRound,
  Copy,
  Check,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  QrCode,
  Lock,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { apiFetchWithAuth } from '../services/firebase';
import { MfaSetupResponse, MfaStatusSummary } from '../types/bizpulse';

interface UserSecuritySectionProps {
  accountStatus?: 'active' | 'inactive' | 'suspended';
  isAdmin?: boolean;
  onAdminMfaAssertion?: (assertion: string) => void;
}

export const UserSecuritySection: React.FC<UserSecuritySectionProps> = ({
  accountStatus = 'active',
  isAdmin = false,
  onAdminMfaAssertion,
}) => {
  const { currentUser } = useAuth();

  const [mfaStatus, setMfaStatus] = useState<MfaStatusSummary>({
    mfaEnabled: false,
    pendingSetup: false,
    method: null,
    recoveryCodesRemaining: 0,
  });
  const [setupData, setSetupData] = useState<MfaSetupResponse | null>(null);
  const [verificationCode, setVerificationCode] = useState('');
  const [disableCode, setDisableCode] = useState('');
  const [showDisablePrompt, setShowDisablePrompt] = useState(false);
  const [showAdminRecoveryPrompt, setShowAdminRecoveryPrompt] = useState(false);
  const [adminRecoveryCode, setAdminRecoveryCode] = useState('');
  const [recoveryCodes, setRecoveryCodes] = useState<string[] | null>(null);
  const [pendingAdminAssertion, setPendingAdminAssertion] = useState<string | null>(null);

  const [isLoadingStatus, setIsLoadingStatus] = useState(true);
  const [isGeneratingQr, setIsGeneratingQr] = useState(false);
  const [isSubmittingCode, setIsSubmittingCode] = useState(false);
  const [qrLoadError, setQrLoadError] = useState(false);
  const [copiedManualKey, setCopiedManualKey] = useState(false);
  const [copiedRecoveryCodes, setCopiedRecoveryCodes] = useState(false);

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchMfaStatus = useCallback(async () => {
    if (!currentUser?.uid) return;
    setIsLoadingStatus(true);
    try {
      const { data } = await apiFetchWithAuth<{ mfa?: MfaStatusSummary }>(
        '/api/account/mfa/status',
        { method: 'GET' }
      );
      if (data?.mfa) {
        setMfaStatus(data.mfa);
      }
    } catch {
      // Keep default state quietly if backend is starting up
    } finally {
      setIsLoadingStatus(false);
    }
  }, [currentUser?.uid]);

  useEffect(() => {
    if (!currentUser?.uid) {
      setSetupData(null);
      setRecoveryCodes(null);
      return;
    }
    void fetchMfaStatus();
  }, [currentUser?.uid, fetchMfaStatus]);

  // Strict UI visibility guard: authenticated business owners only
  if (!currentUser || !currentUser.uid) {
    return null;
  }

  const isSuspended = accountStatus === 'suspended';
  const isToggleActive = mfaStatus.mfaEnabled || Boolean(setupData);

  const startMfaSetup = async () => {
    if (isSuspended || isGeneratingQr || isSubmittingCode) return;
    setErrorMsg(null);
    setSuccessMsg(null);
    setQrLoadError(false);
    setVerificationCode('');
    setShowDisablePrompt(false);
    setRecoveryCodes(null);
    setIsGeneratingQr(true);

    try {
      const { data } = await apiFetchWithAuth<{
        setup?: MfaSetupResponse;
        mfa?: MfaStatusSummary;
      }>('/api/account/mfa/setup', {
        method: 'POST',
      });
      if (data.setup) {
        setSetupData(data.setup);
      }
      if (data.mfa) {
        setMfaStatus(data.mfa);
      }
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to generate authenticator QR code right now.');
    } finally {
      setIsGeneratingQr(false);
    }
  };

  const cancelPendingSetup = async () => {
    setErrorMsg(null);
    setSetupData(null);
    setVerificationCode('');
    try {
      const { data } = await apiFetchWithAuth<{ mfa?: MfaStatusSummary }>(
        '/api/account/mfa/cancel-setup',
        { method: 'POST' }
      );
      if (data.mfa) {
        setMfaStatus(data.mfa);
      }
    } catch {
      // Local setup state already cleared
    }
  };

  const handleToggleMfa = async () => {
    if (isSuspended || isLoadingStatus || isGeneratingQr || isSubmittingCode) return;
    setErrorMsg(null);
    setSuccessMsg(null);

    if (mfaStatus.mfaEnabled) {
      if (isAdmin) return;
      setShowDisablePrompt((prev) => !prev);
      setDisableCode('');
      return;
    }

    if (setupData) {
      await cancelPendingSetup();
      return;
    }

    await startMfaSetup();
  };

  const handleVerifyInitialCode = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuspended || isSubmittingCode) return;

    const cleanCode = verificationCode.replace(/\D/g, '').slice(0, 6);
    if (cleanCode.length !== 6) {
      setErrorMsg('Please enter the 6-digit verification code from your authenticator app.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmittingCode(true);

    try {
      const { data } = await apiFetchWithAuth<{
        enabled?: boolean;
        mfa?: MfaStatusSummary;
        recoveryCodes?: string[];
        mfaAssertion?: string;
      }>('/api/account/mfa/verify-setup', {
        method: 'POST',
        body: { code: cleanCode },
      });

      if (data.mfa) {
        setMfaStatus(data.mfa);
      } else {
        setMfaStatus((prev) => ({ ...prev, mfaEnabled: true, pendingSetup: false, method: 'totp' }));
      }
      setSetupData(null);
      setVerificationCode('');
      if (isAdmin && data.mfaAssertion) setPendingAdminAssertion(data.mfaAssertion);
      if (Array.isArray(data.recoveryCodes) && data.recoveryCodes.length > 0) {
        setRecoveryCodes(data.recoveryCodes);
      }
      setSuccessMsg('Two-factor authentication is now enabled for your account.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Verification failed. Check the 6-digit code and try again.');
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const handleConfirmDisableMfa = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSuspended || isSubmittingCode) return;

    const cleanCode = disableCode.trim();
    if (!cleanCode) {
      setErrorMsg('Enter your current 6-digit authenticator code or an unused recovery code to disable MFA.');
      return;
    }

    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmittingCode(true);

    try {
      const { data } = await apiFetchWithAuth<{
        disabled?: boolean;
        mfa?: MfaStatusSummary;
      }>('/api/account/mfa/disable', {
        method: 'POST',
        body: { code: cleanCode },
      });

      if (data.mfa) {
        setMfaStatus(data.mfa);
      } else {
        setMfaStatus({
          mfaEnabled: false,
          pendingSetup: false,
          method: null,
          recoveryCodesRemaining: 0,
        });
      }
      setShowDisablePrompt(false);
      setDisableCode('');
      setRecoveryCodes(null);
      setSuccessMsg('Two-factor authentication has been turned off for this account.');
    } catch (err: any) {
      setErrorMsg(err?.message || 'Unable to verify code to disable MFA.');
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const handleAdminMfaRecovery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin || isSuspended || isSubmittingCode) return;
    const recoveryCode = adminRecoveryCode.trim();
    if (!recoveryCode) { setErrorMsg('Enter an unused recovery code.'); return; }
    setErrorMsg(null);
    setSuccessMsg(null);
    setIsSubmittingCode(true);
    try {
      const { data } = await apiFetchWithAuth<{ setup?: MfaSetupResponse; mfa?: MfaStatusSummary }>('/api/account/mfa/recover', {
        method: 'POST',
        body: { recoveryCode },
      });
      if (!data.setup) throw new Error('The server did not return a replacement authenticator setup.');
      setSetupData(data.setup);
      if (data.mfa) setMfaStatus(data.mfa);
      setAdminRecoveryCode('');
      setShowAdminRecoveryPrompt(false);
      setSuccessMsg('Recovery code accepted. Scan the new QR code and verify it to replace your authenticator.');
    } catch (err: any) {
      setErrorMsg(err?.code === 'REAUTH_REQUIRED'
        ? 'For security, sign out and sign back in, then return here and enter your unused recovery code. Your sign-in must be less than 10 minutes old.'
        : err?.message || 'Unable to start authenticator recovery.');
    } finally {
      setIsSubmittingCode(false);
    }
  };

  const handleCopyManualKey = async () => {
    if (!setupData?.manualEntryKey) return;
    try {
      await navigator.clipboard.writeText(setupData.manualEntryKey);
      setCopiedManualKey(true);
      setTimeout(() => setCopiedManualKey(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  const handleCopyRecoveryCodes = async () => {
    if (!recoveryCodes || recoveryCodes.length === 0) return;
    try {
      await navigator.clipboard.writeText(recoveryCodes.join('\n'));
      setCopiedRecoveryCodes(true);
      setTimeout(() => setCopiedRecoveryCodes(false), 2500);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <section
      id="profile-security-section"
      aria-labelledby="profile-security-heading"
      className="max-w-5xl mx-auto mt-8 bg-white border border-[#0F172A]/10 rounded p-6 sm:p-8 space-y-6"
    >
      {/* Header & Toggle Row */}
      <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-5 border-b border-[#0F172A]/10">
        <div className="space-y-1.5">
          <div className="text-xs font-medium text-[#0F52BA]">
            Account Protection · Two-Factor Authentication
          </div>
          <h3
            id="profile-security-heading"
            className="text-2xl font-bold text-[#0F172A] tracking-tight flex items-center gap-2.5"
          >
            <ShieldCheck className="w-5 h-5 text-[#0F52BA] shrink-0" />
            <span>Security</span>
          </h3>
          <p className="text-sm text-[#475569] max-w-2xl leading-relaxed">
            Protect your business diagnostics, uploaded financial statements, and executive reports with an authenticator app such as Google Authenticator or Microsoft Authenticator.
          </p>
        </div>

        <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0 pt-1">
          <div className="text-left sm:text-right">
            <span className="text-xs font-semibold text-[#0F172A] block">
              {isAdmin ? 'Mandatory administrator MFA' : 'Enable MFA (Authenticator App)'}
            </span>
            <span
              className={`text-xs font-medium ${
                mfaStatus.mfaEnabled
                  ? 'text-[#15803D]'
                  : setupData
                  ? 'text-[#B45309]'
                  : 'text-[#475569]'
              }`}
            >
              {isLoadingStatus
                ? 'Checking status...'
                : mfaStatus.mfaEnabled
                ? 'Enabled'
                : setupData
                ? 'Awaiting verification'
                : 'Off'}
            </span>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={isToggleActive}
            aria-label={isAdmin ? "Mandatory administrator MFA" : "Enable Multi-Factor Authentication"}
            disabled={isSuspended || isLoadingStatus || isGeneratingQr || isSubmittingCode || (isAdmin && mfaStatus.mfaEnabled)}
            onClick={handleToggleMfa}
            className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#0F52BA] focus-visible:ring-offset-2 disabled:opacity-50 disabled:cursor-not-allowed ${
              isToggleActive ? 'bg-[#0F52BA]' : 'bg-[#CBD5E1]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition duration-200 ${
                isToggleActive ? 'translate-x-5' : 'translate-x-0.5'
              }`}
            />
          </button>
        </div>
      </div>

      {isAdmin && (
        <div className="p-3.5 rounded bg-[#EDF3FD] border border-[#B7CEF7] text-xs text-[#0F52BA] flex items-center gap-2 font-medium">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Administrator authenticator protection is mandatory and cannot be disabled through ordinary account settings.</span>
        </div>
      )}

      {isSuspended && (
        <div className="p-3.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#B91C1C] flex items-center gap-2 font-medium">
          <Lock className="w-4 h-4 shrink-0" />
          <span>Security changes are paused while this account is suspended.</span>
        </div>
      )}

      {errorMsg && (
        <div
          role="alert"
          className="p-3.5 rounded bg-[#FEF2F2] border border-[#FECACA] text-xs sm:text-sm text-[#B91C1C] flex items-start gap-2.5 font-medium"
        >
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{errorMsg}</span>
        </div>
      )}

      {successMsg && (
        <div
          role="status"
          className="p-3.5 rounded bg-[#ECFDF5] border border-[#A7F3D0] text-xs sm:text-sm text-[#15803D] flex items-start gap-2.5 font-medium"
        >
          <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* QR Code Loading State */}
      {isGeneratingQr && (
        <div className="py-8 flex items-center justify-center gap-2.5 text-sm text-[#475569]">
          <RefreshCw className="w-4 h-4 animate-spin text-[#0F52BA]" />
          <span>Generating authenticator QR code...</span>
        </div>
      )}

      {/* Active Setup Area: QR Code Display + 6-Digit Verification Input */}
      {!mfaStatus.mfaEnabled && setupData && !isGeneratingQr && (
        <div className="grid grid-cols-1 md:grid-cols-[220px_1fr] gap-6 pt-1 items-start">
          {/* QR Code Image Display Area */}
          <div className="flex flex-col items-center space-y-2.5">
            <div className="w-48 h-48 rounded border border-[#0F172A]/15 bg-white p-3 flex items-center justify-center">
              {setupData.qrCodeDataUrl && !qrLoadError ? (
                <img
                  src={setupData.qrCodeDataUrl}
                  alt="Scan this QR code in Google Authenticator or Microsoft Authenticator"
                  referrerPolicy="no-referrer"
                  onError={() => setQrLoadError(true)}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="w-full h-full bg-[#F8FAFC] flex flex-col items-center justify-center text-center p-3 text-xs text-[#475569] gap-2">
                  <QrCode className="w-8 h-8 text-[#0F52BA]" />
                  <span>Use the manual setup key to add your authenticator entry.</span>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={startMfaSetup}
              disabled={isGeneratingQr || isSubmittingCode}
              className="text-xs font-semibold text-[#0F52BA] hover:underline inline-flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Generate new QR code</span>
            </button>
          </div>

          {/* Setup Instructions & Initial 6-Digit Verification Form */}
          <form onSubmit={handleVerifyInitialCode} className="space-y-5">
            <div className="space-y-2 text-sm text-[#475569]">
              <div className="font-semibold text-[#0F172A]">
                Step 1 · Scan the QR code with your authenticator app
              </div>
              <p className="leading-relaxed">
                Open Google Authenticator or Microsoft Authenticator, tap to add a new account, and scan the QR code shown here.
              </p>
              <div className="pt-1">
                <span className="text-xs text-[#475569] block mb-1">
                  Cannot scan the camera image? Enter this setup key manually ({setupData.issuer}):
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <code className="px-3 py-1.5 rounded bg-[#F8FAFC] border border-[#0F172A]/12 text-xs font-mono font-semibold text-[#0F172A] tracking-wider select-all">
                    {setupData.manualEntryKey}
                  </code>
                  <button
                    type="button"
                    onClick={handleCopyManualKey}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded border border-[#0F172A]/15 bg-white hover:bg-[#EDF3FD] text-xs font-semibold text-[#0F172A] transition"
                  >
                    {copiedManualKey ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#15803D]" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5 text-[#0F52BA]" />
                        <span>Copy key</span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="pt-4 border-t border-[#0F172A]/10 space-y-3">
              <label htmlFor="mfa-initial-code" className="block text-sm font-semibold text-[#0F172A]">
                Step 2 · Enter the initial 6-digit verification code
              </label>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  id="mfa-initial-code"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  pattern="[0-9]{6}"
                  value={verificationCode}
                  onChange={(e) => {
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 6);
                    setVerificationCode(digits);
                    setErrorMsg(null);
                  }}
                  placeholder="000000"
                  className="w-44 bg-[#FCFCFC] border border-[#0F172A]/20 rounded px-4 py-2.5 text-base font-mono font-bold text-[#0F172A] tracking-[0.25em] text-center tabular-nums focus:bg-white focus:outline-none focus:border-[#0F52BA]"
                />
                <button
                  type="submit"
                  disabled={verificationCode.length !== 6 || isSubmittingCode}
                  className="px-5 py-2.5 min-h-[42px] rounded bg-[#0F52BA] hover:bg-[#0A3D8F] disabled:opacity-50 text-white text-sm font-semibold transition whitespace-nowrap"
                >
                  {isSubmittingCode ? 'Verifying...' : 'Verify & Enable MFA'}
                </button>
                <button
                  type="button"
                  onClick={cancelPendingSetup}
                  disabled={isSubmittingCode}
                  className="px-4 py-2.5 min-h-[42px] rounded border border-[#0F172A]/15 bg-[#F8FAFC] hover:bg-[#F1F5F9] text-sm font-semibold text-[#475569] transition whitespace-nowrap"
                >
                  Cancel
                </button>
              </div>
              <p className="text-xs text-[#475569]">
                MFA remains off until the 6-digit code from your authenticator app is verified.
              </p>
            </div>
          </form>
        </div>
      )}

      {/* One-Time Recovery Codes Display (Shown Once After Enrollment) */}
      {recoveryCodes && recoveryCodes.length > 0 && (
        <div className="p-5 rounded bg-[#FFFBEB] border border-[#FDE68A] space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1">
              <div className="text-sm font-bold text-[#0F172A] flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#B45309]" />
                <span>Save your one-time recovery codes</span>
              </div>
              <p className="text-xs text-[#475569]">
                Each code works once if you lose access to your authenticator device. Store them somewhere safe—for security, they are shown only once.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCopyRecoveryCodes}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded bg-white border border-[#0F172A]/15 text-xs font-semibold text-[#0F172A] hover:bg-[#F8FAFC] transition"
              >
                {copiedRecoveryCodes ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-[#15803D]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5 text-[#0F52BA]" />
                    <span>Copy codes</span>
                  </>
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRecoveryCodes(null);
                  if (isAdmin && pendingAdminAssertion) {
                    onAdminMfaAssertion?.(pendingAdminAssertion);
                    setPendingAdminAssertion(null);
                  }
                }}
                className="px-3.5 py-2 rounded bg-[#0A2E6E] text-white text-xs font-semibold hover:bg-[#0F52BA] transition"
              >
                I saved these
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1">
            {recoveryCodes.map((rc) => (
              <div
                key={rc}
                className="px-3 py-2 rounded bg-white border border-[#0F172A]/12 text-center font-mono text-xs font-bold text-[#0F172A] tabular-nums select-all"
              >
                {rc}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Enabled State Summary & Optional Disable Confirmation */}
      {mfaStatus.mfaEnabled && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 text-xs sm:text-sm text-[#475569] bg-[#F8FAFC] border border-[#0F172A]/10 rounded px-4 py-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-semibold text-[#15803D]">Authenticator app active</span>
              <span aria-hidden="true">·</span>
              <span>Account: {currentUser.email}</span>
              {mfaStatus.enrolledAt && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-xs">
                    Enabled {new Date(mfaStatus.enrolledAt).toLocaleDateString('en-NZ')}
                  </span>
                </>
              )}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums text-xs">
                {mfaStatus.recoveryCodesRemaining} unused recovery codes
              </span>
            </div>

            {isAdmin ? (
              <button
                type="button"
                onClick={() => { setShowAdminRecoveryPrompt((prev) => !prev); setErrorMsg(null); }}
                className="text-xs font-semibold text-[#0F52BA] hover:underline whitespace-nowrap"
              >
                {showAdminRecoveryPrompt ? 'Cancel authenticator recovery' : 'Replace authenticator'}
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setShowDisablePrompt((prev) => !prev);
                  setErrorMsg(null);
                }}
                className="text-xs font-semibold text-[#B91C1C] hover:underline whitespace-nowrap"
              >
                {showDisablePrompt ? 'Keep MFA enabled' : 'Turn off MFA'}
              </button>
            )}
          </div>

          {isAdmin && showAdminRecoveryPrompt && (
            <form onSubmit={handleAdminMfaRecovery} className="p-4 rounded bg-[#EDF3FD] border border-[#B7CEF7] space-y-3">
              <div className="text-xs text-[#0F52BA] space-y-1">
                <p className="font-semibold">Identity-verified authenticator replacement</p>
                <p>Use an unused recovery code. BizPulse also requires a fresh sign-in completed within the last 10 minutes. If prompted, sign out and sign back in before retrying.</p>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <label htmlFor="admin-recovery-code" className="sr-only">Unused administrator recovery code</label>
                <input id="admin-recovery-code" type="text" value={adminRecoveryCode} onChange={(e) => setAdminRecoveryCode(e.target.value)} autoComplete="off" autoCapitalize="characters" placeholder="XXXX-XXXX" className="bg-white border border-[#B7CEF7] rounded px-3.5 py-2 text-sm font-mono text-[#0F172A] w-52" />
                <button type="submit" disabled={isSubmittingCode || !adminRecoveryCode.trim()} className="px-4 py-2 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] disabled:opacity-50 text-white text-xs font-semibold transition">
                  {isSubmittingCode ? 'Checking...' : 'Verify and replace authenticator'}
                </button>
              </div>
            </form>
          )}

          {showDisablePrompt && (
            <form
              onSubmit={handleConfirmDisableMfa}
              className="p-4 rounded bg-[#FEF2F2] border border-[#FECACA] space-y-3"
            >
              <div className="flex items-start gap-2 text-xs text-[#B91C1C]">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>
                  Confirm your current 6-digit authenticator code (or an unused recovery code) before disabling multi-factor authentication.
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={disableCode}
                  onChange={(e) => setDisableCode(e.target.value)}
                  placeholder="6-digit code or XXXX-XXXX"
                  className="bg-white border border-[#FECACA] rounded px-3.5 py-2 text-sm font-mono text-[#0F172A] tabular-nums focus:outline-none focus:border-[#B91C1C] w-52"
                />
                <button
                  type="submit"
                  disabled={isSubmittingCode}
                  className="px-4 py-2 rounded bg-[#B91C1C] hover:bg-[#991B1B] disabled:opacity-50 text-white text-xs font-semibold transition"
                >
                  {isSubmittingCode ? 'Verifying...' : 'Confirm Turn Off MFA'}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Idle State Explanation When MFA Is Off */}
      {!mfaStatus.mfaEnabled && !setupData && !isGeneratingQr && !isLoadingStatus && (
        <p className="text-xs text-[#475569]">
          Multi-factor authentication is currently off for <strong className="text-[#0F172A]">{currentUser.email || 'your account'}</strong>. Toggle the switch above to link an authenticator app and scan your setup QR code.
        </p>
      )}
    </section>
  );
};
