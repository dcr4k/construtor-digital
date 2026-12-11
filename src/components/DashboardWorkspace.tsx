import React, { useState, useEffect } from 'react';
import {
  Layers,
  LayoutDashboard,
  Edit3,
  Eye,
  Globe,
  Copy,
  Check,
  QrCode,
  Mail,
  BarChart3,
  Settings,
  HelpCircle,
  LogOut,
  Plus,
  Trash2,
  ExternalLink,
  CreditCard,
  ShieldAlert,
  Upload,
  CheckCircle2,
  AlertCircle,
  MessageCircle,
  MousePointerClick,
  Users,
  RefreshCw,
} from 'lucide-react';
import QRCode from 'qrcode';
import {
  User as FirebaseUser,
  sendEmailVerification,
  deleteUser,
  signOut,
} from 'firebase/auth';
import { auth } from '../lib/firebase';
import {
  UserPublicProfile,
  UserPrivateProfile,
  PageDocument,
  LeadSubmission,
  AnalyticsEvent,
  PLAN_CATALOG,
  SubscriptionPlan,
} from '../types/builder';
import {
  savePageChanges,
  deletePageWithSubcollections,
  getPageLeads,
  deleteLead,
  getPageAnalytics,
  updateUserProfileData,
  updateSubscriptionPlan,
  deleteUserAccountData,
  uploadMediaFile,
  formatSlugInput,
  updatePageSlug,
} from '../services/firestoreService';
import { useSlugAvailability } from '../hooks/useSlugAvailability';
import { SlugStatusFeedback } from './SlugStatusFeedback';
import { startStripeCheckoutFlow } from '../services/stripeService';
import { StripeSetupModal, StripeCheckoutReadyModal } from './StripeSetupModal';
import {
  Spinner,
  SectionTransition,
  InteractiveButton,
  BrandLogo,
  PageOverviewSkeleton,
  TableListSkeleton,
  SearchInputWithSpinner,
  AnimatedToggleSwitch,
} from './ui/MotionPrimitives';

interface DashboardWorkspaceProps {
  firebaseUser: FirebaseUser;
  publicProfile: UserPublicProfile;
  privateProfile: UserPrivateProfile;
  pages: PageDocument[];
  onStartCreateNewPage: () => void;
  onOpenEditor: (page: PageDocument) => void;
  onOpenPublicView: (slug: string) => void;
  onRefreshState: () => Promise<void>;
}

type DashboardSection =
  | 'overview'
  | 'leads'
  | 'analytics'
  | 'plans'
  | 'settings'
  | 'support';

export const DashboardWorkspace: React.FC<DashboardWorkspaceProps> = ({
  firebaseUser,
  publicProfile,
  privateProfile,
  pages,
  onStartCreateNewPage,
  onOpenEditor,
  onOpenPublicView,
  onRefreshState,
}) => {
  const [section, setSection] = useState<DashboardSection>('overview');
  const [switchingSection, setSwitchingSection] = useState<DashboardSection | null>(null);
  const [selectedPageIdx, setSelectedPageIdx] = useState<number>(0);
  const activePage = pages[selectedPageIdx] || pages[0] || null;

  const [copiedLink, setCopiedLink] = useState(false);
  const [qrUrl, setQrUrl] = useState('');
  const [statusUpdating, setStatusUpdating] = useState(false);
  const [deletingPage, setDeletingPage] = useState(false);
  const [deletingLeadId, setDeletingLeadId] = useState<string | null>(null);
  const [changingPlanId, setChangingPlanId] = useState<SubscriptionPlan | null>(null);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [resendingVerification, setResendingVerification] = useState(false);
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [signingOut, setSigningOut] = useState(false);

  const [editingSlugMode, setEditingSlugMode] = useState(false);
  const [slugDraft, setSlugDraft] = useState('');
  const [savingSlug, setSavingSlug] = useState(false);

  const [feedbackBanner, setFeedbackBanner] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);

  // Leads & Analytics state
  const [leads, setLeads] = useState<LeadSubmission[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsEvent[]>([]);
  const [loadingSubdata, setLoadingSubdata] = useState(false);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'7d' | '30d' | 'all'>('30d');

  // Account Settings state
  const [displayName, setDisplayName] = useState(publicProfile.displayName);
  const [companyName, setCompanyName] = useState(privateProfile.companyName);
  const [phone, setPhone] = useState(privateProfile.phone);
  const [photoURL, setPhotoURL] = useState(publicProfile.photoURL);
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    privateProfile.notificationsEnabled
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [confirmDeleteAccount, setConfirmDeleteAccount] = useState(false);
  const [confirmDeletePageId, setConfirmDeletePageId] = useState<string | null>(null);

  // Search & Async Skeleton states for Dashboard lists
  const [refreshingWorkspace, setRefreshingWorkspace] = useState(false);
  const [switchingPageLoading, setSwitchingPageLoading] = useState(false);
  const [pageSearchQuery, setPageSearchQuery] = useState('');
  const [searchingPages, setSearchingPages] = useState(false);
  const [leadSearchQuery, setLeadSearchQuery] = useState('');
  const [searchingLeads, setSearchingLeads] = useState(false);
  const [analyticsSearchQuery, setAnalyticsSearchQuery] = useState('');
  const [searchingAnalytics, setSearchingAnalytics] = useState(false);

  const handlePageSearch = (val: string) => {
    setPageSearchQuery(val);
    setSearchingPages(true);
    window.setTimeout(() => setSearchingPages(false), 220);
  };

  const handleLeadSearch = (val: string) => {
    setLeadSearchQuery(val);
    setSearchingLeads(true);
    window.setTimeout(() => setSearchingLeads(false), 220);
  };

  const handleAnalyticsSearch = (val: string) => {
    setAnalyticsSearchQuery(val);
    setSearchingAnalytics(true);
    window.setTimeout(() => setSearchingAnalytics(false), 220);
  };

  const handleManualRefresh = async () => {
    setRefreshingWorkspace(true);
    try {
      await onRefreshState();
    } finally {
      setRefreshingWorkspace(false);
    }
  };

  const handleSelectSection = (target: DashboardSection) => {
    if (target === section) return;
    setSwitchingSection(target);
    window.setTimeout(() => {
      setSection(target);
      setSwitchingSection(null);
    }, 150);
  };

  // Generate QR code for activePage
  useEffect(() => {
    if (!activePage) {
      setQrUrl('');
      return;
    }
    const url = `${window.location.origin}/p/${activePage.slug}`;
    QRCode.toDataURL(url, {
      width: 200,
      margin: 2,
      color: { dark: '#040d08', light: '#FFFFFF' },
    })
      .then(setQrUrl)
      .catch(() => setQrUrl(''));
  }, [activePage]);

  // Load leads or analytics when entering those tabs
  useEffect(() => {
    if (!activePage) return;
    if (section === 'leads') {
      setLoadingSubdata(true);
      getPageLeads(activePage.id, publicProfile.uid)
        .then(setLeads)
        .catch(() => setLeads([]))
        .finally(() => setLoadingSubdata(false));
    } else if (section === 'analytics') {
      setLoadingSubdata(true);
      getPageAnalytics(activePage.id, publicProfile.uid)
        .then(setAnalytics)
        .catch(() => setAnalytics([]))
        .finally(() => setLoadingSubdata(false));
    }
  }, [section, activePage, publicProfile.uid]);

  useEffect(() => {
    setEditingSlugMode(false);
    setSlugDraft(activePage?.slug || '');
  }, [activePage?.id, activePage?.slug]);

  const normalizedSlugDraft = formatSlugInput(slugDraft).replace(/^-+|-+$/g, '');
  const isSlugUnchanged = Boolean(activePage && normalizedSlugDraft === activePage.slug);
  const slugCheck = useSlugAvailability(
    slugDraft,
    publicProfile.uid,
    activePage?.id,
    editingSlugMode && Boolean(activePage) && !isSlugUnchanged
  );

  const handleSaveNewSlug = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePage) return;
    setFeedbackBanner(null);
    setSavingSlug(true);
    try {
      const updatedSlug = await updatePageSlug(
        activePage.id,
        publicProfile.uid,
        slugDraft
      );
      setEditingSlugMode(false);
      await onRefreshState();
      setFeedbackBanner({
        type: 'success',
        text: `Link público atualizado com sucesso para /p/${updatedSlug}!`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text:
          err instanceof Error
            ? err.message
            : 'Não foi possível atualizar o link público.',
      });
    } finally {
      setSavingSlug(false);
    }
  };

  const currentPlanInfo = PLAN_CATALOG[publicProfile.plan] || PLAN_CATALOG.free;
  const canCreateMorePages = pages.length < publicProfile.maxPages;
  const publicPageUrl = activePage
    ? `${window.location.origin}/p/${activePage.slug}`
    : '';

  const handleTogglePublish = async () => {
    if (!activePage) return;
    setStatusUpdating(true);
    setFeedbackBanner(null);
    try {
      const nextStatus = activePage.status === 'published' ? 'draft' : 'published';
      const updated: PageDocument = {
        ...activePage,
        status: nextStatus,
        publishedAt:
          nextStatus === 'published'
            ? new Date().toISOString()
            : activePage.publishedAt,
      };
      await savePageChanges(updated);
      await onRefreshState();
      setFeedbackBanner({
        type: 'success',
        text:
          nextStatus === 'published'
            ? 'Sua página foi publicada com sucesso e já está acessível pelo link público!'
            : 'Sua página voltou para o modo Rascunho (privada).',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao atualizar publicação.',
      });
    } finally {
      setStatusUpdating(false);
    }
  };

  const handleDeletePageConfirmed = async (pageId: string) => {
    setFeedbackBanner(null);
    setDeletingPage(true);
    try {
      await deletePageWithSubcollections(pageId, publicProfile.uid);
      setConfirmDeletePageId(null);
      await onRefreshState();
      setFeedbackBanner({
        type: 'success',
        text: 'Página excluída com sucesso.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao excluir página.',
      });
    } finally {
      setDeletingPage(false);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setFeedbackBanner(null);
    try {
      await updateUserProfileData(
        publicProfile.uid,
        {
          displayName,
          photoURL,
          phone,
          companyName,
          notificationsEnabled,
        },
        publicProfile,
        privateProfile
      );
      await onRefreshState();
      setFeedbackBanner({
        type: 'success',
        text: 'Dados do perfil atualizados com sucesso.',
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao salvar perfil.',
      });
    } finally {
      setSavingProfile(false);
    }
  };

  const handleAvatarUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingAvatar(true);
    try {
      const url = await uploadMediaFile(publicProfile.uid, file, 'user-avatar');
      setPhotoURL(url);
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Erro ao enviar foto.',
      });
    } finally {
      setUploadingAvatar(false);
      e.target.value = '';
    }
  };

  const [showStripeSetup, setShowStripeSetup] = useState(false);
  const [startingStripePlan, setStartingStripePlan] = useState<'pro' | 'premium' | null>(null);
  const [readyCheckoutData, setReadyCheckoutData] = useState<{
    url: string;
    plan: 'pro' | 'premium';
  } | null>(null);

  const handlePlanChange = async (targetPlan: SubscriptionPlan) => {
    setFeedbackBanner(null);
    setChangingPlanId(targetPlan);
    try {
      await updateSubscriptionPlan(publicProfile.uid, targetPlan);
      await onRefreshState();
      setFeedbackBanner({
        type: 'success',
        text: `Plano atualizado para ${PLAN_CATALOG[targetPlan].name} (${PLAN_CATALOG[targetPlan].maxPages} página(s) liberada(s)).`,
      });
    } catch (err) {
      setFeedbackBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Não foi possível alterar o plano.',
      });
    } finally {
      setChangingPlanId(null);
    }
  };

  const handleStripeUpgrade = async (plan: 'pro' | 'premium') => {
    setFeedbackBanner(null);
    setStartingStripePlan(plan);
    const res = await startStripeCheckoutFlow({
      plan,
      uid: publicProfile.uid,
      email: privateProfile.email,
    });
    setStartingStripePlan(null);

    if (res.checkoutUrl && !res.redirected) {
      setReadyCheckoutData({ url: res.checkoutUrl, plan });
      return;
    }

    if (res.needsSetup) {
      setShowStripeSetup(true);
      return;
    }
    if (res.error) {
      setFeedbackBanner({
        type: 'error',
        text: res.error,
      });
    }
  };

  const handleDeleteAccount = async () => {
    setFeedbackBanner(null);
    setDeletingAccount(true);
    try {
      await deleteUserAccountData(publicProfile.uid);
      await deleteUser(firebaseUser);
    } catch {
      await signOut(auth);
    } finally {
      setDeletingAccount(false);
    }
  };

  const handleSignOut = async () => {
    setSigningOut(true);
    try {
      await signOut(auth);
    } finally {
      setSigningOut(false);
    }
  };

  const uniqueVisitorsCount = new Set(analytics.map((a) => a.visitorHash)).size;

  const filteredLeads = leads.filter((l) => {
    if (!leadSearchQuery.trim()) return true;
    const q = leadSearchQuery.toLowerCase();
    return (
      l.name.toLowerCase().includes(q) ||
      (l.email || '').toLowerCase().includes(q) ||
      (l.phone || '').toLowerCase().includes(q) ||
      (l.message || '').toLowerCase().includes(q)
    );
  });

  const filteredAnalytics = analytics.filter((ev) => {
    if (!analyticsSearchQuery.trim()) return true;
    const q = analyticsSearchQuery.toLowerCase();
    return (
      ev.targetLabel.toLowerCase().includes(q) ||
      ev.eventType.toLowerCase().includes(q) ||
      ev.visitorHash.toLowerCase().includes(q)
    );
  });

  const filteredPagesList = pages.filter((p) => {
    if (!pageSearchQuery.trim()) return true;
    const q = pageSearchQuery.toLowerCase();
    return (
      p.title.toLowerCase().includes(q) ||
      p.slug.toLowerCase().includes(q) ||
      p.templateId.toLowerCase().includes(q)
    );
  });

  const navItems: { id: DashboardSection; label: string; icon: React.ReactNode }[] = [
    { id: 'overview', label: 'Visão Geral & Página', icon: <LayoutDashboard className="w-4 h-4 shrink-0" /> },
    { id: 'leads', label: 'Contatos & Leads', icon: <Mail className="w-4 h-4 shrink-0" /> },
    { id: 'analytics', label: 'Estatísticas', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'plans', label: 'Assinatura & Limites', icon: <CreditCard className="w-4 h-4 shrink-0" /> },
    { id: 'settings', label: 'Configurações da Conta', icon: <Settings className="w-4 h-4 shrink-0" /> },
    { id: 'support', label: 'Ajuda & Tutorial', icon: <HelpCircle className="w-4 h-4 shrink-0" /> },
  ];

  return (
    <div className="min-h-screen w-full overflow-x-clip bg-slate-950 text-slate-100 flex flex-col lg:flex-row">
      {/* Left Sidebar Navigation (260px on Desktop) */}
      <aside className="w-full lg:w-64 border-b lg:border-b-0 lg:border-r border-slate-900 bg-slate-950 flex flex-col justify-between p-4 sm:p-5 shrink-0">
        <div className="space-y-6">
          {/* Brand Lockup */}
          <div className="flex items-center justify-between">
            <BrandLogo size="md" />
            <button
              type="button"
              onClick={handleSignOut}
              disabled={signingOut}
              className="lg:hidden p-2 rounded-lg text-slate-400 hover:text-white flex items-center gap-1"
              title="Sair"
            >
              {signingOut ? <Spinner size="xs" /> : <LogOut className="w-4 h-4" />}
            </button>
          </div>

          {/* User Compact Summary */}
          <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800/90 flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-indigo-600/20 border border-indigo-500/40 overflow-hidden flex items-center justify-center shrink-0 text-sm font-bold text-indigo-300">
              {publicProfile.photoURL ? (
                <img
                  src={publicProfile.photoURL}
                  alt={publicProfile.displayName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                (publicProfile.displayName || 'U')[0].toUpperCase()
              )}
            </div>
            <div className="min-w-0 flex-1">
              <div className="text-xs font-bold text-white truncate">
                {publicProfile.displayName}
              </div>
              <div className="text-[11px] text-slate-400 truncate">
                Plano {currentPlanInfo.name} · {pages.length}/{publicProfile.maxPages} pág.
              </div>
            </div>
          </div>

          {/* Navigation Menu */}
          <nav className="flex lg:flex-col gap-1 overflow-x-auto pb-1 lg:pb-0">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectSection(item.id)}
                className={`px-3.5 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2.5 whitespace-nowrap transition-all ${
                  section === item.id
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-slate-900'
                }`}
              >
                {switchingSection === item.id ? <Spinner size="xs" /> : item.icon}
                <span>{item.label}</span>
              </button>
            ))}
          </nav>
        </div>

        {/* Logout Desktop */}
        <div className="hidden lg:block pt-4 border-t border-slate-900">
          <button
            type="button"
            onClick={handleSignOut}
            disabled={signingOut}
            className="w-full px-3.5 py-2.5 rounded-xl text-xs font-medium text-slate-400 hover:text-white hover:bg-slate-900 flex items-center gap-2.5 transition-all"
          >
            {signingOut ? <Spinner size="xs" /> : <LogOut className="w-4 h-4" />}
            <span>{signingOut ? 'Encerrando...' : 'Encerrar Sessão'}</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Contextual Bar */}
        <header className="px-4 sm:px-10 py-4 sm:py-5 border-b border-slate-900 flex flex-col sm:flex-row sm:items-center justify-between gap-3.5 sm:gap-4 min-w-0">
          <div className="min-w-0">
            <div className="text-xs text-slate-400">
              Painel Administrativo /{' '}
              <span className="text-slate-200 font-medium">
                {section === 'overview'
                  ? 'Minha Página'
                  : section === 'leads'
                  ? 'Contatos Recebidos'
                  : section === 'analytics'
                  ? 'Desempenho e Cliques'
                  : section === 'plans'
                  ? 'Assinatura e Planos'
                  : section === 'settings'
                  ? 'Perfil e Segurança'
                  : 'Central de Ajuda'}
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold text-white mt-0.5 truncate">
              Olá, {publicProfile.displayName}!
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 min-w-0">
            <InteractiveButton
              type="button"
              loading={refreshingWorkspace}
              loadingText="Atualizando..."
              onClick={handleManualRefresh}
              icon={<RefreshCw className="w-3.5 h-3.5" />}
              className="px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-slate-700 text-xs font-medium text-slate-300 flex items-center gap-1.5"
            >
              <span>Sincronizar</span>
            </InteractiveButton>

            {pages.length > 1 && (
              <select
                value={selectedPageIdx}
                onChange={(e) => {
                  const idx = Number(e.target.value);
                  setSwitchingPageLoading(true);
                  setSelectedPageIdx(idx);
                  window.setTimeout(() => setSwitchingPageLoading(false), 200);
                }}
                className="w-full sm:w-auto max-w-full min-w-0 px-3 py-2 rounded-xl bg-slate-900 border border-slate-800 text-xs text-white"
              >
                {pages.map((p, idx) => (
                  <option key={p.id} value={idx}>
                    Página: {p.title} (/p/{p.slug})
                  </option>
                ))}
              </select>
            )}

            {canCreateMorePages ? (
              <InteractiveButton
                type="button"
                onClick={onStartCreateNewPage}
                icon={<Plus className="w-4 h-4" />}
                loadingText="Abrindo Modelos..."
                className="px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-2 whitespace-nowrap"
              >
                <span>Criar Nova Página</span>
              </InteractiveButton>
            ) : (
              <InteractiveButton
                type="button"
                onClick={() => handleSelectSection('plans')}
                className="px-3.5 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-indigo-500/50 text-xs font-medium text-slate-300 text-left sm:whitespace-nowrap max-w-full"
              >
                Limite do Plano ({pages.length}/{publicProfile.maxPages} pág.) · Ver Planos
              </InteractiveButton>
            )}
          </div>
        </header>

        {feedbackBanner && (
          <div
            className={`mx-4 sm:mx-10 mt-5 sm:mt-6 p-4 rounded-xl border text-xs flex items-center justify-between gap-3 ${
              feedbackBanner.type === 'success'
                ? 'bg-emerald-950/50 border-emerald-800 text-emerald-200'
                : 'bg-rose-950/50 border-rose-800 text-rose-200'
            }`}
          >
            <div className="flex items-center gap-2.5 min-w-0">
              {feedbackBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span className="break-words">{feedbackBanner.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setFeedbackBanner(null)}
              className="underline shrink-0"
            >
              Fechar
            </button>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-10 max-w-6xl w-full min-w-0">
          <SectionTransition transitionKey={section} className="space-y-8">
            {/* SECTION 1: OVERVIEW */}
            {section === 'overview' && (
              <>
                {refreshingWorkspace || switchingPageLoading || switchingSection === 'overview' ? (
                  <PageOverviewSkeleton />
                ) : !activePage ? (
                  <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-4">
                    <div className="flex justify-center">
                      <BrandLogo size="lg" showText={false} />
                    </div>
                    <div className="space-y-1">
                      <h2 className="text-lg font-bold text-white">
                        Você ainda não possui nenhuma página criada
                      </h2>
                      <p className="text-xs sm:text-sm text-slate-400 max-w-md mx-auto">
                        Escolha um dos 7 modelos profissionais e preencha seus dados uma única vez para gerar sua página automaticamente.
                      </p>
                    </div>
                    <InteractiveButton
                      type="button"
                      onClick={onStartCreateNewPage}
                      icon={<Plus className="w-4 h-4" />}
                      loadingText="Iniciando..."
                      className="px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs sm:text-sm font-semibold text-white inline-flex items-center gap-2"
                    >
                      <span>Escolher Modelo e Criar Minha Página</span>
                    </InteractiveButton>
                  </div>
                ) : (
                  <div className="space-y-6">
                    {/* Search & Filter Pages Bar */}
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-2xl bg-slate-900/70 border border-slate-800">
                      <div className="flex items-center gap-2 text-xs text-slate-300">
                        <span className="font-semibold text-white">
                          Suas Páginas ({filteredPagesList.length}/{pages.length})
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="text-slate-400">
                          Selecione ou filtre rapidamente suas páginas ativas
                        </span>
                      </div>
                      <SearchInputWithSpinner
                        value={pageSearchQuery}
                        onChange={handlePageSearch}
                        loading={searchingPages}
                        placeholder="Buscar página por título, slug ou modelo..."
                        className="w-full sm:w-80"
                      />
                    </div>

                    {searchingPages ? (
                      <PageOverviewSkeleton />
                    ) : filteredPagesList.length === 0 ? (
                      <div className="p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
                        <p className="text-sm font-semibold text-white">
                          Nenhuma página encontrada para “{pageSearchQuery}”
                        </p>
                        <button
                          type="button"
                          onClick={() => handlePageSearch('')}
                          className="text-xs text-indigo-400 hover:underline"
                        >
                          Limpar filtro de busca
                        </button>
                      </div>
                    ) : (
                    <>
                    {/* Primary Page Management Card */}
                    <div className="p-4 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-5 sm:space-y-6 min-w-0">
                      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-5 sm:pb-6 border-b border-slate-800 min-w-0">
                        <div className="space-y-1.5 min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                            <span
                              className={`font-semibold ${
                                activePage.status === 'published'
                                  ? 'text-emerald-400'
                                  : activePage.status === 'suspended'
                                  ? 'text-rose-400'
                                  : 'text-amber-400'
                              }`}
                            >
                              Status:{' '}
                              {activePage.status === 'published'
                                ? 'Publicada (Online)'
                                : activePage.status === 'suspended'
                                ? 'Suspensa'
                                : 'Rascunho (Não Publicada)'}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">
                              Modelo: {activePage.templateId}
                            </span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400 font-mono tabular-nums">
                              {activePage.blocks.length} blocos ativos
                            </span>
                          </div>

                          <h2 className="text-xl sm:text-2xl font-bold text-white break-words">
                            {activePage.title}
                          </h2>
                          <p className="text-xs text-slate-400">
                            {activePage.seo.metaDescription ||
                              'Página pronta para compartilhamento em redes sociais, WhatsApp e QR Code.'}
                          </p>
                        </div>

                        {/* Primary Action Buttons: Edit, Preview, Publish/Update */}
                        <div className="flex flex-wrap items-center gap-2 sm:gap-2.5 w-full md:w-auto">
                          <InteractiveButton
                            type="button"
                            onClick={() => onOpenEditor(activePage)}
                            icon={<Edit3 className="w-4 h-4" />}
                            loadingText="Abrindo Editor..."
                            className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-2"
                          >
                            <span>Editar Página</span>
                          </InteractiveButton>

                          <InteractiveButton
                            type="button"
                            onClick={() => onOpenPublicView(activePage.slug)}
                            icon={<Eye className="w-4 h-4" />}
                            loadingText="Carregando..."
                            className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-2"
                          >
                            <span>Visualizar</span>
                          </InteractiveButton>

                          <button
                            type="button"
                            disabled={statusUpdating}
                            onClick={handleTogglePublish}
                            className={`px-4 py-2.5 rounded-xl text-xs font-semibold flex items-center gap-2 border transition-all ${
                              activePage.status === 'published'
                                ? 'bg-slate-950 border-slate-700 text-slate-300 hover:text-white'
                                : 'bg-emerald-600 hover:bg-emerald-500 border-emerald-500 text-white'
                            }`}
                          >
                            {statusUpdating ? (
                              <Spinner size="xs" />
                            ) : (
                              <Globe className="w-4 h-4" />
                            )}
                            <span>
                              {statusUpdating
                                ? 'Sincronizando...'
                                : activePage.status === 'published'
                                ? 'Despublicar (Tornar Rascunho)'
                                : 'Publicar Página Agora'}
                            </span>
                          </button>
                        </div>
                      </div>

                      {/* Public URL & QR Code Bar */}
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-6 items-center min-w-0">
                        <div className="lg:col-span-8 space-y-3 min-w-0">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <label className="block text-xs font-semibold text-slate-300">
                              Link Público da Sua Página
                            </label>
                            {!editingSlugMode && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSlugDraft(activePage.slug);
                                  setEditingSlugMode(true);
                                }}
                                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer shrink-0"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar Link</span>
                              </button>
                            )}
                          </div>

                          {editingSlugMode ? (
                            <form onSubmit={handleSaveNewSlug} className="space-y-2.5 min-w-0">
                              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                                <div
                                  className={`flex-1 min-w-0 flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
                                    !isSlugUnchanged &&
                                    slugCheck.result &&
                                    !slugCheck.result.available
                                      ? slugCheck.result.reason === 'empty' ||
                                        slugCheck.result.reason === 'too_short'
                                        ? 'border-amber-500/60'
                                        : 'border-rose-500/70'
                                      : !isSlugUnchanged && slugCheck.result?.available
                                      ? 'border-emerald-500/60'
                                      : 'border-slate-700'
                                  }`}
                                >
                                  <span className="px-3 text-xs text-slate-500 font-mono select-none shrink-0">
                                    /p/
                                  </span>
                                  <input
                                    type="text"
                                    autoFocus
                                    value={slugDraft}
                                    placeholder="seu-link-aqui"
                                    onChange={(e) =>
                                      setSlugDraft(formatSlugInput(e.target.value))
                                    }
                                    className="w-full min-w-0 pr-3 py-2.5 bg-transparent text-xs sm:text-sm text-white font-mono focus:outline-none"
                                  />
                                </div>
                                <div className="flex flex-wrap items-center gap-2 shrink-0">
                                  <button
                                    type="submit"
                                    disabled={
                                      savingSlug ||
                                      slugCheck.checking ||
                                      isSlugUnchanged ||
                                      !slugCheck.result?.available
                                    }
                                    className="flex-1 sm:flex-initial justify-center px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                                  >
                                    {savingSlug && (
                                      <Spinner size="xs" className="text-slate-950" />
                                    )}
                                    <span>{savingSlug ? 'Salvando...' : 'Salvar Link'}</span>
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingSlug}
                                    onClick={() => {
                                      setEditingSlugMode(false);
                                      setSlugDraft(activePage.slug);
                                    }}
                                    className="px-3 py-2.5 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white cursor-pointer"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              </div>
                              <SlugStatusFeedback
                                checking={slugCheck.checking}
                                result={slugCheck.result}
                                unchanged={isSlugUnchanged}
                              />
                            </form>
                          ) : (
                            <div className="flex flex-col sm:flex-row sm:items-center gap-2 w-full min-w-0">
                              <input
                                type="text"
                                readOnly
                                value={publicPageUrl}
                                onClick={(e) => e.currentTarget.select()}
                                className="w-full min-w-0 sm:flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs sm:text-sm text-slate-200 font-mono truncate"
                              />
                              <div className="flex items-center gap-2 shrink-0 w-full sm:w-auto">
                                <InteractiveButton
                                  type="button"
                                  autoSpinnerMs={180}
                                  onClick={() => {
                                    navigator.clipboard.writeText(publicPageUrl);
                                    setCopiedLink(true);
                                    setTimeout(() => setCopiedLink(false), 2000);
                                  }}
                                  icon={
                                    copiedLink ? (
                                      <Check className="w-4 h-4 text-emerald-400" />
                                    ) : (
                                      <Copy className="w-4 h-4" />
                                    )
                                  }
                                  className="flex-1 sm:flex-initial justify-center px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
                                >
                                  <span>{copiedLink ? 'Copiado!' : 'Copiar Link'}</span>
                                </InteractiveButton>
                                <InteractiveButton
                                  type="button"
                                  onClick={() => onOpenPublicView(activePage.slug)}
                                  className="px-3.5 sm:px-2.5 py-2.5 rounded-xl border border-slate-800 hover:bg-slate-800 text-slate-300 flex items-center justify-center gap-1.5 shrink-0"
                                  title="Abrir link"
                                >
                                  <ExternalLink className="w-4 h-4" />
                                  <span className="sm:hidden text-xs font-semibold">Abrir</span>
                                </InteractiveButton>
                              </div>
                            </div>
                          )}
                          <p className="text-xs text-slate-500">
                            Você pode editar o link público ou atualizar o conteúdo da sua página a qualquer momento.
                          </p>
                        </div>

                        {qrUrl && (
                          <div className="lg:col-span-4 p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-3.5 min-w-0">
                            <img
                              src={qrUrl}
                              alt="QR Code"
                              className="w-16 h-16 rounded-lg bg-white p-1 shrink-0"
                            />
                            <div className="space-y-1 min-w-0">
                              <div className="text-xs font-semibold text-white flex items-center gap-1">
                                <QrCode className="w-3.5 h-3.5 text-indigo-400 shrink-0" />
                                <span className="truncate">QR Code da Página</span>
                              </div>
                              <a
                                href={qrUrl}
                                download={`qrcode-${activePage.slug}.png`}
                                className="inline-block text-xs text-indigo-400 hover:underline font-medium break-words"
                              >
                                Baixar PNG em alta resolução
                              </a>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Essential Performance Summary Strip */}
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                        <div className="text-xs text-slate-400 flex items-center justify-between">
                          <span>Visualizações da Página</span>
                          <Eye className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div className="text-2xl font-bold text-white font-mono tabular-nums">
                          {activePage.viewsCount || 0}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Acessos públicos registrados
                        </div>
                      </div>

                      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                        <div className="text-xs text-slate-400 flex items-center justify-between">
                          <span>Cliques em Botões & Links</span>
                          <MousePointerClick className="w-4 h-4 text-indigo-400" />
                        </div>
                        <div className="text-2xl font-bold text-white font-mono tabular-nums">
                          {activePage.clicksCount || 0}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Interações diretas em chamadas para ação
                        </div>
                      </div>

                      <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
                        <div className="text-xs text-slate-400 flex items-center justify-between">
                          <span>Cliques para WhatsApp</span>
                          <MessageCircle className="w-4 h-4 text-emerald-400" />
                        </div>
                        <div className="text-2xl font-bold text-white font-mono tabular-nums">
                          {activePage.whatsappClicksCount || 0}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          Conversas iniciadas a partir da página
                        </div>
                      </div>
                    </div>

                    {/* Page Deletion / Reset Controls */}
                    <div className="p-5 rounded-2xl bg-slate-900/60 border border-slate-800/80 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div>
                        <div className="text-xs font-semibold text-slate-300">
                          Deseja recomeçar com outro modelo?
                        </div>
                        <p className="text-xs text-slate-500 mt-0.5">
                          Você pode excluir esta página para liberar a vaga do seu plano e criar uma nova com outro modelo.
                        </p>
                      </div>
                      {confirmDeletePageId === activePage.id ? (
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            disabled={deletingPage}
                            onClick={() => handleDeletePageConfirmed(activePage.id)}
                            className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5"
                          >
                            {deletingPage && <Spinner size="xs" />}
                            <span>{deletingPage ? 'Excluindo...' : 'Confirmar Exclusão'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={deletingPage}
                            onClick={() => setConfirmDeletePageId(null)}
                            className="px-3 py-2 rounded-xl border border-slate-700 text-xs text-slate-300"
                          >
                            Cancelar
                          </button>
                        </div>
                      ) : (
                        <InteractiveButton
                          type="button"
                          onClick={() => setConfirmDeletePageId(activePage.id)}
                          icon={<Trash2 className="w-3.5 h-3.5" />}
                          className="px-3.5 py-2 rounded-xl border border-rose-900/60 text-rose-400 hover:bg-rose-950/40 text-xs font-medium flex items-center gap-1.5 shrink-0"
                        >
                          <span>Excluir Página</span>
                        </InteractiveButton>
                      )}
                    </div>
                    </>
                    )}
                  </div>
                )}
              </>
            )}

            {/* SECTION 2: LEADS & MESSAGES */}
            {section === 'leads' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Contatos e Mensagens Recebidas
                    </h2>
                    <p className="text-xs text-slate-400">
                      Leads capturados pelos formulários de contato e newsletter da sua página publicada.
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <SearchInputWithSpinner
                      value={leadSearchQuery}
                      onChange={handleLeadSearch}
                      loading={searchingLeads}
                      placeholder="Buscar contato por nome, e-mail ou mensagem..."
                      className="w-full sm:w-72"
                    />
                    <span className="text-xs font-mono text-slate-400 tabular-nums shrink-0">
                      {filteredLeads.length} registro(s)
                    </span>
                  </div>
                </div>

                {loadingSubdata || searchingLeads ? (
                  <TableListSkeleton rows={5} />
                ) : filteredLeads.length === 0 ? (
                  <div className="p-10 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-2">
                    <Mail className="w-8 h-8 text-slate-600 mx-auto" />
                    <div className="text-sm font-semibold text-white">
                      {leadSearchQuery
                        ? `Nenhum contato encontrado para "${leadSearchQuery}"`
                        : 'Nenhuma mensagem recebida ainda'}
                    </div>
                    <p className="text-xs text-slate-400 max-w-md mx-auto">
                      Quando visitantes preencherem o bloco de Contato ou Newsletter da sua página publicada, os dados aparecerão aqui com proteção de privacidade.
                    </p>
                  </div>
                ) : (
                  <div className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400 uppercase">
                          <th className="py-3 px-4">Nome</th>
                          <th className="py-3 px-4">E-mail / Telefone</th>
                          <th className="py-3 px-4">Mensagem</th>
                          <th className="py-3 px-4 text-right">Ações</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/80 text-xs">
                        {filteredLeads.map((lead) => (
                          <tr key={lead.id} className="hover:bg-slate-800/40">
                            <td className="py-3.5 px-4 font-semibold text-white">
                              {lead.name}
                            </td>
                            <td className="py-3.5 px-4 text-slate-300 font-mono">
                              <div>{lead.email || '—'}</div>
                              {lead.phone && (
                                <div className="text-slate-400">{lead.phone}</div>
                              )}
                            </td>
                            <td className="py-3.5 px-4 text-slate-300 max-w-md">
                              {lead.message || '—'}
                            </td>
                            <td className="py-3.5 px-4 text-right">
                              <button
                                type="button"
                                disabled={deletingLeadId === lead.id}
                                onClick={async () => {
                                  if (!activePage) return;
                                  setDeletingLeadId(lead.id);
                                  try {
                                    await deleteLead(activePage.id, lead.id);
                                    setLeads((prev) =>
                                      prev.filter((l) => l.id !== lead.id)
                                    );
                                  } finally {
                                    setDeletingLeadId(null);
                                  }
                                }}
                                className="text-rose-400 hover:underline inline-flex items-center gap-1"
                              >
                                {deletingLeadId === lead.id && <Spinner size="xs" />}
                                <span>Excluir</span>
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* SECTION 3: ANALYTICS */}
            {section === 'analytics' && (
              <div className="space-y-6">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Estatísticas de Acesso e Conversão
                    </h2>
                    <p className="text-xs text-slate-400">
                      Acompanhe o desempenho real dos seus links, botões e chamadas para WhatsApp.
                    </p>
                  </div>

                  <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
                    {(
                      [
                        { id: '7d', label: 'Últimos 7 dias' },
                        { id: '30d', label: 'Últimos 30 dias' },
                        { id: 'all', label: 'Todo o período' },
                      ] as const
                    ).map((p) => (
                      <InteractiveButton
                        key={p.id}
                        type="button"
                        autoSpinnerMs={140}
                        onClick={() => setAnalyticsPeriod(p.id)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          analyticsPeriod === p.id
                            ? 'bg-indigo-600 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {p.label}
                      </InteractiveButton>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">Visualizações Totais</div>
                    <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
                      {activePage?.viewsCount || 0}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400 flex items-center gap-1.5">
                      <span>Visitantes Únicos</span>
                      <Users className="w-3.5 h-3.5 text-indigo-400" />
                    </div>
                    <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
                      {uniqueVisitorsCount}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">Cliques em Botões</div>
                    <div className="text-2xl font-bold text-white font-mono tabular-nums mt-1">
                      {activePage?.clicksCount || 0}
                    </div>
                  </div>
                  <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800">
                    <div className="text-xs text-slate-400">Cliques em WhatsApp</div>
                    <div className="text-2xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
                      {activePage?.whatsappClicksCount || 0}
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <h3 className="text-sm font-bold text-white">
                      Histórico de Interações Recentes ({filteredAnalytics.length})
                    </h3>
                    <SearchInputWithSpinner
                      value={analyticsSearchQuery}
                      onChange={handleAnalyticsSearch}
                      loading={searchingAnalytics}
                      placeholder="Filtrar eventos por botão, link ou tipo..."
                      className="w-full sm:w-72"
                    />
                  </div>
                  {loadingSubdata || searchingAnalytics ? (
                    <TableListSkeleton rows={4} />
                  ) : filteredAnalytics.length === 0 ? (
                    <p className="text-xs text-slate-400">
                      Nenhuma interação registrada para este filtro. Compartilhe o link público da sua página para coletar métricas.
                    </p>
                  ) : (
                    <div className="divide-y divide-slate-800 text-xs">
                      {filteredAnalytics.slice(0, 20).map((ev) => (
                        <div
                          key={ev.id}
                          className="py-2.5 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 sm:gap-4"
                        >
                          <div className="min-w-0">
                            <span className="font-semibold text-white">
                              {ev.eventType === 'view'
                                ? 'Visualização de Página'
                                : ev.eventType === 'whatsapp_click'
                                ? 'Clique em WhatsApp'
                                : ev.eventType === 'lead_submit'
                                ? 'Envio de Formulário'
                                : 'Clique em Link'}
                            </span>
                            <span className="text-slate-400 ml-2 break-words">
                              · {ev.targetLabel}
                            </span>
                          </div>
                          <span className="font-mono text-slate-500 shrink-0">
                            Visitante #{ev.visitorHash.slice(-5)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 4: PLANS & USAGE LIMITS */}
            {section === 'plans' && (
              <div className="space-y-6 min-w-0">
                <div className="p-4 sm:p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-4 min-w-0">
                  <div className="min-w-0">
                    <div className="text-xs font-semibold text-emerald-400">
                      Situação Atual da Assinatura
                    </div>
                    <h2 className="text-lg sm:text-xl font-bold text-white mt-0.5">
                      Plano {currentPlanInfo.name} ({currentPlanInfo.priceMonthly})
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Utilização atual: <strong>{pages.length}</strong> de{' '}
                      <strong>{publicProfile.maxPages}</strong> página(s) permitida(s) no seu plano.
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowStripeSetup(true)}
                      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-950 hover:bg-emerald-900 border border-emerald-500/40 text-xs font-bold text-emerald-300 transition-all cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4 text-emerald-400 shrink-0" />
                      <span>Configurar Pagamentos (Stripe)</span>
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 min-w-0">
                  {(['free', 'pro', 'premium'] as SubscriptionPlan[]).map((planKey) => {
                    const pl = PLAN_CATALOG[planKey];
                    const isCurrent = publicProfile.plan === planKey;
                    const isSwitchingThis = changingPlanId === planKey;
                    const isStripeLoadingThis = startingStripePlan === planKey;
                    return (
                      <div
                        key={pl.id}
                        className={`p-5 sm:p-6 rounded-2xl border flex flex-col justify-between space-y-6 transition-all min-w-0 ${
                          isCurrent
                            ? 'bg-slate-900 border-emerald-500 shadow-[0_0_25px_rgba(16,185,129,0.15)]'
                            : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                        }`}
                      >
                        <div className="space-y-3 min-w-0">
                          <div className="text-xs font-medium text-emerald-400">
                            {pl.targetAudience}
                          </div>
                          <div className="flex flex-wrap items-baseline justify-between gap-2">
                            <h3 className="text-lg font-bold text-white">{pl.name}</h3>
                            <span className="font-mono text-base font-bold text-white tabular-nums shrink-0">
                              {pl.priceMonthly}
                            </span>
                          </div>
                          <ul className="space-y-2 text-xs text-slate-300 pt-2 border-t border-slate-800">
                            <li>
                              · Até <strong>{pl.maxPages}</strong>{' '}
                              {pl.maxPages === 1 ? 'página ativa' : 'páginas ativas'}
                            </li>
                            <li>
                              · Até <strong>{pl.maxBlocksPerPage}</strong> blocos por página
                            </li>
                            <li>
                              · Catálogo: <strong>{pl.maxProductsPerBlock}</strong> itens ·{' '}
                              {pl.maxProductColumns === 3 ? '1, 2 ou 3 colunas' : '1 ou 2 colunas'}
                            </li>
                            <li>
                              · Fundo:{' '}
                              {pl.allowVideoAndImageBg
                                ? 'Cor, Gradiente, Imagem e Vídeo'
                                : 'Cor Sólida e Gradiente'}
                            </li>
                            <li>
                              ·{' '}
                              {pl.customSeo
                                ? 'SEO Completo (Meta Title & WhatsApp preview)'
                                : 'Slug e título básicos'}
                            </li>
                            <li>
                              ·{' '}
                              {pl.htmlExport
                                ? 'Exportação HTML independente + Backup JSON'
                                : 'Hospedagem integrada + Backup JSON'}
                            </li>
                            <li>
                              · Métricas ({pl.analyticsRetentionDays} dias) · Até {pl.leadsLimit} leads
                            </li>
                          </ul>
                        </div>

                        <div className="space-y-2">
                          {planKey !== 'free' && !isCurrent && (
                            <button
                              type="button"
                              disabled={startingStripePlan !== null}
                              onClick={() => handleStripeUpgrade(planKey)}
                              className="w-full py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center justify-center gap-2 transition-all cursor-pointer"
                            >
                              {isStripeLoadingThis ? (
                                <Spinner size="xs" className="text-slate-950" />
                              ) : (
                                <CreditCard className="w-4 h-4" />
                              )}
                              <span>Pagar com Stripe ({pl.priceMonthly})</span>
                            </button>
                          )}

                          <button
                            type="button"
                            disabled={isCurrent || changingPlanId !== null}
                            onClick={() => handlePlanChange(pl.id)}
                            className={`w-full py-2.5 px-4 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 transition-all cursor-pointer ${
                              isCurrent
                                ? 'bg-slate-800 text-slate-400 cursor-default'
                                : 'bg-slate-800/90 hover:bg-slate-700 text-slate-200 border border-slate-700'
                            }`}
                          >
                            {isSwitchingThis && <Spinner size="xs" />}
                            <span>
                              {isCurrent
                                ? 'Plano Atual Ativo'
                                : isSwitchingThis
                                ? 'Atualizando Plano...'
                                : `Ativar ${pl.name}`}
                            </span>
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* SECTION 5: ACCOUNT SETTINGS */}
            {section === 'settings' && (
              <div className="space-y-8 max-w-3xl">
                <form
                  onSubmit={handleSaveProfile}
                  className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-5"
                >
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Gerenciamento do Perfil e Dados Pessoais
                    </h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      Seus dados pessoais sensíveis são armazenados com isolamento estrito por UID no Cloud Firestore.
                    </p>
                  </div>

                  {/* Email & Verification Status */}
                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-semibold text-white">
                        E-mail da Conta: {firebaseUser.email}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">
                        Status de verificação:{' '}
                        {firebaseUser.emailVerified ? (
                          <span className="text-emerald-400 font-semibold">
                            E-mail Verificado
                          </span>
                        ) : (
                          <span className="text-amber-400 font-semibold">
                            Aguardando confirmação de e-mail
                          </span>
                        )}
                      </div>
                    </div>
                    {!firebaseUser.emailVerified && (
                      <button
                        type="button"
                        disabled={resendingVerification}
                        onClick={async () => {
                          setResendingVerification(true);
                          try {
                            await sendEmailVerification(firebaseUser);
                            setFeedbackBanner({
                              type: 'success',
                              text: 'E-mail de verificação reenviado com sucesso!',
                            });
                          } catch {
                            setFeedbackBanner({
                              type: 'error',
                              text: 'Aguarde alguns instantes antes de solicitar outro e-mail.',
                            });
                          } finally {
                            setResendingVerification(false);
                          }
                        }}
                        className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white shrink-0 flex items-center gap-1.5"
                      >
                        {resendingVerification && <Spinner size="xs" />}
                        <span>
                          {resendingVerification ? 'Enviando...' : 'Reenviar Verificação'}
                        </span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Nome de Exibição
                      </label>
                      <input
                        type="text"
                        required
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Empresa ou Marca
                      </label>
                      <input
                        type="text"
                        value={companyName}
                        onChange={(e) => setCompanyName(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Telefone / WhatsApp Pessoal
                      </label>
                      <input
                        type="tel"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white"
                      />
                    </div>
                    <div className="min-w-0">
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Foto do Perfil
                      </label>
                      <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                        <input
                          type="text"
                          value={photoURL}
                          onChange={(e) => setPhotoURL(e.target.value)}
                          placeholder="URL da foto"
                          className="w-full min-w-0 sm:flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white"
                        />
                        <label className="px-3 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer flex items-center justify-center gap-1.5 shrink-0">
                          {uploadingAvatar ? (
                            <Spinner size="xs" />
                          ) : (
                            <Upload className="w-3.5 h-3.5" />
                          )}
                          <span>{uploadingAvatar ? 'Enviando...' : 'Enviar'}</span>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleAvatarUpload}
                            className="hidden"
                          />
                        </label>
                      </div>
                    </div>
                  </div>

                  <div className="pt-1">
                    <AnimatedToggleSwitch
                      checked={notificationsEnabled}
                      onChange={(next) => setNotificationsEnabled(next)}
                      label="Receber alertas de novos contatos e atualizações do sistema"
                    />
                  </div>

                  <div className="pt-2">
                    <button
                      type="submit"
                      disabled={savingProfile}
                      className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-2"
                    >
                      {savingProfile && <Spinner size="xs" />}
                      <span>
                        {savingProfile ? 'Salvando...' : 'Salvar Alterações do Perfil'}
                      </span>
                    </button>
                  </div>
                </form>

                {/* Payments & Google Workspace Integration Card (Inside User Settings) */}
                <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <h3 className="text-base font-bold text-white flex items-center gap-2">
                        <CreditCard className="w-4 h-4 text-emerald-400" />
                        <span>Pagamentos (Stripe) & Google Workspace</span>
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Configure suas cobranças direto aqui no painel — sem chaves complexas.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowStripeSetup(true)}
                      className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold flex items-center gap-2 shrink-0 cursor-pointer"
                    >
                      <CreditCard className="w-4 h-4" />
                      <span>Configurar Pagamentos</span>
                    </button>
                  </div>

                  <div className="p-4 rounded-xl bg-slate-950 border border-slate-800/80 text-xs text-slate-300 space-y-2">
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Sobre o Google Workspace:</strong> Não existe nenhuma chave secreta para copiar. O login com Google já funciona automaticamente e, se quiser enviar leads para o Google Sheets no futuro, basta criar um link gratuito dentro da sua própria planilha (opcional).
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        <strong>Sobre a Stripe:</strong> Você pode simplesmente colar um <em>Payment Link</em> da Stripe (<code>https://buy.stripe.com/...</code>) no botão acima — sem mexer em código ou variáveis de servidor.
                      </span>
                    </div>
                  </div>
                </div>

                {/* Danger Zone: Account Deletion */}
                <div className="p-6 rounded-2xl bg-rose-950/20 border border-rose-900/50 space-y-4">
                  <div className="flex items-start gap-3">
                    <ShieldAlert className="w-5 h-5 text-rose-400 shrink-0 mt-0.5" />
                    <div>
                      <h3 className="text-sm font-bold text-white">
                        Exclusão Permanente de Conta e Dados
                      </h3>
                      <p className="text-xs text-slate-400 mt-1 leading-relaxed">
                        Ao excluir sua conta, todas as suas páginas publicadas, leads coletados, estatísticas e informações de perfil serão removidos permanentemente do Cloud Firestore e Firebase Authentication.
                      </p>
                    </div>
                  </div>

                  {confirmDeleteAccount ? (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={handleDeleteAccount}
                        className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-500 text-xs font-semibold text-white flex items-center gap-1.5"
                      >
                        {deletingAccount && <Spinner size="xs" />}
                        <span>
                          {deletingAccount
                            ? 'Removendo Conta...'
                            : 'Sim, Excluir Minha Conta e Todos os Dados'}
                        </span>
                      </button>
                      <button
                        type="button"
                        disabled={deletingAccount}
                        onClick={() => setConfirmDeleteAccount(false)}
                        className="px-4 py-2 rounded-xl border border-slate-700 text-xs text-slate-300"
                      >
                        Cancelar
                      </button>
                    </div>
                  ) : (
                    <InteractiveButton
                      type="button"
                      onClick={() => setConfirmDeleteAccount(true)}
                      className="px-4 py-2 rounded-xl border border-rose-800 text-rose-300 hover:bg-rose-950/60 text-xs font-semibold"
                    >
                      Solicitar Exclusão da Conta
                    </InteractiveButton>
                  )}
                </div>
              </div>
            )}

            {/* SECTION 6: HELP & MINI INTERACTIVE TUTORIAL */}
            {section === 'support' && (
              <div className="space-y-6 max-w-4xl">
                <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
                  <div>
                    <h2 className="text-lg font-bold text-white">
                      Guia Rápido — Como aproveitar ao máximo o Digit4l Builder
                    </h2>
                    <p className="text-xs text-slate-400 mt-1">
                      Tudo foi pensado para que você tenha uma página profissional no ar em poucos minutos.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="text-xs font-mono text-indigo-400">
                        01. Preenchimento Inteligente
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        Criação sem esforço manual
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Ao escolher qualquer um dos 7 modelos, o formulário inteligente organiza automaticamente o seu cabeçalho, botões de WhatsApp, catálogo de produtos e perguntas frequentes.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="text-xs font-mono text-indigo-400">
                        02. Atalhos do Editor Visual
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        Produtividade no Teclado e Toque
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        No editor, use <strong>Ctrl+Z</strong> para desfazer, <strong>Ctrl+Y</strong> para refazer e <strong>Ctrl+S</strong> para salvar imediatamente. Arraste os blocos para reordená-los.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="text-xs font-mono text-indigo-400">
                        03. Publicação & QR Code
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        Compartilhamento Instantâneo
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        Quando sua página está com status <strong>Publicada</strong>, qualquer visitante pode acessá-la pelo link <code>/p/seu-slug</code> ou escaneando o QR Code gerado automaticamente.
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                      <div className="text-xs font-mono text-indigo-400">
                        04. Portabilidade HTML e JSON
                      </div>
                      <h3 className="text-sm font-semibold text-white">
                        Código Independente e Backups
                      </h3>
                      <p className="text-xs text-slate-400 leading-relaxed">
                        No botão <strong>HTML / Backup</strong> do editor, você pode baixar sua página pronta em um único arquivo <code>.html</code> ou exportar um backup <code>.json</code> completo.
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </SectionTransition>
        </main>
      </div>

      <StripeSetupModal
        isOpen={showStripeSetup}
        onClose={() => setShowStripeSetup(false)}
        onTestCheckout={(plan) => {
          setShowStripeSetup(false);
          handleStripeUpgrade(plan);
        }}
      />

      <StripeCheckoutReadyModal
        checkoutData={readyCheckoutData}
        onClose={() => setReadyCheckoutData(null)}
      />
    </div>
  );
};
