import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Eye,
  Check,
  ArrowRight,
  ArrowLeft,
  Plus,
  Trash2,
  Upload,
  Smartphone,
  Monitor,
  CheckCircle2,
  AlertCircle,
  Wifi,
  Battery,
  Signal,
  MessageCircle,
  Instagram,
  Music2,
  ChevronLeft,
  ChevronRight,
  ArrowUpRight,
  Calendar,
  ShoppingBag,
  Crown,
  Zap,
  Lock,
  Globe,
  CreditCard,
  LayoutGrid,
} from 'lucide-react';
import {
  TemplateDefinition,
  SmartOnboardingInput,
  SmartOnboardingProductInput,
  PageDocument,
  PageStatus,
  SubscriptionPlan,
  PLAN_CATALOG,
} from '../types/builder';
import {
  TEMPLATES_CATALOG,
  COVERFLOW_LAYOUTS,
  CoverflowMockupCard,
  getTemplateById,
  getCoverflowCardByTemplateId,
  buildPageFromSmartInput,
} from '../data/templates';
import { startStripeCheckoutFlow } from '../services/stripeService';
import { PageRenderer } from './PageRenderer';
import {
  sanitizeSlug,
  formatSlugInput,
  checkSlugAvailability,
  isValidSlugFormat,
  uploadMediaFile,
} from '../services/firestoreService';
import { useSlugAvailability } from '../hooks/useSlugAvailability';
import { SlugStatusFeedback } from './SlugStatusFeedback';
import {
  Spinner,
  ScreenTransition,
  ModalTransition,
  InteractiveButton,
  BrandLogo,
  LogoAxisSpinner,
  EASING_STANDARD,
} from './ui/MotionPrimitives';

interface TemplateAndOnboardingFlowProps {
  uid: string;
  userDisplayName: string;
  userEmail: string;
  currentPlan: SubscriptionPlan;
  onSelectPlan: (plan: SubscriptionPlan) => Promise<void>;
  isFirstAccess?: boolean;
  onCompleteCreatePage: (
    pageData: Omit<PageDocument, 'createdAt' | 'updatedAt'>,
    openInEditor: boolean
  ) => Promise<void>;
  onCancel?: () => void;
}

export const TemplateAndOnboardingFlow: React.FC<TemplateAndOnboardingFlowProps> = ({
  uid,
  userEmail,
  currentPlan,
  onSelectPlan,
  onCompleteCreatePage,
  onCancel,
}) => {
  const [step, setStep] = useState<'plan-select' | 'gallery' | 'smart-form' | 'preview-ready'>(
    'plan-select'
  );
  const [chosenPlan, setChosenPlan] = useState<SubscriptionPlan>(currentPlan);
  const [updatingPlan, setUpdatingPlan] = useState<SubscriptionPlan | null>(null);
  const [startingStripeCheckout, setStartingStripeCheckout] = useState<'pro' | 'premium' | null>(
    null
  );
  const [planError, setPlanError] = useState('');
  const [initialStatus, setInitialStatus] = useState<PageStatus>('published');
  const [customMetaTitle, setCustomMetaTitle] = useState('');

  const planLimits = PLAN_CATALOG[chosenPlan];

  // Start at index 2 ("Aura Sneaker Co." / "Negócio / Catálogo")
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(2);
  const [selectingLayoutLoading, setSelectingLayoutLoading] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(10);

  const initialPreset = getCoverflowCardByTemplateId('catalogo-digital');

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateDefinition>(
    getTemplateById('catalogo-digital')
  );
  const [previewModalTemplate, setPreviewModalTemplate] =
    useState<TemplateDefinition | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');

  const [formInput, setFormInput] = useState<SmartOnboardingInput>({
    businessName: initialPreset.brandName,
    slug: sanitizeSlug(initialPreset.brandName),
    bio: initialPreset.bio,
    avatarUrl: initialPreset.iconImage,
    coverUrl: initialPreset.bannerImage,
    whatsapp: '',
    instagram: '',
    email: userEmail || '',
    website: '',
    primaryCtaTitle: initialPreset.primaryCtaLabel,
    primaryCtaUrl: '',
    secondaryCtaTitle: '',
    secondaryCtaUrl: '',
    addressOrHours: initialPreset.subtitle,
    productColumns: initialPreset.defaultColumns,
    products: initialPreset.defaultProducts.map((p) => ({ ...p })),
  });

  const [uploadingField, setUploadingField] = useState<string | null>(null);
  const [formError, setFormError] = useState('');
  const [savingMode, setSavingMode] = useState<'none' | 'dashboard' | 'editor'>('none');
  const [generatingPreview, setGeneratingPreview] = useState(false);
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const slugCheck = useSlugAvailability(
    formInput.slug,
    uid,
    undefined,
    step === 'smart-form' || step === 'preview-ready'
  );

  const activeMockupCard =
    COVERFLOW_LAYOUTS[activeSlideIndex] || COVERFLOW_LAYOUTS[2];

  const handleNavigateSlide = (nextIdx: number) => {
    const total = COVERFLOW_LAYOUTS.length;
    const normalized = ((nextIdx % total) + total) % total;
    setActiveSlideIndex(normalized);
  };

  // Live generated page preview based on current formInput + plan constraints
  const liveGeneratedPage = useMemo<PageDocument>(() => {
    const clampedCols: 1 | 2 | 3 =
      (formInput.productColumns || 1) > planLimits.maxProductColumns
        ? planLimits.maxProductColumns
        : formInput.productColumns || 1;
    const clampedProducts = formInput.products.slice(0, planLimits.maxProductsPerBlock);
    const raw = buildPageFromSmartInput(uid, selectedTemplate.id, {
      ...formInput,
      productColumns: clampedCols,
      products: clampedProducts,
    });
    const limitedBlocks = raw.blocks.slice(0, planLimits.maxBlocksPerPage);
    return {
      ...raw,
      status: initialStatus,
      blocks: limitedBlocks,
      seo: {
        ...raw.seo,
        metaTitle:
          planLimits.customSeo && customMetaTitle.trim()
            ? customMetaTitle.trim()
            : raw.seo.metaTitle,
      },
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [
    uid,
    selectedTemplate,
    formInput,
    planLimits,
    initialStatus,
    customMetaTitle,
  ]);

  // Sample page for modal template preview synchronized with the coverflow card
  const modalPreviewPage = useMemo<PageDocument | null>(() => {
    if (!previewModalTemplate) return null;
    const preset = getCoverflowCardByTemplateId(previewModalTemplate.id);
    const raw = buildPageFromSmartInput(uid, previewModalTemplate.id, {
      businessName: preset.brandName,
      slug: sanitizeSlug(preset.brandName),
      bio: preset.bio,
      avatarUrl: preset.iconImage,
      coverUrl: preset.bannerImage,
      whatsapp: '5511999999999',
      instagram: 'digit4lbuilder',
      email: 'contato@digit4l.com.br',
      website: 'https://tiktok.com',
      primaryCtaTitle: preset.primaryCtaLabel,
      primaryCtaUrl: 'https://wa.me/5511999999999',
      secondaryCtaTitle: 'Saiba Mais',
      secondaryCtaUrl: 'https://wa.me/5511999999999',
      addressOrHours: preset.subtitle,
      productColumns:
        preset.defaultColumns > planLimits.maxProductColumns
          ? planLimits.maxProductColumns
          : preset.defaultColumns,
      products: preset.defaultProducts
        .slice(0, planLimits.maxProductsPerBlock)
        .map((p) => ({ ...p })),
    });
    return {
      ...raw,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  }, [uid, previewModalTemplate, planLimits]);

  const handleConfirmPlanAndContinue = async (plan: SubscriptionPlan) => {
    setPlanError('');
    setChosenPlan(plan);
    if (plan !== currentPlan) {
      setUpdatingPlan(plan);
      try {
        await onSelectPlan(plan);
      } catch (err) {
        setPlanError(
          err instanceof Error
            ? err.message
            : 'Não foi possível aplicar o plano selecionado.'
        );
        setUpdatingPlan(null);
        return;
      }
      setUpdatingPlan(null);
    }
    setStep('gallery');
  };

  const handleStripeCheckoutForPlan = async (plan: 'pro' | 'premium') => {
    setPlanError('');
    setStartingStripeCheckout(plan);
    const res = await startStripeCheckoutFlow({
      plan,
      uid,
      email: userEmail,
    });
    setStartingStripeCheckout(null);
    if (res.needsSetup) {
      await handleConfirmPlanAndContinue(plan);
      return;
    }
    if (res.error) {
      setPlanError(res.error);
    }
  };

  // Synchronizes formInput with the chosen layout & plan limits, then triggers ~3s dK logo axis spinner
  const handleSelectTemplate = (tpl: TemplateDefinition) => {
    const preset = getCoverflowCardByTemplateId(tpl.id);
    const allowedCols: 1 | 2 | 3 =
      preset.defaultColumns > planLimits.maxProductColumns
        ? planLimits.maxProductColumns
        : preset.defaultColumns;
    setSelectedTemplate(tpl);
    setSlugManuallyEdited(false);
    setFormInput((prev) => ({
      ...prev,
      businessName: preset.brandName,
      slug: sanitizeSlug(preset.brandName),
      bio: preset.bio,
      avatarUrl: preset.iconImage,
      coverUrl: preset.bannerImage,
      primaryCtaTitle: preset.primaryCtaLabel,
      addressOrHours: preset.subtitle,
      productColumns: allowedCols,
      products: preset.defaultProducts
        .slice(0, planLimits.maxProductsPerBlock)
        .map((p) => ({ ...p })),
    }));
    setCustomMetaTitle(`${preset.brandName} | Página Oficial`);
    setPreviewModalTemplate(null);
    setSelectingLayoutLoading(true);
    setLoadingProgress(15);

    const t1 = window.setTimeout(() => setLoadingProgress(45), 750);
    const t2 = window.setTimeout(() => setLoadingProgress(78), 1650);
    const t3 = window.setTimeout(() => setLoadingProgress(96), 2450);

    window.setTimeout(() => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      setSelectingLayoutLoading(false);
      setStep('smart-form');
    }, 3000);
  };

  const handleSelectActiveCoverflowLayout = () => {
    const tpl =
      getTemplateById(activeMockupCard.templateId) || TEMPLATES_CATALOG[0];
    handleSelectTemplate(tpl);
  };

  const handleFileUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    target: 'avatar' | 'cover' | number
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setFormError('');
    const key = typeof target === 'number' ? `prod_${target}` : target;
    setUploadingField(key);
    try {
      const folder =
        target === 'avatar'
          ? 'avatars'
          : target === 'cover'
          ? 'covers'
          : 'products';
      const url = await uploadMediaFile(uid, file, folder);
      if (target === 'avatar') {
        setFormInput((prev) => ({ ...prev, avatarUrl: url }));
      } else if (target === 'cover') {
        setFormInput((prev) => ({ ...prev, coverUrl: url }));
      } else {
        setFormInput((prev) => {
          const next = [...prev.products];
          next[target] = { ...next[target], image: url };
          return { ...prev, products: next };
        });
      }
    } catch (err) {
      setFormError(
        err instanceof Error ? err.message : 'Erro ao enviar imagem.'
      );
    } finally {
      setUploadingField(null);
    }
  };

  const handleAddProductRow = () => {
    if (formInput.products.length >= planLimits.maxProductsPerBlock) {
      setFormError(
        `O plano ${planLimits.name} permite até ${planLimits.maxProductsPerBlock} itens na vitrine inicial. Faça upgrade para adicionar mais itens.`
      );
      return;
    }
    setFormInput((prev) => ({
      ...prev,
      products: [
        ...prev.products,
        {
          name: `Novo Item #${prev.products.length + 1}`,
          description: 'Descrição do item em destaque',
          price: 'R$ 99,90',
          promoBadge: 'Novo ✨',
        },
      ],
    }));
  };

  const handleUpdateProductRow = (
    idx: number,
    patch: Partial<SmartOnboardingProductInput>
  ) => {
    setFormInput((prev) => {
      const next = [...prev.products];
      next[idx] = { ...next[idx], ...patch };
      return { ...prev, products: next };
    });
  };

  const handleRemoveProductRow = (idx: number) => {
    setFormInput((prev) => ({
      ...prev,
      products: prev.products.filter((_, i) => i !== idx),
    }));
  };

  const handleProceedToPreviewReady = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!formInput.businessName.trim()) {
      setFormError('Informe o nome da sua empresa, marca ou profissional.');
      return;
    }

    const candidateSlug = (formInput.slug || '').replace(/^-+|-+$/g, '');
    if (!isValidSlugFormat(candidateSlug)) {
      setFormError('Informe um link público válido com pelo menos 2 caracteres (letras, números ou hífen).');
      return;
    }

    setGeneratingPreview(true);
    const availability = await checkSlugAvailability(candidateSlug, uid);
    if (!availability.available) {
      setGeneratingPreview(false);
      setFormError(availability.message);
      return;
    }

    const validProducts = formInput.products.filter(
      (p) => p.name.trim().length > 0
    );
    setFormInput((prev) => ({
      ...prev,
      slug: availability.normalizedSlug,
      products: validProducts,
    }));
    window.setTimeout(() => {
      setGeneratingPreview(false);
      setStep('preview-ready');
    }, 240);
  };

  const handleFinalizeCreation = async (openInEditor: boolean) => {
    setSavingMode(openInEditor ? 'editor' : 'dashboard');
    setFormError('');
    try {
      const availability = await checkSlugAvailability(formInput.slug, uid);
      if (!availability.available) {
        setFormError(availability.message);
        setSavingMode('none');
        return;
      }

      const validProducts = formInput.products
        .filter((p) => p.name.trim().length > 0)
        .slice(0, planLimits.maxProductsPerBlock);
      const clampedCols: 1 | 2 | 3 =
        (formInput.productColumns || 1) > planLimits.maxProductColumns
          ? planLimits.maxProductColumns
          : formInput.productColumns || 1;

      const pageData = buildPageFromSmartInput(uid, selectedTemplate.id, {
        ...formInput,
        slug: availability.normalizedSlug,
        productColumns: clampedCols,
        products: validProducts,
      });

      const finalPageData: Omit<PageDocument, 'createdAt' | 'updatedAt'> = {
        ...pageData,
        slug: availability.normalizedSlug,
        status: initialStatus,
        publishedAt: initialStatus === 'published' ? new Date().toISOString() : '',
        blocks: pageData.blocks.slice(0, planLimits.maxBlocksPerPage),
        seo: {
          ...pageData.seo,
          metaTitle:
            planLimits.customSeo && customMetaTitle.trim()
              ? customMetaTitle.trim()
              : pageData.seo.metaTitle,
        },
      };

      await onCompleteCreatePage(finalPageData, openInEditor);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Erro ao salvar página no Cloud Firestore.'
      );
      setSavingMode('none');
    }
  };

  return (
    <div className="min-h-screen bg-[#070d0a] text-slate-100 flex flex-col relative overflow-x-hidden">
      {/* ~3 Seconds Centered dK Logo Axis Spinner when selecting a layout */}
      <AnimatePresence>
        {selectingLayoutLoading && (
          <LogoAxisSpinner
            title={`Carregando ${activeMockupCard.layoutTitle}...`}
            subtitle="Preparando estrutura personalizada, cores e preenchimento inteligente"
            progressPercent={loadingProgress}
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="flex items-center justify-between gap-6 px-6 py-3.5 border-b border-slate-900/80 bg-[#070d0a]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="flex items-center gap-3">
          <BrandLogo size="sm" />
          <span className="text-xs text-slate-400 hidden sm:inline">
            · Assistente de Criação Inteligente
          </span>
        </div>

        {/* Step Indicator */}
        <div className="hidden md:flex items-center gap-2.5 text-xs font-medium">
          <span
            className={
              step === 'plan-select'
                ? 'text-emerald-400 font-semibold'
                : 'text-slate-400'
            }
          >
            1. Escolher Plano
          </span>
          <span className="text-slate-700">/</span>
          <span
            className={
              step === 'gallery'
                ? 'text-emerald-400 font-semibold'
                : 'text-slate-400'
            }
          >
            2. Layout
          </span>
          <span className="text-slate-700">/</span>
          <span
            className={
              step === 'smart-form'
                ? 'text-emerald-400 font-semibold'
                : 'text-slate-400'
            }
          >
            3. Conteúdo
          </span>
          <span className="text-slate-700">/</span>
          <span
            className={
              step === 'preview-ready'
                ? 'text-emerald-400 font-semibold'
                : 'text-slate-400'
            }
          >
            4. Detalhes Essenciais
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setStep('plan-select')}
            className="px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/30 text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/70 transition-colors cursor-pointer"
          >
            Plano: {planLimits.name.split(' ')[0]}
          </button>

          {step === 'gallery' && (
            <InteractiveButton
              type="button"
              autoSpinnerMs={140}
              onClick={() =>
                setPreviewModalTemplate(
                  getTemplateById(activeMockupCard.templateId)
                )
              }
              icon={<Eye className="w-3.5 h-3.5" />}
              className="px-3 py-1.5 text-xs font-medium text-emerald-300 hover:text-white border border-emerald-500/30 bg-emerald-950/30 rounded-lg hidden sm:inline-flex items-center gap-1.5"
            >
              <span>Ver Página Completa</span>
            </InteractiveButton>
          )}
          {onCancel && (
            <InteractiveButton
              type="button"
              onClick={onCancel}
              className="px-3.5 py-1.5 text-xs font-medium text-slate-300 hover:text-white border border-slate-800 rounded-lg"
            >
              Voltar ao Painel
            </InteractiveButton>
          )}
        </div>
      </header>

      <ScreenTransition transitionKey={step} className="flex-1 flex flex-col">
        {/* STEP 1: PLAN SELECTION BEFORE STARTING LAYOUT CONSTRUCTION */}
        {step === 'plan-select' && (
          <div className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-8 py-8 sm:py-12 flex flex-col justify-center space-y-8">
            <div className="text-center space-y-2 max-w-2xl mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5" />
                <span>Etapa 1 de 4 · Defina seu Plano</span>
              </span>
              <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                Escolha o Plano antes de construir seu layout
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Cada plano libera recursos específicos no construtor (quantidade de páginas, limite de blocos, grade de produtos, fundos especiais e SEO).
              </p>
            </div>

            {planError && (
              <div className="max-w-xl mx-auto w-full p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{planError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {/* ESSENCIAL */}
              <div
                className={`p-6 rounded-2xl bg-[#0b1512]/90 border transition-all flex flex-col justify-between space-y-5 ${
                  chosenPlan === 'free'
                    ? 'border-emerald-400 ring-2 ring-emerald-400/25 shadow-[0_0_30px_rgba(16,185,129,0.18)]'
                    : 'border-emerald-900/60'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-[11px] font-semibold text-emerald-300">
                      Plano Inicial
                    </span>
                    <span className="font-mono text-lg font-extrabold text-emerald-300">
                      R$ 0/mês
                    </span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Essencial (Gratuito)</h2>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {PLAN_CATALOG.free.targetAudience}
                    </p>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-300 pt-3 border-t border-emerald-950">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>
                        Até <strong>1 página publicada</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>
                        Até <strong>6 blocos</strong> e <strong>4 itens</strong> por vitrine
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                      <span>Grade de 1 ou 2 produtos por linha</span>
                    </li>
                    <li className="flex items-center gap-2 text-slate-500">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Fundo Sólido e Gradiente (Imagem/Vídeo no Pro)</span>
                    </li>
                    <li className="flex items-center gap-2 text-slate-500">
                      <Lock className="w-3.5 h-3.5 shrink-0" />
                      <span>Exportação HTML e SEO avançado (no Pro)</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={updatingPlan !== null}
                  onClick={() => handleConfirmPlanAndContinue('free')}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                >
                  {updatingPlan === 'free' ? <Spinner size="xs" /> : <ArrowRight className="w-4 h-4" />}
                  <span>Começar com Essencial</span>
                </button>
              </div>

              {/* PROFISSIONAL */}
              <div
                className={`p-6 rounded-2xl bg-gradient-to-b from-[#0d242c] via-[#091920] to-[#071217] border transition-all flex flex-col justify-between space-y-5 ${
                  chosenPlan === 'pro'
                    ? 'border-cyan-300 ring-2 ring-cyan-400/35 shadow-[0_14px_45px_rgba(6,182,212,0.28)]'
                    : 'border-cyan-400/50'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[11px] font-bold text-amber-200 flex items-center gap-1">
                      <Crown className="w-3 h-3 text-amber-300" />
                      <span>Mais Popular</span>
                    </span>
                    <span className="font-mono text-lg font-extrabold text-cyan-300">
                      R$ 39/mês
                    </span>
                  </div>
                  <div>
                    <h2 className="text-lg font-bold text-white">Profissional</h2>
                    <p className="text-xs text-slate-300 mt-0.5">
                      {PLAN_CATALOG.pro.targetAudience}
                    </p>
                  </div>

                  <ul className="space-y-2 text-xs text-slate-200 pt-3 border-t border-cyan-900/50">
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>
                        Até <strong>5 páginas publicadas</strong>
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>
                        Até <strong>15 blocos</strong> e <strong>20 itens</strong> por vitrine
                      </span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>Grade 1, 2 ou <strong>3 produtos por linha</strong> liberada</span>
                    </li>
                    <li className="flex items-center gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                      <span>Fundo com Imagem/Vídeo, SEO e Exportação HTML</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={updatingPlan !== null}
                    onClick={() => handleConfirmPlanAndContinue('pro')}
                    className="w-full py-3 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                  >
                    {updatingPlan === 'pro' ? <Spinner size="xs" /> : <ArrowRight className="w-4 h-4" />}
                    <span>Escolher Profissional e Criar Layout</span>
                  </button>
                  {currentPlan !== 'pro' && (
                    <button
                      type="button"
                      disabled={startingStripeCheckout !== null}
                      onClick={() => handleStripeCheckoutForPlan('pro')}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/35 text-[11px] font-semibold text-cyan-300 flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      {startingStripeCheckout === 'pro' ? (
                        <Spinner size="xs" />
                      ) : (
                        <CreditCard className="w-3.5 h-3.5" />
                      )}
                      <span>Pagar Agora via Stripe (R$ 39/mês)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* AGÊNCIA & ESCALA */}
              <div
                className={`p-[1.5px] rounded-2xl bg-gradient-to-br from-emerald-400 via-cyan-400 to-purple-500 flex ${
                  chosenPlan === 'premium'
                    ? 'ring-2 ring-purple-400/55 shadow-[0_0_45px_rgba(139,92,246,0.35)]'
                    : ''
                }`}
              >
                <div className="w-full p-6 rounded-[15px] bg-gradient-to-b from-[#111324] via-[#0b101d] to-[#070a12] flex flex-col justify-between space-y-5">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/50 text-[11px] font-bold text-purple-200 flex items-center gap-1">
                        <Zap className="w-3 h-3 text-emerald-300" />
                        <span>Alta Escala</span>
                      </span>
                      <span className="font-mono text-lg font-extrabold text-white">
                        R$ 97/mês
                      </span>
                    </div>
                    <div>
                      <h2 className="text-lg font-bold text-transparent bg-clip-text bg-gradient-to-r from-emerald-300 via-cyan-200 to-purple-300">
                        Agência & Escala
                      </h2>
                      <p className="text-xs text-slate-300 mt-0.5">
                        {PLAN_CATALOG.premium.targetAudience}
                      </p>
                    </div>

                    <ul className="space-y-2 text-xs text-slate-200 pt-3 border-t border-purple-900/50">
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>
                          Até <strong>25 páginas publicadas</strong>
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>
                          Até <strong>50 blocos</strong> e <strong>50 itens</strong> por página
                        </span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Todos recursos Pro + Retenção Anual de Leads</span>
                      </li>
                      <li className="flex items-center gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                        <span>Backup JSON Multi-Projeto e Suporte VIP</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={updatingPlan !== null}
                      onClick={() => handleConfirmPlanAndContinue('premium')}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-purple-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 cursor-pointer transition-all"
                    >
                      {updatingPlan === 'premium' ? (
                        <Spinner size="xs" />
                      ) : (
                        <ArrowRight className="w-4 h-4" />
                      )}
                      <span>Escolher Agência e Criar Layout</span>
                    </button>
                    {currentPlan !== 'premium' && (
                      <button
                        type="button"
                        disabled={startingStripeCheckout !== null}
                        onClick={() => handleStripeCheckoutForPlan('premium')}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-purple-500/35 text-[11px] font-semibold text-purple-300 flex items-center justify-center gap-1.5 cursor-pointer"
                      >
                        {startingStripeCheckout === 'premium' ? (
                          <Spinner size="xs" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5" />
                        )}
                        <span>Pagar Agora via Stripe (R$ 97/mês)</span>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 2: 3D COVERFLOW LAYOUT PICKER (Each layout has its own bespoke design) */}
        {step === 'gallery' && (
          <div className="flex-1 flex flex-col items-center justify-between px-4 py-5 sm:py-7 max-w-2xl w-full mx-auto select-none">
            {/* Top Progress Line & Header */}
            <div className="w-full flex flex-col items-center text-center space-y-3">
              <div className="w-48 sm:w-64 h-1 rounded-full bg-slate-800/90 overflow-hidden">
                <motion.div
                  className="h-full rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,0.8)]"
                  initial={{ width: '25%' }}
                  animate={{
                    width: `${((activeSlideIndex + 1) / COVERFLOW_LAYOUTS.length) * 100}%`,
                  }}
                  transition={{ duration: 0.35, ease: EASING_STANDARD }}
                />
              </div>

              <div className="space-y-1.5 pt-1">
                <h1 className="text-2xl sm:text-3xl font-extrabold text-white tracking-tight">
                  Escolha seu layout
                </h1>
                <p className="text-xs sm:text-sm text-slate-400 max-w-xs sm:max-w-sm mx-auto leading-relaxed">
                  Deslize para os lados para navegar entre os estilos personalizados para cada nicho.
                </p>
              </div>
            </div>

            {/* 3D Coverflow Phone Carousel Stage */}
            <div
              className="relative w-full flex items-center justify-center my-3 sm:my-5"
              style={{
                height: '440px',
                perspective: '1200px',
              }}
            >
              {/* Left / Right Subtle Navigation Buttons for Desktop */}
              <button
                type="button"
                onClick={() => handleNavigateSlide(activeSlideIndex - 1)}
                aria-label="Layout anterior"
                className="hidden sm:flex absolute left-0 z-40 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 items-center justify-center transition-transform active:scale-95 shadow-lg cursor-pointer"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              <button
                type="button"
                onClick={() => handleNavigateSlide(activeSlideIndex + 1)}
                aria-label="Próximo layout"
                className="hidden sm:flex absolute right-0 z-40 w-10 h-10 rounded-full bg-slate-900/80 hover:bg-slate-800 border border-slate-700/80 text-slate-200 items-center justify-center transition-transform active:scale-95 shadow-lg cursor-pointer"
              >
                <ChevronRight className="w-5 h-5" />
              </button>

              {/* Glowing Curved Neon Horizon Arcs Under Phones */}
              <div className="pointer-events-none absolute -bottom-3 inset-x-0 flex flex-col items-center justify-center z-0">
                <div className="w-[340px] sm:w-[440px] h-14 rounded-[100%] border-b-[2.5px] border-emerald-400/80 shadow-[0_10px_32px_rgba(16,185,129,0.55)]" />
                <div className="w-[240px] sm:w-[310px] h-8 -mt-5 rounded-[100%] border-b-[2px] border-emerald-300/60 shadow-[0_6px_20px_rgba(52,211,153,0.45)]" />
              </div>

              {/* 3D Coverflow Cards */}
              <motion.div
                drag="x"
                dragConstraints={{ left: 0, right: 0 }}
                dragElastic={0.15}
                onDragEnd={(_, info) => {
                  if (info.offset.x < -40) {
                    handleNavigateSlide(activeSlideIndex + 1);
                  } else if (info.offset.x > 40) {
                    handleNavigateSlide(activeSlideIndex - 1);
                  }
                }}
                className="relative w-full h-full flex items-center justify-center cursor-grab active:cursor-grabbing"
                style={{ transformStyle: 'preserve-3d' }}
              >
                {COVERFLOW_LAYOUTS.map((card, index) => {
                  const total = COVERFLOW_LAYOUTS.length;
                  let offset = index - activeSlideIndex;
                  if (offset > total / 2) offset -= total;
                  if (offset < -total / 2) offset += total;

                  const isCenter = offset === 0;
                  const absOffset = Math.abs(offset);

                  if (absOffset > 2) return null;

                  const translateX =
                    offset === 0
                      ? 0
                      : offset === -1
                      ? -125
                      : offset === 1
                      ? 125
                      : offset < -1
                      ? -195
                      : 195;

                  const rotateY =
                    offset === 0
                      ? 0
                      : offset === -1
                      ? 32
                      : offset === 1
                      ? -32
                      : offset < -1
                      ? 42
                      : -42;

                  const scale =
                    offset === 0 ? 1 : absOffset === 1 ? 0.84 : 0.72;

                  const zIndex = 30 - absOffset * 10;
                  const opacity =
                    offset === 0 ? 1 : absOffset === 1 ? 0.88 : 0.45;

                  return (
                    <motion.div
                      key={card.templateId}
                      onClick={() => {
                        if (!isCenter) {
                          handleNavigateSlide(index);
                        }
                      }}
                      animate={{
                        x: translateX,
                        rotateY,
                        scale,
                        opacity,
                        zIndex,
                      }}
                      transition={{
                        type: 'spring',
                        stiffness: 260,
                        damping: 28,
                        mass: 0.9,
                      }}
                      style={{
                        background: card.phoneBgGradient,
                        borderColor: isCenter
                          ? card.phoneBorderColor
                          : 'rgba(255,255,255,0.18)',
                        boxShadow: isCenter
                          ? '0 24px 60px -12px rgba(0, 0, 0, 0.85), 0 0 28px rgba(16, 185, 129, 0.28)'
                          : '0 16px 35px -10px rgba(0, 0, 0, 0.7)',
                      }}
                      className={`absolute w-[248px] sm:w-[264px] h-[418px] rounded-[34px] border-[2.5px] p-4 flex flex-col justify-between overflow-hidden ${
                        isCenter ? 'cursor-default' : 'cursor-pointer'
                      }`}
                    >
                      {/* Phone Top Status Bar */}
                      <div className="flex items-center justify-between text-[11px] font-semibold text-white/90 px-1 shrink-0">
                        <span>9:41</span>
                        <div className="flex items-center gap-1">
                          <Signal className="w-3 h-3" />
                          <Wifi className="w-3 h-3" />
                          <Battery className="w-3.5 h-3.5" />
                        </div>
                      </div>

                      {/* BESPOKE CONTENT FOR EACH OF THE 6 LAYOUTS */}
                      <CoverflowCardBody card={card} />
                    </motion.div>
                  );
                })}
              </motion.div>
            </div>

            {/* Bottom Metadata, Category Pills, Pagination Dots & SELECIONAR Button */}
            <div className="w-full max-w-md mx-auto flex flex-col items-center text-center space-y-4 z-20 mt-1">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeMockupCard.templateId}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: EASING_STANDARD }}
                  className="flex flex-col items-center space-y-2.5"
                >
                  <div className="flex items-center justify-center gap-2">
                    <span className="px-3 py-1 rounded-full bg-slate-900/95 border border-slate-800 text-[11px] font-medium text-slate-300">
                      {activeMockupCard.pillCategory}
                    </span>
                    <span className="px-3 py-1 rounded-full bg-emerald-950/90 border border-emerald-500/40 text-[11px] font-semibold text-emerald-400">
                      {activeMockupCard.pillGoal}
                    </span>
                  </div>

                  <h2 className="text-xl sm:text-2xl font-extrabold text-white tracking-tight">
                    {activeMockupCard.layoutTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-400 max-w-xs sm:max-w-sm leading-relaxed">
                    {activeMockupCard.layoutDescription}
                  </p>
                </motion.div>
              </AnimatePresence>

              {/* Pagination Dots */}
              <div className="flex items-center justify-center gap-1.5 py-1">
                {COVERFLOW_LAYOUTS.map((item, idx) => {
                  const isActive = idx === activeSlideIndex;
                  return (
                    <button
                      key={item.templateId}
                      type="button"
                      onClick={() => handleNavigateSlide(idx)}
                      aria-label={`Ir para ${item.layoutTitle}`}
                      className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                        isActive
                          ? 'w-6 bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]'
                          : 'w-1.5 bg-slate-700 hover:bg-slate-500'
                      }`}
                    />
                  );
                })}
              </div>

              {/* Full-width Emerald Gradient SELECIONAR -> Button */}
              <motion.button
                type="button"
                whileTap={{ scale: 0.98 }}
                onClick={handleSelectActiveCoverflowLayout}
                disabled={selectingLayoutLoading}
                className="w-full py-4 px-6 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 hover:from-emerald-400 hover:to-teal-200 text-slate-950 font-extrabold text-sm tracking-wider uppercase shadow-[0_10px_30px_rgba(16,185,129,0.35)] flex items-center justify-center gap-2.5 transition-all cursor-pointer"
              >
                <span>SELECIONAR</span>
                <ArrowRight className="w-4 h-4 stroke-[2.5]" />
              </motion.button>
            </div>
          </div>
        )}

        {/* STEP 2: SMART FILL FORM + LIVE PREVIEW */}
        {step === 'smart-form' && (
          <div className="flex-1 max-w-7xl w-full mx-auto px-6 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Form Column */}
            <form
              onSubmit={handleProceedToPreviewReady}
              className="lg:col-span-7 space-y-6 bg-slate-900/90 border border-slate-800 rounded-2xl p-6 sm:p-8"
            >
              <div className="flex items-center justify-between gap-4 pb-4 border-b border-slate-800">
                <div>
                  <div
                    className="text-xs font-semibold"
                    style={{ color: selectedTemplate.defaultTheme.primaryColor }}
                  >
                    Layout selecionado: {selectedTemplate.name}
                  </div>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    Personalize os Dados do seu Layout
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    As cores, botões e estrutura personalizada do layout já estão aplicados ao vivo ao lado.
                  </p>
                </div>
                <InteractiveButton
                  type="button"
                  onClick={() => setStep('gallery')}
                  icon={<ArrowLeft className="w-3.5 h-3.5" />}
                  className="px-3 py-1.5 rounded-lg border border-slate-800 text-xs text-slate-300 hover:text-white flex items-center gap-1.5 shrink-0"
                >
                  <span>Trocar Layout</span>
                </InteractiveButton>
              </div>

              {formError && (
                <div className="p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2.5">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{formError}</span>
                </div>
              )}

              {/* Section 1: Identity */}
              <div className="space-y-4">
                <h3 className="text-sm font-semibold text-white">
                  01. Identidade Principal e Endereço Público
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Nome da Loja, Marca ou Profissional *
                    </label>
                    <input
                      type="text"
                      required
                      value={formInput.businessName}
                      onChange={(e) => {
                        const val = e.target.value;
                        setFormInput((prev) => ({
                          ...prev,
                          businessName: val,
                          slug: slugManuallyEdited ? prev.slug : formatSlugInput(val),
                        }));
                      }}
                      placeholder="Ex: Aura Sneaker Co."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Slug da URL Pública (/p/seu-nome)
                    </label>
                    <div
                      className={`flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
                        slugCheck.result && !slugCheck.result.available
                          ? slugCheck.result.reason === 'empty' ||
                            slugCheck.result.reason === 'too_short'
                            ? 'border-amber-500/60'
                            : 'border-rose-500/70'
                          : slugCheck.result?.available
                          ? 'border-emerald-500/60'
                          : 'border-slate-800'
                      }`}
                    >
                      <span className="px-3 text-xs text-slate-500 font-mono select-none">
                        /p/
                      </span>
                      <input
                        type="text"
                        value={formInput.slug}
                        placeholder="seu-link-aqui"
                        onChange={(e) => {
                          setSlugManuallyEdited(true);
                          setFormInput((prev) => ({
                            ...prev,
                            slug: formatSlugInput(e.target.value),
                          }));
                        }}
                        className="w-full pr-3.5 py-2.5 bg-transparent text-sm text-white font-mono focus:outline-none"
                      />
                    </div>
                    <SlugStatusFeedback checking={slugCheck.checking} result={slugCheck.result} />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Subtítulo Destacado (abaixo do nome)
                    </label>
                    <input
                      type="text"
                      value={formInput.addressOrHours}
                      onChange={(e) =>
                        setFormInput((prev) => ({
                          ...prev,
                          addressOrHours: e.target.value,
                        }))
                      }
                      placeholder="Ex: Loja Oficial Certificada"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Logotipo ou Ícone da Marca
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        value={formInput.avatarUrl}
                        onChange={(e) =>
                          setFormInput((prev) => ({
                            ...prev,
                            avatarUrl: e.target.value,
                          }))
                        }
                        placeholder="URL da foto ou envie do dispositivo"
                        className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none"
                      />
                      <label className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white cursor-pointer flex items-center gap-1.5 shrink-0">
                        {uploadingField === 'avatar' ? (
                          <Spinner size="xs" />
                        ) : (
                          <Upload className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {uploadingField === 'avatar' ? 'Enviando...' : 'Upload'}
                        </span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) => handleFileUpload(e, 'avatar')}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    Descrição Curta ou Biografia
                  </label>
                  <textarea
                    rows={2}
                    value={formInput.bio}
                    onChange={(e) =>
                      setFormInput((prev) => ({ ...prev, bio: e.target.value }))
                    }
                    placeholder="Descreva em 1 ou 2 frases o que você oferece e seu diferencial..."
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500 resize-none"
                  />
                </div>
              </div>

              {/* Section 2: Contact & Social Channels */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <h3 className="text-sm font-semibold text-white">
                  02. WhatsApp, Redes Sociais e Botão de Ação
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      WhatsApp de Atendimento (com DDD)
                    </label>
                    <input
                      type="tel"
                      value={formInput.whatsapp}
                      onChange={(e) =>
                        setFormInput((prev) => ({
                          ...prev,
                          whatsapp: e.target.value,
                        }))
                      }
                      placeholder="Ex: (11) 99999-9999"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Usuário do Instagram
                    </label>
                    <input
                      type="text"
                      value={formInput.instagram}
                      onChange={(e) =>
                        setFormInput((prev) => ({
                          ...prev,
                          instagram: e.target.value,
                        }))
                      }
                      placeholder="Ex: @suaempresa"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Texto do Botão Principal (Destaque)
                    </label>
                    <input
                      type="text"
                      value={formInput.primaryCtaTitle}
                      onChange={(e) =>
                        setFormInput((prev) => ({
                          ...prev,
                          primaryCtaTitle: e.target.value,
                        }))
                      }
                      placeholder={
                        selectedTemplate.recommendedFields.primaryCtaPlaceholder
                      }
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Link do TikTok ou Site Oficial
                    </label>
                    <input
                      type="text"
                      value={formInput.website}
                      onChange={(e) =>
                        setFormInput((prev) => ({
                          ...prev,
                          website: e.target.value,
                        }))
                      }
                      placeholder="Ex: https://tiktok.com/@suaempresa"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-sm text-white focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>
              </div>

              {/* Section 3: Adaptive Products / Services Catalog + 1/2/3 Columns Selector */}
              <div className="space-y-4 pt-4 border-t border-slate-800">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-semibold text-white">
                      03. {selectedTemplate.recommendedFields.productsLabel}
                    </h3>
                    <p className="text-xs text-slate-400">
                      Escolha quantos produtos exibir por linha (1, 2 ou 3) e personalize seus itens
                    </p>
                  </div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[11px] font-mono text-emerald-400 px-2 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30">
                      {formInput.products.length}/{planLimits.maxProductsPerBlock} itens ({planLimits.name.split(' ')[0]})
                    </span>
                    <InteractiveButton
                      type="button"
                      autoSpinnerMs={150}
                      onClick={handleAddProductRow}
                      icon={<Plus className="w-3.5 h-3.5" />}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-1.5 shrink-0 self-start sm:self-auto"
                    >
                      <span>Adicionar Item</span>
                    </InteractiveButton>
                  </div>
                </div>

                {/* 1, 2, or 3 Products Per Row Live Selector (Respecting Plan Limit) */}
                <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs text-slate-300 font-medium">
                    <LayoutGrid className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span>Modo de Visualização da Vitrine / Catálogo:</span>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-900 rounded-xl border border-slate-800">
                    {([1, 2, 3] as const).map((col) => {
                      const isLocked = col > planLimits.maxProductColumns;
                      const active = (formInput.productColumns || 1) === col && !isLocked;
                      return (
                        <button
                          key={col}
                          type="button"
                          onClick={() => {
                            if (isLocked) {
                              setFormError(
                                `A exibição de 3 produtos por linha é exclusiva dos planos Profissional e Agência. Clique em "Plano: Essencial" no topo se quiser alterar.`
                              );
                              return;
                            }
                            setFormInput((prev) => ({
                              ...prev,
                              productColumns: col,
                            }));
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center justify-center gap-1 ${
                            isLocked
                              ? 'bg-slate-950/80 text-slate-500 border border-slate-800/80'
                              : active
                              ? 'bg-emerald-500 text-slate-950 shadow-sm'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {isLocked && <Lock className="w-3 h-3 text-amber-400" />}
                          <span>{col} por linha</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="space-y-3">
                  {formInput.products.map((prod, idx) => (
                    <div
                      key={idx}
                      className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono text-emerald-400">
                          Card #{idx + 1}
                        </span>
                        {formInput.products.length > 1 && (
                          <InteractiveButton
                            type="button"
                            autoSpinnerMs={120}
                            onClick={() => handleRemoveProductRow(idx)}
                            icon={<Trash2 className="w-3 h-3" />}
                            className="text-xs text-rose-400 hover:underline flex items-center gap-1"
                          >
                            <span>Remover</span>
                          </InteractiveButton>
                        )}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div className="sm:col-span-2">
                          <input
                            type="text"
                            value={prod.name}
                            onChange={(e) =>
                              handleUpdateProductRow(idx, {
                                name: e.target.value,
                              })
                            }
                            placeholder="Nome do produto, prato ou serviço"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            value={prod.price}
                            onChange={(e) =>
                              handleUpdateProductRow(idx, {
                                price: e.target.value,
                              })
                            }
                            placeholder="Preço (Ex: R$ 899,90)"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white font-mono focus:outline-none"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                        <div>
                          <input
                            type="text"
                            value={prod.promoBadge}
                            onChange={(e) =>
                              handleUpdateProductRow(idx, {
                                promoBadge: e.target.value,
                              })
                            }
                            placeholder="Selo (Ex: Mais Vendido 🔥)"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-emerald-300 font-semibold focus:outline-none"
                          />
                        </div>
                        <div>
                          <input
                            type="text"
                            value={prod.description}
                            onChange={(e) =>
                              handleUpdateProductRow(idx, {
                                description: e.target.value,
                              })
                            }
                            placeholder="Descrição curta do item"
                            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-xs text-white focus:outline-none"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <label className="w-full py-2 px-3 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs text-slate-300 cursor-pointer flex items-center justify-center gap-1.5">
                            {uploadingField === `prod_${idx}` ? (
                              <Spinner size="xs" />
                            ) : (
                              <Upload className="w-3.5 h-3.5" />
                            )}
                            <span className="truncate">
                              {uploadingField === `prod_${idx}`
                                ? 'Enviando...'
                                : prod.image
                                ? 'Trocar Foto'
                                : 'Foto do Item'}
                            </span>
                            <input
                              type="file"
                              accept="image/*"
                              onChange={(e) => handleFileUpload(e, idx)}
                              className="hidden"
                            />
                          </label>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pt-4 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-end gap-3">
                <button
                  type="submit"
                  disabled={generatingPreview}
                  className="w-full sm:w-auto px-7 py-3.5 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-300 hover:from-emerald-400 hover:to-teal-200 text-slate-950 font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-lg cursor-pointer"
                >
                  {generatingPreview ? (
                    <Spinner size="sm" />
                  ) : (
                    <Sparkles className="w-4 h-4" />
                  )}
                  <span>
                    {generatingPreview
                      ? 'Montando Página...'
                      : 'Gerar Minha Página Profissional'}
                  </span>
                </button>
              </div>
            </form>

            {/* Live Preview Column inside Smartphone Mockup Frame */}
            <div className="lg:col-span-5 lg:sticky lg:top-20 space-y-3">
              <div className="flex items-center justify-between px-2">
                <span className="text-xs font-semibold text-slate-400">
                  Pré-visualização Fiel ao Layout ({formInput.productColumns || 1} prod/linha)
                </span>
                <span
                  className="text-xs font-mono font-semibold"
                  style={{ color: selectedTemplate.defaultTheme.primaryColor }}
                >
                  /p/{formInput.slug || 'seu-link'}
                </span>
              </div>

              <div
                style={{
                  borderColor: selectedTemplate.defaultTheme.primaryColor,
                  background: `linear-gradient(180deg, ${selectedTemplate.defaultTheme.gradientFrom}, ${selectedTemplate.defaultTheme.gradientTo})`,
                  boxShadow: `0 24px 60px -12px rgba(0,0,0,0.85), 0 0 28px ${selectedTemplate.defaultTheme.primaryColor}33`,
                }}
                className="rounded-[38px] border-[2.5px] overflow-hidden max-h-[740px] flex flex-col"
              >
                {/* Phone Status Bar */}
                <div className="flex items-center justify-between text-[11px] font-semibold text-white/90 px-6 pt-3 pb-1 shrink-0">
                  <span>9:41</span>
                  <div className="flex items-center gap-1.5">
                    <Signal className="w-3 h-3" />
                    <Wifi className="w-3 h-3" />
                    <Battery className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto">
                  <PageRenderer page={liveGeneratedPage} />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* STEP 4: ESSENTIAL DETAILS AFTER PAGE CREATION + INSTANT FINISH */}
        {step === 'preview-ready' && (
          <div className="flex-1 max-w-6xl w-full mx-auto px-6 py-8 space-y-6">
            <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-emerald-400 text-xs font-semibold">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Página Criada · Plano {planLimits.name}
                  </span>
                </div>
                <h2 className="text-2xl font-bold text-white">
                  Configure os Detalhes Essenciais de “{liveGeneratedPage.title}”
                </h2>
                <p className="text-xs sm:text-sm text-slate-400">
                  Revise o endereço público, WhatsApp de atendimento e status antes de concluir ou abrir no Editor Visual.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3 shrink-0 w-full md:w-auto">
                <InteractiveButton
                  type="button"
                  onClick={() => setStep('smart-form')}
                  disabled={savingMode !== 'none'}
                  className="px-4 py-2.5 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Voltar aos Dados
                </InteractiveButton>

                <button
                  type="button"
                  onClick={() => handleFinalizeCreation(true)}
                  disabled={savingMode !== 'none'}
                  className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer"
                >
                  {savingMode === 'editor' && <Spinner size="xs" />}
                  <span>
                    {savingMode === 'editor'
                      ? 'Abrindo Editor...'
                      : 'Salvar e Abrir Editor Visual'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinalizeCreation(false)}
                  disabled={savingMode !== 'none'}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-xs font-extrabold text-slate-950 flex items-center gap-2 shadow-md cursor-pointer"
                >
                  {savingMode === 'dashboard' ? (
                    <Spinner size="xs" />
                  ) : (
                    <Check className="w-4 h-4 stroke-[2.5]" />
                  )}
                  <span>
                    {savingMode === 'dashboard'
                      ? 'Salvando na Nuvem...'
                      : 'Concluir e Ir ao Painel'}
                  </span>
                </button>
              </div>
            </div>

            {/* Post-Creation Essential Details Configuration Panel */}
            <div className="p-5 sm:p-6 rounded-2xl bg-[#0b1512] border border-emerald-900/60 grid grid-cols-1 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Status Inicial da Página
                </label>
                <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-slate-950 border border-slate-800">
                  <button
                    type="button"
                    onClick={() => setInitialStatus('published')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      initialStatus === 'published'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe className="w-3.5 h-3.5" />
                    <span>Publicar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setInitialStatus('draft')}
                    className={`py-2 px-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer ${
                      initialStatus === 'draft'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>Rascunho</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Link Público Final (/p/slug)
                </label>
                <div
                  className={`flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
                    slugCheck.result && !slugCheck.result.available
                      ? slugCheck.result.reason === 'empty' ||
                        slugCheck.result.reason === 'too_short'
                        ? 'border-amber-500/60'
                        : 'border-rose-500/70'
                      : slugCheck.result?.available
                      ? 'border-emerald-500/60'
                      : 'border-slate-800'
                  }`}
                >
                  <span className="px-2.5 text-xs text-slate-500 font-mono select-none">/p/</span>
                  <input
                    type="text"
                    value={formInput.slug}
                    placeholder="seu-link-aqui"
                    onChange={(e) => {
                      setSlugManuallyEdited(true);
                      setFormInput((prev) => ({
                        ...prev,
                        slug: formatSlugInput(e.target.value),
                      }));
                    }}
                    className="w-full pr-3 py-2 bg-transparent text-xs text-white font-mono focus:outline-none"
                  />
                </div>
                <SlugStatusFeedback checking={slugCheck.checking} result={slugCheck.result} />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  WhatsApp para Pedidos
                </label>
                <input
                  type="tel"
                  value={formInput.whatsapp}
                  onChange={(e) =>
                    setFormInput((prev) => ({ ...prev, whatsapp: e.target.value }))
                  }
                  placeholder="(11) 99999-9999"
                  className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="flex items-center justify-between text-xs font-semibold text-slate-300 mb-1.5">
                  <span>Título SEO (Google)</span>
                  {!planLimits.customSeo && (
                    <span className="px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 text-[10px] font-bold">
                      PRO
                    </span>
                  )}
                </label>
                {planLimits.customSeo ? (
                  <input
                    type="text"
                    value={customMetaTitle}
                    onChange={(e) => setCustomMetaTitle(e.target.value)}
                    placeholder="Título exibido no Google"
                    className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white focus:outline-none focus:border-emerald-500"
                  />
                ) : (
                  <div className="px-3 py-2 rounded-xl bg-slate-950/60 border border-slate-800 text-[11px] text-slate-500 flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">SEO automático no plano Essencial</span>
                  </div>
                )}
              </div>
            </div>

            {formError && (
              <div className="p-4 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            {/* Device Switcher */}
            <div className="flex items-center justify-center gap-2">
              <InteractiveButton
                type="button"
                autoSpinnerMs={120}
                onClick={() => setPreviewDevice('mobile')}
                icon={<Smartphone className="w-3.5 h-3.5" />}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  previewDevice === 'mobile'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                <span>Smartphone</span>
              </InteractiveButton>
              <InteractiveButton
                type="button"
                autoSpinnerMs={120}
                onClick={() => setPreviewDevice('desktop')}
                icon={<Monitor className="w-3.5 h-3.5" />}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                  previewDevice === 'desktop'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-slate-900 text-slate-400 border border-slate-800'
                }`}
              >
                <span>Desktop</span>
              </InteractiveButton>
            </div>

            <div
              style={{
                borderColor: selectedTemplate.defaultTheme.primaryColor,
                boxShadow: `0 24px 60px -12px rgba(0,0,0,0.85), 0 0 28px ${selectedTemplate.defaultTheme.primaryColor}33`,
              }}
              className={`mx-auto transition-all duration-200 rounded-[36px] border-[2.5px] overflow-hidden ${
                previewDevice === 'mobile' ? 'max-w-[412px]' : 'max-w-4xl'
              }`}
            >
              <PageRenderer page={liveGeneratedPage} />
            </div>
          </div>
        )}
      </ScreenTransition>

      {/* Template Live Preview Modal */}
      <ModalTransition
        isOpen={Boolean(previewModalTemplate && modalPreviewPage)}
        onClose={() => setPreviewModalTemplate(null)}
      >
        {previewModalTemplate && modalPreviewPage && (
          <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-white">
                  Pré-visualização Completa: {previewModalTemplate.name}
                </h3>
                <p className="text-xs text-slate-400">
                  {previewModalTemplate.tagline}
                </p>
              </div>
              <div className="flex items-center gap-2.5">
                <InteractiveButton
                  type="button"
                  autoSpinnerMs={100}
                  onClick={() => setPreviewModalTemplate(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-700 text-xs text-slate-300 hover:text-white"
                >
                  Fechar
                </InteractiveButton>
                <InteractiveButton
                  type="button"
                  onClick={() => handleSelectTemplate(previewModalTemplate)}
                  loadingText="Selecionando..."
                  className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white"
                >
                  Usar Este Layout
                </InteractiveButton>
              </div>
            </div>
            <div className="flex-1 overflow-y-auto bg-slate-950 p-4 sm:p-8">
              <div
                style={{
                  borderColor: previewModalTemplate.defaultTheme.primaryColor,
                }}
                className="max-w-md mx-auto rounded-[36px] overflow-hidden border-[2.5px] shadow-2xl"
              >
                <PageRenderer page={modalPreviewPage} />
              </div>
            </div>
          </div>
        )}
      </ModalTransition>
    </div>
  );
};

// Bespoke layout renderer inside each Coverflow Phone Card
const CoverflowCardBody: React.FC<{ card: CoverflowMockupCard }> = ({ card }) => {
  if (card.layoutVariant === 'creator-bio') {
    return (
      <div className="flex-1 flex flex-col justify-between pt-2">
        <div className="flex flex-col items-center text-center">
          <div className="relative">
            <div
              style={{ background: card.iconBg }}
              className="w-16 h-16 rounded-full p-1 shadow-xl border-2 border-teal-300/60 overflow-hidden"
            >
              <img
                src={card.iconImage}
                alt={card.brandName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-full"
              />
            </div>
            <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[8px] font-extrabold uppercase shadow">
              LIVE
            </span>
          </div>
          <div className="flex items-center gap-1.5 mt-2.5">
            <h3 className="text-base font-extrabold text-white tracking-tight">
              {card.brandName}
            </h3>
            <span className="w-4 h-4 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[9px] font-bold">
              ✓
            </span>
          </div>
          <span
            style={{ color: card.subtitleColor }}
            className="text-[10px] font-semibold"
          >
            {card.subtitle}
          </span>
        </div>

        {/* Stacked Pill Links */}
        <div className="space-y-2 my-2">
          {card.quickLinks.map((lnk, idx) => (
            <div
              key={idx}
              style={{
                backgroundColor:
                  idx === 0 ? card.subtitleColor : 'rgba(0,0,0,0.35)',
                color: idx === 0 ? '#042f2e' : '#ffffff',
              }}
              className="w-full px-3.5 py-2.5 rounded-full border border-white/15 flex items-center justify-between text-[10px] font-bold shadow-md"
            >
              <span className="truncate">{lnk.title}</span>
              <span className="text-[9px] opacity-80 flex items-center gap-1 shrink-0">
                {lnk.badge}
                <ArrowUpRight className="w-3 h-3" />
              </span>
            </div>
          ))}
        </div>

        {/* Creator Spotlight */}
        <div className="p-2 rounded-2xl bg-black/40 border border-white/15 flex items-center gap-2.5">
          <img
            src={card.bannerImage}
            alt={card.brandName}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-xl object-cover shrink-0"
          />
          <div className="min-w-0 flex-1 text-left">
            <div className="text-[10px] font-bold text-white truncate">
              {card.defaultProducts[0]?.name}
            </div>
            <div
              style={{ color: card.subtitleColor }}
              className="text-[10px] font-extrabold font-mono mt-0.5"
            >
              {card.defaultProducts[0]?.price} · {card.bannerBadge}
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (card.layoutVariant === 'gourmet-menu') {
    return (
      <div className="flex-1 flex flex-col justify-between pt-1.5">
        <div>
          <div className="relative h-20 w-full rounded-2xl overflow-hidden border border-white/15">
            <img
              src={card.bannerImage}
              alt={card.brandName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
            <span className="absolute top-2 right-2 px-2 py-0.5 rounded-full bg-emerald-400 text-slate-950 text-[8px] font-extrabold shadow">
              Delivery 25 min
            </span>
          </div>
          <div className="flex items-center gap-2.5 -mt-4 px-2 relative z-10">
            <div className="w-12 h-12 rounded-2xl p-1 bg-amber-950 border border-white/30 shadow-xl overflow-hidden shrink-0">
              <img
                src={card.iconImage}
                alt={card.brandName}
                referrerPolicy="no-referrer"
                className="w-full h-full object-cover rounded-xl"
              />
            </div>
            <div className="min-w-0 text-left pt-3">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {card.brandName}
                </h3>
                <span className="w-3.5 h-3.5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[8px] font-bold">
                  ✓
                </span>
              </div>
              <span
                style={{ color: card.subtitleColor }}
                className="text-[10px] font-semibold block truncate"
              >
                {card.subtitle}
              </span>
            </div>
          </div>
        </div>

        {/* 2-Column Gourmet Menu Grid */}
        <div className="grid grid-cols-2 gap-2 my-2">
          {card.defaultProducts.slice(0, 2).map((item, idx) => (
            <div
              key={idx}
              className="rounded-2xl bg-black/40 border border-white/15 overflow-hidden flex flex-col shadow-md"
            >
              <div className="h-16 w-full overflow-hidden relative">
                <img
                  src={item.image || card.bannerImage}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-1 left-1 px-1.5 py-0.2 rounded-full bg-black/80 text-[7px] font-bold text-white">
                  {item.promoBadge}
                </span>
              </div>
              <div className="p-2 text-left">
                <div className="text-[9px] font-bold text-white truncate">
                  {item.name}
                </div>
                <div className="flex items-center justify-between mt-1">
                  <span
                    style={{ color: card.subtitleColor }}
                    className="text-[9px] font-extrabold font-mono"
                  >
                    {item.price}
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-emerald-500 text-slate-950 text-[8px] font-extrabold">
                    + Pedir
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div
          style={{ backgroundColor: card.subtitleColor }}
          className="w-full py-2.5 px-3 rounded-xl text-slate-950 font-extrabold text-[10px] flex items-center justify-center gap-1.5 shadow-md"
        >
          <MessageCircle className="w-3.5 h-3.5" />
          <span className="truncate">{card.primaryCtaLabel}</span>
        </div>
      </div>
    );
  }

  if (card.layoutVariant === 'store-grid') {
    return (
      <div className="flex-1 flex flex-col justify-between pt-1.5">
        <div className="space-y-2">
          <div className="flex items-center gap-2.5 p-2 rounded-2xl bg-black/35 border border-white/15">
            <img
              src={card.iconImage}
              alt={card.brandName}
              referrerPolicy="no-referrer"
              className="w-11 h-11 rounded-xl object-cover shrink-0 border border-white/20"
            />
            <div className="min-w-0 text-left">
              <div className="flex items-center gap-1">
                <h3 className="text-sm font-extrabold text-white truncate">
                  {card.brandName}
                </h3>
                <span className="w-3.5 h-3.5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[8px] font-bold">
                  ✓
                </span>
              </div>
              <span
                style={{ color: card.subtitleColor }}
                className="text-[10px] font-semibold block truncate"
              >
                {card.subtitle}
              </span>
            </div>
          </div>

          <div className="px-2.5 py-1 rounded-lg bg-white/10 border border-white/10 text-[9px] font-bold text-rose-200 text-center">
            {card.statusTag}
          </div>
        </div>

        {/* 3-Columns Per Row Vitrine Showcase */}
        <div className="space-y-1.5 my-1">
          <div className="flex items-center justify-between text-[9px] text-white/80 px-0.5">
            <span className="font-bold">Vitrine (3 por linha)</span>
            <span className="font-mono text-rose-200">1 · 2 · 3 col</span>
          </div>
          <div className="grid grid-cols-3 gap-1.5">
            {card.defaultProducts.slice(0, 3).map((prod, idx) => (
              <div
                key={idx}
                className="rounded-xl bg-black/45 border border-white/15 overflow-hidden flex flex-col shadow"
              >
                <div className="h-15 w-full bg-white overflow-hidden">
                  <img
                    src={prod.image || card.bannerImage}
                    alt={prod.name}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div className="p-1.5 text-left">
                  <div className="text-[8px] font-bold text-white truncate">
                    {prod.name}
                  </div>
                  <div
                    style={{ color: card.subtitleColor }}
                    className="text-[8px] font-extrabold font-mono mt-0.5"
                  >
                    {prod.price}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div
          style={{ backgroundColor: card.subtitleColor }}
          className="w-full py-2.5 px-3 rounded-xl text-slate-950 font-extrabold text-[10px] flex items-center justify-center gap-1.5 shadow-md"
        >
          <ShoppingBag className="w-3.5 h-3.5" />
          <span className="truncate">{card.primaryCtaLabel}</span>
        </div>
      </div>
    );
  }

  if (card.layoutVariant === 'service-landing') {
    return (
      <div className="flex-1 flex flex-col justify-between pt-1.5">
        <div className="flex items-center gap-2.5 p-2.5 rounded-2xl bg-black/35 border border-white/15">
          <img
            src={card.iconImage}
            alt={card.brandName}
            referrerPolicy="no-referrer"
            className="w-12 h-12 rounded-2xl object-cover shrink-0 border border-blue-400/40"
          />
          <div className="min-w-0 text-left">
            <div className="flex items-center gap-1">
              <h3 className="text-sm font-extrabold text-white truncate">
                {card.brandName}
              </h3>
              <span className="w-3.5 h-3.5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[8px] font-bold">
                ✓
              </span>
            </div>
            <span
              style={{ color: card.subtitleColor }}
              className="text-[10px] font-semibold block truncate"
            >
              {card.subtitle}
            </span>
          </div>
        </div>

        {/* Checklist of Authority Benefits */}
        <div className="p-3 rounded-2xl bg-black/40 border border-blue-400/30 space-y-1.5 text-left">
          <div className="text-[9px] font-bold text-blue-200 uppercase tracking-wider">
            Por que nossa consultoria?
          </div>
          {(card.checklistHighlights || []).map((item, idx) => (
            <div
              key={idx}
              className="flex items-center gap-1.5 text-[10px] text-white/90"
            >
              <CheckCircle2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
              <span className="truncate">{item}</span>
            </div>
          ))}
        </div>

        {/* Double Action Buttons + Status */}
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <div
              style={{ backgroundColor: card.subtitleColor }}
              className="py-2 px-2 rounded-xl text-slate-950 font-extrabold text-[10px] flex items-center justify-center gap-1 shadow"
            >
              <Calendar className="w-3 h-3 shrink-0" />
              <span className="truncate">Agendar</span>
            </div>
            <div className="py-2 px-2 rounded-xl bg-black/45 border border-white/20 text-white font-bold text-[10px] flex items-center justify-center gap-1">
              <MessageCircle className="w-3 h-3 text-emerald-400 shrink-0" />
              <span className="truncate">WhatsApp</span>
            </div>
          </div>

          <div className="px-2.5 py-1.5 rounded-xl bg-black/40 border border-white/10 text-[9px] text-blue-200 font-semibold text-center">
            {card.statusTag}
          </div>
        </div>
      </div>
    );
  }

  if (card.layoutVariant === 'visual-portfolio') {
    return (
      <div className="flex-1 flex flex-col justify-between pt-1.5">
        <div className="flex items-center justify-between gap-2 px-1">
          <div className="text-left min-w-0">
            <div className="flex items-center gap-1">
              <h3 className="text-base font-extrabold text-white truncate">
                {card.brandName}
              </h3>
              <span className="w-3.5 h-3.5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[8px] font-bold">
                ✓
              </span>
            </div>
            <span
              style={{ color: card.subtitleColor }}
              className="text-[10px] font-semibold block truncate"
            >
              {card.subtitle}
            </span>
          </div>
          <img
            src={card.iconImage}
            alt={card.brandName}
            referrerPolicy="no-referrer"
            className="w-11 h-11 rounded-lg object-cover border border-purple-300/40 shrink-0 shadow-md"
          />
        </div>

        {/* 2-Column Architectural Visual Gallery */}
        <div className="grid grid-cols-2 gap-2 my-1.5">
          {(card.galleryImages || []).slice(0, 2).map((img, i) => (
            <div
              key={i}
              className="p-1.5 rounded-2xl bg-black/45 border border-white/15 space-y-1.5 shadow-md"
            >
              <div className="h-24 w-full rounded-xl overflow-hidden">
                <img
                  src={img.url}
                  alt={img.caption}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="text-[8px] font-medium text-purple-200 truncate text-left px-0.5">
                {img.caption}
              </div>
            </div>
          ))}
        </div>

        <div
          style={{ backgroundColor: card.subtitleColor }}
          className="w-full py-2.5 px-3 rounded-xl text-slate-950 font-extrabold text-[10px] flex items-center justify-center gap-1.5 shadow-md"
        >
          <ArrowUpRight className="w-3.5 h-3.5" />
          <span className="truncate">{card.primaryCtaLabel}</span>
        </div>
      </div>
    );
  }

  // Default: 'catalog-pro' (Aura Sneaker Co.)
  return (
    <>
      <div className="flex flex-col items-center text-center mt-1 px-1">
        <div
          style={{ background: card.iconBg }}
          className="w-20 h-20 rounded-[22px] p-1.5 shadow-xl border border-white/15 overflow-hidden flex items-center justify-center"
        >
          <img
            src={card.iconImage}
            alt={card.brandName}
            referrerPolicy="no-referrer"
            className="w-full h-full object-cover rounded-[16px]"
          />
        </div>

        <div className="flex items-center justify-center gap-1.5 mt-3">
          <h3 className="text-base sm:text-[17px] font-extrabold text-white tracking-tight leading-tight">
            {card.brandName}
          </h3>
          <span className="w-4 h-4 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[9px] font-bold shrink-0">
            ✓
          </span>
        </div>

        <span
          style={{ color: card.subtitleColor }}
          className="text-[11px] font-semibold mt-0.5"
        >
          {card.subtitle}
        </span>

        <p className="text-[11px] text-white/85 leading-relaxed mt-2 line-clamp-3">
          {card.bio}
        </p>
      </div>

      <div className="flex items-center justify-center gap-3.5 my-2">
        <div className="w-10 h-10 rounded-full border border-white/15 bg-black/20 flex items-center justify-center text-emerald-400 shadow-inner">
          <MessageCircle className="w-4 h-4" />
        </div>
        <div className="w-10 h-10 rounded-full border border-white/15 bg-black/20 flex items-center justify-center text-pink-400 shadow-inner">
          <Instagram className="w-4 h-4" />
        </div>
        <div className="w-10 h-10 rounded-full border border-white/15 bg-black/20 flex items-center justify-center text-white shadow-inner">
          <Music2 className="w-4 h-4" />
        </div>
      </div>

      <div
        className={`relative h-24 w-full rounded-2xl overflow-hidden border border-white/10 ${
          card.bannerLightBg ? 'bg-white' : 'bg-black/40'
        }`}
      >
        <img
          src={card.bannerImage}
          alt={card.bannerBadge}
          referrerPolicy="no-referrer"
          className="w-full h-full object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-black/50 via-transparent to-black/20" />
        <div className="absolute top-2 left-2 px-2.5 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/10 text-[10px] font-bold text-white flex items-center gap-1 shadow-md">
          <span>{card.bannerBadge}</span>
        </div>
        <div className="absolute bottom-1.5 inset-x-0 flex justify-center">
          <div className="w-20 h-1 rounded-full bg-white/40" />
        </div>
      </div>
    </>
  );
};
