import React, { useState, useEffect, useRef, useCallback } from 'react';
import { deleteUser } from 'firebase/auth';
import { Header } from './components/Header';
import { CaseManagerBar } from './components/CaseManagerBar';
import { BusinessEssentialsView } from './components/BusinessEssentialsView';
import { BusinessHealthView } from './components/BusinessHealthView';
import { DocumentAnalysisView } from './components/DocumentAnalysisView';
import { RecommendationView } from './components/RecommendationView';
import { ExecutiveMemo } from './components/ExecutiveMemo';
import { CashFlowWorkbench } from './components/CashFlowWorkbench';
import { ClientMatrixCalculator } from './components/ClientMatrixCalculator';
import { OptionsEvaluationMatrix, PendingRoiDraft } from './components/OptionsEvaluationMatrix';
import { Roadmap90Day } from './components/Roadmap90Day';
import { WeeklyDashboardView, ContinuitySubTab } from './components/WeeklyDashboardView';
import { SevenDaySprint } from './components/SevenDaySprint';
import { AICoachConsole } from './components/AICoachConsole';
import { ChallengeMeView } from './components/ChallengeMeView';
import { ReportExportModal } from './components/ReportExportModal';
import { CheckoutModal } from './components/CheckoutModal';
import { PilotFeedbackModal } from './components/PilotFeedbackModal';
import { AuthScreen } from './components/AuthScreen';
import { GrowthRoadmapView } from './components/GrowthRoadmapView';
import { AdminDashboardView } from './components/AdminDashboardView';
import { UserSecuritySection } from './components/UserSecuritySection';
import { WorkspacePageNav } from './components/WorkspacePageNav';
import {
  HowToUseGuide,
  BIZPULSE_GUIDE_STAGES,
  type GuideRunState,
} from './components/HowToUseGuide';
import { AuthProvider, useAuth } from './contexts/AuthContext';

import {
  CaseRecord,
  BusinessProfile,
  HealthDimensionKey,
  HealthDimensionInput,
  RecommendationOutput,
  FinancialData,
  UploadedDocument,
  TurnaroundAction,
  CrmRecord,
  RoiScenario,
  BusinessDevPlan,
  AccountUsageSummary,
  CrossDocumentSynthesis,
  ProfitOpportunityItem,
  MembershipContinuity,
  KpiTrackerState,
  PilotFeedbackEntry,
} from './types/bizpulse';
import {
  subscribeUserCases,
  saveCaseToFirestore,
  deleteCaseFromFirestore,
  createPristineBlankCase,
  seedDemoCaseForUser,
} from './services/firestoreStorage';
import { calculateOverallHealth } from './services/healthScoring';
import { mergeDiagnosticsIntoActionPlan } from './services/actionPlanEngine';
import { apiFetchWithAuth } from './services/firebase';
import { Database, AlertTriangle, RefreshCw, CheckCircle2, MessageSquarePlus, Ban } from 'lucide-react';

function BizPulseWorkspace() {
  const { currentUser, loading: authLoading, logout } = useAuth();

  const [cases, setCases] = useState<CaseRecord[]>([]);
  const [activeCase, setActiveCase] = useState<CaseRecord | null>(null);
  const [casesLoading, setCasesLoading] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSavedAt, setLastSavedAt] = useState<string | null>(null);
  const [firestoreError, setFirestoreError] = useState<string | null>(null);
  const [workspaceNotice, setWorkspaceNotice] = useState<string | null>(null);
  const [accountUsage, setAccountUsage] = useState<AccountUsageSummary | null>(null);

  const [activeTab, setActiveTab] = useState<string>('essentials');
  const [dashboardInitialSubTab, setDashboardInitialSubTab] = useState<ContinuitySubTab>('scoreboard');
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [isCheckoutModalOpen, setIsCheckoutModalOpen] = useState<boolean>(false);
  const [isFeedbackModalOpen, setIsFeedbackModalOpen] = useState<boolean>(false);
  const [isSecurityWelcomeOpen, setIsSecurityWelcomeOpen] = useState<boolean>(false);
  const [coachInitialPrompt, setCoachInitialPrompt] = useState<string | undefined>(undefined);
  const [pendingRoiDraft, setPendingRoiDraft] = useState<PendingRoiDraft | null>(null);
  const [isHowToUseOpen, setIsHowToUseOpen] = useState<boolean>(false);
  const [guideRunState, setGuideRunState] = useState<GuideRunState>('ready');
  const [guideStageIndex, setGuideStageIndex] = useState<number>(0);

  useEffect(() => {
    if (!currentUser?.uid || casesLoading || !activeCase) return;
    const seenKey = `bizpulse-security-intro-${currentUser.uid}`;
    try {
      if (window.sessionStorage.getItem(seenKey)) return;
      window.sessionStorage.setItem(seenKey, '1');
    } catch {
      // Show the introduction even if session storage is unavailable.
    }
    setIsSecurityWelcomeOpen(true);
  }, [currentUser?.uid, casesLoading, activeCase?.id]);

  // Every workspace section starts at its heading, regardless of which control opened it.
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [activeTab]);

  const activeCaseRef = useRef<CaseRecord | null>(null);
  activeCaseRef.current = activeCase;
  const pendingSaveCountRef = useRef<number>(0);
  const syncedProfileSigRef = useRef<Map<string, string>>(new Map());

  const showNotice = (msg: string) => {
    setWorkspaceNotice(msg);
    setTimeout(() => setWorkspaceNotice(null), 5000);
  };
  useEffect(() => {
    if (!currentUser?.emailVerified || !currentUser.displayName) return;
    const welcomeKey = `bizpulse-welcomed-${currentUser.uid}`;
    try {
      if (window.localStorage.getItem(welcomeKey)) return;
      window.localStorage.setItem(welcomeKey, '1');
    } catch {
      // Continue with the welcome even if browser storage is unavailable.
    }
    setActiveTab('essentials');
    setGuideStageIndex(0);
    setGuideRunState('ready');
    setIsHowToUseOpen(true);
    setWorkspaceNotice(`Welcome to BizPulse, ${currentUser.displayName}. Start with the How to use guide to set up your business workspace.`);
  }, [currentUser]);

  const syncSafeProfileMeta = useCallback(
    async (c: CaseRecord, force = false) => {
      if (!currentUser || !c?.id) return;
      const sig = `${c.profile.name}|${c.profile.industry}|${c.profile.country}|${c.profile.currency}|${c.profile.isDemonstrationCase ? '1' : '0'}`;
      if (!force && syncedProfileSigRef.current.get(c.id) === sig) {
        return;
      }
      syncedProfileSigRef.current.set(c.id, sig);
      try {
        await apiFetchWithAuth('/api/account/sync-profile-meta', {
          method: 'POST',
          body: {
            caseId: c.id,
            name: c.profile.name,
            industry: c.profile.industry,
            country: c.profile.country,
            currency: c.profile.currency,
            isDemonstrationCase: Boolean(c.profile.isDemonstrationCase),
            ownerDisplayName: currentUser.displayName || undefined,
          },
        });
      } catch {
        // Non-blocking metadata sync
      }
    },
    [currentUser]
  );

  const refreshAccountUsage = useCallback(async () => {
    if (!currentUser) {
      setAccountUsage(null);
      return;
    }
    const maxAttempts = 3;
    for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
      try {
        const { data } = await apiFetchWithAuth<{ accountUsage?: AccountUsageSummary }>(
          '/api/account/usage',
          { method: 'GET' }
        );
        if (data.accountUsage) {
          setAccountUsage(data.accountUsage);
          const urlParams = new URLSearchParams(window.location.search);
          if (
            (data.accountUsage.subscription?.isAdmin ||
              currentUser.email?.trim().toLowerCase() === 'vish@relaunch.co.nz') &&
            (urlParams.get('tab') === 'admin' || window.location.hash === '#admin')
          ) {
            setActiveTab('admin');
          }
          return;
        }
      } catch (err) {
        if (attempt === maxAttempts) {
          console.warn('Unable to load account usage summary:', err);
        } else {
          await new Promise((resolve) => setTimeout(resolve, 1500));
        }
      }
    }
  }, [currentUser]);

  // Verify returning Stripe checkout session & load account usage on auth
  useEffect(() => {
    if (!currentUser) {
      setAccountUsage(null);
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const paymentFlag = params.get('payment');
    const sessionId = params.get('session_id');
    const caseIdParam = params.get('case_id');

    const runVerificationAndUsage = async () => {
      if (paymentFlag === 'success' && sessionId) {
        try {
          const { data } = await apiFetchWithAuth<{
            paid?: boolean;
            accountUsage?: AccountUsageSummary;
            record?: { tier?: string };
          }>('/api/payment/verify-session', {
            method: 'POST',
            body: {
              sessionId,
              caseId: caseIdParam || activeCaseRef.current?.id || '',
            },
          });
          if (data.paid) {
            if (data.accountUsage) {
              setAccountUsage(data.accountUsage);
            }
            showNotice(`Subscription activated: ${data.record?.tier || 'Paid Plan'}.`);
          }
        } catch (err) {
          console.warn('Payment verification error:', err);
        } finally {
          window.history.replaceState({}, document.title, window.location.pathname);
        }
      } else if (paymentFlag === 'cancelled') {
        showNotice('Checkout cancelled. No charges were made.');
        window.history.replaceState({}, document.title, window.location.pathname);
      }

      await refreshAccountUsage();
    };

    runVerificationAndUsage();
  }, [currentUser, refreshAccountUsage]);

  // Real-time Firestore subscription strictly scoped to users/{userId}/cases
  useEffect(() => {
    if (!currentUser) {
      setCases([]);
      setActiveCase(null);
      setCasesLoading(false);
      return;
    }

    setCasesLoading(true);
    setFirestoreError(null);

    const activeStorageKey = `bizpulse_active_case_${currentUser.uid}`;

    const unsubscribe = subscribeUserCases(
      currentUser.uid,
      async (loadedCases) => {
        setFirestoreError(null);

        if (loadedCases.length === 0) {
          try {
            setIsSyncing(true);
            const freshCase = createPristineBlankCase({
              name: 'My Business Assessment',
            });
            await saveCaseToFirestore(currentUser.uid, freshCase);
            localStorage.setItem(activeStorageKey, freshCase.id);
            setCases([freshCase]);
            setActiveCase(freshCase);
            setActiveTab('essentials');
          } catch (err: any) {
            console.error('Failed to initialize first user case:', err);
            setFirestoreError(
              'Failed to initialize workspace in Firestore: ' + (err.message || 'Unknown error')
            );
          } finally {
            setIsSyncing(false);
            setCasesLoading(false);
          }
          return;
        }

        setCases(loadedCases);
        loadedCases.forEach((c) => {
          void syncSafeProfileMeta(c);
        });

        const preferredId = localStorage.getItem(activeStorageKey);
        const currentActive = activeCaseRef.current;

        let target: CaseRecord | undefined;
        if (currentActive && loadedCases.some((c) => c.id === currentActive.id)) {
          target = loadedCases.find((c) => c.id === currentActive.id);
        } else if (preferredId && loadedCases.some((c) => c.id === preferredId)) {
          target = loadedCases.find((c) => c.id === preferredId);
        } else {
          target = loadedCases[0];
        }

        if (target) {
          setActiveCase(target);
          localStorage.setItem(activeStorageKey, target.id);
          if (!currentActive) {
            setActiveTab(target.profile.isDemonstrationCase ? 'memo' : 'essentials');
          }
        }
        setCasesLoading(false);
      },
      (error) => {
        console.error('Firestore subscription error:', error);
        setFirestoreError(
          'Firestore sync notice: ' + (error.message || 'Unable to connect to Cloud Firestore.')
        );
        setCasesLoading(false);
      }
    );

    return () => {
      unsubscribe();
    };
  }, [currentUser]);

  const persistCase = async (updatedCase: CaseRecord, announceSave = false) => {
    if (!currentUser) return;
    pendingSaveCountRef.current += 1;
    setIsSyncing(true);
    try {
      await saveCaseToFirestore(currentUser.uid, updatedCase);
      if (activeCaseRef.current?.id === updatedCase.id) {
        setActiveCase(updatedCase);
      }
      setCases((prev) => prev.map((c) => (c.id === updatedCase.id ? updatedCase : c)));
      setLastSavedAt(new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
      void syncSafeProfileMeta(updatedCase);
      if (announceSave) {
        showNotice(`Saved changes for "${updatedCase.profile.name}".`);
      }
    } catch (err: any) {
      console.error('Error saving case to Firestore:', err);
      setFirestoreError('Failed to save changes: ' + (err.message || ''));
    } finally {
      pendingSaveCountRef.current = Math.max(0, pendingSaveCountRef.current - 1);
      if (pendingSaveCountRef.current === 0) {
        setIsSyncing(false);
      }
    }
  };

  const handleSaveCurrentCase = () => {
    if (!activeCase) return;
    persistCase(
      {
        ...activeCase,
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleSwitchCase = (caseId: string) => {
    if (!currentUser) return;
    const found = cases.find((c) => c.id === caseId);
    if (found) {
      localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, caseId);
      setActiveCase(found);
      setCoachInitialPrompt(undefined);
      if (!found.profile.isDemonstrationCase && !found.recommendations) {
        setActiveTab('essentials');
      } else {
        setActiveTab('memo');
      }
      showNotice(`Switched to isolated business session: "${found.profile.name}".`);
    }
  };

  const handleNewCase = async () => {
    if (!currentUser) return;
    try {
      const customCaseIds = cases.filter((c) => !c.profile.isDemonstrationCase).map((c) => c.id);
      const { data: limitData } = await apiFetchWithAuth<{
        allowed?: boolean;
        planName?: string;
        maxCustomCases?: number;
        accountUsage?: AccountUsageSummary;
      }>('/api/account/check-case-limit', {
        method: 'POST',
        body: {
          currentCustomCaseCount: customCaseIds.length,
          customCaseIds,
        },
      });

      if (limitData.accountUsage) {
        setAccountUsage(limitData.accountUsage);
      }
      if (!limitData.allowed) {
        setIsCheckoutModalOpen(true);
        showNotice(
          `Your ${limitData.planName} allows up to ${limitData.maxCustomCases} custom business session(s). Upgrade your plan to add more businesses.`
        );
        return;
      }

      setIsSyncing(true);
      const blank = createPristineBlankCase();
      await saveCaseToFirestore(currentUser.uid, blank);
      localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, blank.id);
      setActiveCase(blank);
      setCoachInitialPrompt(undefined);
      setActiveTab('essentials');
      showNotice('Created a clean, independent business session with zero carried-over data.');
    } catch (err: any) {
      console.error('Failed to create new case in Firestore:', err);
      setFirestoreError('Error creating new business session: ' + (err.message || ''));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleLoadDemoCase = async () => {
    if (!currentUser) return;
    try {
      setIsSyncing(true);
      const demo = await seedDemoCaseForUser(currentUser.uid);
      localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, demo.id);
      setActiveCase(demo);
      setCoachInitialPrompt(undefined);
      setActiveTab('memo');
      showNotice('Loaded benchmark demonstration MSP scenario.');
    } catch (err: any) {
      console.error('Failed to load demo case:', err);
      setFirestoreError('Error loading demonstration case: ' + (err.message || ''));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleDeleteCase = async (caseId: string) => {
    if (!currentUser) return;
    try {
      setIsSyncing(true);
      await deleteCaseFromFirestore(currentUser.uid, caseId);
      const remaining = cases.filter((c) => c.id !== caseId);
      if (remaining.length > 0) {
        setActiveCase(remaining[0]);
        localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, remaining[0].id);
      } else {
        const fresh = createPristineBlankCase();
        await saveCaseToFirestore(currentUser.uid, fresh);
        setActiveCase(fresh);
        localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, fresh.id);
        setActiveTab('essentials');
      }
      showNotice('Deleted business session cleanly.');
    } catch (err: any) {
      console.error('Failed to delete case from Firestore:', err);
      setFirestoreError('Error deleting case: ' + (err.message || ''));
    } finally {
      setIsSyncing(false);
    }
  };

  const handleExportJson = () => {
    if (!activeCase) return;
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(activeCase, null, 2));
    const downloadAnchor = document.createElement('a');
    const filename = `${(activeCase.profile.name || 'business')
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '_')}_case.json`;
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute('download', filename);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleExportAllAccountData = () => {
    const bundle = {
      exportedAt: new Date().toISOString(),
      accountEmail: currentUser?.email || null,
      accountUsage,
      cases,
    };
    const dataStr =
      'data:text/json;charset=utf-8,' + encodeURIComponent(JSON.stringify(bundle, null, 2));
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute('href', dataStr);
    downloadAnchor.setAttribute(
      'download',
      `bizpulse_account_export_${new Date().toISOString().slice(0, 10)}.json`
    );
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
    showNotice('Exported all account data (.json) cleanly.');
  };

  const handleDeleteAccount = async () => {
    if (!currentUser) return;

    // 1. Delete every user case from client Firestore while user token is active
    for (const c of cases) {
      await deleteCaseFromFirestore(currentUser.uid, c.id).catch(() => {});
    }

    // 2. Cancel Stripe subscription + wipe server-side quota/billing records
    await apiFetchWithAuth('/api/account/delete', {
      method: 'POST',
    });

    // 3. Delete Firebase Auth record from client SDK
    try {
      await deleteUser(currentUser);
    } catch (err: any) {
      if (err?.code === 'auth/requires-recent-login') {
        await logout();
        throw new Error(
          'Your workspace data and subscription were deleted. Please sign in again once to finalize Firebase credential removal.'
        );
      }
      // If server Admin SDK already deleted the Auth record, sign out gracefully
      await logout().catch(() => {});
    }
    setIsCheckoutModalOpen(false);
  };

  const handleImportJson = async (jsonString: string) => {
    if (!currentUser) return;
    try {
      const parsed: CaseRecord = JSON.parse(jsonString);
      if (!parsed.profile || !parsed.healthInputs) {
        throw new Error('Missing profile or health inputs in case JSON');
      }
      const newId = 'imported-' + Date.now();
      parsed.id = newId;
      parsed.profile.caseId = newId;
      parsed.uploadedDocuments = parsed.uploadedDocuments || [];
      parsed.updatedAt = new Date().toISOString();

      await saveCaseToFirestore(currentUser.uid, parsed);
      localStorage.setItem(`bizpulse_active_case_${currentUser.uid}`, newId);
      setActiveCase(parsed);
      setActiveTab('memo');
      showNotice(`Imported "${parsed.profile.name}" as a separate business session.`);
    } catch (err: any) {
      console.error('Failed to import JSON case:', err);
      setFirestoreError('Failed to import case file: ' + (err.message || 'Invalid format'));
    }
  };

  const handleUpdateProfile = (updatedProfile: BusinessProfile) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      profile: updatedProfile,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateHealthInput = (key: HealthDimensionKey, updatedInput: HealthDimensionInput) => {
    if (!activeCase) return;
    const newHealthInputs = {
      ...activeCase.healthInputs,
      [key]: updatedInput,
    };
    const newOverallHealth = calculateOverallHealth(newHealthInputs, activeCase.financials);
    persistCase({
      ...activeCase,
      healthInputs: newHealthInputs,
      overallHealth: newOverallHealth,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleRecalculateOverall = () => {
    if (!activeCase) return;
    const newOverallHealth = calculateOverallHealth(activeCase.healthInputs, activeCase.financials);
    const updatedActionPlan = !activeCase.profile.isDemonstrationCase
      ? mergeDiagnosticsIntoActionPlan({ ...activeCase, overallHealth: newOverallHealth })
      : activeCase.actionPlan;
    persistCase(
      {
        ...activeCase,
        overallHealth: newOverallHealth,
        actionPlan: updatedActionPlan,
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleUpdateRecommendations = (rec: RecommendationOutput) => {
    if (!activeCase) return;
    const shouldMergePlan =
      !activeCase.profile.isDemonstrationCase ||
      !activeCase.actionPlan ||
      activeCase.actionPlan.length === 0;
    const updatedActionPlan = shouldMergePlan
      ? mergeDiagnosticsIntoActionPlan({ ...activeCase, recommendations: rec }, rec)
      : activeCase.actionPlan;
    persistCase({
      ...activeCase,
      recommendations: rec,
      actionPlan: updatedActionPlan,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateContinuity = (continuity: MembershipContinuity) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      continuity,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateKpiTracker = (kpiTracker: KpiTrackerState) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      kpiTracker,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateFinancials = (fin: FinancialData) => {
    if (!activeCase) return;
    const newOverallHealth = calculateOverallHealth(activeCase.healthInputs, fin);
    persistCase({
      ...activeCase,
      financials: fin,
      overallHealth: newOverallHealth,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleAddDocument = (doc: UploadedDocument) => {
    if (!activeCase) return;
    const prevUsage = activeCase.usageStats || {
      coachMessagesCount: 0,
      documentsAnalyzedCount: 0,
      recommendationsCount: 0,
    };
    persistCase({
      ...activeCase,
      uploadedDocuments: [doc, ...(activeCase.uploadedDocuments || [])],
      usageStats: {
        ...prevUsage,
        documentsAnalyzedCount: (prevUsage.documentsAnalyzedCount || 0) + 1,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleDeleteDocument = (docId: string) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      uploadedDocuments: (activeCase.uploadedDocuments || []).filter((d) => d.id !== docId),
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSynthesizeDocuments = (synthesis: CrossDocumentSynthesis) => {
    if (!activeCase) return;
    persistCase(
      {
        ...activeCase,
        crossDocumentSynthesis: synthesis,
        updatedAt: new Date().toISOString(),
      },
      true
    );
  };

  const handleAddOpportunityToPlan = (opp: ProfitOpportunityItem) => {
    if (!activeCase) return;
    const horizon: TurnaroundAction['horizon'] =
      opp.horizon === '0-30 Days'
        ? '30 Days (Quick Wins & Control)'
        : opp.horizon === '30-90 Days'
        ? '60 Days (Systems & Margin Fixes)'
        : '90 Days (Sustainable Growth)';

    const existingPlan = activeCase.actionPlan || [];
    if (existingPlan.some((a) => a.action.toLowerCase() === opp.title.toLowerCase())) {
      showNotice(`"${opp.title}" is already in your 30/60/90-Day Action Plan.`);
      return;
    }

    const newAction: TurnaroundAction = {
      id: `act-opp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      horizon,
      priority: opp.horizon === '0-30 Days' ? 'Priority 1 (Urgent)' : 'Priority 2 (High)',
      businessIssue: `Profit Opportunity (${opp.area})`,
      action: opp.title,
      accountableRole: 'Business Owner',
      timeframe: opp.horizon,
      requiredInformationOrResources: [opp.evidenceBasis],
      measurableSuccessIndicator: opp.estimatedFinancialImpact,
      dependencyOrRisk: opp.risks?.[0] || 'Confirm baseline margins before scaling.',
      status: 'pending',
      completed: false,
      decisionStatus: 'accepted',
      estimatedCostEffort: opp.effortCost,
      intendedImprovement: opp.estimatedFinancialImpact,
      sourceTag: 'Profit Opportunity',
    };

    persistCase({
      ...activeCase,
      actionPlan: [newAction, ...existingPlan],
      updatedAt: new Date().toISOString(),
    });
    showNotice(`Added "${opp.title}" to your 30/60/90-Day Action Plan.`);
  };

  const handleTestOpportunityInRoi = (opp: ProfitOpportunityItem) => {
    setPendingRoiDraft({
      linkedCrmId: opp.linkedCrmId || opp.id,
      linkedCrmLabel: opp.title,
      opportunityValue: 0,
      monthlyValue: 0,
      notes: `[${opp.area} · ${opp.horizon}] Impact: ${opp.estimatedFinancialImpact}. Effort/Cost: ${opp.effortCost}. Basis: ${opp.evidenceBasis}`,
    });
    setActiveTab('options');
  };

  const handleTrackUsage = (
    field: 'coachMessagesCount' | 'documentsAnalyzedCount' | 'recommendationsCount'
  ) => {
    if (!activeCaseRef.current) return;
    const curr = activeCaseRef.current;
    const prevUsage = curr.usageStats || {
      coachMessagesCount: 0,
      documentsAnalyzedCount: 0,
      recommendationsCount: 0,
    };
    persistCase({
      ...curr,
      usageStats: {
        ...prevUsage,
        [field]: (prevUsage[field] || 0) + 1,
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateActionPlan = (updatedPlan: TurnaroundAction[]) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      actionPlan: updatedPlan,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleToggleSprintItem = (sprintKey: string) => {
    if (!activeCase) return;
    const current = activeCase.sprintCompleted || {
      'sprint-1': false,
      'sprint-2': false,
      'sprint-3': false,
    };
    persistCase({
      ...activeCase,
      sprintCompleted: {
        ...current,
        [sprintKey]: !current[sprintKey],
      },
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateCrmContacts = (crmContacts: CrmRecord[]) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      crmContacts,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateRoiScenarios = (roiScenarios: RoiScenario[]) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      roiScenarios,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleUpdateBusinessDevPlan = (businessDevPlan: BusinessDevPlan | null) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      businessDevPlan,
      updatedAt: new Date().toISOString(),
    });
  };

  const handleSavePilotFeedback = (entry: PilotFeedbackEntry) => {
    if (!activeCase) return;
    persistCase({
      ...activeCase,
      pilotFeedback: [entry, ...(activeCase.pilotFeedback || [])],
      updatedAt: new Date().toISOString(),
    });
  };

  const handleEvaluateOpportunityInRoi = (contact: CrmRecord) => {
    setPendingRoiDraft({
      linkedCrmId: contact.id,
      linkedCrmLabel: contact.companyOrName,
      opportunityValue: contact.opportunityValue || 0,
      monthlyValue: contact.monthlyValue || 0,
      notes: contact.notes,
    });
    setActiveTab('options');
  };

  const handlePrint = () => {
    setActiveTab('memo');
    setIsExportModalOpen(false);
    setTimeout(() => {
      window.print();
    }, 250);
  };

  const handleLogout = async () => {
    try {
      await logout();
    } catch (err: any) {
      console.error('Logout error:', err);
    }
  };

  // 1. Auth verification screen
  if (authLoading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center text-[#0F172A] font-sans">
        <div className="w-12 h-12 rounded bg-[#0A2E6E] flex items-center justify-center font-bold text-white text-xl mb-4 border-b-2 border-[#F5761A]">
          BP
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#475569] font-mono">
          <RefreshCw className="w-4 h-4 animate-spin text-[#0F52BA]" />
          <span>Verifying session...</span>
        </div>
      </div>
    );
  }

  // 2. Auth gate
  if (!currentUser) {
    return <AuthScreen />;
  }

  // 3. Initial Firestore load
  if (casesLoading || !activeCase) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex flex-col items-center justify-center text-[#0F172A] font-sans">
        <div className="w-12 h-12 rounded bg-[#0A2E6E] flex items-center justify-center font-bold text-white text-xl mb-4 border-b-2 border-[#F5761A]">
          BP
        </div>
        <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-[#475569] font-mono">
          <Database className="w-4 h-4 text-[#0F52BA]" />
          <span>Loading your private SME workspace...</span>
        </div>
      </div>
    );
  }

  const handleToggleHowToUse = () => {
    setIsHowToUseOpen((prev) => {
      const nextOpen = !prev;
      if (nextOpen) {
        const matchedIdx = BIZPULSE_GUIDE_STAGES.findIndex((s) => s.tabId === activeTab);
        setGuideStageIndex(matchedIdx >= 0 ? matchedIdx : 0);
        setGuideRunState('ready');
      }
      return nextOpen;
    });
  };

  const handleSelectWorkspaceTab = (nextTab: string) => {
    setActiveTab(nextTab);
    if (isHowToUseOpen && guideRunState === 'running') {
      const matchedIdx = BIZPULSE_GUIDE_STAGES.findIndex((s) => s.tabId === nextTab);
      if (matchedIdx >= 0) {
        setGuideStageIndex(matchedIdx);
      }
    }
  };

  const handleGuideStart = () => {
    const safeIdx = Math.max(0, Math.min(guideStageIndex, BIZPULSE_GUIDE_STAGES.length - 1));
    setGuideRunState('running');
    setActiveTab(BIZPULSE_GUIDE_STAGES[safeIdx].tabId);
  };

  const handleGuideStop = () => {
    setGuideRunState('stopped');
    setIsHowToUseOpen(false);
    showNotice('How to use guide stopped. Reopen anytime from "How to use" in the header.');
  };

  const handleGuideSkip = () => {
    if (guideStageIndex >= BIZPULSE_GUIDE_STAGES.length - 1) {
      setGuideRunState('stopped');
      setIsHowToUseOpen(false);
      showNotice('You reached the end of the How to use walkthrough.');
      return;
    }
    const nextIdx = guideStageIndex + 1;
    setGuideStageIndex(nextIdx);
    setActiveTab(BIZPULSE_GUIDE_STAGES[nextIdx].tabId);
  };

  const handleGuideNext = () => {
    if (guideStageIndex >= BIZPULSE_GUIDE_STAGES.length - 1) {
      handleGuideStop();
      return;
    }
    const nextIdx = guideStageIndex + 1;
    setGuideStageIndex(nextIdx);
    setActiveTab(BIZPULSE_GUIDE_STAGES[nextIdx].tabId);
  };

  const handleGuidePrev = () => {
    const prevIdx = Math.max(0, guideStageIndex - 1);
    setGuideStageIndex(prevIdx);
    setActiveTab(BIZPULSE_GUIDE_STAGES[prevIdx].tabId);
  };

  const handleGuideSelectStage = (idx: number) => {
    const safeIdx = Math.max(0, Math.min(idx, BIZPULSE_GUIDE_STAGES.length - 1));
    setGuideStageIndex(safeIdx);
    setActiveTab(BIZPULSE_GUIDE_STAGES[safeIdx].tabId);
  };

  const handleNavigatePage = (nextTab: string) => {
    handleSelectWorkspaceTab(nextTab);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const isAdminUser = Boolean(
    accountUsage?.subscription?.isAdmin ||
      currentUser.email?.trim().toLowerCase() === 'vish@relaunch.co.nz'
  );

  // 4. Authenticated Workspace
  return (
    <div className="min-h-screen bg-[#F8FAFC] text-[#0F172A] flex flex-col font-sans selection:bg-[#0F52BA]/20 selection:text-[#0F172A]">
      <Header
        activeTab={activeTab}
        setActiveTab={handleSelectWorkspaceTab}
        activeProfile={activeCase.profile}
        overallHealth={activeCase.overallHealth}
        subscriptionTier={activeCase.subscriptionTier}
        accountUsage={accountUsage}
        isUnlocked={activeCase.isUnlocked}
        userEmail={currentUser.email}
        userDisplayName={currentUser.displayName}
        howToUseOpen={isHowToUseOpen}
        onToggleHowToUse={handleToggleHowToUse}
        onOpenCoachModal={() => {
          setCoachInitialPrompt(undefined);
          handleSelectWorkspaceTab('aicoach');
        }}
        onOpenExportModal={() => setIsExportModalOpen(true)}
        onOpenCheckoutModal={() => setIsCheckoutModalOpen(true)}
        onOpenFeedbackModal={() => setIsFeedbackModalOpen(true)}
        onSignOut={handleLogout}
      />

      <CaseManagerBar
        cases={cases}
        activeCase={activeCase}
        isSyncing={isSyncing}
        lastSavedAt={lastSavedAt}
        onSwitchCase={handleSwitchCase}
        onNewCase={handleNewCase}
        onSaveCase={handleSaveCurrentCase}
        onReenterEssentials={() => handleSelectWorkspaceTab('essentials')}
        onLoadDemoCase={handleLoadDemoCase}
        onDeleteCase={handleDeleteCase}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <HowToUseGuide
        isOpen={isHowToUseOpen}
        runState={guideRunState}
        stageIndex={guideStageIndex}
        onStart={handleGuideStart}
        onStop={handleGuideStop}
        onSkip={handleGuideSkip}
        onNext={handleGuideNext}
        onPrev={handleGuidePrev}
        onSelectStage={handleGuideSelectStage}
        onClose={() => setIsHowToUseOpen(false)}
      />

      {accountUsage?.subscription?.accountStatus === 'suspended' && (
        <div className="bg-[#FEF2F2] border-b border-[#FECACA] px-4 py-2.5 text-xs text-[#B91C1C] print:hidden">
          <div className="max-w-7xl mx-auto flex items-center gap-2 font-semibold">
            <Ban className="w-4 h-4 shrink-0" />
            <span>
              Your account is currently suspended. Existing saved records remain intact, while AI coach, document audits, and new workspace creation are paused. Contact support@relaunch.co.nz for assistance.
            </span>
          </div>
        </div>
      )}

      {workspaceNotice && (
        <div className="bg-[#ECFDF5] border-b border-[#A7F3D0] px-4 py-2 text-xs text-[#15803D] print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-semibold">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{workspaceNotice}</span>
            </div>
            <button
              type="button"
              onClick={() => setWorkspaceNotice(null)}
              className="text-[#15803D] hover:underline font-bold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {firestoreError && (
        <div className="bg-[#FFFBEB] border-b border-[#FDE68A] px-4 py-2 text-xs text-[#B45309] print:hidden">
          <div className="max-w-7xl mx-auto flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-[#B45309] shrink-0" />
              <span>{firestoreError}</span>
            </div>
            <button
              type="button"
              onClick={() => setFirestoreError(null)}
              className="text-[#B45309] hover:text-[#0F172A] text-xs px-2 py-0.5 rounded font-semibold"
            >
              Dismiss
            </button>
          </div>
        </div>
      )}

      {/* Main Content Area (key={activeCase.id} enforces strict view isolation on switch/new case) */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <WorkspacePageNav
          activeTab={activeTab}
          isAdmin={isAdminUser}
          variant="top"
          onNavigatePage={handleNavigatePage}
        />

        {activeTab === 'essentials' && (
          <>
            <BusinessEssentialsView
              key={`essentials-${activeCase.id}`}
              profile={activeCase.profile}
              onUpdateProfile={handleUpdateProfile}
              onProceedToHealth={() => setActiveTab('health')}
              onProceedToDocuments={() => setActiveTab('documents')}
            />
          </>
        )}

        {activeTab === 'health' && (
          <BusinessHealthView
            key={`health-${activeCase.id}`}
            profile={activeCase.profile}
            healthInputs={activeCase.healthInputs}
            overallHealth={activeCase.overallHealth}
            savedSessions={cases}
            activeCaseId={activeCase.id}
            onUpdateInput={handleUpdateHealthInput}
            onRecalculateOverall={handleRecalculateOverall}
            onProceedToRecommendations={() => setActiveTab('recommendations')}
          />
        )}

        {activeTab === 'documents' && (
          <DocumentAnalysisView
            key={`docs-${activeCase.id}`}
            caseRecord={activeCase}
            onAddDocument={handleAddDocument}
            onDeleteDocument={handleDeleteDocument}
            onSynthesizeDocuments={handleSynthesizeDocuments}
            onAccountUsageUpdate={setAccountUsage}
            onDiscussInCoach={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'recommendations' && (
          <RecommendationView
            key={`rec-${activeCase.id}`}
            profile={activeCase.profile}
            healthInputs={activeCase.healthInputs}
            financials={activeCase.financials}
            overallHealth={activeCase.overallHealth}
            uploadedDocuments={activeCase.uploadedDocuments}
            crossDocumentSynthesis={activeCase.crossDocumentSynthesis}
            crmContacts={activeCase.crmContacts}
            roiScenarios={activeCase.roiScenarios}
            actionPlan={activeCase.actionPlan}
            continuity={activeCase.continuity}
            recommendations={activeCase.recommendations}
            onUpdateRecommendations={handleUpdateRecommendations}
            onAddOpportunityToPlan={handleAddOpportunityToPlan}
            onTestOpportunityInRoi={handleTestOpportunityInRoi}
            onAccountUsageUpdate={setAccountUsage}
            onTrackUsage={handleTrackUsage}
            onOpenChallengeMe={() => setActiveTab('challengeme')}
            onNavigateToConsole={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'memo' && (
          <ExecutiveMemo
            key={`memo-${activeCase.id}`}
            activeCase={activeCase}
            onSwitchTab={(tab) => setActiveTab(tab)}
            onUpdateCase={(updated) => persistCase(updated)}
            onOpenExportModal={() => setIsExportModalOpen(true)}
            onAccountUsageUpdate={setAccountUsage}
            onOpenKpiTracker={() => {
              setDashboardInitialSubTab('kpis');
              setActiveTab('dashboard');
            }}
            onOpenCoachWithPrompt={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'cashflow' && (
          <CashFlowWorkbench
            key={`cash-${activeCase.id}`}
            caseRecord={activeCase}
            onUpdateFinancials={handleUpdateFinancials}
          />
        )}

        {activeTab === 'clientmatrix' && (
          <ClientMatrixCalculator
            key={`matrix-${activeCase.id}`}
            caseRecord={activeCase}
            onUpdateCrmContacts={handleUpdateCrmContacts}
            onUpdateBusinessDevPlan={handleUpdateBusinessDevPlan}
            onEvaluateOpportunityInRoi={handleEvaluateOpportunityInRoi}
            onTrackUsage={handleTrackUsage}
            onAccountUsageUpdate={setAccountUsage}
            onOpenCoachWithPrompt={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'options' && (
          <OptionsEvaluationMatrix
            key={`options-${activeCase.id}`}
            caseRecord={activeCase}
            onUpdateRoiScenarios={handleUpdateRoiScenarios}
            pendingRoiDraft={pendingRoiDraft}
            onClearPendingRoiDraft={() => setPendingRoiDraft(null)}
            onAccountUsageUpdate={setAccountUsage}
            onOpenCoachWithPrompt={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'roadmap' && (
          <Roadmap90Day
            key={`roadmap-${activeCase.id}`}
            caseRecord={activeCase}
            onUpdateActionPlan={handleUpdateActionPlan}
            onToggleSprintItem={handleToggleSprintItem}
            onSwitchTab={(tab) => setActiveTab(tab)}
            onOpenKpiTracker={() => {
              setDashboardInitialSubTab('kpis');
              setActiveTab('dashboard');
            }}
          />
        )}

        {activeTab === 'dashboard' && (
          <WeeklyDashboardView
            key={`dash-${activeCase.id}`}
            caseRecord={activeCase}
            initialSubTab={dashboardInitialSubTab}
            onUpdateContinuity={handleUpdateContinuity}
            onUpdateKpiTracker={handleUpdateKpiTracker}
            onAccountUsageUpdate={setAccountUsage}
          />
        )}

        {activeTab === 'sprint' && (
          <SevenDaySprint
            key={`sprint-${activeCase.id}`}
            caseRecord={activeCase}
            onToggleSprintItem={handleToggleSprintItem}
            onUpdateActionPlan={handleUpdateActionPlan}
          />
        )}

        {activeTab === 'challengeme' && (
          <ChallengeMeView
            key={`challenge-${activeCase.id}`}
            caseRecord={activeCase}
            onUpdateCase={(updated) => {
              persistCase(updated);
            }}
            onTrackUsage={handleTrackUsage}
            onAccountUsageUpdate={setAccountUsage}
            onOpenCoachWithPrompt={(prompt) => {
              setCoachInitialPrompt(prompt);
              setActiveTab('aicoach');
            }}
          />
        )}

        {activeTab === 'aicoach' && (
          <AICoachConsole
            key={`coach-${activeCase.id}`}
            caseRecord={activeCase}
            initialPrompt={coachInitialPrompt}
            onTrackUsage={handleTrackUsage}
            onAccountUsageUpdate={setAccountUsage}
            onOpenChallengeMe={() => setActiveTab('challengeme')}
            onUpdateCase={(updated) => {
              persistCase(updated);
            }}
          />
        )}

        {activeTab === 'growthroadmap' && (
          <GrowthRoadmapView
            businessName={activeCase.profile.name}
            onNavigateTab={(tab) => setActiveTab(tab)}
          />
        )}

        {activeTab === 'admin' && isAdminUser && (
          <AdminDashboardView
            currentUserUid={currentUser.uid}
            currentUserEmail={currentUser.email}
            onClose={() => setActiveTab('memo')}
          />
        )}

        <WorkspacePageNav
          activeTab={activeTab}
          isAdmin={isAdminUser}
          variant="bottom"
          onNavigatePage={handleNavigatePage}
        />
      </main>

      {isSecurityWelcomeOpen && currentUser && (
        <div className="fixed inset-0 z-[120] flex items-center justify-center bg-[#071936]/70 p-3 sm:p-6" role="dialog" aria-modal="true" aria-labelledby="security-welcome-title">
          <div className="relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-xl bg-white shadow-2xl">
            <div className="sticky top-0 z-10 flex items-start justify-between gap-4 border-b border-[#0F172A]/10 bg-white px-5 py-4 sm:px-7">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#0F52BA]">Before you begin</p>
                <h2 id="security-welcome-title" className="mt-1 text-xl sm:text-2xl font-bold text-[#0F172A]">Protect your BizPulse account</h2>
                <p className="mt-1 text-sm text-[#475569]">Review your account protection and set up an authenticator when ready.</p>
              </div>
              <button type="button" onClick={() => setIsSecurityWelcomeOpen(false)} className="shrink-0 rounded px-3 py-2 text-sm font-semibold text-[#0F52BA] hover:bg-[#EDF3FD]">Continue to BizPulse</button>
            </div>
            <div className="p-4 sm:p-7">
              <UserSecuritySection
                key={`security-${currentUser.uid}`}
                accountStatus={accountUsage?.subscription?.accountStatus}
                isAdmin={isAdminUser}
              />
            </div>
            <div className="sticky bottom-0 border-t border-[#0F172A]/10 bg-white px-5 py-3 text-right">
              <button type="button" onClick={() => setIsSecurityWelcomeOpen(false)} className="rounded bg-[#0F52BA] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0A3D8F]">Continue to BizPulse</button>
            </div>
          </div>
        </div>
      )}

      <ReportExportModal
        caseRecord={activeCase}
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onPrintReport={handlePrint}
      />

      <CheckoutModal
        caseRecord={activeCase}
        isOpen={isCheckoutModalOpen}
        onClose={() => setIsCheckoutModalOpen(false)}
        accountUsage={accountUsage}
        userEmail={currentUser.email}
        onUsageUpdated={setAccountUsage}
        onExportAllAccountData={handleExportAllAccountData}
        onDeleteAccount={handleDeleteAccount}
      />

      <PilotFeedbackModal
        isOpen={isFeedbackModalOpen}
        onClose={() => setIsFeedbackModalOpen(false)}
        activeTab={activeTab}
        activeCase={activeCase}
        onSaveToCase={handleSavePilotFeedback}
      />

      {/* Footer */}
      <footer className="bg-white border-t border-[#0F172A]/10 py-5 text-center text-xs text-[#475569] print:hidden">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>
            <strong className="text-[#0F172A]">BizPulse</strong> · RELAUNCH · Continuum Limited © 2026
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsFeedbackModalOpen(true)}
              className="inline-flex items-center gap-1 text-[#0F52BA] hover:underline font-semibold"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" />
              <span>Share Pilot Feedback</span>
            </button>
            <span className="text-[#CBD5E1]">|</span>
            <span>Active Session:</span>
            <strong className="text-[#0F172A]">{activeCase.profile.name}</strong>
          </div>
        </div>
      </footer>
    </div>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <BizPulseWorkspace />
    </AuthProvider>
  );
}
