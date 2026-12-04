import React, { useState, useRef } from 'react';
import {
  Lock,
  Mail,
  ShieldCheck,
  ArrowRight,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Check,
  Compass,
  Users,
  TrendingUp,
  Layers,
  Menu,
  X,
  BookOpen,
  ArrowLeft,
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import { BIZPULSE_VISION, GROWTH_ROADMAP_PILLARS } from '../data/growthRoadmap';
import { PricingPage } from './PricingPage';
import {
  HowToUseGuide,
  BIZPULSE_GUIDE_STAGES,
  type GuideRunState,
} from './HowToUseGuide';

interface AuthScreenProps {
  onSuccess?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({ onSuccess }) => {
  const { login, register, signInWithGoogle, signInWithMicrosoft, resetPassword, authError, clearAuthError } = useAuth();

  const [mode, setMode] = useState<'signin' | 'register' | 'forgot'>('signin');
  const [fullName, setFullName] = useState('');
  const [businessName, setBusinessName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [successNotice, setSuccessNotice] = useState<string | null>(null);
  const [validationError, setValidationError] = useState<string | null>(null);
  const [selectedPillarId, setSelectedPillarId] = useState<string>('all');
  const [preferredPlanLabel, setPreferredPlanLabel] = useState<string | null>(null);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [howToUseOpen, setHowToUseOpen] = useState(false);
  const [guideRunState, setGuideRunState] = useState<GuideRunState>('ready');
  const [guideStageIndex, setGuideStageIndex] = useState(0);

  const emailInputRef = useRef<HTMLInputElement | null>(null);
  const authPanelRef = useRef<HTMLDivElement | null>(null);

  const handleSwitchMode = (newMode: 'signin' | 'register' | 'forgot') => {
    clearAuthError();
    setValidationError(null);
    setSuccessNotice(null);
    setMode(newMode);
  };

  const focusAuthPanel = (targetMode: 'signin' | 'register', planName?: string) => {
    if (planName) {
      setPreferredPlanLabel(planName);
    }
    handleSwitchMode(targetMode);
    authPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setTimeout(() => {
      emailInputRef.current?.focus();
    }, 200);
  };

  const scrollToSection = (sectionId: string) => {
    setMobileNavOpen(false);
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearAuthError();
    setValidationError(null);
    setSuccessNotice(null);

    const cleanEmail = email.trim();
    if (!cleanEmail) {
      setValidationError('Please enter your email address.');
      return;
    }

    if (mode === 'forgot') {
      try {
        setIsSubmitting(true);
        await resetPassword(cleanEmail);
        setSuccessNotice('Password reset email sent. Please check your inbox and follow the link.');
      } catch {
        // authError is set in context
      } finally {
        setIsSubmitting(false);
      }
      return;
    }

    if (!password) {
      setValidationError('Please enter your password.');
      return;
    }

    if (mode === 'register') {
      if (!fullName.trim()) {
        setValidationError('Please enter your full name.');
        return;
      }
      if (!businessName.trim()) {
        setValidationError('Please enter your business name.');
        return;
      }
      if (password.length < 6) {
        setValidationError('Password must be at least 6 characters long.');
        return;
      }
      if (password !== confirmPassword) {
        setValidationError('Passwords do not match. Please verify both fields.');
        return;
      }

      try {
        setIsSubmitting(true);
        await register(cleanEmail, password, fullName.trim());
        localStorage.setItem('bizpulse_pending_business_name', businessName.trim());
        onSuccess?.();
      } catch {
        // authError is set in context
      } finally {
        setIsSubmitting(false);
      }
    } else {
      try {
        setIsSubmitting(true);
        await login(cleanEmail, password);
        onSuccess?.();
      } catch {
        // authError is set in context
      } finally {
        setIsSubmitting(false);
      }
    }
  };

  const handleSocialSignIn = async (provider: 'google' | 'microsoft') => {
    clearAuthError();
    setValidationError(null);
    setSuccessNotice(null);

    if (mode === 'register' && !businessName.trim()) {
      setValidationError('Please enter your business name before continuing.');
      return;
    }

    try {
      setIsSubmitting(true);
      const credential = provider === 'google'
        ? await signInWithGoogle()
        : await signInWithMicrosoft();
      const providerName = credential.user.displayName?.trim() || fullName.trim();
      if (providerName) setFullName(providerName);
      if (mode === 'register') {
        localStorage.setItem('bizpulse_pending_business_name', businessName.trim());
      }
      onSuccess?.();
    } catch {
      // The authentication context supplies the user-facing error.
    } finally {
      setIsSubmitting(false);
    }
  };

  const visiblePillars =
    selectedPillarId === 'all'
      ? GROWTH_ROADMAP_PILLARS
      : GROWTH_ROADMAP_PILLARS.filter((p) => p.id === selectedPillarId);

  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans selection:bg-[#0F52BA]/20 selection:text-[#0F172A]">
      {/* Top Bar (3-zone architectural header shared with logged-in workspace) */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-xs border-b border-[#0F172A]/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 min-h-[72px] py-2.5 flex items-center justify-between gap-4">
          <a
            href="#top"
            onClick={(e) => {
              e.preventDefault();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-3 whitespace-nowrap shrink-0"
          >
            <span className="w-9 h-9 rounded bg-[#0A2E6E] text-white font-bold text-base inline-flex items-center justify-center border-b-2 border-[#F5761A] shrink-0">
              BP
            </span>
            <span className="flex flex-col">
              <span
                className="font-bold text-lg tracking-tight text-[#0F172A] leading-none"
                style={{ fontFamily: "'Space Grotesk', sans-serif" }}
              >
                BizPulse
              </span>
              <span className="text-xs font-mono font-semibold uppercase tracking-[0.14em] text-[#0F52BA] leading-none mt-1">
                RELAUNCH
              </span>
            </span>
          </a>

          <nav className="hidden lg:flex items-center gap-5 text-sm font-medium text-[#475569]" aria-label="Landing navigation">
            <button
              type="button"
              onClick={() => scrollToSection('who-its-for')}
              className="hover:text-[#0F172A] transition whitespace-nowrap shrink-0"
            >
              Who It&apos;s For
            </button>
            <button
              type="button"
              onClick={() => {
                setHowToUseOpen((prev) => !prev);
                setGuideRunState('ready');
              }}
              className={`inline-flex items-center gap-1.5 font-semibold transition whitespace-nowrap shrink-0 ${
                howToUseOpen ? 'text-[#0F52BA]' : 'text-[#0A2E6E] hover:text-[#0F52BA]'
              }`}
            >
              <BookOpen className="w-4 h-4" />
              <span>How to use</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('platform-today')}
              className="hover:text-[#0F172A] transition whitespace-nowrap shrink-0"
            >
              Membership
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('continuity-rhythm')}
              className="hover:text-[#0F172A] transition whitespace-nowrap shrink-0"
            >
              Continuity
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('membership-plans')}
              className="hover:text-[#0F172A] transition whitespace-nowrap shrink-0"
            >
              Plans &amp; Pricing
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('development-roadmap')}
              className="hover:text-[#0F172A] transition whitespace-nowrap shrink-0"
            >
              Platform Capabilities
            </button>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setHowToUseOpen((prev) => !prev);
                setGuideRunState('ready');
              }}
              className="lg:hidden inline-flex items-center gap-1.5 px-3 py-2 rounded border border-[#6495ED]/60 bg-[#EDF3FD] text-[#0A2E6E] text-sm font-semibold whitespace-nowrap shrink-0"
            >
              <BookOpen className="w-4 h-4" />
              <span>How to use</span>
            </button>
            <button
              type="button"
              onClick={() => focusAuthPanel('signin')}
              className="px-4 py-2 rounded border border-[#0F52BA]/35 hover:bg-[#EDF3FD] text-[#0F52BA] text-sm font-semibold transition whitespace-nowrap shrink-0"
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => focusAuthPanel('register', 'Free Forever')}
              className="group px-4 py-2.5 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white inline-flex items-center gap-2.5 transition-colors duration-200 shadow-xs whitespace-nowrap shrink-0"
            >
              <strong className="text-sm font-semibold uppercase tracking-wider">
                Get Started
              </strong>
              <i aria-hidden="true" className="h-4 w-px bg-white/30" />
              <em className="relative inline-flex items-baseline gap-1.5 not-italic pb-1">
                <i className="font-serif italic font-medium text-[13px] tracking-normal text-[#DCE8FC] leading-none transition-colors duration-200 group-hover:text-white">
                  Always
                </i>
                <strong className="font-extrabold text-sm tracking-[0.1em] uppercase text-[#FFB37B] leading-none transition-transform duration-200 group-hover:scale-105">
                  FREE
                </strong>
                <svg
                  className="absolute -bottom-0.5 left-0 w-full h-2 text-[#F5761A] origin-left transition-transform duration-300 ease-out group-hover:scale-x-105 group-hover:translate-y-[0.5px]"
                  viewBox="0 0 88 8"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    className="bizpulse-swoosh-path"
                    d="M2 5.5C26 1.5 58 1.2 86 4.6"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                  />
                </svg>
              </em>
            </button>
            <button
              type="button"
              onClick={() => setMobileNavOpen((prev) => !prev)}
              aria-label={mobileNavOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={mobileNavOpen}
              className="lg:hidden p-2.5 rounded border border-[#0F172A]/15 text-[#0F172A] hover:bg-[#F8FAFC] transition"
            >
              {mobileNavOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {mobileNavOpen && (
          <div className="lg:hidden border-t border-[#0F172A]/10 bg-white px-4 py-3 space-y-2">
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 text-sm font-medium text-[#0F172A]">
              <button type="button" onClick={() => scrollToSection('who-its-for')} className="text-left px-3 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD]">
                Who It&apos;s For
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  setHowToUseOpen(true);
                  setGuideRunState('ready');
                }}
                className="text-left px-3 py-2.5 rounded bg-[#EDF3FD] text-[#0A2E6E] font-semibold"
              >
                How to use
              </button>
              <button type="button" onClick={() => scrollToSection('platform-today')} className="text-left px-3 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD]">
                Membership
              </button>
              <button type="button" onClick={() => scrollToSection('continuity-rhythm')} className="text-left px-3 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD]">
                Continuity
              </button>
              <button type="button" onClick={() => scrollToSection('membership-plans')} className="text-left px-3 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD]">
                Plans &amp; Pricing
              </button>
              <button type="button" onClick={() => scrollToSection('development-roadmap')} className="text-left px-3 py-2.5 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD] col-span-2 sm:col-span-1">
                Platform Capabilities
              </button>
            </div>
          </div>
        )}
      </header>

      <HowToUseGuide
        isOpen={howToUseOpen}
        runState={guideRunState}
        stageIndex={guideStageIndex}
        isPublicPreview={true}
        onStart={() => setGuideRunState('running')}
        onStop={() => {
          setGuideRunState('stopped');
          setHowToUseOpen(false);
        }}
        onSkip={() => {
          if (guideStageIndex >= BIZPULSE_GUIDE_STAGES.length - 1) {
            setGuideRunState('stopped');
            setHowToUseOpen(false);
          } else {
            setGuideStageIndex((prev) => prev + 1);
          }
        }}
        onNext={() => {
          if (guideStageIndex >= BIZPULSE_GUIDE_STAGES.length - 1) {
            setGuideRunState('stopped');
            setHowToUseOpen(false);
          } else {
            setGuideStageIndex((prev) => prev + 1);
          }
        }}
        onPrev={() => setGuideStageIndex((prev) => Math.max(0, prev - 1))}
        onSelectStage={(idx) => setGuideStageIndex(idx)}
        onClose={() => setHowToUseOpen(false)}
      />

      {/* Main Public Hero + Auth Workspace Split */}
      <main id="top" className="flex-1">
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Left Column: Owner-Centric Outcomes */}
            <div className="lg:col-span-7 space-y-8">
              <div className="space-y-4">
                <div className="flex flex-wrap items-center gap-2 text-sm text-[#475569] font-mono uppercase tracking-wider">
                  <Compass className="w-4 h-4 text-[#0F52BA]" />
                  <span className="font-bold">For SMEs (1–20 Staff), Service and Trades Businesses, and Family Businesses</span>
                </div>

                <h1 className="text-3xl sm:text-4xl font-bold tracking-tight text-[#060606] leading-[1.14] max-w-2xl">
                  Understand your business.
                </h1>
                <div className="space-y-2 text-lg sm:text-xl font-semibold text-[#0F52BA] leading-relaxed max-w-xl">
                  <p>Find hidden opportunities.</p>
                  <p className="pl-4 sm:pl-7">Improve cash flow.</p>
                  <p className="pl-8 sm:pl-14">Make better decisions.</p>
                  <p className="pl-12 sm:pl-21">Keep moving forward.</p>
                </div>
                <p className="flex flex-wrap gap-x-3 gap-y-1 text-lg sm:text-xl font-bold text-[#020203]">
                  <span className="underline decoration-[#F5761A] decoration-2 underline-offset-4">Your Business.</span>
                  <span className="underline decoration-[#F5761A] decoration-2 underline-offset-4">Your Opportunities.</span>
                  <span className="underline decoration-[#F5761A] decoration-2 underline-offset-4">Your Next Move.</span>
                </p>

                <div className="space-y-3 text-base sm:text-lg text-[#475569] leading-relaxed max-w-2xl pt-1">
                  <p>
                    <strong className="text-[#0F172A]">BizPulse</strong> (by RELAUNCH) is a practical business health, profit intelligence, and ongoing membership co-pilot built for busy owners — helping you spot cash-flow pressure, unbilled margin leakage, slow debtors, and owner bottlenecks before they turn into crises.
                  </p>
                  <p>
                    Unlike generic AI chat that forgets your business every session, BizPulse remembers your saved financials, 12-capability health baseline, CRM pipeline, ROI models, and monthly progress reviews.
                  </p>
                </div>
              </div>

              {/* Action Strip */}
              <div className="flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => focusAuthPanel('register', 'Free Forever')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-white text-sm font-semibold uppercase tracking-wider transition whitespace-nowrap shrink-0"
                >
                  <span>Get Started Free</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('membership-plans')}
                  className="inline-flex items-center gap-2 px-5 py-3 rounded bg-white hover:bg-[#EDF3FD] text-[#0f52ba] border border-[#0f52ba] text-sm font-semibold uppercase tracking-wider transition whitespace-nowrap shrink-0"
                >
                  <span className="font-bold">Compare Plans (From NZ$0)</span>
                </button>
                <button
                  type="button"
                  onClick={() => scrollToSection('who-its-for')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded bg-[#F8FAFC] hover:bg-[#EDF3FD] text-[#0F172A] border border-[#0F172A]/15 text-sm font-semibold transition whitespace-nowrap shrink-0"
                >
                  <span>Next Section: Who It&apos;s For</span>
                  <ArrowRight className="w-4 h-4 text-[#0F52BA]" />
                </button>
              </div>

              {/* Available Inside Workspace Summary */}
              <div id="platform-today" className="pt-6 border-t border-[#0F172A]/10 space-y-4">
                <div className="flex items-center justify-between gap-4">
                  <span className="bizpulse-label">What Members Receive Inside Their Workspace</span>
                  <span className="text-sm text-[#15803D] font-semibold">Live Today</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
                    <span className="text-xs font-mono font-bold text-[#0F52BA]">01</span>
                    <h2 className="text-base font-bold text-[#0F172A]">12-Capability Health &amp; Leakage Scan</h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      Diagnose cash flow, pricing, debtors, concentration, staffing, and sustainability across 16 SME profit-leakage levers.
                    </p>
                  </div>
                  <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
                    <span className="text-xs font-mono font-bold text-[#0F52BA]">02</span>
                    <h2 className="text-base font-bold text-[#0F172A]">Connected CRM, ROI &amp; Docs</h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      Upload P&amp;L/debtor files for verified fact extraction alongside CRM follow-ups, ROI payback modeling, and cash checks.
                    </p>
                  </div>
                  <div className="bg-white border border-[#0F172A]/12 rounded p-4 space-y-1.5">
                    <span className="text-xs font-mono font-bold text-[#0F52BA]">03</span>
                    <h2 className="text-base font-bold text-[#0F172A]">Weekly, Monthly &amp; Quarterly Continuity</h2>
                    <p className="text-sm text-[#475569] leading-relaxed">
                      Lock your joining baseline, track Weekly Business Pulses, run Monthly Reviews, Challenge Me sessions, and export Word/PDF/PPTX packs.
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Column: Private Workspace Auth Card */}
            <div ref={authPanelRef} className="lg:col-span-5 w-full">
              <div className="bg-white border border-[#0F172A]/12 py-7 px-6 sm:px-8 rounded text-base shadow-xs">
                <div className="mb-5">
                  <span className="font-mono uppercase tracking-[0.14em] block mb-1 text-[#0F52BA] font-bold text-left text-xs">Private Business Vault</span>
                  <h2 className="text-xl font-bold text-[#0F172A]">
                    {mode === 'signin'
                      ? 'Sign In to Your Workspace'
                      : mode === 'register'
                      ? 'Create Your Free Forever Account'
                      : 'Reset Your Password'}
                  </h2>
                </div>

                {/* Mode Switcher Tabs */}
                <div className="flex border-b border-[#0F172A]/10 pb-3 mb-5">
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('signin')}
                    className={`flex-1 text-center pb-2 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                      mode === 'signin'
                        ? 'border-[#0F52BA] text-[#0F172A]'
                        : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Sign In
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('register')}
                    className={`flex-1 text-center pb-2 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                      mode === 'register'
                        ? 'border-[#0F52BA] text-[#0F172A]'
                        : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Create Account
                  </button>
                  <button
                    type="button"
                    onClick={() => handleSwitchMode('forgot')}
                    className={`flex-1 text-center pb-2 text-xs font-bold uppercase tracking-wider transition border-b-2 ${
                      mode === 'forgot'
                        ? 'border-[#0F52BA] text-[#0F172A]'
                        : 'border-transparent text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Reset
                  </button>
                </div>

                {/* Context Notice */}
                <div className="mb-5 text-xs text-[#475569] bg-[#F8FAFC] p-3.5 rounded border border-[#0F172A]/10 leading-relaxed space-y-1.5">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#15803D]">
                    <span className="text-[#0c0d0d]">Invitation-Only SME Pilot · Free Access</span>
                  </div>
                  {mode === 'signin' && (
                    <p>
                      Sign in with your invited email to resume your saved SME health diagnostics, continuity reviews, CRM follow-ups, and 30/60/90-day action plans.
                    </p>
                  )}
                  {mode === 'register' && (
                    <p>
                      {preferredPlanLabel
                        ? `Starting with Free Pilot Access (noted tier interest: ${preferredPlanLabel}). Create your private account — no payment card is requested or billed during the pilot.`
                        : 'Create your private pilot account at zero cost (no card required). Each business stays isolated inside your personal workspace vault.'}
                    </p>
                  )}
                  {mode === 'forgot' && (
                    <p>
                      Enter your registered email address to receive a password reset link.
                    </p>
                  )}
                </div>

                {/* Feedback Alerts */}
                {(authError || validationError) && (
                  <div className="mb-5 p-3.5 bg-[#FEF2F2] border border-[#FECACA] text-[#B91C1C] text-xs rounded flex items-start gap-2.5">
                    <AlertCircle className="w-4 h-4 text-[#B91C1C] shrink-0 mt-0.5" />
                    <div className="flex-1 font-medium">{validationError || authError}</div>
                  </div>
                )}

                {successNotice && (
                  <div className="mb-5 p-3.5 bg-[#ECFDF5] border border-[#A7F3D0] text-[#15803D] text-xs rounded flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-[#15803D] shrink-0 mt-0.5" />
                    <div className="flex-1 font-medium">{successNotice}</div>
                  </div>
                )}

                {/* Form */}
                <form onSubmit={handleSubmit} className="space-y-4">
                  {mode === 'register' && (
                    <>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">Full name</label>
                        <input type="text" value={fullName} onChange={(e) => setFullName(e.target.value)} required autoComplete="name" maxLength={120} placeholder="Your full name" className="block w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#0F172A]/15 rounded text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F52BA] focus:border-[#0F52BA] text-xs sm:text-sm transition" />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">Business name</label>
                        <input type="text" value={businessName} onChange={(e) => setBusinessName(e.target.value)} required autoComplete="organization" maxLength={140} placeholder="Your business or trading name" className="block w-full px-3.5 py-2.5 bg-[#F8FAFC] border border-[#0F172A]/15 rounded text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F52BA] focus:border-[#0F52BA] text-xs sm:text-sm transition" />
                      </div>
                    </>
                  )}
                  <div>
                    <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                      Work Email Address
                    </label>
                    <div className="relative rounded">
                      <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
                        <Mail className="w-4 h-4" />
                      </div>
                      <input
                        ref={emailInputRef}
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                        placeholder="you@yourbusiness.co.nz"
                        className="block w-full pl-10 pr-3.5 py-2.5 bg-[#F8FAFC] border border-[#0F172A]/15 rounded text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F52BA] focus:border-[#0F52BA] text-xs sm:text-sm transition"
                      />
                    </div>
                  </div>

                  {mode !== 'forgot' && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-semibold text-[#0F172A]">
                          Password
                        </label>
                        {mode === 'signin' && (
                          <button
                            type="button"
                            onClick={() => handleSwitchMode('forgot')}
                            className="text-[11px] text-[#0F52BA] hover:text-[#0A3D8F] font-semibold transition"
                          >
                            Forgot password?
                          </button>
                        )}
                      </div>
                      <div className="relative rounded">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
                          <Lock className="w-4 h-4" />
                        </div>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                          placeholder="Enter password"
                          className="block w-full pl-10 pr-10 py-2.5 bg-[#F8FAFC] border border-[#0F172A]/15 rounded text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F52BA] focus:border-[#0F52BA] text-xs sm:text-sm transition"
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#475569] hover:text-[#0F172A] transition"
                          aria-label={showPassword ? 'Hide password' : 'Show password'}
                        >
                          {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                        </button>
                      </div>
                    </div>
                  )}

                  {mode === 'register' && (
                    <div>
                      <label className="block text-xs font-semibold text-[#0F172A] mb-1.5">
                        Confirm Password
                      </label>
                      <div className="relative rounded">
                        <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-[#475569]">
                          <KeyRound className="w-4 h-4" />
                        </div>
                        <input
                          type={showPassword ? 'text' : 'password'}
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          required
                          placeholder="Repeat password"
                          className="block w-full pl-10 pr-3.5 py-2.5 bg-[#F8FAFC] border border-[#0F172A]/15 rounded text-[#0F172A] placeholder-[#64748B] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#0F52BA] focus:border-[#0F52BA] text-xs sm:text-sm transition"
                        />
                      </div>
                      <p className="mt-1.5 text-[11px] text-[#475569]">
                        Minimum 6 characters required.
                      </p>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="w-full mt-4 flex items-center justify-center gap-2 py-3 px-4 rounded bg-[#0f52ba] hover:bg-[#0F52BA] text-white text-xs font-semibold uppercase tracking-wider transition disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {isSubmitting ? (
                      <>
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                        <span>Processing...</span>
                      </>
                    ) : mode === 'signin' ? (
                      <>
                        <span>Sign In to Workspace</span>
                        <ArrowRight className="w-4 h-4 text-[#e8ecf3]" />
                      </>
                    ) : mode === 'register' ? (
                      <>
                        <span>Create Free Account &amp; Start</span>
                        <ArrowRight className="w-4 h-4 text-[#e8ecf3]" />
                      </>
                    ) : (
                      <>
                        <span>Send Reset Link</span>
                        <ArrowRight className="w-4 h-4 text-[#e8ecf3]" />
                      </>
                    )}
                  </button>
                </form>

                {mode !== 'forgot' && (
                  <div className="mt-5 space-y-3">
                    <div className="relative flex items-center">
                      <div className="flex-1 border-t border-[#0F172A]/10" />
                      <span className="px-3 text-[11px] font-semibold uppercase tracking-wider text-[#64748B]">Or continue with</span>
                      <div className="flex-1 border-t border-[#0F172A]/10" />
                    </div>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSocialSignIn('google')}
                      className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded border border-[#0F172A]/15 bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold transition disabled:opacity-50"
                    >
                      <span aria-hidden="true" className="font-bold text-base text-[#4285F4]">G</span>
                      <span>Continue with Google</span>
                    </button>
                    <button
                      type="button"
                      disabled={isSubmitting}
                      onClick={() => handleSocialSignIn('microsoft')}
                      className="w-full flex items-center justify-center gap-3 py-2.5 px-4 rounded border border-[#0F172A]/15 bg-white hover:bg-[#F8FAFC] text-[#0F172A] text-sm font-semibold transition disabled:opacity-50"
                    >
                      <span aria-hidden="true" className="font-bold text-base text-[#2563EB]">▦</span>
                      <span>Continue with Microsoft</span>
                    </button>
                    {mode === 'register' && (
                      <p className="text-[11px] leading-relaxed text-[#64748B] text-center">
                        Your business name is required above. Your name will be taken from your Google or Microsoft profile when available.
                      </p>
                    )}
                  </div>
                )}

                {/* Quick toggle at bottom */}
                <div className="mt-5 pt-4 border-t border-[#0F172A]/10 text-center text-xs text-[#475569]">
                  {mode === 'signin' ? (
                    <p>
                      Need an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('register')}
                        className="text-[#0F52BA] hover:text-[#0A3D8F] font-bold transition"
                      >
                        Get started free here
                      </button>
                    </p>
                  ) : (
                    <p>
                      Already have an account?{' '}
                      <button
                        type="button"
                        onClick={() => handleSwitchMode('signin')}
                        className="text-[#0F52BA] hover:text-[#0A3D8F] font-bold transition"
                      >
                        Sign in
                      </button>
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-[#0F172A]/10 flex items-center justify-center gap-1.5 text-[11px] text-[#475569]">
                  <ShieldCheck className="w-3.5 h-3.5 text-[#15803D]" />
                  <span>Confidential Multi-Business Isolation · Account-Owned Data</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Who It's For + Why BizPulse vs Generic AI + What Happens Next */}
        <section id="who-its-for" className="border-t border-[#0F172A]/10 bg-white py-14">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-10">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <div className="lg:col-span-6 space-y-4">
                <span className="bizpulse-label flex items-center gap-1.5">
                  <Users className="w-4 h-4 text-[#0F52BA]" />
                  <span>Page 2 · Who It&apos;s For</span>
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
                  Designed for Trades, Service Firms &amp; Family Operators (1–20 Staff)
                </h2>
                <p className="text-base text-[#475569] leading-relaxed">
                  Whether you run an electrical, plumbing, or construction trade crew, a managed IT or accounting service firm, or a family-owned B2B operator, BizPulse gives you calm, structured clarity without jargon.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <strong className="text-[#0F172A] block">Cash &amp; Debtor Strain</strong>
                    <span className="text-[#475569]">Spot overdue invoices, overdraft pressure, and unbilled variations before payroll week hits.</span>
                  </div>
                  <div className="p-3.5 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <strong className="text-[#0F172A] block">Owner Dependency</strong>
                    <span className="text-[#475569]">See where quoting, key clients, or firefighting rely too heavily on one owner.</span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-6 bg-[#0f52ba] text-white rounded p-6 sm:p-8 space-y-4 border border-[#0F52BA]/40">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-[#eff2f8] block">
                  Why BizPulse Differs from Generic ChatGPT
                </span>
                <h3 className="text-2xl font-bold text-white">
                  Persistent Business Memory, Deterministic Math &amp; Honest Evidence
                </h3>
                <ul className="space-y-2.5 text-sm sm:text-base text-[#CBD5E1]">
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#eef1f7] shrink-0 mt-1 [&_path]:font-bold" />
                    <span><strong className="text-white">Never starts from blank:</strong> Remembers your 12-Capability scores, ledger cash/AR/AP, CRM pipeline, ROI models, and prior monthly reviews.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#ebeef4] shrink-0 mt-1 font-bold" />
                    <span><strong className="text-white">Verified facts vs. assumptions:</strong> Never invents financial numbers — clearly marks missing figures as Insufficient Information.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="w-4 h-4 text-[#edf0f6] shrink-0 mt-1 [&_path]:font-bold" />
                    <span><strong className="text-white">Challenges blind spots:</strong> Interactive &ldquo;Challenge Me&rdquo; mode tests decisions against your cash and staff capacity before you spend money.</span>
                  </li>
                </ul>
              </div>
            </div>

            {/* Continuity Cadence + What Happens After Registration */}
            <div id="continuity-rhythm" className="pt-8 border-t border-[#0F172A]/10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <span className="bizpulse-label flex items-center gap-1.5">
                  <TrendingUp className="w-4 h-4 text-[#0F52BA]" />
                  <span>Ongoing Membership Continuity</span>
                </span>
                <h3 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
                  From First Diagnostic to Measurable Month-on-Month Progress
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                  <div className="p-4 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <span className="font-mono font-bold text-[#0F52BA] block text-xs">AT JOINING</span>
                    <strong className="text-[#0F172A] block text-base">Lock Your Baseline</strong>
                    <p className="text-[#475569]">Saves your starting health score, bank cash, overdue invoices, primary concern, and initial priorities.</p>
                  </div>
                  <div className="p-4 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <span className="font-mono font-bold text-[#0F52BA] block text-xs">WEEKLY</span>
                    <strong className="text-[#0F172A] block text-base">Weekly Business Pulse</strong>
                    <p className="text-[#475569]">10-minute Monday check-in tracking completed vs. stalled actions, cash alerts, and next week&apos;s top 3 priorities.</p>
                  </div>
                  <div className="p-4 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <span className="font-mono font-bold text-[#0F52BA] block text-xs">MONTHLY</span>
                    <strong className="text-[#0F172A] block text-base">Monthly Business Review</strong>
                    <p className="text-[#475569]">Compares current reality against both your joining baseline and last month — highlighting real gains and unresolved issues.</p>
                  </div>
                  <div className="p-4 rounded bg-[#F8FAFC] border border-[#0F172A]/12 space-y-1">
                    <span className="font-mono font-bold text-[#0F52BA] block text-xs">QUARTERLY</span>
                    <strong className="text-[#0F172A] block text-base">Sustainability Review</strong>
                    <p className="text-[#475569]">Tracks whether resilience is Strengthening, Holding, or Under Strain and guides whether to Stabilise, Improve, or Expand.</p>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-5 bg-[#F8FAFC] border border-[#0F172A]/12 rounded p-6 space-y-4">
                <span className="bizpulse-label flex items-center gap-1.5">
                  <Layers className="w-4 h-4 text-[#0F52BA]" />
                  <span>What Happens After Registration</span>
                </span>
                <ol className="space-y-3 text-sm sm:text-base text-[#0F172A]">
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded bg-[#0f52ba] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">1</span>
                    <div>
                      <strong className="block">Enter Your Business Profile &amp; 12 Health Checks</strong>
                      <span className="text-sm text-[#475569]">Takes ~10 minutes on a clean workspace (plus an optional Sample Demo Business to explore).</span>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded bg-[#0f52ba] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">2</span>
                    <div>
                      <strong className="block">Generate Your Profit, Cash &amp; Sustainability Plan</strong>
                      <span className="text-sm text-[#475569]">Upload financials if available, review your 30/60/90-day plan, and lock your Joining Baseline.</span>
                    </div>
                  </li>
                  <li className="flex items-start gap-3">
                    <span className="w-6 h-6 rounded bg-[#0f52ba] text-white font-mono text-xs font-bold flex items-center justify-center shrink-0 mt-0.5">3</span>
                    <div>
                      <strong className="block">Run Weekly Pulses, Coach Chats &amp; Monthly Reviews</strong>
                      <span className="text-sm text-[#475569]">Stay on Free Forever with zero expiry, or upgrade to a monthly NZD plan whenever you need higher allowances or multiple businesses.</span>
                    </div>
                  </li>
                </ol>
              </div>
            </div>

            <div className="pt-4 border-t border-[#0F172A]/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('top')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[#0F172A]/15 bg-[#F8FAFC] hover:bg-[#EDF3FD] text-sm font-semibold text-[#0F172A] transition"
              >
                <ArrowLeft className="w-4 h-4 text-[#0F52BA]" />
                <span>Previous Section: Overview &amp; Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('membership-plans')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-sm font-semibold text-white transition"
              >
                <span>Next Section: Plans &amp; Pricing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Three-Tier Pricing & Comparison Page */}
        <PricingPage onSelectPlan={(planName) => focusAuthPanel('register', planName)} />
        <div className="bg-[#f4f6fa] border-t border-[#0F172A]/10 py-4 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => scrollToSection('who-its-for')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[#0F172A]/15 bg-white hover:bg-[#EDF3FD] text-sm font-semibold text-[#0F172A] transition"
            >
              <ArrowLeft className="w-4 h-4 text-[#0F52BA]" />
              <span>Previous Section: Who It&apos;s For</span>
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('development-roadmap')}
              className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-sm font-semibold text-white transition"
            >
              <span>Next Section: Platform Capabilities</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Development Roadmap / Platform Capabilities Section */}
        <section
          id="development-roadmap"
          className="border-t border-[#0F172A]/10 bg-white py-14 lg:py-18"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#0F172A]/10 pb-5">
              <div className="space-y-1.5">
                <span className="bizpulse-label block">Integrated SME Toolkit</span>
                <h2 className="text-2xl sm:text-3xl font-bold text-[#0F172A]">
                  Platform Capabilities &amp; Roadmap
                </h2>
              </div>

              <div
                className="flex flex-wrap items-center gap-1 p-1 bg-[#F8FAFC] rounded border border-[#0F172A]/10"
                role="tablist"
                aria-label="Filter development roadmap pillars"
              >
                <button
                  type="button"
                  onClick={() => setSelectedPillarId('all')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded transition whitespace-nowrap shrink-0 ${
                    selectedPillarId === 'all'
                      ? 'bg-[#0A2E6E] text-white'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  All 4 Pillars
                </button>
                {GROWTH_ROADMAP_PILLARS.map((pillar) => (
                  <button
                    key={pillar.id}
                    type="button"
                    onClick={() => setSelectedPillarId(pillar.id)}
                    className={`px-3 py-1.5 text-xs font-semibold rounded transition whitespace-nowrap shrink-0 ${
                      selectedPillarId === pillar.id
                        ? 'bg-[#0A2E6E] text-white'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    {pillar.number}. {pillar.title.split('&')[0].trim()}
                  </button>
                ))}
              </div>
            </div>

            <div
              className={`grid grid-cols-1 ${
                visiblePillars.length > 1 ? 'md:grid-cols-2' : 'md:grid-cols-1'
              } gap-6`}
            >
              {visiblePillars.map((pillar) => (
                <article
                  key={pillar.id}
                  className="bg-[#F8FAFC] border border-[#0F172A]/12 rounded p-6 sm:p-8 flex flex-col justify-between space-y-6"
                >
                  <div className="space-y-4">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#475569]">
                      <span className="font-mono font-bold text-[#0F52BA] tracking-wider">
                        {pillar.number}.
                      </span>
                      <span>{pillar.releaseStatus}</span>
                    </div>

                    <div>
                      <h3 className="text-xl font-bold text-[#0F172A]">
                        {pillar.number}. {pillar.title}
                      </h3>
                      <p className="text-sm font-semibold text-[#0F52BA] mt-1">
                        {pillar.tagline}
                      </p>
                      <p className="text-sm text-[#475569] mt-3 leading-relaxed">
                        {pillar.description}
                      </p>
                    </div>

                    <div className="pt-4 border-t border-[#0F172A]/10 space-y-2.5">
                      <span className="bizpulse-label block">Capabilities</span>
                      <ul className="space-y-2">
                        {pillar.capabilities.map((cap) => (
                          <li
                            key={cap}
                            className="flex items-start gap-2.5 text-xs sm:text-sm text-[#0F172A]"
                          >
                            <Check className="w-4 h-4 text-[#0F52BA] shrink-0 mt-0.5" />
                            <span>{cap}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="pt-4 border-t border-[#0F172A]/10 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={() => scrollToSection('membership-plans')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-[#0F172A]/15 bg-[#F8FAFC] hover:bg-[#EDF3FD] text-sm font-semibold text-[#0F172A] transition"
              >
                <ArrowLeft className="w-4 h-4 text-[#0F52BA]" />
                <span>Previous Section: Plans &amp; Pricing</span>
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('our-commitment')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-[#0F52BA] hover:bg-[#0A3D8F] text-sm font-semibold text-white transition"
              >
                <span>Next Section: Our Commitment</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </section>

        {/* Our Commitment & Simple Ambition */}
        <section id="our-commitment" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14">
          <div className="bizpulse-hero-gradient text-white rounded p-8 sm:p-10 lg:p-12 border border-[#0F172A]/15 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              <div className="lg:col-span-7 space-y-4">
                <span className="text-xs font-mono uppercase tracking-widest text-[#6495ED] block">
                  Practical &amp; Progressive
                </span>
                <h2 className="text-2xl sm:text-3xl font-bold text-white">
                  {BIZPULSE_VISION.commitmentTitle}
                </h2>
                <div className="space-y-3 text-sm sm:text-base text-[#CBD5E1] leading-relaxed">
                  {BIZPULSE_VISION.commitmentParagraphs.map((para, idx) => (
                    <p key={idx}>{para}</p>
                  ))}
                </div>
              </div>

              <div className="lg:col-span-5 bg-white/5 border border-white/15 rounded p-6 space-y-4">
                <span className="text-xs font-bold uppercase tracking-wider text-[#6495ED] block">
                  {BIZPULSE_VISION.ambitionLead}
                </span>
                <p className="text-sm sm:text-base font-medium text-white leading-relaxed">
                  {BIZPULSE_VISION.ambitionStatement}
                </p>
                <button
                  type="button"
                  onClick={() => focusAuthPanel('register', 'Free Forever')}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded bg-[#F5761A] hover:bg-[#E0650D] text-[#0F172A] text-xs font-bold uppercase tracking-wider transition whitespace-nowrap shrink-0"
                >
                  <span>Start Your Free Diagnostic</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <p className="pt-6 border-t border-white/15 text-sm italic text-[#CBD5E1]">
              Commercial decision-support platform only — not formal tax, legal, valuation, or insolvency advice. Consult your Chartered Accountant or lawyer on regulated decisions.
            </p>
            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => scrollToSection('development-roadmap')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded border border-white/20 bg-white/10 hover:bg-white/20 text-sm font-semibold text-white transition"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Section: Platform Capabilities</span>
              </button>
              <button
                type="button"
                onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
                className="inline-flex items-center gap-2 px-4 py-2 rounded bg-white text-[#071936] hover:bg-[#EDF3FD] text-sm font-semibold transition"
              >
                <span>Back to Top &amp; Sign In</span>
                <ArrowRight className="w-4 h-4 text-[#0F52BA]" />
              </button>
            </div>
          </div>
        </section>
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-[#0F172A]/10 py-6 text-xs text-[#475569]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 flex flex-col sm:flex-row items-center justify-between gap-3">
          <span>
            <strong className="text-[#0F172A]">BizPulse</strong> · RELAUNCH · Continuum Limited © 2026
          </span>
          <span>Your Business. Your Opportunities. Your Next Move.</span>
        </div>
      </footer>
    </div>
  );
};
