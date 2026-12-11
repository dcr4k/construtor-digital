import React, { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Sparkles,
  Eye,
  Check,
  ArrowRight,
  ArrowLeft,
  Plus,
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
  Palette,
  User,
  Link2,
  Share2,
  Mail,
  Image as ImageIcon,
  Type,
  Minus,
  HelpCircle,
  GripVertical,
  Layers,
  EyeOff,
  Trash2,
  ChevronUp,
  ChevronDown,
  MapPin,
} from 'lucide-react';
import {
  TemplateDefinition,
  PageDocument,
  PageBlock,
  BlockType,
  PageTheme,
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
  createDefaultBlock,
} from '../data/templates';
import { startStripeCheckoutFlow } from '../services/stripeService';
import { StripeCheckoutReadyModal } from './StripeSetupModal';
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
import { QuickPageCreativeBar } from './QuickPageCreativeBar';
import {
  Spinner,
  ScreenTransition,
  ModalTransition,
  InteractiveButton,
  BrandLogo,
  LogoAxisSpinner,
  EASING_STANDARD,
} from './ui/MotionPrimitives';
import {
  NEW_BLOCK_DND_MIME,
  TEXT_NEW_PREFIX,
  beginNewBlockDrag,
  endBlockDrag,
  startTouchPaletteDrag,
  startPointerListReorder,
  wasJustDragging,
} from '../utils/blockDnd';
import {
  HexColorControl,
  StandardPaletteSelector,
} from './ui/HexColorControl';

const PALETTE_BLOCKS: {
  type: BlockType;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    type: 'profile',
    label: 'Perfil e Marca',
    description: 'Logo, capa, nome, bio e status',
    icon: <User className="w-4 h-4" />,
  },
  {
    type: 'links',
    label: 'Links e Botões',
    description: 'Botões de WhatsApp, site ou ação',
    icon: <Link2 className="w-4 h-4" />,
  },
  {
    type: 'social',
    label: 'Redes Sociais',
    description: 'Dock ou pílulas com seus canais',
    icon: <Share2 className="w-4 h-4" />,
  },
  {
    type: 'products',
    label: 'Produtos / Vitrine',
    description: 'Grade 1x, 2x ou 3x com preço',
    icon: <ShoppingBag className="w-4 h-4" />,
  },
  {
    type: 'contact',
    label: 'Contato / Leads',
    description: 'Formulário, WhatsApp ou e-mail',
    icon: <Mail className="w-4 h-4" />,
  },
  {
    type: 'media',
    label: 'Imagens e Vídeos',
    description: 'Fotos, galeria dupla ou YouTube',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    type: 'text',
    label: 'Textos e Listas',
    description: 'Títulos, avisos ou checklists',
    icon: <Type className="w-4 h-4" />,
  },
  {
    type: 'divider',
    label: 'Divisores',
    description: 'Linhas, gradientes e espaçamento',
    icon: <Minus className="w-4 h-4" />,
  },
  {
    type: 'faq',
    label: 'Perguntas (FAQ)',
    description: 'Dúvidas frequentes e suporte',
    icon: <HelpCircle className="w-4 h-4" />,
  },
  {
    type: 'map',
    label: 'Localização (Maps)',
    description: 'Mapa padronizado do Google Maps com rota',
    icon: <MapPin className="w-4 h-4" />,
  },
];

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
  const [step, setStep] = useState<'plan-select' | 'gallery' | 'visual-builder'>(
    'plan-select'
  );
  const [chosenPlan, setChosenPlan] = useState<SubscriptionPlan>(currentPlan);
  const [updatingPlan, setUpdatingPlan] = useState<SubscriptionPlan | null>(null);
  const [startingStripeCheckout, setStartingStripeCheckout] = useState<'pro' | 'premium' | null>(
    null
  );
  const [readyCheckoutData, setReadyCheckoutData] = useState<{
    url: string;
    plan: 'pro' | 'premium';
  } | null>(null);
  const [planError, setPlanError] = useState('');

  const planLimits = PLAN_CATALOG[chosenPlan];

  // Start at index 2 ("Aura Sneaker Co." / "Negócio / Catálogo")
  const [activeSlideIndex, setActiveSlideIndex] = useState<number>(2);
  const [selectingLayoutLoading, setSelectingLayoutLoading] = useState<boolean>(false);
  const [loadingProgress, setLoadingProgress] = useState<number>(10);

  const [selectedTemplate, setSelectedTemplate] = useState<TemplateDefinition>(
    getTemplateById('catalogo-digital')
  );
  const [previewModalTemplate, setPreviewModalTemplate] =
    useState<TemplateDefinition | null>(null);
  const [previewDevice, setPreviewDevice] = useState<'mobile' | 'desktop'>('mobile');

  const createInitialDraftPage = (
    tplId: string,
    limits = planLimits
  ): PageDocument => {
    const preset = getCoverflowCardByTemplateId(tplId);
    const allowedCols: 1 | 2 | 3 =
      preset.defaultColumns > limits.maxProductColumns
        ? limits.maxProductColumns
        : preset.defaultColumns;
    const raw = buildPageFromSmartInput(uid, tplId, {
      businessName: preset.brandName,
      slug: sanitizeSlug(preset.brandName),
      bio: preset.bio,
      avatarUrl: preset.iconImage,
      coverUrl: preset.bannerImage,
      whatsapp: '',
      instagram: '',
      email: userEmail || '',
      website: '',
      primaryCtaTitle: preset.primaryCtaLabel,
      primaryCtaUrl: '',
      secondaryCtaTitle: '',
      secondaryCtaUrl: '',
      addressOrHours: preset.subtitle,
      productColumns: allowedCols,
      products: preset.defaultProducts
        .slice(0, limits.maxProductsPerBlock)
        .map((p) => ({ ...p })),
    });

    return {
      ...raw,
      status: 'published',
      publishedAt: new Date().toISOString(),
      blocks: raw.blocks.slice(0, limits.maxBlocksPerPage),
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
  };

  const [draftPage, setDraftPage] = useState<PageDocument>(() =>
    createInitialDraftPage('catalogo-digital', PLAN_CATALOG[currentPlan])
  );
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    () => draftPage.blocks[0]?.id || null
  );
  const [builderPanelTab, setBuilderPanelTab] = useState<'blocks' | 'style'>('blocks');
  const [reorderHoverSlot, setReorderHoverSlot] = useState<number | null>(null);
  const [reorderingFromIdx, setReorderingFromIdx] = useState<number | null>(null);
  const [uploadingBg, setUploadingBg] = useState(false);
  const [formError, setFormError] = useState('');
  const [savingMode, setSavingMode] = useState<'none' | 'publish' | 'draft' | 'editor'>('none');
  const [slugManuallyEdited, setSlugManuallyEdited] = useState(false);

  const slugCheck = useSlugAvailability(
    draftPage.slug,
    uid,
    undefined,
    step === 'visual-builder'
  );

  const activeMockupCard =
    COVERFLOW_LAYOUTS[activeSlideIndex] || COVERFLOW_LAYOUTS[2];

  const handleNavigateSlide = (nextIdx: number) => {
    const total = COVERFLOW_LAYOUTS.length;
    const normalized = ((nextIdx % total) + total) % total;
    setActiveSlideIndex(normalized);
  };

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
    if (res.checkoutUrl && !res.redirected) {
      setReadyCheckoutData({ url: res.checkoutUrl, plan });
      return;
    }
    if (res.needsSetup) {
      setPlanError(
        res.error ||
          'Os pagamentos da Stripe ainda não foram configurados neste ambiente. Você pode configurar seus Payment Links no Painel ou clicar em "Escolher" para montar seu layout.'
      );
      return;
    }
    if (res.error) {
      setPlanError(res.error);
    }
  };

  // Initializes live draftPage with chosen layout & plan limits, then enters direct visual-builder
  const handleSelectTemplate = (tpl: TemplateDefinition) => {
    const nextDraft = createInitialDraftPage(tpl.id, planLimits);
    setSelectedTemplate(tpl);
    setSlugManuallyEdited(false);
    setDraftPage(nextDraft);
    setSelectedBlockId(nextDraft.blocks[0]?.id || null);
    setFormError('');
    setPreviewModalTemplate(null);
    setSelectingLayoutLoading(true);
    setLoadingProgress(15);

    // Ensure default template slug is immediately available even if user already created a page with this template
    void (async () => {
      try {
        const check = await checkSlugAvailability(nextDraft.slug, uid);
        if (!check.available) {
          const uniqueSlug = `${nextDraft.slug}-${Math.floor(100 + Math.random() * 899)}`;
          setDraftPage((prev) =>
            prev.slug === nextDraft.slug ? { ...prev, slug: uniqueSlug } : prev
          );
        }
      } catch {
        // ignore background pre-check errors
      }
    })();

    const t1 = window.setTimeout(() => setLoadingProgress(45), 750);
    const t2 = window.setTimeout(() => setLoadingProgress(78), 1650);
    const t3 = window.setTimeout(() => setLoadingProgress(96), 2450);

    window.setTimeout(() => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      window.clearTimeout(t3);
      setSelectingLayoutLoading(false);
      setStep('visual-builder');
    }, 3000);
  };

  const handleSelectActiveCoverflowLayout = () => {
    const tpl =
      getTemplateById(activeMockupCard.templateId) || TEMPLATES_CATALOG[0];
    handleSelectTemplate(tpl);
  };

  // Direct on-canvas block manipulation helpers
  const handleInsertBlockAt = (type: BlockType, insertIndex: number) => {
    setFormError('');
    if (draftPage.blocks.length >= planLimits.maxBlocksPerPage) {
      setFormError(
        `Limite de ${planLimits.maxBlocksPerPage} blocos por página atingido no plano ${planLimits.name}.`
      );
      return;
    }
    const newBlock = createDefaultBlock(type);
    if (newBlock.type === 'products' && newBlock.data.columns > planLimits.maxProductColumns) {
      newBlock.data.columns = planLimits.maxProductColumns;
    }
    if (newBlock.type === 'products') {
      newBlock.data.items = newBlock.data.items.slice(0, planLimits.maxProductsPerBlock);
    }
    setDraftPage((prev) => {
      const next = [...prev.blocks];
      const clampedIdx = Math.max(0, Math.min(insertIndex, next.length));
      next.splice(clampedIdx, 0, newBlock);
      return { ...prev, blocks: next };
    });
    setSelectedBlockId(newBlock.id);
  };

  const handleUpdateBlock = (
    blockId: string,
    updater: (block: PageBlock) => PageBlock
  ) => {
    setDraftPage((prev) => {
      const nextBlocks = prev.blocks.map((b) => (b.id === blockId ? updater(b) : b));
      const updatedBlock = nextBlocks.find((b) => b.id === blockId);
      let nextTitle = prev.title;
      let nextSlug = prev.slug;

      if (updatedBlock?.type === 'profile') {
        const profName = updatedBlock.data.name;
        if (profName.trim()) {
          nextTitle = profName;
          if (!slugManuallyEdited) {
            nextSlug = formatSlugInput(profName);
          }
        }
      }

      return {
        ...prev,
        title: nextTitle,
        slug: nextSlug,
        blocks: nextBlocks,
      };
    });
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= draftPage.blocks.length) return;
    setDraftPage((prev) => {
      const next = [...prev.blocks];
      const [moved] = next.splice(index, 1);
      next.splice(targetIndex, 0, moved);
      return { ...prev, blocks: next };
    });
  };

  const handleReorderDrag = (fromIndex: number, toIndex: number) => {
    setDraftPage((prev) => {
      const next = [...prev.blocks];
      const [moved] = next.splice(fromIndex, 1);
      next.splice(toIndex, 0, moved);
      return { ...prev, blocks: next };
    });
  };

  const handleDuplicateBlock = (blockId: string) => {
    setFormError('');
    if (draftPage.blocks.length >= planLimits.maxBlocksPerPage) {
      setFormError(
        `Limite de ${planLimits.maxBlocksPerPage} blocos atingido no plano ${planLimits.name}.`
      );
      return;
    }
    setDraftPage((prev) => {
      const idx = prev.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return prev;
      const clone: PageBlock = JSON.parse(JSON.stringify(prev.blocks[idx]));
      clone.id = `blk_${Math.random().toString(36).slice(2, 9)}`;
      const next = [...prev.blocks];
      next.splice(idx + 1, 0, clone);
      return { ...prev, blocks: next };
    });
  };

  const handleDeleteBlock = (blockId: string) => {
    setDraftPage((prev) => ({
      ...prev,
      blocks: prev.blocks.filter((b) => b.id !== blockId),
    }));
    if (selectedBlockId === blockId) {
      setSelectedBlockId(null);
    }
  };

  const handleToggleBlockVisibility = (blockId: string) => {
    setDraftPage((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, visible: !b.visible } : b
      ),
    }));
  };

  const updateDraftTheme = (patch: Partial<PageTheme>) => {
    setDraftPage((prev) => ({
      ...prev,
      theme: { ...prev.theme, ...patch },
    }));
  };

  const handleBgImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingBg(true);
    setFormError('');
    try {
      const url = await uploadMediaFile(uid, file, 'gallery');
      updateDraftTheme({ backgroundImageUrl: url });
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Erro ao enviar imagem de fundo.');
    } finally {
      setUploadingBg(false);
      e.target.value = '';
    }
  };

  const handleFinalizeCreation = async (
    openInEditor: boolean,
    targetStatus: 'published' | 'draft' = 'published'
  ) => {
    if (savingMode !== 'none') return;
    setFormError('');

    const profileBlk = draftPage.blocks.find((b) => b.type === 'profile');
    const profileName =
      profileBlk?.type === 'profile' ? profileBlk.data.name.trim() : '';
    const candidateTitle =
      draftPage.title.trim() || profileName || selectedTemplate.name || 'Minha Página';

    let candidateSlug = (draftPage.slug || '').replace(/^-+|-+$/g, '');
    if (!isValidSlugFormat(candidateSlug)) {
      candidateSlug = sanitizeSlug(candidateTitle);
      setDraftPage((prev) => ({ ...prev, slug: candidateSlug, status: targetStatus }));
    } else if (draftPage.status !== targetStatus) {
      setDraftPage((prev) => ({ ...prev, status: targetStatus }));
    }

    const mode: 'editor' | 'publish' | 'draft' = openInEditor
      ? 'editor'
      : targetStatus === 'draft'
      ? 'draft'
      : 'publish';
    setSavingMode(mode);

    try {
      // Ensure chosenPlan is synced to Firestore before creating the page
      if (chosenPlan !== currentPlan) {
        try {
          await onSelectPlan(chosenPlan);
        } catch {
          // continue and let createNewPage validate
        }
      }

      let availability = await checkSlugAvailability(candidateSlug, uid);
      if (!availability.available) {
        if (!slugManuallyEdited) {
          const fallbackSlug = `${candidateSlug}-${Math.floor(100 + Math.random() * 899)}`;
          const retryCheck = await checkSlugAvailability(fallbackSlug, uid);
          if (retryCheck.available) {
            availability = retryCheck;
            setDraftPage((prev) => ({ ...prev, slug: retryCheck.normalizedSlug }));
          }
        }
      }

      if (!availability.available) {
        setFormError(availability.message);
        setSavingMode('none');
        window.scrollTo({ top: 0, behavior: 'smooth' });
        return;
      }

      const finalPageData: Omit<PageDocument, 'createdAt' | 'updatedAt'> = {
        ...draftPage,
        title: candidateTitle,
        slug: availability.normalizedSlug,
        status: targetStatus,
        publishedAt:
          targetStatus === 'published' ? new Date().toISOString() : '',
        blocks: draftPage.blocks.slice(0, planLimits.maxBlocksPerPage),
        seo: {
          ...draftPage.seo,
          metaTitle:
            planLimits.customSeo && draftPage.seo.metaTitle.trim()
              ? draftPage.seo.metaTitle.trim()
              : `${candidateTitle} — Página Oficial`,
          metaDescription:
            profileBlk?.type === 'profile' && profileBlk.data.bio
              ? profileBlk.data.bio
              : draftPage.seo.metaDescription,
          ogImageUrl:
            profileBlk?.type === 'profile' &&
            (profileBlk.data.coverUrl || profileBlk.data.avatarUrl)
              ? profileBlk.data.coverUrl || profileBlk.data.avatarUrl
              : draftPage.seo.ogImageUrl,
        },
      };

      await onCompleteCreatePage(finalPageData, openInEditor);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Erro ao publicar página no Cloud Firestore.'
      );
      setSavingMode('none');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleQuickUpgradeAndPublish = async () => {
    setFormError('');
    setUpdatingPlan('pro');
    try {
      await onSelectPlan('pro');
      setChosenPlan('pro');
      setUpdatingPlan(null);
      await handleFinalizeCreation(false, 'published');
    } catch (err) {
      setUpdatingPlan(null);
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o plano para publicar.'
      );
    }
  };

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#070d0a] text-slate-100 flex flex-col relative">
      {/* ~3 Seconds Centered dK Logo Axis Spinner when selecting a layout */}
      <AnimatePresence>
        {selectingLayoutLoading && (
          <LogoAxisSpinner
            title={`Carregando ${activeMockupCard.layoutTitle}...`}
            subtitle="Preparando sua página interativa para edição direta e drag-and-drop"
            progressPercent={loadingProgress}
          />
        )}
      </AnimatePresence>

      {/* Header */}
      <header className="w-full flex items-center justify-between gap-2 sm:gap-4 px-3.5 sm:px-6 py-3 sm:py-3.5 border-b border-slate-900/80 bg-[#070d0a]/90 backdrop-blur-md sticky top-0 z-30">
        <div className="min-w-0 flex items-center gap-2 sm:gap-3">
          <BrandLogo size="sm" />
          <span className="text-xs text-slate-400 hidden lg:inline truncate">
            · Personalização Visual na Página
          </span>
        </div>

        {/* Step Indicator */}
        <div className="hidden md:flex items-center gap-2.5 text-xs font-medium shrink-0">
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
              step === 'visual-builder'
                ? 'text-emerald-400 font-semibold'
                : 'text-slate-400'
            }
          >
            3. Montar Direto na Página
          </span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setStep('plan-select')}
            className="px-2 sm:px-2.5 py-1 rounded-lg bg-emerald-950/90 border border-emerald-500/30 text-[10px] sm:text-[11px] font-bold text-emerald-300 hover:bg-emerald-900/70 transition-colors cursor-pointer whitespace-nowrap"
          >
            <span className="sm:hidden">{planLimits.name.split(' ')[0]}</span>
            <span className="hidden sm:inline">
              Plano: {planLimits.name.split(' ')[0]}
            </span>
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
          {step === 'visual-builder' && (
            <button
              type="button"
              onClick={() => handleFinalizeCreation(false, 'published')}
              disabled={savingMode !== 'none'}
              className="px-3 sm:px-3.5 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 text-[11px] sm:text-xs font-extrabold flex items-center gap-1.5 shadow-sm cursor-pointer whitespace-nowrap"
            >
              {savingMode === 'publish' ? (
                <Spinner size="xs" className="text-slate-950" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>{savingMode === 'publish' ? 'Publicando...' : 'Publicar'}</span>
            </button>
          )}
          {onCancel && (
            <InteractiveButton
              type="button"
              onClick={onCancel}
              className="px-2.5 sm:px-3.5 py-1.5 text-[11px] sm:text-xs font-medium text-slate-300 hover:text-white border border-slate-800 rounded-lg whitespace-nowrap"
            >
              <span className="sm:hidden">Painel</span>
              <span className="hidden sm:inline">Voltar ao Painel</span>
            </InteractiveButton>
          )}
        </div>
      </header>

      <ScreenTransition transitionKey={step} className="flex-1 flex flex-col">
        {/* STEP 1: PLAN SELECTION BEFORE STARTING LAYOUT CONSTRUCTION */}
        {step === 'plan-select' && (
          <div className="flex-1 max-w-6xl w-full min-w-0 mx-auto px-3.5 sm:px-8 py-6 sm:py-12 flex flex-col justify-center space-y-6 sm:space-y-8">
            <div className="text-center space-y-2 max-w-2xl mx-auto px-1">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-xs font-bold text-emerald-300">
                <Sparkles className="w-3.5 h-3.5 shrink-0" />
                <span>Etapa 1 de 4 · Defina seu Plano</span>
              </span>
              <h1 className="text-xl sm:text-3xl font-extrabold text-white tracking-tight">
                Escolha o Plano antes de construir seu layout
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Cada plano libera recursos específicos no construtor (quantidade de páginas, limite de blocos, grade de produtos, fundos especiais e SEO).
              </p>
            </div>

            {planError && (
              <div className="max-w-xl mx-auto w-full p-3.5 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                <span className="break-words">{planError}</span>
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5 w-full min-w-0">
              {/* ESSENCIAL */}
              <div
                className={`min-w-0 w-full p-5 sm:p-6 rounded-2xl bg-[#0b1512]/90 border transition-all flex flex-col justify-between space-y-5 ${
                  chosenPlan === 'free'
                    ? 'border-emerald-400 ring-2 ring-emerald-400/25 shadow-[0_0_30px_rgba(16,185,129,0.18)]'
                    : 'border-emerald-900/60'
                }`}
              >
                <div className="space-y-4 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-950 border border-emerald-800 text-[11px] font-semibold text-emerald-300">
                      Plano Inicial
                    </span>
                    <span className="font-mono text-lg font-extrabold text-emerald-300 shrink-0">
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
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        Até <strong>1 página publicada</strong>
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>
                        Até <strong>6 blocos</strong> e <strong>4 itens</strong> por vitrine
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                      <span>Grade de 1 ou 2 produtos por linha</span>
                    </li>
                    <li className="flex items-start gap-2 text-slate-500">
                      <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Fundo Sólido e Gradiente (Imagem/Vídeo no Pro)</span>
                    </li>
                    <li className="flex items-start gap-2 text-slate-500">
                      <Lock className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                      <span>Exportação HTML e SEO avançado (no Pro)</span>
                    </li>
                  </ul>
                </div>

                <button
                  type="button"
                  disabled={updatingPlan !== null}
                  onClick={() => handleConfirmPlanAndContinue('free')}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer transition-all"
                >
                  {updatingPlan === 'free' ? <Spinner size="xs" /> : <ArrowRight className="w-4 h-4 shrink-0" />}
                  <span>Começar com Essencial</span>
                </button>
              </div>

              {/* PROFISSIONAL */}
              <div
                className={`min-w-0 w-full p-5 sm:p-6 rounded-2xl bg-gradient-to-b from-[#0d242c] via-[#091920] to-[#071217] border transition-all flex flex-col justify-between space-y-5 ${
                  chosenPlan === 'pro'
                    ? 'border-cyan-300 ring-2 ring-cyan-400/35 shadow-[0_14px_45px_rgba(6,182,212,0.28)]'
                    : 'border-cyan-400/50'
                }`}
              >
                <div className="space-y-4 min-w-0">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-amber-400/20 border border-amber-300/50 text-[11px] font-bold text-amber-200 flex items-center gap-1">
                      <Crown className="w-3 h-3 text-amber-300 shrink-0" />
                      <span>Mais Popular</span>
                    </span>
                    <span className="font-mono text-lg font-extrabold text-cyan-300 shrink-0">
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
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>
                        Até <strong>5 páginas publicadas</strong>
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>
                        Até <strong>15 blocos</strong> e <strong>20 itens</strong> por vitrine
                      </span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>Grade 1, 2 ou <strong>3 produtos por linha</strong> liberada</span>
                    </li>
                    <li className="flex items-start gap-2">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400 shrink-0 mt-0.5" />
                      <span>Fundo com Imagem/Vídeo, SEO e Exportação HTML</span>
                    </li>
                  </ul>
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={updatingPlan !== null}
                    onClick={() => handleConfirmPlanAndContinue('pro')}
                    className="w-full py-3 px-4 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer transition-all"
                  >
                    {updatingPlan === 'pro' ? <Spinner size="xs" /> : <ArrowRight className="w-4 h-4 shrink-0" />}
                    <span>Escolher Profissional e Criar Layout</span>
                  </button>
                  {currentPlan !== 'pro' && (
                    <button
                      type="button"
                      disabled={startingStripeCheckout !== null}
                      onClick={() => handleStripeCheckoutForPlan('pro')}
                      className="w-full py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-cyan-500/35 text-[11px] font-semibold text-cyan-300 flex items-center justify-center gap-1.5 text-center leading-snug cursor-pointer"
                    >
                      {startingStripeCheckout === 'pro' ? (
                        <Spinner size="xs" />
                      ) : (
                        <CreditCard className="w-3.5 h-3.5 shrink-0" />
                      )}
                      <span>Pagar Agora via Stripe (R$ 39/mês)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* AGÊNCIA & ESCALA */}
              <div
                className={`min-w-0 w-full p-[1.5px] rounded-2xl bg-gradient-to-br from-emerald-400 via-cyan-400 to-purple-500 flex ${
                  chosenPlan === 'premium'
                    ? 'ring-2 ring-purple-400/55 shadow-[0_0_45px_rgba(139,92,246,0.35)]'
                    : ''
                }`}
              >
                <div className="w-full min-w-0 p-5 sm:p-6 rounded-[15px] bg-gradient-to-b from-[#111324] via-[#0b101d] to-[#070a12] flex flex-col justify-between space-y-5">
                  <div className="space-y-4 min-w-0">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-purple-500/20 border border-purple-400/50 text-[11px] font-bold text-purple-200 flex items-center gap-1">
                        <Zap className="w-3 h-3 text-emerald-300 shrink-0" />
                        <span>Alta Escala</span>
                      </span>
                      <span className="font-mono text-lg font-extrabold text-white shrink-0">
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
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          Até <strong>25 páginas publicadas</strong>
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>
                          Até <strong>50 blocos</strong> e <strong>50 itens</strong> por página
                        </span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Todos recursos Pro + Retenção Anual de Leads</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0 mt-0.5" />
                        <span>Backup JSON Multi-Projeto e Suporte VIP</span>
                      </li>
                    </ul>
                  </div>

                  <div className="space-y-2">
                    <button
                      type="button"
                      disabled={updatingPlan !== null}
                      onClick={() => handleConfirmPlanAndContinue('premium')}
                      className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-emerald-400 via-cyan-400 to-purple-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 text-center leading-snug cursor-pointer transition-all"
                    >
                      {updatingPlan === 'premium' ? (
                        <Spinner size="xs" />
                      ) : (
                        <ArrowRight className="w-4 h-4 shrink-0" />
                      )}
                      <span>Escolher Agência e Criar Layout</span>
                    </button>
                    {currentPlan !== 'premium' && (
                      <button
                        type="button"
                        disabled={startingStripeCheckout !== null}
                        onClick={() => handleStripeCheckoutForPlan('premium')}
                        className="w-full py-2 px-3 rounded-xl bg-slate-900/90 hover:bg-slate-800 border border-purple-500/35 text-[11px] font-semibold text-purple-300 flex items-center justify-center gap-1.5 text-center leading-snug cursor-pointer"
                      >
                        {startingStripeCheckout === 'premium' ? (
                          <Spinner size="xs" />
                        ) : (
                          <CreditCard className="w-3.5 h-3.5 shrink-0" />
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
              className="relative w-full overflow-hidden flex items-center justify-center my-3 sm:my-5"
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

        {/* STEP 3: DIRECT ON-PAGE DRAG-AND-DROP BUILDER (ZERO FORMS) */}
        {step === 'visual-builder' && (
          <div className="flex-1 max-w-7xl w-full min-w-0 mx-auto px-3.5 sm:px-6 py-4 sm:py-5 space-y-5">
            {/* Top Interactive Action Bar */}
            <div className="p-3.5 sm:p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-4 min-w-0">
              <div className="space-y-1 min-w-0">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-400">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <span>
                    Edição Visual Direta · Layout {selectedTemplate.name}
                  </span>
                </div>
                <p className="text-xs text-slate-400">
                  Arraste blocos da paleta para a página, reordene segurando os blocos e clique em qualquer texto, foto, preço ou botão dentro da página para editar na hora.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto">
                <InteractiveButton
                  type="button"
                  onClick={() => setStep('gallery')}
                  disabled={savingMode !== 'none'}
                  icon={<ArrowLeft className="w-3.5 h-3.5" />}
                  className="px-3.5 py-2 rounded-xl border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5"
                >
                  <span>Trocar Layout</span>
                </InteractiveButton>

                <button
                  type="button"
                  onClick={() => handleFinalizeCreation(true, 'published')}
                  disabled={savingMode !== 'none'}
                  className="px-3.5 sm:px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-semibold text-white flex items-center justify-center gap-2 cursor-pointer"
                >
                  {savingMode === 'editor' && <Spinner size="xs" />}
                  <span>
                    {savingMode === 'editor'
                      ? 'Abrindo Editor...'
                      : 'Salvar e Abrir Editor'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinalizeCreation(false, 'published')}
                  disabled={savingMode !== 'none'}
                  className="px-4 sm:px-5 py-2 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50 text-xs font-extrabold text-slate-950 flex items-center justify-center gap-2 shadow-md cursor-pointer"
                >
                  {savingMode === 'publish' ? (
                    <Spinner size="xs" className="text-slate-950" />
                  ) : (
                    <Globe className="w-4 h-4 stroke-[2.2]" />
                  )}
                  <span>
                    {savingMode === 'publish'
                      ? 'Publicando Página...'
                      : 'Publicar Página'}
                  </span>
                </button>
              </div>
            </div>

            {formError && (
              <div className="p-3.5 rounded-xl bg-rose-950/80 border border-rose-700 text-rose-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start sm:items-center gap-2 min-w-0">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5 sm:mt-0" />
                  <span className="break-words font-medium">{formError}</span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  {formError.includes('Limite do plano') && (
                    <button
                      type="button"
                      disabled={updatingPlan !== null}
                      onClick={handleQuickUpgradeAndPublish}
                      className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs flex items-center gap-1.5 cursor-pointer"
                    >
                      {updatingPlan === 'pro' ? (
                        <Spinner size="xs" className="text-slate-950" />
                      ) : (
                        <Crown className="w-3.5 h-3.5" />
                      )}
                      <span>Ativar Profissional (5 Páginas) e Publicar</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setFormError('')}
                    className="text-rose-300 hover:text-white underline cursor-pointer px-2 py-1"
                  >
                    Fechar
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-6 items-center min-w-0">
              {/* TOP: LIVE ON-PAGE VISUAL EDITING MOCKUP (ABOVE THE BLOCK DRAGGER) */}
              <div className="w-full max-w-5xl min-w-0 mx-auto space-y-3">
                {/* Device Switcher */}
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <div className="flex items-center gap-1.5">
                    <InteractiveButton
                      type="button"
                      autoSpinnerMs={100}
                      onClick={() => setPreviewDevice('mobile')}
                      icon={<Smartphone className="w-3.5 h-3.5" />}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                        previewDevice === 'mobile'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900 text-slate-400 border border-slate-800'
                      }`}
                    >
                      <span>Smartphone</span>
                    </InteractiveButton>
                    <InteractiveButton
                      type="button"
                      autoSpinnerMs={100}
                      onClick={() => setPreviewDevice('desktop')}
                      icon={<Monitor className="w-3.5 h-3.5" />}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${
                        previewDevice === 'desktop'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900 text-slate-400 border border-slate-800'
                      }`}
                    >
                      <span>Desktop</span>
                    </InteractiveButton>
                  </div>

                  <span className="text-[11px] text-slate-400 hidden sm:inline">
                    Clique em qualquer elemento no mockup para editar na hora ou arraste novos blocos abaixo
                  </span>
                </div>

                {/* Device Frame with On-Page Address/Slug Bar + Live Editable PageRenderer */}
                <div
                  style={{
                    borderColor: draftPage.theme.primaryColor,
                    boxShadow: `0 24px 60px -12px rgba(0,0,0,0.85), 0 0 28px ${draftPage.theme.primaryColor}33`,
                  }}
                  className={`mx-auto transition-all duration-200 rounded-[28px] sm:rounded-[34px] border-[2.5px] overflow-hidden bg-slate-950 w-full ${
                    previewDevice === 'mobile' ? 'max-w-[430px]' : ''
                  }`}
                >
                  {/* Integrated On-Page Browser Address, Slug & Status Bar */}
                  <div className="px-3.5 sm:px-4 py-3 bg-slate-950/95 border-b border-slate-800 space-y-2">
                    <div className="flex flex-wrap sm:flex-nowrap items-center justify-between gap-2 min-w-0">
                      <div
                        className={`flex-1 min-w-0 flex items-center rounded-xl bg-slate-900 border overflow-hidden transition-colors ${
                          slugCheck.result && !slugCheck.result.available
                            ? slugCheck.result.reason === 'empty' ||
                              slugCheck.result.reason === 'too_short'
                              ? 'border-amber-500/60'
                              : 'border-rose-500/70'
                            : slugCheck.result?.available
                            ? 'border-emerald-500/60'
                            : 'border-slate-700'
                        }`}
                      >
                        <span className="pl-3 pr-1 text-[11px] text-slate-400 font-mono select-none shrink-0">
                          /p/
                        </span>
                        <input
                          type="text"
                          value={draftPage.slug}
                          placeholder="seu-link-aqui"
                          onChange={(e) => {
                            setSlugManuallyEdited(true);
                            setDraftPage((prev) => ({
                              ...prev,
                              slug: formatSlugInput(e.target.value),
                            }));
                          }}
                          className="w-full pr-2.5 py-1.5 bg-transparent text-xs text-white font-mono focus:outline-none"
                        />
                      </div>

                      <div className="flex items-center gap-1 p-0.5 rounded-xl bg-slate-900 border border-slate-800 shrink-0">
                        <button
                          type="button"
                          disabled={savingMode !== 'none'}
                          onClick={() => handleFinalizeCreation(false, 'published')}
                          title="Publicar sua página agora e deixá-la online"
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-extrabold flex items-center gap-1.5 cursor-pointer bg-emerald-500 hover:bg-emerald-400 disabled:opacity-50 text-slate-950 shadow-sm transition-colors"
                        >
                          {savingMode === 'publish' ? (
                            <Spinner size="xs" className="text-slate-950" />
                          ) : (
                            <Globe className="w-3 h-3" />
                          )}
                          <span>
                            {savingMode === 'publish' ? 'Publicando...' : 'Publicar'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={savingMode !== 'none'}
                          onClick={() => handleFinalizeCreation(false, 'draft')}
                          title="Salvar página como rascunho privado"
                          className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors ${
                            savingMode === 'draft'
                              ? 'bg-amber-400 text-slate-950'
                              : 'text-slate-300 hover:text-white hover:bg-slate-800'
                          }`}
                        >
                          {savingMode === 'draft' && (
                            <Spinner size="xs" className="text-slate-950" />
                          )}
                          <span>
                            {savingMode === 'draft' ? 'Salvando...' : 'Rascunho'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <SlugStatusFeedback
                        checking={slugCheck.checking}
                        result={slugCheck.result}
                      />

                      {planLimits.customSeo && (
                        <input
                          type="text"
                          value={draftPage.seo.metaTitle}
                          onChange={(e) =>
                            setDraftPage((prev) => ({
                              ...prev,
                              seo: { ...prev.seo, metaTitle: e.target.value },
                            }))
                          }
                          placeholder="Título SEO no Google (opcional)"
                          className="px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 focus:outline-none focus:border-emerald-400 w-52 max-w-full"
                        />
                      )}
                    </div>
                  </div>

                  <QuickPageCreativeBar
                    page={draftPage}
                    maxProductsPerBlock={planLimits.maxProductsPerBlock}
                    onApplyPageUpdate={(updater) =>
                      setDraftPage((prev) => updater(prev))
                    }
                    onPlanLimitWarning={setFormError}
                  />

                  {/* Live Directly-Editable Page Canvas */}
                  <PageRenderer
                    page={draftPage}
                    isEditor={true}
                    uid={uid}
                    maxProductColumns={planLimits.maxProductColumns}
                    maxProductsPerBlock={planLimits.maxProductsPerBlock}
                    selectedBlockId={selectedBlockId}
                    onSelectBlock={setSelectedBlockId}
                    onMoveBlock={handleMoveBlock}
                    onDuplicateBlock={handleDuplicateBlock}
                    onDeleteBlock={handleDeleteBlock}
                    onToggleBlockVisibility={handleToggleBlockVisibility}
                    onReorderDrag={handleReorderDrag}
                    onInsertBlockAt={handleInsertBlockAt}
                    onUpdateBlock={handleUpdateBlock}
                    onPlanLimitWarning={setFormError}
                  />
                </div>
              </div>

              {/* BOTTOM: DRAGGABLE BLOCKS & VISUAL STYLE PANEL (BELOW MOCKUP) */}
              <section className="w-full max-w-5xl mx-auto rounded-2xl bg-slate-900/90 border border-slate-800 p-4 sm:p-5 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800 text-xs w-full sm:w-80">
                    <button
                      type="button"
                      onClick={() => setBuilderPanelTab('blocks')}
                      className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        builderPanelTab === 'blocks'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Layers className="w-3.5 h-3.5" />
                      <span>Arrastar Blocos</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setBuilderPanelTab('style')}
                      className={`py-2 px-3 rounded-lg font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                        builderPanelTab === 'style'
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <Palette className="w-3.5 h-3.5" />
                      <span>Estilo Visual</span>
                    </button>
                  </div>

                  {builderPanelTab === 'blocks' && (
                    <div className="flex items-center justify-between sm:justify-end gap-3 text-xs">
                      <span className="text-slate-300">
                        Reorganize os blocos da página ou adicione novos
                      </span>
                      <span className="font-mono text-emerald-400 font-bold tabular-nums px-2 py-0.5 rounded-lg bg-slate-950 border border-slate-800 shrink-0">
                        {draftPage.blocks.length}/{planLimits.maxBlocksPerPage}
                      </span>
                    </div>
                  )}
                </div>

                {builderPanelTab === 'blocks' ? (
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                    {/* COLUMN 1: REORDER EXISTING BLOCKS ON PAGE (WHO IS ABOVE / BELOW) */}
                    <div className="lg:col-span-5 space-y-2.5">
                      <div className="space-y-0.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                          Ordem dos Blocos na Página ({draftPage.blocks.length})
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Arraste qualquer bloco para cima ou para baixo (ou use as setas) para mudar o que aparece primeiro no mockup acima.
                        </p>
                      </div>

                      <div
                        data-d4l-reorder-list="builder"
                        className="space-y-1.5"
                      >
                        {draftPage.blocks.map((blk, idx) => {
                          const paletteInfo = PALETTE_BLOCKS.find(
                            (p) => p.type === blk.type
                          );
                          const blockLabel = paletteInfo?.label || blk.type;
                          const blockSummary =
                            blk.type === 'profile'
                              ? blk.data.name || 'Sem nome'
                              : blk.type === 'links'
                              ? `${blk.data.items.length} botão(ões)`
                              : blk.type === 'social'
                              ? `${blk.data.items.length} rede(s)`
                              : blk.type === 'products'
                              ? `${blk.data.items.length} item(ns)`
                              : blk.type === 'contact'
                              ? blk.data.title || 'Formulário'
                              : blk.type === 'media'
                              ? `${blk.data.items.length} mídia(s)`
                              : blk.type === 'text'
                              ? blk.data.title || 'Texto'
                              : blk.type === 'faq'
                              ? `${blk.data.items.length} pergunta(s)`
                              : 'Divisor';
                          const isBeingDragged = reorderingFromIdx === idx;
                          const showTopLine = reorderHoverSlot === idx;
                          const showBottomLine =
                            idx === draftPage.blocks.length - 1 &&
                            reorderHoverSlot === draftPage.blocks.length;

                          return (
                            <div
                              key={blk.id}
                              data-reorder-row-idx={String(idx)}
                              onPointerDown={(e) =>
                                startPointerListReorder(
                                  e,
                                  idx,
                                  `${idx + 1}. ${blockLabel}`,
                                  '[data-d4l-reorder-list="builder"]',
                                  (slot, dragIdx) => {
                                    setReorderHoverSlot(slot);
                                    setReorderingFromIdx(dragIdx);
                                  },
                                  handleReorderDrag
                                )
                              }
                              onClick={() => {
                                if (wasJustDragging()) return;
                                setSelectedBlockId(blk.id);
                              }}
                              className={`relative px-3 py-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none touch-none transition-all ${
                                isBeingDragged
                                  ? 'opacity-45 border-emerald-400 bg-emerald-500/10'
                                  : selectedBlockId === blk.id
                                  ? 'bg-emerald-500/10 border-emerald-500/60 text-white'
                                  : 'bg-slate-950 hover:bg-slate-800/80 border-slate-800 text-slate-200'
                              } ${!blk.visible ? 'opacity-50' : ''} ${
                                showTopLine
                                  ? 'border-t-2 border-t-emerald-400'
                                  : showBottomLine
                                  ? 'border-b-2 border-b-emerald-400'
                                  : ''
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <GripVertical className="w-4 h-4 text-emerald-400 shrink-0" />
                                <span className="text-[11px] font-mono font-bold text-slate-500 shrink-0">
                                  {idx + 1}º
                                </span>
                                <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                                  {paletteInfo?.icon}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white truncate">
                                    {blockLabel}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {blockSummary}
                                    {!blk.visible ? ' · Oculto' : ''}
                                  </div>
                                </div>
                              </div>

                              <div
                                className="flex items-center gap-0.5 shrink-0"
                                onClick={(e) => e.stopPropagation()}
                              >
                                <button
                                  type="button"
                                  disabled={idx === 0}
                                  onClick={() => handleMoveBlock(idx, 'up')}
                                  title="Subir bloco"
                                  className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronUp className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  disabled={idx === draftPage.blocks.length - 1}
                                  onClick={() => handleMoveBlock(idx, 'down')}
                                  title="Descer bloco"
                                  className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white disabled:opacity-25 cursor-pointer"
                                >
                                  <ChevronDown className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleToggleBlockVisibility(blk.id)}
                                  title={blk.visible ? 'Ocultar bloco' : 'Mostrar bloco'}
                                  className="p-1 rounded hover:bg-slate-800 text-slate-300 hover:text-white cursor-pointer"
                                >
                                  {blk.visible ? (
                                    <Eye className="w-3.5 h-3.5" />
                                  ) : (
                                    <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteBlock(blk.id)}
                                  title="Remover bloco"
                                  className="p-1 rounded hover:bg-rose-950 text-slate-400 hover:text-rose-400 cursor-pointer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    {/* COLUMN 2: ADD NEW BLOCKS TO PAGE */}
                    <div className="lg:col-span-7 space-y-2.5">
                      <div className="space-y-0.5">
                        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                          Adicionar Novo Bloco
                        </h3>
                        <p className="text-[11px] text-slate-400">
                          Clique para inserir na página (depois reordene ao lado) ou arraste direto para uma posição no mockup acima.
                        </p>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {PALETTE_BLOCKS.map((item) => (
                          <div
                            key={item.type}
                            role="button"
                            tabIndex={0}
                            draggable={true}
                            onDragStart={(e) => {
                              e.dataTransfer.effectAllowed = 'copyMove';
                              e.dataTransfer.setData(NEW_BLOCK_DND_MIME, item.type);
                              e.dataTransfer.setData(
                                'text/plain',
                                `${TEXT_NEW_PREFIX}${item.type}`
                              );
                              beginNewBlockDrag(item.type);
                            }}
                            onDragEnd={() => {
                              endBlockDrag();
                            }}
                            onClick={() => {
                              if (wasJustDragging()) return;
                              handleInsertBlockAt(item.type, draftPage.blocks.length);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleInsertBlockAt(item.type, draftPage.blocks.length);
                              }
                            }}
                            className="p-3 rounded-xl bg-slate-950 hover:bg-slate-800/80 border border-slate-800 hover:border-emerald-500/50 flex items-center justify-between gap-2.5 cursor-grab active:cursor-grabbing transition-all group select-none"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <span
                                onPointerDown={(e) =>
                                  startTouchPaletteDrag(
                                    e,
                                    item.type,
                                    item.label,
                                    handleInsertBlockAt
                                  )
                                }
                                onClick={(e) => e.stopPropagation()}
                                title="Segure e arraste para o mockup"
                                className="p-1.5 -m-1 rounded-lg touch-none shrink-0 text-slate-600 group-hover:text-emerald-400"
                              >
                                <GripVertical className="w-4 h-4" />
                              </span>
                              <div className="p-2 rounded-lg bg-emerald-500/10 text-emerald-400 shrink-0">
                                {item.icon}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white truncate">
                                  {item.label}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate">
                                  {item.description}
                                </div>
                              </div>
                            </div>
                            <span className="p-1.5 rounded-lg bg-slate-900 group-hover:bg-emerald-500 text-slate-400 group-hover:text-slate-950 transition-colors shrink-0">
                              <Plus className="w-3.5 h-3.5" />
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-4 text-xs">
                    {/* 1-Click Standardized Palettes */}
                    <StandardPaletteSelector
                      currentTheme={draftPage.theme}
                      onApplyPalette={(patch) => updateDraftTheme(patch)}
                    />

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-3">
                        <div>
                          <div className="flex items-center justify-between mb-1.5">
                            <span className="font-semibold text-slate-300">Tipo de Fundo</span>
                            {!planLimits.allowVideoAndImageBg && (
                              <span className="text-[10px] text-amber-400 flex items-center gap-1">
                                <Lock className="w-3 h-3" /> Imagem/Vídeo no Pro
                              </span>
                            )}
                          </div>
                          <div className="grid grid-cols-4 gap-1 p-1 rounded-xl bg-slate-950 border border-slate-800">
                            {(['solid', 'gradient', 'image', 'video'] as const).map((bg) => {
                              const locked =
                                !planLimits.allowVideoAndImageBg &&
                                (bg === 'image' || bg === 'video');
                              return (
                                <button
                                  key={bg}
                                  type="button"
                                  onClick={() => {
                                    if (locked) {
                                      setFormError(
                                        'Fundo com imagem ou vídeo está disponível a partir do plano Profissional.'
                                      );
                                      return;
                                    }
                                    updateDraftTheme({ backgroundType: bg });
                                  }}
                                  className={`py-1.5 rounded-lg font-medium flex items-center justify-center gap-1 cursor-pointer ${
                                    locked
                                      ? 'text-slate-600'
                                      : draftPage.theme.backgroundType === bg
                                      ? 'bg-emerald-500 text-slate-950 font-bold'
                                      : 'text-slate-400 hover:text-white'
                                  }`}
                                >
                                  <span>
                                    {bg === 'solid'
                                      ? 'Sólido'
                                      : bg === 'gradient'
                                      ? 'Degradê'
                                      : bg === 'image'
                                      ? 'Foto'
                                      : 'Vídeo'}
                                  </span>
                                  {locked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        {draftPage.theme.backgroundType === 'solid' && (
                          <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
                            <HexColorControl
                              label="Cor de Fundo (HEX)"
                              value={draftPage.theme.backgroundColor}
                              onChange={(hex) =>
                                updateDraftTheme({ backgroundColor: hex })
                              }
                              showQuickSwatches
                            />
                          </div>
                        )}

                        {draftPage.theme.backgroundType === 'gradient' && (
                          <div className="space-y-2.5 p-3 rounded-xl bg-slate-950 border border-slate-800">
                            <HexColorControl
                              label="Cor Topo (HEX)"
                              value={draftPage.theme.gradientFrom}
                              onChange={(hex) =>
                                updateDraftTheme({ gradientFrom: hex })
                              }
                            />
                            <HexColorControl
                              label="Cor Base (HEX)"
                              value={draftPage.theme.gradientTo}
                              onChange={(hex) =>
                                updateDraftTheme({ gradientTo: hex })
                              }
                            />
                          </div>
                        )}

                        {draftPage.theme.backgroundType === 'image' && (
                          <div className="space-y-2 p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                            <div className="flex gap-1.5">
                              <input
                                type="text"
                                value={draftPage.theme.backgroundImageUrl}
                                onChange={(e) =>
                                  updateDraftTheme({ backgroundImageUrl: e.target.value })
                                }
                                placeholder="URL da imagem..."
                                className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                              />
                              <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer flex items-center gap-1 shrink-0">
                                {uploadingBg && <Spinner size="xs" />}
                                <span>{uploadingBg ? 'Enviando' : 'Foto'}</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={handleBgImageUpload}
                                  className="hidden"
                                />
                              </label>
                            </div>
                          </div>
                        )}

                        {draftPage.theme.backgroundType === 'video' && (
                          <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                            <input
                              type="text"
                              value={draftPage.theme.backgroundVideoUrl}
                              onChange={(e) =>
                                updateDraftTheme({ backgroundVideoUrl: e.target.value })
                              }
                              placeholder="URL do vídeo MP4..."
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                            />
                          </div>
                        )}
                      </div>

                      <div className="space-y-3">
                        <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                          <HexColorControl
                            label="Cor Principal (Botões/CTAs)"
                            value={draftPage.theme.primaryColor}
                            onChange={(hex) =>
                              updateDraftTheme({ primaryColor: hex })
                            }
                            showQuickSwatches
                          />
                          <HexColorControl
                            label="Cor dos Textos"
                            value={draftPage.theme.textColor}
                            onChange={(hex) =>
                              updateDraftTheme({ textColor: hex })
                            }
                          />
                          <HexColorControl
                            label="Fundo dos Cartões"
                            value={draftPage.theme.cardBackground}
                            onChange={(hex) =>
                              updateDraftTheme({ cardBackground: hex })
                            }
                          />
                        </div>

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          Fonte da Página
                        </label>
                        <select
                          value={draftPage.theme.fontFamily}
                          onChange={(e) =>
                            updateDraftTheme({
                              fontFamily: e.target.value as PageTheme['fontFamily'],
                            })
                          }
                          className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
                        >
                          <option value="Plus Jakarta Sans">Plus Jakarta Sans</option>
                          <option value="DM Sans">DM Sans</option>
                          <option value="Outfit">Outfit</option>
                          <option value="Playfair Display">Playfair Display</option>
                          <option value="Fraunces">Fraunces</option>
                          <option value="JetBrains Mono">JetBrains Mono</option>
                        </select>
                      </div>

                      <div>
                        <label className="block font-semibold text-slate-300 mb-1.5">
                          Formato dos Botões
                        </label>
                        <div className="grid grid-cols-5 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
                          {(
                            [
                              { id: 'none', label: 'Reto' },
                              { id: 'sm', label: 'Suave' },
                              { id: 'md', label: 'Médio' },
                              { id: 'lg', label: 'Grande' },
                              { id: 'full', label: 'Pílula' },
                            ] as const
                          ).map((r) => (
                            <button
                              key={r.id}
                              type="button"
                              onClick={() => updateDraftTheme({ buttonRadius: r.id })}
                              className={`py-1.5 rounded-lg font-medium cursor-pointer ${
                                draftPage.theme.buttonRadius === r.id
                                  ? 'bg-emerald-500 text-slate-950 font-bold'
                                  : 'text-slate-400 hover:text-white'
                              }`}
                            >
                              {r.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                  </div>
                )}
              </section>

              {/* BOTTOM PUBLISH ACTION BAR */}
              <div className="w-full max-w-5xl mx-auto p-4 rounded-2xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
                <div className="text-xs text-slate-300">
                  <span className="font-bold text-white">Pronto para colocar no ar?</span>{' '}
                  Sua página ficará acessível imediatamente em{' '}
                  <span className="font-mono text-emerald-400">
                    /p/{draftPage.slug || sanitizeSlug(draftPage.title || 'minha-pagina')}
                  </span>
                </div>
                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={savingMode !== 'none'}
                    onClick={() => handleFinalizeCreation(false, 'draft')}
                    className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 rounded-xl border border-slate-700 hover:bg-slate-800 disabled:opacity-50 text-xs font-semibold text-slate-200 flex items-center gap-1.5 cursor-pointer"
                  >
                    {savingMode === 'draft' && <Spinner size="xs" />}
                    <span>
                      {savingMode === 'draft' ? 'Salvando...' : 'Salvar Rascunho'}
                    </span>
                  </button>
                  <button
                    type="button"
                    disabled={savingMode !== 'none'}
                    onClick={() => handleFinalizeCreation(false, 'published')}
                    className="flex-1 sm:flex-initial justify-center px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 disabled:opacity-50 text-xs font-extrabold text-slate-950 flex items-center gap-2 shadow-md cursor-pointer"
                  >
                    {savingMode === 'publish' ? (
                      <Spinner size="xs" className="text-slate-950" />
                    ) : (
                      <Globe className="w-4 h-4 stroke-[2.2]" />
                    )}
                    <span>
                      {savingMode === 'publish'
                        ? 'Publicando Página...'
                        : 'Publicar Página Agora'}
                    </span>
                  </button>
                </div>
              </div>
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

      <StripeCheckoutReadyModal
        checkoutData={readyCheckoutData}
        onClose={() => setReadyCheckoutData(null)}
      />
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
