import React, { useState } from 'react';
import {
  CheckCircle2,
  ExternalLink,
  MessageCircle,
  Instagram,
  Youtube,
  Linkedin,
  Twitter,
  Github,
  Music2,
  Facebook,
  Mail,
  Globe,
  ShoppingBag,
  ChevronDown,
  ChevronUp,
  Copy,
  Trash2,
  EyeOff,
  Eye,
  GripVertical,
  Send,
  Calendar,
  Sparkles,
  Download,
  Play,
  ShieldCheck,
  Utensils,
  FileText,
  ArrowUpRight,
  Image as ImageIcon,
  Plus,
  Link2,
  Camera,
  Lock,
  AlignLeft,
  AlignCenter,
  AlignRight,
  X,
  MapPin,
  Navigation,
} from 'lucide-react';
import {
  PageDocument,
  PageBlock,
  BlockType,
  SocialPlatform,
} from '../types/builder';
import {
  submitPublicLead,
  recordPublicAnalyticsEvent,
  uploadMediaFile,
} from '../services/firestoreService';
import { AnimatePresence, motion } from 'motion/react';
import { Spinner, InteractiveButton } from './ui/MotionPrimitives';
import {
  TEXT_REORDER_PREFIX,
  beginReorderDrag,
  endBlockDrag,
  resolveDroppedBlock,
  useBlockDndState,
} from '../utils/blockDnd';
import { resolveGoogleMapBlockUrls } from '../utils/googleMapsEmbed';
import {
  isLightHexColor,
  getContrastTextForHex,
  formatBrlPriceInput,
  adjustBrlPrice,
  parseBulkProductsText,
  buildWhatsAppProductOrderUrl,
} from '../utils/creativeHelpers';

interface PageRendererProps {
  page: PageDocument;
  isEditor?: boolean;
  uid?: string;
  maxProductColumns?: 2 | 3;
  maxProductsPerBlock?: number;
  selectedBlockId?: string | null;
  editingBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onOpenEditBlock?: (blockId: string) => void;
  onMoveBlock?: (index: number, direction: 'up' | 'down') => void;
  onDuplicateBlock?: (blockId: string) => void;
  onDeleteBlock?: (blockId: string) => void;
  onToggleBlockVisibility?: (blockId: string) => void;
  onReorderDrag?: (fromIndex: number, toIndex: number) => void;
  onInsertBlockAt?: (type: BlockType, insertIndex: number) => void;
  onUpdateBlock?: (blockId: string, updater: (block: PageBlock) => PageBlock) => void;
  onPlanLimitWarning?: (message: string) => void;
}

const inlineId = (prefix: string) =>
  `${prefix}_${Math.random().toString(36).slice(2, 9)}`;

export const PageRenderer: React.FC<PageRendererProps> = ({
  page,
  isEditor = false,
  uid,
  maxProductColumns = 3,
  maxProductsPerBlock = 50,
  selectedBlockId = null,
  editingBlockId = null,
  onSelectBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onToggleBlockVisibility,
  onReorderDrag,
  onInsertBlockAt,
  onUpdateBlock,
  onPlanLimitWarning,
}) => {
  const { theme } = page;
  const canInlineEdit = Boolean(isEditor && onUpdateBlock);
  const { activeNewBlock, activeReorderIndex, touchDropSlot } = useBlockDndState();
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [dragOverEnd, setDragOverEnd] = useState<boolean>(false);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [clickingItemId, setClickingItemId] = useState<string | null>(null);
  const [focusedInputActive, setFocusedInputActive] = useState<boolean>(false);
  const [isUploadingKey, setIsUploadingKey] = useState<string | null>(null);
  const [activePopover, setActivePopover] = useState<string | null>(null);
  const [productEditViewByBlock, setProductEditViewByBlock] = useState<
    Record<string, 'grid' | 'quick' | 'bulk'>
  >({});
  const [bulkTextByBlock, setBulkTextByBlock] = useState<Record<string, string>>({});
  const [blockWhatsAppByBlock, setBlockWhatsAppByBlock] = useState<
    Record<string, string>
  >({});
  const [blockBuyLabelByBlock, setBlockBuyLabelByBlock] = useState<
    Record<string, string>
  >({});
  const [productBatchToast, setProductBatchToast] = useState<string | null>(null);

  const showProductToast = (msg: string) => {
    setProductBatchToast(msg);
    window.setTimeout(() => {
      setProductBatchToast((prev) => (prev === msg ? null : prev));
    }, 2600);
  };

  const isAnyDragActive =
    isEditor &&
    (activeNewBlock !== null ||
      activeReorderIndex !== null ||
      draggedIndex !== null);

  const executeDropAtSlot = (
    slotIndex: number,
    dataTransfer?: DataTransfer | null
  ) => {
    const { newType, reorderIndex } = resolveDroppedBlock(
      dataTransfer,
      draggedIndex
    );
    if (newType && onInsertBlockAt) {
      onInsertBlockAt(newType, slotIndex);
    } else if (reorderIndex !== null && onReorderDrag) {
      const adjustedTarget =
        slotIndex > reorderIndex ? slotIndex - 1 : slotIndex;
      if (adjustedTarget !== reorderIndex) {
        onReorderDrag(
          reorderIndex,
          Math.max(0, Math.min(adjustedTarget, page.blocks.length - 1))
        );
      }
    }
    setDraggedIndex(null);
    setDragOverIndex(null);
    setDragOverEnd(false);
    endBlockDrag();
  };

  const handleInlineImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    key: string,
    folder: 'avatars' | 'covers' | 'products' | 'gallery',
    onSuccess: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setIsUploadingKey(key);
    try {
      const targetUid = uid || page.ownerId || 'user';
      const url = await uploadMediaFile(targetUid, file, folder);
      setFailedImages((prev) => ({ ...prev, [key]: false }));
      onSuccess(url);
    } catch (err) {
      if (onPlanLimitWarning) {
        onPlanLimitWarning(
          err instanceof Error ? err.message : 'Erro ao enviar imagem.'
        );
      }
    } finally {
      setIsUploadingKey(null);
      e.target.value = '';
    }
  };

  const triggerClickSpinner = (id: string) => {
    setClickingItemId(id);
    window.setTimeout(() => {
      setClickingItemId((prev) => (prev === id ? null : prev));
    }, 320);
  };

  // Contact form state per block
  const [formState, setFormState] = useState<
    Record<
      string,
      {
        name: string;
        email: string;
        phone: string;
        message: string;
        consent: boolean;
        honeypot: string;
        submitting: boolean;
        submitted: boolean;
        error: string;
      }
    >
  >({});

  const getFormValues = (blockId: string) =>
    formState[blockId] || {
      name: '',
      email: '',
      phone: '',
      message: '',
      consent: true,
      honeypot: '',
      submitting: false,
      submitted: false,
      error: '',
    };

  const updateFormValue = (
    blockId: string,
    patch: Partial<ReturnType<typeof getFormValues>>
  ) => {
    setFormState((prev) => ({
      ...prev,
      [blockId]: { ...getFormValues(blockId), ...patch },
    }));
  };

  const handleImgError = (key: string) => {
    setFailedImages((prev) => ({ ...prev, [key]: true }));
  };

  const radiusClass =
    theme.buttonRadius === 'none'
      ? 'rounded-none'
      : theme.buttonRadius === 'sm'
      ? 'rounded-md'
      : theme.buttonRadius === 'lg'
      ? 'rounded-2xl'
      : theme.buttonRadius === 'full'
      ? 'rounded-full'
      : 'rounded-xl';

  const maxWidthClass =
    theme.maxWidth === 'sm'
      ? 'max-w-[480px]'
      : theme.maxWidth === 'lg'
      ? 'max-w-[820px]'
      : 'max-w-[640px]';

  const getButtonShadowStyle = (isHighlighted = false): string | undefined => {
    if (theme.buttonShadow === 'none') return undefined;
    if (theme.buttonShadow === 'sm') return '0 2px 8px rgba(0,0,0,0.28)';
    if (theme.buttonShadow === 'md') return '0 6px 18px rgba(0,0,0,0.4)';
    if (theme.buttonShadow === 'glow' || isHighlighted) {
      return `0 8px 24px -4px ${theme.primaryColor}66`;
    }
    return undefined;
  };

  const getCardHighlightClass = (): string => {
    if (theme.highlightEffect === 'subtle-scale') {
      return 'transition-all duration-200 hover:scale-[1.015]';
    }
    if (theme.highlightEffect === 'border-glow') {
      return 'transition-all duration-200 hover:-translate-y-0.5';
    }
    return 'transition-all duration-150';
  };

  const isLightBg =
    theme.backgroundType === 'solid'
      ? isLightHexColor(theme.backgroundColor)
      : theme.backgroundType === 'gradient'
      ? isLightHexColor(theme.gradientFrom) && isLightHexColor(theme.gradientTo)
      : false;

  const isLightCard = isLightHexColor(theme.cardBackground) || isLightBg;
  const primaryContrastText = getContrastTextForHex(theme.primaryColor);

  const getPrimaryActionColors = (isHighlight = true): React.CSSProperties => {
    if (theme.buttonStyle === 'outline') {
      return {
        backgroundColor: isHighlight
          ? `${theme.primaryColor}1A`
          : isLightCard
          ? 'rgba(15,23,42,0.04)'
          : 'transparent',
        border: `1.5px solid ${theme.primaryColor}`,
        color: theme.textColor,
        boxShadow: getButtonShadowStyle(isHighlight),
      };
    }
    if (theme.buttonStyle === 'soft') {
      return {
        backgroundColor: isHighlight ? `${theme.primaryColor}2E` : theme.cardBackground,
        border: `1px solid ${theme.primaryColor}66`,
        color: theme.textColor,
        boxShadow: getButtonShadowStyle(false),
      };
    }
    if (theme.buttonStyle === 'glass') {
      return {
        backgroundColor: isHighlight
          ? theme.primaryColor
          : isLightCard
          ? theme.cardBackground
          : 'rgba(255,255,255,0.1)',
        backdropFilter: 'blur(12px)',
        border: `1px solid ${
          isHighlight
            ? theme.primaryColor
            : isLightCard
            ? theme.cardBorderColor
            : 'rgba(255,255,255,0.22)'
        }`,
        color: isHighlight ? primaryContrastText : theme.textColor,
        boxShadow: getButtonShadowStyle(isHighlight),
      };
    }
    // Default 'solid'
    return {
      backgroundColor: isHighlight ? theme.primaryColor : theme.cardBackground,
      border: `1px solid ${isHighlight ? theme.primaryColor : theme.cardBorderColor}`,
      color: isHighlight ? primaryContrastText : theme.textColor,
      boxShadow: getButtonShadowStyle(isHighlight),
    };
  };

  const getSocialIcon = (platform: SocialPlatform) => {
    switch (platform) {
      case 'instagram':
        return <Instagram className="w-4 h-4 shrink-0" />;
      case 'whatsapp':
        return <MessageCircle className="w-4 h-4 shrink-0" />;
      case 'youtube':
        return <Youtube className="w-4 h-4 shrink-0" />;
      case 'linkedin':
        return <Linkedin className="w-4 h-4 shrink-0" />;
      case 'twitter':
        return <Twitter className="w-4 h-4 shrink-0" />;
      case 'github':
        return <Github className="w-4 h-4 shrink-0" />;
      case 'spotify':
      case 'tiktok':
        return <Music2 className="w-4 h-4 shrink-0" />;
      case 'facebook':
        return <Facebook className="w-4 h-4 shrink-0" />;
      case 'email':
        return <Mail className="w-4 h-4 shrink-0" />;
      case 'website':
      default:
        return <Globe className="w-4 h-4 shrink-0" />;
    }
  };

  const getSocialPlatformColor = (platform: SocialPlatform): string => {
    switch (platform) {
      case 'whatsapp':
        return isLightCard ? '#059669' : '#34d399';
      case 'instagram':
        return isLightCard ? '#db2777' : '#f472b6';
      case 'tiktok':
        return isLightCard ? '#0f172a' : '#ffffff';
      case 'youtube':
        return isLightCard ? '#dc2626' : '#f87171';
      case 'linkedin':
        return isLightCard ? '#2563eb' : '#60a5fa';
      default:
        return theme.primaryColor;
    }
  };

  const getLinkIcon = (iconName: string) => {
    switch (iconName) {
      case 'MessageCircle':
        return <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'Calendar':
        return <Calendar className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'Sparkles':
        return <Sparkles className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'Download':
        return <Download className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'Play':
        return <Play className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'ShieldCheck':
        return <ShieldCheck className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'Utensils':
        return <Utensils className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'FileText':
        return <FileText className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      case 'ArrowUpRight':
        return <ArrowUpRight className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
      default:
        return <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />;
    }
  };

  const handleOutboundClick = (url: string, label: string) => {
    if (isEditor) return;
    const isWa = url.includes('wa.me') || url.includes('whatsapp.com');
    recordPublicAnalyticsEvent(
      page,
      isWa ? 'whatsapp_click' : 'click',
      label
    );
  };

  const handleLeadSubmit = async (e: React.FormEvent, blockId: string, mode: string) => {
    e.preventDefault();
    if (isEditor) return;
    const current = getFormValues(blockId);

    if (current.honeypot) return;

    if (mode !== 'newsletter' && !current.name.trim()) {
      updateFormValue(blockId, { error: 'Por favor, informe seu nome.' });
      return;
    }
    if (!current.email.trim() && !current.phone.trim()) {
      updateFormValue(blockId, { error: 'Informe seu e-mail ou WhatsApp para contato.' });
      return;
    }
    if (!current.consent) {
      updateFormValue(blockId, {
        error: 'É necessário concordar com a política de privacidade.',
      });
      return;
    }

    updateFormValue(blockId, { submitting: true, error: '' });
    try {
      await submitPublicLead(page, {
        name: current.name.trim() || 'Inscrito Newsletter',
        email: current.email.trim(),
        phone: current.phone.trim(),
        message:
          current.message.trim() ||
          (mode === 'newsletter' ? 'Inscrição na Newsletter' : ''),
        consentAccepted: current.consent,
        sourceBlockId: blockId,
      });
      await recordPublicAnalyticsEvent(page, 'lead_submit', 'Formulário de Contato');
      updateFormValue(blockId, {
        submitting: false,
        submitted: true,
        name: '',
        email: '',
        phone: '',
        message: '',
      });
    } catch {
      updateFormValue(blockId, {
        submitting: false,
        error: 'Não foi possível enviar no momento. Tente novamente.',
      });
    }
  };

  const getContainerBackgroundStyle = (): React.CSSProperties => {
    const baseFont: React.CSSProperties = {
      fontFamily: `'${theme.fontFamily}', sans-serif`,
      color: theme.textColor,
    };

    if (theme.backgroundType === 'gradient') {
      return {
        ...baseFont,
        backgroundImage: `linear-gradient(${
          theme.gradientDirection || 'to bottom'
        }, ${theme.gradientFrom}, ${theme.gradientTo})`,
      };
    }

    return {
      ...baseFont,
      backgroundColor: theme.backgroundColor,
    };
  };

  const inlineFieldCls = isLightCard
    ? 'bg-transparent hover:bg-slate-900/[0.06] focus:bg-white/95 border border-transparent hover:border-slate-400/50 focus:border-emerald-500 rounded-lg px-1.5 py-0.5 transition-colors focus:outline-none focus:shadow-sm'
    : 'bg-transparent hover:bg-black/20 focus:bg-black/45 border border-transparent hover:border-white/25 focus:border-emerald-400 rounded-lg px-1.5 py-0.5 transition-colors focus:outline-none';

  const editorAddActionBtnCls =
    'w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border-2 border-dashed border-emerald-500/60 hover:border-emerald-400 text-xs sm:text-sm font-bold text-emerald-300 hover:text-emerald-200 flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all active:scale-[0.99]';

  const renderBlockContent = (block: PageBlock) => {
    switch (block.type) {
      // 1. PERFIL E IDENTIDADE
      case 'profile': {
        const d = block.data;
        const outerAvatarShapeCls =
          d.avatarShape === 'circle'
            ? 'rounded-full'
            : d.avatarShape === 'rounded'
            ? 'rounded-[26px]'
            : 'rounded-xl';

        const innerAvatarShapeCls =
          d.avatarShape === 'circle'
            ? 'rounded-full'
            : d.avatarShape === 'rounded'
            ? 'rounded-[20px]'
            : 'rounded-lg';

        const coverFailed = failedImages[`cover_${block.id}`];
        const avatarFailed = failedImages[`avatar_${block.id}`];

        return (
          <div className="w-full">
            {d.layout === 'banner' && (
              <div
                className="relative h-36 sm:h-44 w-full rounded-2xl overflow-hidden mb-[-44px] group/cover"
                style={{
                  backgroundColor: theme.cardBackground,
                  border: `1px solid ${theme.cardBorderColor}`,
                }}
              >
                {d.coverUrl && !coverFailed ? (
                  <img
                    src={d.coverUrl}
                    alt={d.name}
                    referrerPolicy="no-referrer"
                    onError={() => handleImgError(`cover_${block.id}`)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{
                      background: `linear-gradient(135deg, ${theme.cardBackground}, ${theme.primaryColor}33)`,
                    }}
                  />
                )}
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent pointer-events-none" />

                {canInlineEdit && (
                  <div
                    className="absolute top-3 left-3 z-20 flex items-center gap-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label className="px-2.5 py-1 rounded-lg bg-black/80 hover:bg-black text-[11px] font-semibold text-white border border-white/20 cursor-pointer flex items-center gap-1.5 shadow">
                      {isUploadingKey === `cover_${block.id}` ? (
                        <Spinner size="xs" />
                      ) : (
                        <Camera className="w-3 h-3 text-emerald-400" />
                      )}
                      <span>
                        {isUploadingKey === `cover_${block.id}` ? 'Enviando...' : 'Capa'}
                      </span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleInlineImageUpload(e, `cover_${block.id}`, 'covers', (url) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'profile'
                                ? { ...b, data: { ...b.data, coverUrl: url } }
                                : b
                            )
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setActivePopover((prev) =>
                          prev === `cover_url_${block.id}` ? null : `cover_url_${block.id}`
                        )
                      }
                      className="px-2 py-1 rounded-lg bg-black/80 hover:bg-black text-[11px] font-semibold text-slate-200 border border-white/20 cursor-pointer"
                    >
                      URL
                    </button>
                  </div>
                )}

                {d.statusText && !canInlineEdit && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white shadow">
                    {d.statusText}
                  </div>
                )}

                {canInlineEdit && (
                  <div
                    className="absolute top-3 right-3 z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <input
                      type="text"
                      value={d.statusText || ''}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'profile'
                            ? { ...b, data: { ...b.data, statusText: e.target.value } }
                            : b
                        )
                      }
                      placeholder="Selo de status..."
                      className="px-3 py-1 rounded-full bg-black/80 backdrop-blur-md border border-white/25 focus:border-emerald-400 text-[11px] font-bold text-white shadow focus:outline-none w-44 text-center"
                    />
                  </div>
                )}
              </div>
            )}

            {canInlineEdit && activePopover === `cover_url_${block.id}` && (
              <div
                className="mb-3 p-2.5 rounded-xl bg-slate-900/95 border border-slate-700 flex items-center gap-2 text-xs z-30 relative"
                onClick={(e) => e.stopPropagation()}
              >
                <span className="text-slate-400 shrink-0">URL Capa:</span>
                <input
                  type="text"
                  value={d.coverUrl}
                  onChange={(e) => {
                    setFailedImages((prev) => ({ ...prev, [`cover_${block.id}`]: false }));
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'profile'
                        ? { ...b, data: { ...b.data, coverUrl: e.target.value } }
                        : b
                    );
                  }}
                  placeholder="https://..."
                  className="flex-1 px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                />
                <button
                  type="button"
                  onClick={() => setActivePopover(null)}
                  className="p-1 text-slate-400 hover:text-white cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            <div
              className={`relative z-10 flex ${
                d.layout === 'split'
                  ? 'flex-row items-center gap-4 text-left p-4 sm:p-5 rounded-2xl'
                  : d.layout === 'compact'
                  ? 'flex-row items-center gap-3.5 text-left'
                  : 'flex-col items-center text-center'
              }`}
              style={
                d.layout === 'split'
                  ? {
                      backgroundColor: theme.cardBackground,
                      border: `1px solid ${theme.cardBorderColor}`,
                    }
                  : undefined
              }
            >
              {/* Avatar / App Icon */}
              <div className="relative shrink-0 group/avatar">
                <div
                  className={`${
                    d.layout === 'compact' || d.layout === 'split'
                      ? 'w-16 h-16 sm:w-20 sm:h-20'
                      : 'w-24 h-24 sm:w-28 sm:h-28'
                  } ${outerAvatarShapeCls} p-1.5 shadow-2xl overflow-hidden flex items-center justify-center`}
                  style={{
                    border: '1.5px solid rgba(255,255,255,0.22)',
                    background: `linear-gradient(135deg, ${theme.primaryColor}, ${theme.cardBackground})`,
                  }}
                >
                  {d.avatarUrl && !avatarFailed ? (
                    <img
                      src={d.avatarUrl}
                      alt={d.name}
                      referrerPolicy="no-referrer"
                      onError={() => handleImgError(`avatar_${block.id}`)}
                      className={`w-full h-full object-cover ${innerAvatarShapeCls}`}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center text-2xl font-bold text-white">
                      {(d.name || 'D')[0]?.toUpperCase()}
                    </div>
                  )}
                </div>

                {canInlineEdit && (
                  <div
                    className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 flex items-center gap-1 z-20"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <label
                      title="Enviar foto ou logotipo"
                      className="px-2 py-0.5 rounded-full bg-slate-900/95 hover:bg-emerald-500 text-white hover:text-slate-950 border border-white/25 text-[10px] font-bold cursor-pointer flex items-center gap-1 shadow-lg whitespace-nowrap transition-colors"
                    >
                      {isUploadingKey === `avatar_${block.id}` ? (
                        <Spinner size="xs" />
                      ) : (
                        <Camera className="w-2.5 h-2.5" />
                      )}
                      <span>Foto</span>
                      <input
                        type="file"
                        accept="image/*"
                        onChange={(e) =>
                          handleInlineImageUpload(e, `avatar_${block.id}`, 'avatars', (url) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'profile'
                                ? { ...b, data: { ...b.data, avatarUrl: url } }
                                : b
                            )
                          )
                        }
                        className="hidden"
                      />
                    </label>
                    <button
                      type="button"
                      title="Colar URL do avatar"
                      onClick={() =>
                        setActivePopover((prev) =>
                          prev === `avatar_url_${block.id}` ? null : `avatar_url_${block.id}`
                        )
                      }
                      className="p-1 rounded-full bg-slate-900/95 hover:bg-slate-800 text-slate-200 border border-white/25 cursor-pointer shadow-lg"
                    >
                      <Link2 className="w-2.5 h-2.5" />
                    </button>
                  </div>
                )}
              </div>

              <div
                className={
                  d.layout === 'centered' || d.layout === 'banner'
                    ? 'mt-4 w-full max-w-lg'
                    : 'flex-1 min-w-0'
                }
              >
                {canInlineEdit && activePopover === `avatar_url_${block.id}` && (
                  <div
                    className="mb-2.5 p-2 rounded-xl bg-slate-900/95 border border-slate-700 flex items-center gap-2 text-xs text-left"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <span className="text-slate-400 shrink-0">URL Logo:</span>
                    <input
                      type="text"
                      value={d.avatarUrl}
                      onChange={(e) => {
                        setFailedImages((prev) => ({
                          ...prev,
                          [`avatar_${block.id}`]: false,
                        }));
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'profile'
                            ? { ...b, data: { ...b.data, avatarUrl: e.target.value } }
                            : b
                        );
                      }}
                      placeholder="https://..."
                      className="flex-1 px-2 py-1 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}

                <div
                  className={`flex items-center gap-2 ${
                    d.layout === 'centered' || d.layout === 'banner'
                      ? 'justify-center'
                      : 'justify-start'
                  }`}
                >
                  {canInlineEdit ? (
                    <input
                      type="text"
                      value={d.name}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'profile'
                            ? { ...b, data: { ...b.data, name: e.target.value } }
                            : b
                        )
                      }
                      placeholder="Nome da Loja, Marca ou Profissional"
                      className={`text-xl sm:text-3xl font-extrabold tracking-tight w-full max-w-md ${
                        d.layout === 'centered' || d.layout === 'banner'
                          ? 'text-center'
                          : 'text-left'
                      } ${inlineFieldCls}`}
                      style={{ color: theme.textColor }}
                    />
                  ) : (
                    <h1
                      className="text-xl sm:text-3xl font-extrabold tracking-tight truncate"
                      style={{ color: theme.textColor, textWrap: 'balance' }}
                    >
                      {d.name}
                    </h1>
                  )}

                  {canInlineEdit ? (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'profile'
                            ? {
                                ...b,
                                data: { ...b.data, verifiedBadge: !b.data.verifiedBadge },
                              }
                            : b
                        );
                      }}
                      title={
                        d.verifiedBadge
                          ? 'Selo verificado ativo (clique para ocultar)'
                          : 'Ativar selo verificado'
                      }
                      className={`w-5 h-5 rounded-full inline-flex items-center justify-center text-[11px] font-bold shrink-0 cursor-pointer transition-all ${
                        d.verifiedBadge
                          ? 'bg-sky-500/25 border border-sky-400 text-sky-300'
                          : 'bg-slate-800/70 border border-slate-700 text-slate-500 opacity-60 hover:opacity-100'
                      }`}
                    >
                      ✓
                    </button>
                  ) : (
                    d.verifiedBadge && (
                      <span
                        className="w-5 h-5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[11px] font-bold shrink-0"
                        aria-label="Verificado"
                      >
                        ✓
                      </span>
                    )
                  )}
                </div>

                {canInlineEdit ? (
                  <input
                    type="text"
                    value={d.locationText || ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'profile'
                          ? { ...b, data: { ...b.data, locationText: e.target.value } }
                          : b
                      )
                    }
                    placeholder="Subtítulo, @arroba ou localização..."
                    className={`mt-1 text-xs sm:text-sm font-semibold tracking-tight w-full max-w-md ${
                      d.layout === 'centered' || d.layout === 'banner'
                        ? 'text-center mx-auto'
                        : 'text-left'
                    } ${inlineFieldCls}`}
                    style={{ color: theme.primaryColor }}
                  />
                ) : (
                  d.locationText && (
                    <p
                      className="mt-0.5 text-xs sm:text-sm font-semibold tracking-tight"
                      style={{ color: theme.primaryColor }}
                    >
                      {d.locationText}
                    </p>
                  )
                )}

                {canInlineEdit ? (
                  <textarea
                    rows={2}
                    value={d.bio}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'profile'
                          ? { ...b, data: { ...b.data, bio: e.target.value } }
                          : b
                      )
                    }
                    placeholder="Escreva uma descrição curta ou biografia..."
                    className={`mt-1.5 text-xs sm:text-sm leading-relaxed opacity-90 w-full resize-none ${
                      d.layout === 'centered' || d.layout === 'banner'
                        ? 'text-center'
                        : 'text-left'
                    } ${inlineFieldCls}`}
                    style={{ color: theme.secondaryTextColor }}
                  />
                ) : (
                  d.bio && (
                    <p
                      className="mt-2 text-xs sm:text-sm leading-relaxed opacity-90"
                      style={{ color: theme.secondaryTextColor }}
                    >
                      {d.bio}
                    </p>
                  )
                )}

                {d.layout !== 'banner' &&
                  (canInlineEdit ? (
                    <div
                      className={`mt-2 flex ${
                        d.layout === 'centered' ? 'justify-center' : 'justify-start'
                      }`}
                    >
                      <input
                        type="text"
                        value={d.statusText || ''}
                        onClick={(e) => e.stopPropagation()}
                        onChange={(e) =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'profile'
                              ? { ...b, data: { ...b.data, statusText: e.target.value } }
                              : b
                          )
                        }
                        placeholder="+ Aviso ou selo de destaque..."
                        className="px-3 py-1 rounded-full text-[11px] font-semibold border focus:outline-none focus:border-emerald-400 text-center w-64 max-w-full"
                        style={{
                          backgroundColor: `${theme.primaryColor}18`,
                          borderColor: `${theme.primaryColor}45`,
                          color: theme.textColor,
                        }}
                      />
                    </div>
                  ) : (
                    d.statusText && (
                      <div
                        className={`mt-2.5 inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold border ${
                          d.layout === 'centered' ? 'mx-auto' : ''
                        }`}
                        style={{
                          backgroundColor: `${theme.primaryColor}18`,
                          borderColor: `${theme.primaryColor}45`,
                          color: theme.textColor,
                        }}
                      >
                        {d.statusText}
                      </div>
                    )
                  ))}
              </div>
            </div>
          </div>
        );
      }

      // 2. LINKS E BOTÕES
      case 'links': {
        const d = block.data;
        return (
          <div className="w-full space-y-3">
            {canInlineEdit ? (
              <input
                type="text"
                value={d.sectionTitle || ''}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateBlock!(block.id, (b) =>
                    b.type === 'links'
                      ? { ...b, data: { ...b.data, sectionTitle: e.target.value } }
                      : b
                  )
                }
                placeholder="Título da seção de links (opcional)..."
                className={`text-base font-bold tracking-tight w-full ${inlineFieldCls}`}
                style={{ color: theme.textColor }}
              />
            ) : (
              d.sectionTitle && (
                <h2
                  className="text-base font-bold tracking-tight mb-2"
                  style={{ color: theme.textColor }}
                >
                  {d.sectionTitle}
                </h2>
              )
            )}

            <div className="flex flex-col gap-3">
              {d.items.map((item) => {
                const styleProps = getPrimaryActionColors(item.highlight);
                const animCls =
                  item.animation === 'pulse'
                    ? 'animate-pulse'
                    : item.animation === 'lift'
                    ? 'hover:-translate-y-1'
                    : item.animation === 'glow'
                    ? 'ring-2 ring-white/20'
                    : 'hover:-translate-y-0.5';

                if (canInlineEdit) {
                  const isPopoverOpen = activePopover === `link_${item.id}`;
                  return (
                    <div key={item.id} className="space-y-1.5">
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className={`flex items-center justify-between gap-3 px-4 py-3.5 ${radiusClass} transition-all duration-150`}
                        style={styleProps}
                      >
                        <div className="flex items-center gap-2.5 min-w-0 flex-1">
                          <button
                            type="button"
                            onClick={() =>
                              setActivePopover(isPopoverOpen ? null : `link_${item.id}`)
                            }
                            title="Configurar URL, ícone e estilo do botão"
                            className="p-2 rounded-xl shrink-0 cursor-pointer hover:ring-2 hover:ring-white/40 transition-all"
                            style={{
                              backgroundColor: item.highlight
                                ? 'rgba(0,0,0,0.22)'
                                : `${theme.primaryColor}24`,
                              color: item.highlight ? '#FFFFFF' : theme.primaryColor,
                            }}
                          >
                            {getLinkIcon(item.icon)}
                          </button>
                          <div className="min-w-0 flex-1 text-left space-y-0.5">
                            <input
                              type="text"
                              value={item.title}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'links'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((i) =>
                                            i.id === item.id
                                              ? { ...i, title: e.target.value }
                                              : i
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="Texto do botão..."
                              className={`font-bold w-full text-sm sm:text-base ${inlineFieldCls}`}
                              style={{
                                color: styleProps.color,
                              }}
                            />
                            <input
                              type="text"
                              value={item.subtitle}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'links'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((i) =>
                                            i.id === item.id
                                              ? { ...i, subtitle: e.target.value }
                                              : i
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="Subtítulo opcional..."
                              className={`text-[11px] sm:text-xs w-full opacity-90 ${inlineFieldCls}`}
                              style={{
                                color: item.highlight
                                  ? '#FFFFFF'
                                  : theme.secondaryTextColor,
                              }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() =>
                              setActivePopover(isPopoverOpen ? null : `link_${item.id}`)
                            }
                            title="Editar link e ícone"
                            className={`p-1.5 rounded-lg border text-[11px] cursor-pointer transition-colors ${
                              isPopoverOpen
                                ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                : 'bg-black/35 text-white border-white/20 hover:bg-black/60'
                            }`}
                          >
                            <Link2 className="w-3.5 h-3.5" />
                          </button>
                          {d.items.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'links'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.filter(
                                            (i) => i.id !== item.id
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              title="Remover botão"
                              className="p-1.5 rounded-lg bg-black/35 hover:bg-rose-600 text-white border border-white/20 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isPopoverOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="p-3 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-200 space-y-2.5 shadow-xl"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-semibold text-emerald-400">
                              Configuração do Botão
                            </span>
                            <button
                              type="button"
                              onClick={() => setActivePopover(null)}
                              className="text-slate-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                          <div>
                            <label className="block text-[11px] text-slate-400 mb-1">
                              URL de Destino (WhatsApp, Site, Checkout)
                            </label>
                            <input
                              type="text"
                              value={item.url}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'links'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((i) =>
                                            i.id === item.id
                                              ? { ...i, url: e.target.value }
                                              : i
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="https://wa.me/55..."
                              className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                            />
                          </div>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Ícone
                              </label>
                              <select
                                value={item.icon || 'ExternalLink'}
                                onChange={(e) =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'links'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((i) =>
                                              i.id === item.id
                                                ? { ...i, icon: e.target.value }
                                                : i
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white"
                              >
                                <option value="ExternalLink">Link</option>
                                <option value="MessageCircle">WhatsApp</option>
                                <option value="ShoppingBag">Sacola</option>
                                <option value="Calendar">Agenda</option>
                                <option value="Sparkles">Destaque</option>
                                <option value="Play">Play</option>
                                <option value="ShieldCheck">Garantia</option>
                                <option value="Utensils">Cardápio</option>
                                <option value="Download">Download</option>
                                <option value="ArrowUpRight">Seta</option>
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] text-slate-400 mb-0.5">
                                Selo Curto
                              </label>
                              <input
                                type="text"
                                value={item.badgeText || ''}
                                onChange={(e) =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'links'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((i) =>
                                              i.id === item.id
                                                ? { ...i, badgeText: e.target.value }
                                                : i
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                placeholder="Ex: VIP"
                                className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white"
                              />
                            </div>
                            <div className="flex items-end">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'links'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((i) =>
                                              i.id === item.id
                                                ? { ...i, highlight: !i.highlight }
                                                : i
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                className={`w-full py-1 px-2 rounded border font-semibold cursor-pointer ${
                                  item.highlight
                                    ? 'bg-emerald-500 text-slate-950 border-emerald-400'
                                    : 'bg-slate-950 text-slate-300 border-slate-800'
                                }`}
                              >
                                {item.highlight ? '★ Destacado' : 'Destacar'}
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                }

                return (
                  <a
                    key={item.id}
                    href={isEditor ? undefined : item.url}
                    target={isEditor ? undefined : '_blank'}
                    rel="noopener noreferrer"
                    onClick={(e) => {
                      triggerClickSpinner(`link_${item.id}`);
                      if (isEditor) {
                        e.preventDefault();
                        return;
                      }
                      handleOutboundClick(item.url, item.title);
                    }}
                    className={`group flex items-center justify-between gap-4 px-5 py-4 ${radiusClass} transition-all duration-150 ${animCls} active:scale-[0.99]`}
                    style={styleProps}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                      <span
                        className="p-2 rounded-xl shrink-0"
                        style={{
                          backgroundColor: item.highlight
                            ? 'rgba(0,0,0,0.22)'
                            : `${theme.primaryColor}24`,
                          color: item.highlight ? '#FFFFFF' : theme.primaryColor,
                        }}
                      >
                        {getLinkIcon(item.icon)}
                      </span>
                      <div className="min-w-0 text-left">
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-sm sm:text-base truncate">
                            {item.title}
                          </span>
                          {item.badgeText && (
                            <span
                              className="text-[11px] font-semibold opacity-95 shrink-0"
                              style={{
                                color: item.highlight ? '#FFFFFF' : theme.primaryColor,
                              }}
                            >
                              · {item.badgeText}
                            </span>
                          )}
                        </div>
                        {item.subtitle && (
                          <p
                            className="text-[11px] sm:text-xs truncate mt-0.5 opacity-85"
                            style={{
                              color: item.highlight
                                ? '#FFFFFF'
                                : theme.secondaryTextColor,
                            }}
                          >
                            {item.subtitle}
                          </p>
                        )}
                      </div>
                    </div>
                    {clickingItemId === `link_${item.id}` ? (
                      <Spinner size="sm" className="opacity-90 shrink-0" />
                    ) : (
                      <ArrowUpRight className="w-4 h-4 shrink-0 opacity-85 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                    )}
                  </a>
                );
              })}
            </div>

            {canInlineEdit && (
              <div onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  onClick={() =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'links'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: [
                                ...b.data.items,
                                {
                                  id: inlineId('lnk'),
                                  title: 'Novo Botão de Ação',
                                  subtitle: 'Clique para editar texto e link',
                                  url: 'https://wa.me/5511999999999',
                                  icon: 'MessageCircle',
                                  highlight: false,
                                  animation: 'lift',
                                },
                              ],
                            },
                          }
                        : b
                    )
                  }
                  className={editorAddActionBtnCls}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Adicionar Botão de Ação</span>
                </button>
              </div>
            )}
          </div>
        );
      }

      // 3. REDES SOCIAIS
      case 'social': {
        const d = block.data;
        const isCircularDock = d.presentation === 'dock';
        const isFullRow = d.presentation === 'row';
        const isGrid = d.presentation === 'grid';
        const containerCls = isGrid
          ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full'
          : isFullRow
          ? 'flex flex-col gap-2 w-full'
          : isCircularDock
          ? 'flex flex-wrap items-center justify-center gap-3.5'
          : 'flex flex-wrap items-center justify-center gap-2';

        const editingSocialItem = canInlineEdit
          ? d.items.find((s) => activePopover === `social_${s.id}`) || null
          : null;

        return (
          <div className="w-full flex flex-col items-center gap-2.5 py-1">
            {canInlineEdit && (
              <div
                className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[10px]"
                onClick={(e) => e.stopPropagation()}
              >
                {(
                  [
                    { id: 'dock', label: 'Dock' },
                    { id: 'pills', label: 'Pílulas' },
                    { id: 'row', label: 'Linha' },
                    { id: 'grid', label: 'Grade' },
                  ] as const
                ).map((pres) => (
                  <button
                    key={pres.id}
                    type="button"
                    onClick={() =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'social'
                          ? { ...b, data: { ...b.data, presentation: pres.id } }
                          : b
                      )
                    }
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      d.presentation === pres.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {pres.label}
                  </button>
                ))}
              </div>
            )}

            <div className={containerCls}>
              {d.items.map((soc) => {
                const iconColor = getSocialPlatformColor(soc.platform);
                const isEditingThis =
                  canInlineEdit && activePopover === `social_${soc.id}`;

                const itemLayoutCls = isCircularDock
                  ? `w-12 h-12 rounded-full border flex items-center justify-center shadow-md transition-all ${
                      isEditingThis
                        ? 'border-emerald-400 ring-2 ring-emerald-400/40'
                        : ''
                    }`
                  : isFullRow
                  ? `w-full flex items-center justify-between gap-3 px-4 py-3 text-xs sm:text-sm font-semibold transition-all ${radiusClass} ${
                      isEditingThis ? 'ring-2 ring-emerald-400' : ''
                    }`
                  : isGrid
                  ? `flex flex-col items-center justify-center gap-1.5 px-3 py-3.5 text-xs font-semibold text-center transition-all ${radiusClass} ${
                      isEditingThis ? 'ring-2 ring-emerald-400' : ''
                    }`
                  : `flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold transition-all rounded-full ${
                      isEditingThis ? 'ring-2 ring-emerald-400' : ''
                    }`;

                if (canInlineEdit) {
                  return (
                    <button
                      key={soc.id}
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setActivePopover(isEditingThis ? null : `social_${soc.id}`);
                      }}
                      title={`Editar ${soc.label || soc.platform}`}
                      className={`${itemLayoutCls} cursor-pointer`}
                      style={{
                        backgroundColor: theme.cardBackground,
                        border: `1.5px solid ${
                          isEditingThis ? '#34d399' : theme.cardBorderColor
                        }`,
                        color: isCircularDock ? iconColor : theme.textColor,
                      }}
                    >
                      {isFullRow ? (
                        <>
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span style={{ color: iconColor }} className="shrink-0">
                              {getSocialIcon(soc.platform)}
                            </span>
                            <span className="truncate">
                              {soc.label || soc.platform}
                            </span>
                          </div>
                          <ArrowUpRight className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        </>
                      ) : (
                        <>
                          <span style={{ color: iconColor }}>
                            {getSocialIcon(soc.platform)}
                          </span>
                          {!isCircularDock && (
                            <span className="whitespace-nowrap truncate max-w-full">
                              {soc.label || soc.platform}
                            </span>
                          )}
                        </>
                      )}
                    </button>
                  );
                }

                return (
                  <a
                    key={soc.id}
                    href={isEditor ? undefined : soc.url}
                    target={isEditor ? undefined : '_blank'}
                    rel="noopener noreferrer"
                    title={soc.label || soc.platform}
                    onClick={(e) => {
                      triggerClickSpinner(`soc_${soc.id}`);
                      if (isEditor) {
                        e.preventDefault();
                        return;
                      }
                      handleOutboundClick(soc.url, soc.label || soc.platform);
                    }}
                    className={`${itemLayoutCls} duration-150 hover:-translate-y-0.5 active:scale-[0.98]`}
                    style={{
                      backgroundColor: theme.cardBackground,
                      border: `1.5px solid ${theme.cardBorderColor}`,
                      color: isCircularDock ? iconColor : theme.textColor,
                    }}
                  >
                    {isFullRow ? (
                      <>
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span style={{ color: iconColor }} className="shrink-0">
                            {clickingItemId === `soc_${soc.id}` ? (
                              <Spinner size="xs" />
                            ) : (
                              getSocialIcon(soc.platform)
                            )}
                          </span>
                          <span className="truncate">
                            {soc.label || soc.platform}
                          </span>
                        </div>
                        <ArrowUpRight className="w-4 h-4 opacity-70 shrink-0" />
                      </>
                    ) : (
                      <>
                        <span style={{ color: iconColor }}>
                          {clickingItemId === `soc_${soc.id}` ? (
                            <Spinner size="xs" />
                          ) : (
                            getSocialIcon(soc.platform)
                          )}
                        </span>
                        {!isCircularDock && (
                          <span className="whitespace-nowrap truncate max-w-full">
                            {soc.label || soc.platform}
                          </span>
                        )}
                      </>
                    )}
                  </a>
                );
              })}

              {canInlineEdit && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    const newSocId = inlineId('soc');
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'social'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: [
                                ...b.data.items,
                                {
                                  id: newSocId,
                                  platform: 'instagram',
                                  url: 'https://instagram.com/',
                                  label: 'Instagram',
                                },
                              ],
                            },
                          }
                        : b
                    );
                    setActivePopover(`social_${newSocId}`);
                  }}
                  title="Adicionar rede social"
                  className={
                    isCircularDock
                      ? 'w-12 h-12 rounded-full border-2 border-dashed border-emerald-500/70 hover:border-emerald-400 bg-slate-900 flex items-center justify-center text-emerald-300 hover:text-emerald-200 shadow-md cursor-pointer'
                      : 'px-3.5 py-2.5 rounded-full border-2 border-dashed border-emerald-500/70 hover:border-emerald-400 bg-slate-900 text-xs font-bold text-emerald-300 hover:text-emerald-200 flex items-center gap-1.5 shadow-md cursor-pointer'
                  }
                >
                  <Plus className="w-4 h-4" />
                  {!isCircularDock && <span>Adicionar Rede</span>}
                </button>
              )}
            </div>

            {editingSocialItem && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="w-full p-3 rounded-xl bg-slate-900/95 border border-slate-700 text-xs text-slate-200 space-y-2 shadow-xl"
              >
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-emerald-400">
                    Editar Canal Social
                  </span>
                  <div className="flex items-center gap-2">
                    {d.items.length > 1 && (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'social'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.filter(
                                      (s) => s.id !== editingSocialItem.id
                                    ),
                                  },
                                }
                              : b
                          );
                          setActivePopover(null);
                        }}
                        className="text-rose-400 hover:underline cursor-pointer"
                      >
                        Remover
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setActivePopover(null)}
                      className="text-slate-400 hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <select
                    value={editingSocialItem.platform}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'social'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((s) =>
                                  s.id === editingSocialItem.id
                                    ? {
                                        ...s,
                                        platform: e.target.value as SocialPlatform,
                                      }
                                    : s
                                ),
                              },
                            }
                          : b
                      )
                    }
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  >
                    <option value="whatsapp">WhatsApp</option>
                    <option value="instagram">Instagram</option>
                    <option value="tiktok">TikTok</option>
                    <option value="youtube">YouTube</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="facebook">Facebook</option>
                    <option value="twitter">X / Twitter</option>
                    <option value="spotify">Spotify</option>
                    <option value="github">GitHub</option>
                    <option value="email">E-mail</option>
                    <option value="website">Site</option>
                  </select>
                  <input
                    type="text"
                    value={editingSocialItem.label}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'social'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((s) =>
                                  s.id === editingSocialItem.id
                                    ? { ...s, label: e.target.value }
                                    : s
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Rótulo (Ex: @suaempresa)"
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                  />
                  <input
                    type="text"
                    value={editingSocialItem.url}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'social'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((s) =>
                                  s.id === editingSocialItem.id
                                    ? { ...s, url: e.target.value }
                                    : s
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="https://..."
                    className="px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>
            )}
          </div>
        );
      }

      // 4. PRODUTOS E CATÁLOGO
      case 'products': {
        const d = block.data;
        const rawCols = d.columns || 1;
        const cols: 1 | 2 | 3 =
          rawCols > maxProductColumns ? maxProductColumns : rawCols;
        const gridCols =
          cols === 1
            ? 'grid-cols-1 gap-4'
            : cols === 3
            ? 'grid-cols-3 gap-2 sm:gap-3'
            : 'grid-cols-2 gap-2.5 sm:gap-3.5';

        const imgHeightCls =
          cols === 1
            ? 'h-48 sm:h-52'
            : cols === 2
            ? 'h-32 sm:h-40'
            : 'h-24 sm:h-32';

        const bodyPadCls =
          cols === 1 ? 'p-4 gap-3' : cols === 2 ? 'p-3 gap-2' : 'p-2 sm:p-2.5 gap-1.5';

        const titleSizeCls =
          cols === 1
            ? 'text-base sm:text-lg'
            : cols === 2
            ? 'text-xs sm:text-sm'
            : 'text-[11px] sm:text-xs';

        const currentEditMode = canInlineEdit
          ? productEditViewByBlock[block.id] || 'grid'
          : 'grid';
        const bulkText = bulkTextByBlock[block.id] ?? '';
        const batchWaNumber = blockWhatsAppByBlock[block.id] ?? '';
        const batchBuyLabel =
          blockBuyLabelByBlock[block.id] ??
          (d.items[0]?.buyLabel || 'Pedir no WhatsApp');

        const handleAddSingleProduct = () => {
          if (d.items.length >= maxProductsPerBlock) {
            onPlanLimitWarning?.(
              `Limite de ${maxProductsPerBlock} itens por vitrine atingido no seu plano atual.`
            );
            return;
          }
          const lastItem = d.items[d.items.length - 1] || d.items[0];
          const nextNum = d.items.length + 1;
          const nextName = `Produto ${nextNum}`;
          const nextPrice = lastItem?.price || 'R$ 29,90';
          const nextUrl = batchWaNumber.trim()
            ? buildWhatsAppProductOrderUrl(batchWaNumber, nextName, nextPrice)
            : lastItem?.buyUrl || 'https://wa.me/5511999999999';

          onUpdateBlock!(block.id, (b) =>
            b.type === 'products'
              ? {
                  ...b,
                  data: {
                    ...b.data,
                    items: [
                      ...b.data.items,
                      {
                        id: inlineId('prd'),
                        image:
                          lastItem?.image ||
                          'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
                        name: nextName,
                        description: '',
                        price: nextPrice,
                        promoBadge: '',
                        buyLabel: lastItem?.buyLabel || 'Comprar',
                        buyUrl: nextUrl,
                      },
                    ],
                  },
                }
              : b
          );
        };

        const handleDuplicateProduct = (prodIndex: number) => {
          if (d.items.length >= maxProductsPerBlock) {
            onPlanLimitWarning?.(
              `Limite de ${maxProductsPerBlock} itens por vitrine atingido no seu plano atual.`
            );
            return;
          }
          const source = d.items[prodIndex];
          if (!source) return;
          const copy = {
            ...source,
            id: inlineId('prd'),
            name: `${source.name} (Cópia)`,
          };
          onUpdateBlock!(block.id, (b) => {
            if (b.type !== 'products') return b;
            const nextItems = [...b.data.items];
            nextItems.splice(prodIndex + 1, 0, copy);
            return {
              ...b,
              data: {
                ...b.data,
                items: nextItems,
              },
            };
          });
          showProductToast('Produto duplicado! Basta trocar o nome ou valor.');
        };

        return (
          <div className="w-full space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {canInlineEdit ? (
                <input
                  type="text"
                  value={d.sectionTitle}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'products'
                        ? { ...b, data: { ...b.data, sectionTitle: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Título da vitrine..."
                  className={`text-base sm:text-lg font-bold tracking-tight flex-1 min-w-[160px] ${inlineFieldCls}`}
                  style={{ color: theme.textColor }}
                />
              ) : d.sectionTitle ? (
                <h2
                  className="text-base sm:text-lg font-bold tracking-tight"
                  style={{ color: theme.textColor }}
                >
                  {d.sectionTitle}
                </h2>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2 shrink-0">
                {canInlineEdit && (
                  <div
                    className="flex items-center gap-1 p-1 rounded-xl bg-slate-900 border border-slate-700 shadow-sm"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {([1, 2, 3] as const).map((c) => {
                      const locked = c > maxProductColumns;
                      return (
                        <button
                          key={c}
                          type="button"
                          onClick={() => {
                            if (locked) {
                              onPlanLimitWarning?.(
                                `A grade de ${c} produtos por linha é liberada a partir do plano Profissional.`
                              );
                              return;
                            }
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'products'
                                ? { ...b, data: { ...b.data, columns: c } }
                                : b
                            );
                          }}
                          title={
                            locked
                              ? `Disponível no plano Profissional`
                              : `Exibir ${c} ${c === 1 ? 'produto' : 'produtos'} por linha`
                          }
                          className={`px-2 py-1 rounded-lg text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-0.5 ${
                            locked
                              ? 'text-slate-500 opacity-75'
                              : cols === c
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-slate-200 hover:text-white'
                          }`}
                        >
                          {locked && <Lock className="w-2.5 h-2.5 text-amber-400" />}
                          <span>{c}x</span>
                        </button>
                      );
                    })}
                  </div>
                )}

                <span
                  className="text-xs font-mono tabular-nums opacity-80 whitespace-nowrap"
                  style={{ color: theme.secondaryTextColor }}
                >
                  {d.items.length} {d.items.length === 1 ? 'item' : 'itens'}
                </span>
              </div>
            </div>

            {/* ERGONOMIC CREATIVE MODE SWITCHER FOR PRODUCTS (SOLVES MOBILE VISUAL FATIGUE) */}
            {canInlineEdit && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="p-2 rounded-2xl bg-slate-900/95 border border-slate-700/90 shadow-lg space-y-2"
              >
                <div className="grid grid-cols-3 gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setProductEditViewByBlock((prev) => ({
                        ...prev,
                        [block.id]: 'grid',
                      }))
                    }
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      currentEditMode === 'grid'
                        ? 'bg-emerald-500 text-slate-950 shadow'
                        : 'bg-slate-950/80 text-slate-300 hover:text-white border border-slate-800'
                    }`}
                  >
                    <ShoppingBag className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Grade Visual ({cols}x)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProductEditViewByBlock((prev) => ({
                        ...prev,
                        [block.id]: 'quick',
                      }))
                    }
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      currentEditMode === 'quick'
                        ? 'bg-emerald-500 text-slate-950 shadow'
                        : 'bg-slate-950/80 text-emerald-300 hover:text-white border border-emerald-500/40'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">Lista Rápida ({d.items.length})</span>
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setProductEditViewByBlock((prev) => ({
                        ...prev,
                        [block.id]: 'bulk',
                      }))
                    }
                    className={`min-h-[38px] px-2.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer transition-all ${
                      currentEditMode === 'bulk'
                        ? 'bg-indigo-500 text-white shadow'
                        : 'bg-slate-950/80 text-indigo-300 hover:text-white border border-indigo-500/40'
                    }`}
                  >
                    <Plus className="w-3.5 h-3.5 shrink-0" />
                    <span className="truncate">+ Lote & Whats</span>
                  </button>
                </div>

                {productBatchToast && (
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-500/15 border border-emerald-500/40 text-emerald-300 text-[11px] font-bold flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                    <span>{productBatchToast}</span>
                  </div>
                )}
              </div>
            )}

            {/* MODE 1: BULK ADD & 1-CLICK WHATSAPP SYNC FOR ALL PRODUCTS */}
            {canInlineEdit && currentEditMode === 'bulk' && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="p-3.5 sm:p-4 rounded-2xl bg-slate-900 border-2 border-indigo-500/50 text-slate-100 space-y-4 shadow-xl"
              >
                {/* 1-Click WhatsApp & Button Label Sync */}
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-emerald-300 flex items-center gap-1.5">
                      <MessageCircle className="w-4 h-4" />
                      <span>1. Aplicar WhatsApp e Botão em TODOS os Produtos</span>
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Digite seu WhatsApp uma única vez. Cada produto gerará automaticamente a mensagem de pedido com nome e valor!
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="tel"
                      value={batchWaNumber}
                      onChange={(e) =>
                        setBlockWhatsAppByBlock((prev) => ({
                          ...prev,
                          [block.id]: e.target.value,
                        }))
                      }
                      placeholder="WhatsApp c/ DDD (Ex: 11 99999-9999)"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                    <input
                      type="text"
                      value={batchBuyLabel}
                      onChange={(e) =>
                        setBlockBuyLabelByBlock((prev) => ({
                          ...prev,
                          [block.id]: e.target.value,
                        }))
                      }
                      placeholder="Texto do botão (Ex: Pedir Agora)"
                      className="w-full min-h-[42px] px-3 py-2 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateBlock!(block.id, (b) => {
                        if (b.type !== 'products') return b;
                        return {
                          ...b,
                          data: {
                            ...b.data,
                            items: b.data.items.map((p) => ({
                              ...p,
                              buyLabel: batchBuyLabel.trim() || p.buyLabel || 'Comprar',
                              buyUrl: batchWaNumber.trim()
                                ? buildWhatsAppProductOrderUrl(
                                    batchWaNumber,
                                    p.name,
                                    p.price
                                  )
                                : p.buyUrl,
                            })),
                          },
                        };
                      });
                      showProductToast(
                        `WhatsApp e botão atualizados nos ${d.items.length} produtos!`
                      );
                    }}
                    className="w-full min-h-[42px] py-2.5 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs cursor-pointer transition-colors"
                  >
                    Aplicar nos {d.items.length} Produtos Agora
                  </button>
                </div>

                {/* Multi-line Bulk Product Creator */}
                <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5">
                  <span className="text-xs font-extrabold text-indigo-300 block">
                    2. Cadastrar Vários Produtos de Uma Só Vez (1 por linha)
                  </span>
                  <p className="text-[11px] text-slate-400">
                    Digite apenas <strong>Nome - Valor</strong> (não precisa digitar R$):
                  </p>
                  <textarea
                    rows={5}
                    value={bulkText}
                    onChange={(e) =>
                      setBulkTextByBlock((prev) => ({
                        ...prev,
                        [block.id]: e.target.value,
                      }))
                    }
                    placeholder={`Gelatto Pistache - 24,90\nGelatto Morango Real - 19,90\nCasquinha Trufada - 16\nCombo Família 1 Litro - 69,90`}
                    className="w-full p-3 rounded-xl bg-slate-900 border border-slate-700 text-xs sm:text-sm text-white font-mono leading-relaxed focus:outline-none focus:border-indigo-400"
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseBulkProductsText({
                          rawText: bulkText,
                          defaultImage: d.items[0]?.image,
                          defaultBuyLabel: batchBuyLabel || 'Comprar',
                          whatsappRaw: batchWaNumber,
                        });
                        if (parsed.length === 0) {
                          onPlanLimitWarning?.(
                            'Digite pelo menos 1 linha com Nome - Valor.'
                          );
                          return;
                        }
                        const available = Math.max(0, maxProductsPerBlock - d.items.length);
                        if (available === 0) {
                          onPlanLimitWarning?.(
                            `Limite de ${maxProductsPerBlock} produtos atingido.`
                          );
                          return;
                        }
                        const toAdd = parsed.slice(0, available);
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'products'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: [...b.data.items, ...toAdd],
                                },
                              }
                            : b
                        );
                        setBulkTextByBlock((prev) => ({ ...prev, [block.id]: '' }));
                        setProductEditViewByBlock((prev) => ({
                          ...prev,
                          [block.id]: 'quick',
                        }));
                        showProductToast(
                          `${toAdd.length} produtos adicionados! Confira na Lista Rápida.`
                        );
                      }}
                      className="min-h-[42px] py-2.5 px-3 rounded-xl bg-indigo-500 hover:bg-indigo-400 text-white font-extrabold text-xs cursor-pointer transition-colors"
                    >
                      + Somar à Vitrine Atual
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const parsed = parseBulkProductsText({
                          rawText: bulkText,
                          defaultImage: d.items[0]?.image,
                          defaultBuyLabel: batchBuyLabel || 'Comprar',
                          whatsappRaw: batchWaNumber,
                        });
                        if (parsed.length === 0) {
                          onPlanLimitWarning?.(
                            'Digite pelo menos 1 linha com Nome - Valor.'
                          );
                          return;
                        }
                        const toSet = parsed.slice(0, maxProductsPerBlock);
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'products'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: toSet,
                                },
                              }
                            : b
                        );
                        setBulkTextByBlock((prev) => ({ ...prev, [block.id]: '' }));
                        setProductEditViewByBlock((prev) => ({
                          ...prev,
                          [block.id]: 'quick',
                        }));
                        showProductToast(
                          `Vitrine substituída por ${toSet.length} novos produtos!`
                        );
                      }}
                      className="min-h-[42px] py-2.5 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-bold text-xs cursor-pointer transition-colors"
                    >
                      Substituir Todos os Produtos
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* MODE 2: QUICK ERGONOMIC LIST EDITOR (FULL-WIDTH CARDS, LARGE BUTTONS, AUTO R$) */}
            {canInlineEdit && currentEditMode === 'quick' && (
              <div onClick={(e) => e.stopPropagation()} className="space-y-2.5">
                {d.items.map((prod, idx) => {
                  const imgFailed = failedImages[`prod_${prod.id}`];
                  return (
                    <div
                      key={prod.id}
                      className="p-3 rounded-2xl bg-slate-900/95 border border-slate-700 text-slate-100 space-y-2.5 shadow-lg"
                    >
                      <div className="flex items-start gap-3">
                        {/* Large 60x60 Tap-to-Upload Photo Thumbnail */}
                        <label
                          title="Toque para enviar foto do produto"
                          className="relative w-16 h-16 rounded-xl overflow-hidden bg-slate-950 border border-slate-700 hover:border-emerald-400 shrink-0 cursor-pointer group/qimg flex items-center justify-center"
                        >
                          {prod.image && !imgFailed ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              onError={() => handleImgError(`prod_${prod.id}`)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <ShoppingBag className="w-6 h-6 text-emerald-400" />
                          )}
                          <div className="absolute inset-0 bg-black/55 flex flex-col items-center justify-center text-[9px] font-bold text-white">
                            {isUploadingKey === `prod_${prod.id}` ? (
                              <Spinner size="xs" />
                            ) : (
                              <>
                                <Camera className="w-3.5 h-3.5 text-emerald-400 mb-0.5" />
                                <span>Foto</span>
                              </>
                            )}
                          </div>
                          <input
                            type="file"
                            accept="image/*"
                            onChange={(e) =>
                              handleInlineImageUpload(
                                e,
                                `prod_${prod.id}`,
                                'products',
                                (url) =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'products'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((p) =>
                                              p.id === prod.id
                                                ? { ...p, image: url }
                                                : p
                                            ),
                                          },
                                        }
                                      : b
                                  )
                              )
                            }
                            className="hidden"
                          />
                        </label>

                        {/* Full-width Product Name & Action Buttons */}
                        <div className="flex-1 min-w-0 space-y-2">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="px-2 py-0.5 rounded-md bg-slate-800 text-emerald-400 font-mono text-[10px] font-bold">
                              Item #{idx + 1}
                            </span>
                            <div className="flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleDuplicateProduct(idx)}
                                title="Duplicar este produto"
                                className="min-h-[32px] px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                              >
                                <Copy className="w-3 h-3 text-emerald-400" />
                                <span>Duplicar</span>
                              </button>
                              {d.items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateBlock!(block.id, (b) =>
                                      b.type === 'products'
                                        ? {
                                            ...b,
                                            data: {
                                              ...b.data,
                                              items: b.data.items.filter(
                                                (p) => p.id !== prod.id
                                              ),
                                            },
                                          }
                                        : b
                                    )
                                  }
                                  title="Excluir produto"
                                  className="min-h-[32px] px-2.5 py-1 rounded-lg bg-rose-500/20 hover:bg-rose-600 text-rose-300 hover:text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Excluir</span>
                                </button>
                              )}
                            </div>
                          </div>

                          <input
                            type="text"
                            value={prod.name}
                            onFocus={(e) => {
                              if (
                                prod.name.startsWith('Novo Item') ||
                                prod.name.startsWith('Produto ')
                              ) {
                                e.currentTarget.select();
                              }
                            }}
                            onChange={(e) =>
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'products'
                                  ? {
                                      ...b,
                                      data: {
                                        ...b.data,
                                        items: b.data.items.map((p) =>
                                          p.id === prod.id
                                            ? { ...p, name: e.target.value }
                                            : p
                                        ),
                                      },
                                    }
                                  : b
                              )
                            }
                            placeholder="Nome do produto ou sabor..."
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 text-sm font-bold text-white focus:outline-none"
                          />
                        </div>
                      </div>

                      {/* Smart Price Bar with Auto R$ Formatting & Quick Steppers */}
                      <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 pt-1">
                        <div className="sm:col-span-7 flex items-center gap-1.5">
                          <div className="relative flex-1">
                            <input
                              type="text"
                              inputMode="decimal"
                              value={prod.price}
                              onFocus={(e) => e.currentTarget.select()}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'products'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((p) =>
                                            p.id === prod.id
                                              ? { ...p, price: e.target.value }
                                              : p
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              onBlur={(e) => {
                                const formatted = formatBrlPriceInput(e.target.value);
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'products'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((p) =>
                                            p.id === prod.id
                                              ? { ...p, price: formatted }
                                              : p
                                          ),
                                        },
                                      }
                                    : b
                                );
                              }}
                              placeholder="Valor (ex: 24,90)"
                              className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 text-sm font-extrabold font-mono text-emerald-300 focus:outline-none"
                            />
                          </div>
                          {(
                            [
                              { label: '-1', delta: -1 },
                              { label: '+1', delta: 1 },
                              { label: '+5', delta: 5 },
                            ] as const
                          ).map((step) => (
                            <button
                              key={step.label}
                              type="button"
                              onClick={() =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'products'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((p) =>
                                            p.id === prod.id
                                              ? {
                                                  ...p,
                                                  price: adjustBrlPrice(
                                                    p.price,
                                                    step.delta
                                                  ),
                                                }
                                              : p
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              className="min-h-[40px] px-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-mono text-xs font-bold cursor-pointer shrink-0"
                            >
                              {step.label}
                            </button>
                          ))}
                        </div>

                        <div className="sm:col-span-5">
                          <input
                            type="text"
                            value={prod.promoBadge || ''}
                            onChange={(e) =>
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'products'
                                  ? {
                                      ...b,
                                      data: {
                                        ...b.data,
                                        items: b.data.items.map((p) =>
                                          p.id === prod.id
                                            ? { ...p, promoBadge: e.target.value }
                                            : p
                                        ),
                                      },
                                    }
                                  : b
                              )
                            }
                            placeholder="Selo (Ex: Mais Pedido 🔥)"
                            className="w-full min-h-[40px] px-3 py-2 rounded-xl bg-slate-950 border border-slate-700 focus:border-emerald-400 text-xs text-white focus:outline-none"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* MODE 3: VISUAL GRID VIEW (CLEANED UP FOR 1X, 2X, 3X ON MOBILE & DESKTOP) */}
            {(!canInlineEdit || currentEditMode === 'grid') && (
              <div className={`grid ${gridCols}`}>
                {d.items.map((prod, prodIdx) => {
                  const imgFailed = failedImages[`prod_${prod.id}`];
                  const btnColors = getPrimaryActionColors(true);
                  const isUrlOpen = activePopover === `prod_url_${prod.id}`;
                  const isImgUrlOpen = activePopover === `prod_img_${prod.id}`;

                  return (
                    <div
                      key={prod.id}
                      className={`flex flex-col rounded-2xl overflow-hidden shadow-lg ${getCardHighlightClass()}`}
                      style={{
                        backgroundColor: theme.cardBackground,
                        border: `1px solid ${theme.cardBorderColor}`,
                      }}
                    >
                      <div
                        className={`relative ${imgHeightCls} w-full overflow-hidden bg-black/30`}
                      >
                        {prod.image && !imgFailed ? (
                          <img
                            src={prod.image}
                            alt={prod.name}
                            referrerPolicy="no-referrer"
                            onError={() => handleImgError(`prod_${prod.id}`)}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <div className="w-full h-full flex flex-col items-center justify-center gap-1.5 opacity-60 p-2 text-center">
                            <ShoppingBag
                              className="w-6 h-6"
                              style={{ color: theme.primaryColor }}
                            />
                            <span className="text-[10px] line-clamp-1">{prod.name}</span>
                          </div>
                        )}

                        <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-transparent to-black/20 pointer-events-none" />

                        {/* Promo Badge */}
                        {canInlineEdit ? (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute ${
                              cols === 3 ? 'top-1.5 left-1.5' : 'top-2 left-2'
                            } z-20 max-w-[68%]`}
                          >
                            <input
                              type="text"
                              value={prod.promoBadge || ''}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'products'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((p) =>
                                            p.id === prod.id
                                              ? { ...p, promoBadge: e.target.value }
                                              : p
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="Selo..."
                              className={`w-full rounded-full bg-black/80 backdrop-blur-md border border-white/25 focus:border-emerald-400 font-bold text-white focus:outline-none ${
                                cols === 3
                                  ? 'px-1.5 py-0.5 text-[9px]'
                                  : 'px-2.5 py-0.5 text-[10px]'
                              }`}
                            />
                          </div>
                        ) : (
                          prod.promoBadge && (
                            <div
                              className={`absolute ${
                                cols === 3
                                  ? 'top-1.5 left-1.5 px-1.5 py-0.5 text-[9px]'
                                  : 'top-2.5 left-2.5 px-2.5 py-0.5 text-[10px] sm:text-xs'
                              } rounded-full bg-black/80 backdrop-blur-md border border-white/15 font-bold text-white flex items-center gap-1 shadow-md max-w-[90%] truncate`}
                            >
                              <span className="truncate">{prod.promoBadge}</span>
                            </div>
                          )
                        )}

                        {/* Inline Photo Upload, Duplicate & Delete Controls */}
                        {canInlineEdit && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className={`absolute ${
                              cols === 3 ? 'bottom-1.5 right-1.5' : 'bottom-2 right-2'
                            } z-20 flex items-center gap-1`}
                          >
                            <label
                              title="Enviar foto do item"
                              className="px-2 py-1 rounded-lg bg-slate-950/90 hover:bg-emerald-500 text-white hover:text-slate-950 border border-white/30 text-[10px] font-bold cursor-pointer flex items-center gap-1 shadow transition-colors"
                            >
                              {isUploadingKey === `prod_${prod.id}` ? (
                                <Spinner size="xs" />
                              ) : (
                                <Camera className="w-3 h-3 text-emerald-400" />
                              )}
                              {cols !== 3 && <span>Foto</span>}
                              <input
                                type="file"
                                accept="image/*"
                                onChange={(e) =>
                                  handleInlineImageUpload(
                                    e,
                                    `prod_${prod.id}`,
                                    'products',
                                    (url) =>
                                      onUpdateBlock!(block.id, (b) =>
                                        b.type === 'products'
                                          ? {
                                              ...b,
                                              data: {
                                                ...b.data,
                                                items: b.data.items.map((p) =>
                                                  p.id === prod.id
                                                    ? { ...p, image: url }
                                                    : p
                                                ),
                                              },
                                            }
                                          : b
                                      )
                                  )
                                }
                                className="hidden"
                              />
                            </label>
                            {cols !== 3 && (
                              <button
                                type="button"
                                onClick={() =>
                                  setActivePopover(
                                    isImgUrlOpen ? null : `prod_img_${prod.id}`
                                  )
                                }
                                title="Colar URL da foto"
                                className="p-1 rounded-lg bg-slate-950/90 hover:bg-black text-slate-200 border border-white/30 cursor-pointer"
                              >
                                <Link2 className="w-3 h-3" />
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDuplicateProduct(prodIdx)}
                              title="Duplicar item"
                              className="p-1 rounded-lg bg-slate-950/90 hover:bg-emerald-500 text-white hover:text-slate-950 border border-white/30 cursor-pointer transition-colors"
                            >
                              <Copy className="w-3 h-3" />
                            </button>
                            {d.items.length > 1 && (
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'products'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.filter(
                                              (p) => p.id !== prod.id
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                title="Remover item"
                                className="p-1 rounded-lg bg-slate-950/90 hover:bg-rose-600 text-white border border-white/30 cursor-pointer transition-colors"
                              >
                                <Trash2 className="w-3 h-3" />
                              </button>
                            )}
                          </div>
                        )}
                      </div>

                      {canInlineEdit && isImgUrlOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="p-2 bg-slate-900 border-b border-slate-700 flex items-center gap-1.5 text-[11px]"
                        >
                          <input
                            type="text"
                            value={prod.image}
                            onChange={(e) => {
                              setFailedImages((prev) => ({
                                ...prev,
                                [`prod_${prod.id}`]: false,
                              }));
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'products'
                                  ? {
                                      ...b,
                                      data: {
                                        ...b.data,
                                        items: b.data.items.map((p) =>
                                          p.id === prod.id
                                            ? { ...p, image: e.target.value }
                                            : p
                                        ),
                                      },
                                    }
                                  : b
                              );
                            }}
                            placeholder="URL da foto..."
                            className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                          />
                          <button
                            type="button"
                            onClick={() => setActivePopover(null)}
                            className="text-slate-400 hover:text-white cursor-pointer"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      )}

                      <div
                        className={`${bodyPadCls} flex-1 flex flex-col justify-between`}
                      >
                        <div className="space-y-1">
                          {canInlineEdit ? (
                            <input
                              type="text"
                              value={prod.name}
                              onClick={(e) => e.stopPropagation()}
                              onFocus={(e) => {
                                if (
                                  prod.name.startsWith('Novo Item') ||
                                  prod.name.startsWith('Produto ')
                                ) {
                                  e.currentTarget.select();
                                }
                              }}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'products'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((p) =>
                                            p.id === prod.id
                                              ? { ...p, name: e.target.value }
                                              : p
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="Nome do item..."
                              className={`font-bold ${titleSizeCls} leading-snug w-full ${inlineFieldCls}`}
                              style={{ color: theme.textColor }}
                            />
                          ) : (
                            <h3
                              className={`font-bold ${titleSizeCls} leading-snug line-clamp-2`}
                              style={{ color: theme.textColor }}
                            >
                              {prod.name}
                            </h3>
                          )}

                          {canInlineEdit ? (
                            cols !== 3 && (
                              <textarea
                                rows={2}
                                value={prod.description}
                                onClick={(e) => e.stopPropagation()}
                                onChange={(e) =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'products'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((p) =>
                                              p.id === prod.id
                                                ? { ...p, description: e.target.value }
                                                : p
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                placeholder="Descrição curta..."
                                className={`w-full resize-none leading-relaxed ${
                                  cols === 2 ? 'text-[11px] sm:text-xs' : 'text-xs sm:text-sm'
                                } ${inlineFieldCls}`}
                                style={{ color: theme.secondaryTextColor }}
                              />
                            )
                          ) : (
                            prod.description && (
                              <p
                                className={`mt-1 ${
                                  cols === 3
                                    ? 'text-[10px] line-clamp-1'
                                    : cols === 2
                                    ? 'text-[11px] sm:text-xs line-clamp-2'
                                    : 'text-xs sm:text-sm line-clamp-3'
                                } leading-relaxed`}
                                style={{ color: theme.secondaryTextColor }}
                              >
                                {prod.description}
                              </p>
                            )
                          )}
                        </div>

                        <div
                          className={`${
                            cols === 3 ? 'pt-1.5 space-y-1.5' : 'pt-2.5 space-y-2'
                          } border-t`}
                          style={{ borderColor: theme.cardBorderColor }}
                        >
                          <div className="flex items-baseline justify-between gap-1 font-mono tabular-nums">
                            {canInlineEdit ? (
                              <input
                                type="text"
                                inputMode="decimal"
                                value={prod.price}
                                onClick={(e) => e.stopPropagation()}
                                onFocus={(e) => e.currentTarget.select()}
                                onChange={(e) =>
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'products'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((p) =>
                                              p.id === prod.id
                                                ? { ...p, price: e.target.value }
                                                : p
                                            ),
                                          },
                                        }
                                      : b
                                  )
                                }
                                onBlur={(e) => {
                                  const formatted = formatBrlPriceInput(e.target.value);
                                  onUpdateBlock!(block.id, (b) =>
                                    b.type === 'products'
                                      ? {
                                          ...b,
                                          data: {
                                            ...b.data,
                                            items: b.data.items.map((p) =>
                                              p.id === prod.id
                                                ? { ...p, price: formatted }
                                                : p
                                            ),
                                          },
                                        }
                                      : b
                                  );
                                }}
                                placeholder="R$ 0,00"
                                className={`w-full min-w-0 font-extrabold ${
                                  cols === 3
                                    ? 'text-xs'
                                    : cols === 2
                                    ? 'text-sm'
                                    : 'text-base sm:text-lg'
                                } ${inlineFieldCls}`}
                                style={{ color: theme.textColor }}
                              />
                            ) : (
                              <span
                                className={`${
                                  cols === 3
                                    ? 'text-xs sm:text-sm'
                                    : cols === 2
                                    ? 'text-sm sm:text-base'
                                    : 'text-lg'
                                } font-extrabold truncate`}
                                style={{ color: theme.textColor }}
                              >
                                {prod.price}
                              </span>
                            )}

                            {!canInlineEdit && prod.originalPrice && cols !== 3 && (
                              <span
                                className="text-[10px] sm:text-xs line-through opacity-70 shrink-0"
                                style={{ color: theme.secondaryTextColor }}
                              >
                                {prod.originalPrice}
                              </span>
                            )}
                          </div>

                          {canInlineEdit ? (
                            <div className="space-y-1.5" onClick={(e) => e.stopPropagation()}>
                              <div
                                className={`w-full flex items-center justify-center gap-1 ${
                                  cols === 3 ? 'py-1.5 px-2' : 'py-1.5 px-2.5'
                                } ${radiusClass}`}
                                style={btnColors}
                              >
                                <input
                                  type="text"
                                  value={
                                    cols === 3
                                      ? prod.buyLabel || 'Comprar'
                                      : prod.buyLabel || 'Comprar'
                                  }
                                  onChange={(e) =>
                                    onUpdateBlock!(block.id, (b) =>
                                      b.type === 'products'
                                        ? {
                                            ...b,
                                            data: {
                                              ...b.data,
                                              items: b.data.items.map((p) =>
                                                p.id === prod.id
                                                  ? { ...p, buyLabel: e.target.value }
                                                  : p
                                              ),
                                            },
                                          }
                                        : b
                                    )
                                  }
                                  className={`w-full min-w-0 bg-transparent text-center font-bold focus:outline-none ${
                                    cols === 3 ? 'text-[10px]' : 'text-xs'
                                  }`}
                                  style={{ color: btnColors.color }}
                                />
                                {cols !== 3 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setActivePopover(
                                        isUrlOpen ? null : `prod_url_${prod.id}`
                                      )
                                    }
                                    title="Editar link de compra / WhatsApp"
                                    className="p-1 rounded bg-black/25 hover:bg-black/45 text-white shrink-0 cursor-pointer"
                                  >
                                    <Link2 className="w-3 h-3" />
                                  </button>
                                )}
                              </div>

                              {isUrlOpen && (
                                <div className="p-2 rounded-lg bg-slate-900 border border-slate-700 space-y-1.5 text-[11px]">
                                  <input
                                    type="text"
                                    value={prod.buyUrl}
                                    onChange={(e) =>
                                      onUpdateBlock!(block.id, (b) =>
                                        b.type === 'products'
                                          ? {
                                              ...b,
                                              data: {
                                                ...b.data,
                                                items: b.data.items.map((p) =>
                                                  p.id === prod.id
                                                    ? { ...p, buyUrl: e.target.value }
                                                    : p
                                                ),
                                              },
                                            }
                                          : b
                                      )
                                    }
                                    placeholder="URL WhatsApp ou Checkout..."
                                    className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                                  />
                                  {cols !== 3 && (
                                    <input
                                      type="text"
                                      value={prod.originalPrice || ''}
                                      onChange={(e) =>
                                        onUpdateBlock!(block.id, (b) =>
                                          b.type === 'products'
                                            ? {
                                                ...b,
                                                data: {
                                                  ...b.data,
                                                  items: b.data.items.map((p) =>
                                                    p.id === prod.id
                                                      ? {
                                                          ...p,
                                                          originalPrice: e.target.value,
                                                        }
                                                      : p
                                                  ),
                                                },
                                              }
                                            : b
                                        )
                                      }
                                      placeholder="Preço antigo riscado (opcional)"
                                      className="w-full px-2 py-1 rounded bg-slate-950 border border-slate-800 text-slate-300 font-mono focus:outline-none focus:border-emerald-400"
                                    />
                                  )}
                                </div>
                              )}
                            </div>
                          ) : (
                            <a
                              href={isEditor ? undefined : prod.buyUrl}
                              target={isEditor ? undefined : '_blank'}
                              rel="noopener noreferrer"
                              onClick={(e) => {
                                triggerClickSpinner(`prod_${prod.id}`);
                                if (isEditor) {
                                  e.preventDefault();
                                  return;
                                }
                                handleOutboundClick(
                                  prod.buyUrl,
                                  `Produto: ${prod.name}`
                                );
                              }}
                              className={`w-full ${
                                cols === 3
                                  ? 'py-1.5 px-2 text-[10px]'
                                  : cols === 2
                                  ? 'py-2 px-3 text-xs'
                                  : 'py-3 px-4 text-xs sm:text-sm'
                              } flex items-center justify-center gap-1.5 font-bold transition-all hover:opacity-95 active:scale-[0.98] ${radiusClass}`}
                              style={btnColors}
                            >
                              {clickingItemId === `prod_${prod.id}` ? (
                                <Spinner size="xs" />
                              ) : (
                                <ShoppingBag
                                  className={
                                    cols === 3
                                      ? 'w-3 h-3 shrink-0'
                                      : 'w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0'
                                  }
                                />
                              )}
                              <span className="truncate">
                                {cols === 3
                                  ? 'Comprar'
                                  : prod.buyLabel || 'Comprar no WhatsApp'}
                              </span>
                            </a>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {canInlineEdit && (
              <div onClick={(e) => e.stopPropagation()} className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={handleAddSingleProduct}
                  className={editorAddActionBtnCls}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>
                    + 1 Produto ({d.items.length}/{maxProductsPerBlock})
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setProductEditViewByBlock((prev) => ({
                      ...prev,
                      [block.id]: currentEditMode === 'bulk' ? 'quick' : 'bulk',
                    }))
                  }
                  className="w-full min-h-[44px] py-2.5 px-4 rounded-xl bg-indigo-950 hover:bg-indigo-900 border-2 border-dashed border-indigo-400/70 text-xs sm:text-sm font-bold text-indigo-200 flex items-center justify-center gap-2 cursor-pointer shadow-md transition-all"
                >
                  <Sparkles className="w-4 h-4 shrink-0 text-indigo-300" />
                  <span>Adicionar Vários em Lote</span>
                </button>
              </div>
            )}
          </div>
        );
      }

      // 5. CONTATO & CAPTURA DE LEADS
      case 'contact': {
        const d = block.data;
        const fState = getFormValues(block.id);
        const btnColors = getPrimaryActionColors(true);

        if (canInlineEdit) {
          return (
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full p-5 rounded-2xl space-y-3.5"
              style={{
                backgroundColor: theme.cardBackground,
                border: `1px solid ${theme.cardBorderColor}`,
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-black/40 border border-white/15 text-[10px]">
                  {(
                    [
                      { id: 'form', label: 'Formulário' },
                      { id: 'whatsapp', label: 'WhatsApp' },
                      { id: 'email', label: 'E-mail' },
                      { id: 'newsletter', label: 'Newsletter' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'contact'
                            ? { ...b, data: { ...b.data, mode: m.id } }
                            : b
                        )
                      }
                      className={`px-2.5 py-1 rounded-lg font-bold cursor-pointer ${
                        d.mode === m.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <input
                  type="text"
                  value={d.title}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, title: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Título do bloco de contato..."
                  className={`w-full text-lg font-bold ${inlineFieldCls}`}
                  style={{ color: theme.textColor }}
                />
                <input
                  type="text"
                  value={d.subtitle}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, subtitle: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Subtítulo..."
                  className={`w-full text-sm ${inlineFieldCls}`}
                  style={{ color: theme.secondaryTextColor }}
                />
              </div>

              {d.mode === 'whatsapp' && (
                <input
                  type="tel"
                  value={d.whatsappNumber}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, whatsappNumber: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Número do WhatsApp (Ex: 5511999999999)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                />
              )}

              {d.mode === 'email' && (
                <input
                  type="email"
                  value={d.destinationEmail}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, destinationEmail: e.target.value } }
                        : b
                    )
                  }
                  placeholder="seu@email.com"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                />
              )}

              {(d.mode === 'form' || d.mode === 'newsletter') && (
                <div className="space-y-2 text-xs">
                  {d.mode === 'form' && (
                    <div
                      className="flex flex-wrap gap-3 text-[11px] font-medium"
                      style={{ color: theme.textColor }}
                    >
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={d.showPhoneField}
                          onChange={(e) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'contact'
                                ? {
                                    ...b,
                                    data: {
                                      ...b.data,
                                      showPhoneField: e.target.checked,
                                    },
                                  }
                                : b
                            )
                          }
                        />
                        <span>Campo WhatsApp</span>
                      </label>
                      <label className="flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={d.showMessageField}
                          onChange={(e) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'contact'
                                ? {
                                    ...b,
                                    data: {
                                      ...b.data,
                                      showMessageField: e.target.checked,
                                    },
                                  }
                                : b
                            )
                          }
                        />
                        <span>Campo Mensagem</span>
                      </label>
                    </div>
                  )}
                  <input
                    type="text"
                    value={d.privacyText}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'contact'
                          ? { ...b, data: { ...b.data, privacyText: e.target.value } }
                          : b
                      )
                    }
                    placeholder="Texto de privacidade..."
                    className={`w-full text-[11px] ${inlineFieldCls}`}
                    style={{ color: theme.secondaryTextColor }}
                  />
                </div>
              )}

              <div
                className={`w-full py-2.5 px-4 flex items-center justify-center gap-2 ${radiusClass}`}
                style={btnColors}
              >
                {d.mode === 'whatsapp' ? (
                  <MessageCircle className="w-4 h-4 shrink-0" />
                ) : d.mode === 'email' ? (
                  <Mail className="w-4 h-4 shrink-0" />
                ) : (
                  <Send className="w-4 h-4 shrink-0" />
                )}
                <input
                  type="text"
                  value={d.buttonLabel}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, buttonLabel: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Texto do botão..."
                  className="bg-transparent text-center font-semibold text-sm focus:outline-none w-full"
                  style={{ color: btnColors.color }}
                />
              </div>
            </div>
          );
        }

        if (d.mode === 'whatsapp' || d.mode === 'email') {
          const href =
            d.mode === 'whatsapp'
              ? `https://wa.me/${(d.whatsappNumber || '').replace(/\D/g, '')}`
              : `mailto:${d.destinationEmail}`;
          return (
            <div
              className="w-full p-6 rounded-2xl text-center space-y-4"
              style={{
                backgroundColor: theme.cardBackground,
                border: `1px solid ${theme.cardBorderColor}`,
              }}
            >
              <div>
                <h2 className="text-lg font-bold" style={{ color: theme.textColor }}>
                  {d.title}
                </h2>
                {d.subtitle && (
                  <p className="text-sm mt-1" style={{ color: theme.secondaryTextColor }}>
                    {d.subtitle}
                  </p>
                )}
              </div>
              <a
                href={isEditor ? undefined : href}
                target={isEditor ? undefined : '_blank'}
                rel="noopener noreferrer"
                onClick={(e) => {
                  triggerClickSpinner(`contact_${block.id}`);
                  if (isEditor) {
                    e.preventDefault();
                    return;
                  }
                  handleOutboundClick(href, d.title);
                }}
                className={`inline-flex items-center justify-center gap-2 px-6 py-3 font-semibold text-sm transition-all hover:opacity-95 active:scale-[0.98] ${radiusClass}`}
                style={btnColors}
              >
                {clickingItemId === `contact_${block.id}` ? (
                  <Spinner size="sm" />
                ) : d.mode === 'whatsapp' ? (
                  <MessageCircle className="w-4 h-4" />
                ) : (
                  <Mail className="w-4 h-4" />
                )}
                <span>{d.buttonLabel || 'Entrar em Contato'}</span>
              </a>
            </div>
          );
        }

        return (
          <div
            className="w-full p-6 rounded-2xl space-y-4"
            style={{
              backgroundColor: theme.cardBackground,
              border: `1px solid ${theme.cardBorderColor}`,
            }}
          >
            <div>
              <h2 className="text-lg font-bold" style={{ color: theme.textColor }}>
                {d.title}
              </h2>
              {d.subtitle && (
                <p className="text-sm mt-1" style={{ color: theme.secondaryTextColor }}>
                  {d.subtitle}
                </p>
              )}
            </div>

            {fState.submitted ? (
              <div
                className="p-4 rounded-xl text-sm flex items-center gap-3"
                style={{
                  backgroundColor: `${theme.primaryColor}1F`,
                  color: theme.textColor,
                  border: `1px solid ${theme.primaryColor}`,
                }}
              >
                <CheckCircle2
                  className="w-5 h-5 shrink-0"
                  style={{ color: theme.primaryColor }}
                />
                <div>
                  <p className="font-semibold">Mensagem enviada com sucesso!</p>
                  <p className="text-xs opacity-80 mt-0.5">
                    Recebemos seus dados e retornaremos em breve.
                  </p>
                </div>
              </div>
            ) : (
              <form
                onSubmit={(e) => handleLeadSubmit(e, block.id, d.mode)}
                className="space-y-3"
              >
                <input
                  type="text"
                  name="company_website_hp"
                  value={fState.honeypot}
                  onChange={(e) =>
                    updateFormValue(block.id, { honeypot: e.target.value })
                  }
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                {d.mode !== 'newsletter' && (
                  <input
                    type="text"
                    placeholder="Seu nome completo *"
                    value={fState.name}
                    onChange={(e) =>
                      updateFormValue(block.id, { name: e.target.value })
                    }
                    className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                      isLightCard ? 'bg-slate-900/[0.04]' : 'bg-black/25'
                    } border focus:outline-none`}
                    style={{
                      borderColor: theme.cardBorderColor,
                      color: theme.textColor,
                    }}
                  />
                )}

                <div
                  className={
                    d.showPhoneField && d.mode !== 'newsletter'
                      ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                      : ''
                  }
                >
                  <input
                    type="email"
                    placeholder="Seu melhor e-mail *"
                    value={fState.email}
                    onChange={(e) =>
                      updateFormValue(block.id, { email: e.target.value })
                    }
                    className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                      isLightCard ? 'bg-slate-900/[0.04]' : 'bg-black/25'
                    } border focus:outline-none`}
                    style={{
                      borderColor: theme.cardBorderColor,
                      color: theme.textColor,
                    }}
                  />
                  {d.showPhoneField && d.mode !== 'newsletter' && (
                    <input
                      type="tel"
                      placeholder="WhatsApp com DDD"
                      value={fState.phone}
                      onChange={(e) =>
                        updateFormValue(block.id, { phone: e.target.value })
                      }
                      className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                        isLightCard ? 'bg-slate-900/[0.04]' : 'bg-black/25'
                      } border focus:outline-none`}
                      style={{
                        borderColor: theme.cardBorderColor,
                        color: theme.textColor,
                      }}
                    />
                  )}
                </div>

                {d.showMessageField && d.mode !== 'newsletter' && (
                  <textarea
                    rows={3}
                    placeholder="Como podemos ajudar você?"
                    value={fState.message}
                    onChange={(e) =>
                      updateFormValue(block.id, { message: e.target.value })
                    }
                    className={`w-full px-4 py-2.5 rounded-xl text-sm ${
                      isLightCard ? 'bg-slate-900/[0.04]' : 'bg-black/25'
                    } border focus:outline-none resize-none`}
                    style={{
                      borderColor: theme.cardBorderColor,
                      color: theme.textColor,
                    }}
                  />
                )}

                <label className="flex items-start gap-2.5 text-xs cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={fState.consent}
                    onChange={(e) =>
                      updateFormValue(block.id, { consent: e.target.checked })
                    }
                    className="mt-0.5 rounded"
                  />
                  <span style={{ color: theme.secondaryTextColor }}>
                    {d.privacyText ||
                      'Concordo em fornecer meus dados para atendimento conforme a política de privacidade.'}
                  </span>
                </label>

                {fState.error && (
                  <p className="text-xs text-amber-400 font-medium">{fState.error}</p>
                )}

                <button
                  type="submit"
                  disabled={fState.submitting}
                  className={`w-full py-3 px-5 flex items-center justify-center gap-2 font-semibold text-sm transition-all hover:opacity-95 active:scale-[0.99] disabled:opacity-50 ${radiusClass}`}
                  style={btnColors}
                >
                  {fState.submitting ? (
                    <Spinner size="sm" />
                  ) : (
                    <Send className="w-4 h-4" />
                  )}
                  <span>
                    {fState.submitting
                      ? 'Enviando...'
                      : d.buttonLabel || 'Enviar Mensagem'}
                  </span>
                </button>
              </form>
            )}
          </div>
        );
      }

      // 6. IMAGENS E VÍDEOS
      case 'media': {
        const d = block.data;
        const gridCls =
          d.mode === 'double'
            ? 'grid-cols-2 gap-2.5 sm:gap-4'
            : 'grid-cols-1 gap-4';

        const aspectCls =
          d.aspectRatio === '1:1'
            ? 'aspect-square'
            : d.aspectRatio === '4:3'
            ? 'aspect-[4/3]'
            : d.aspectRatio === '9:16'
            ? 'aspect-[9/16]'
            : 'aspect-video';

        return (
          <div className="w-full space-y-2.5">
            {canInlineEdit && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-wrap items-center justify-between gap-2 p-1.5 rounded-xl bg-slate-900/90 border border-slate-800 text-[10px]"
              >
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: 'single', label: 'Única' },
                      { id: 'double', label: 'Dupla' },
                      { id: 'polaroid', label: 'Polaroid' },
                      { id: 'video', label: 'Vídeo' },
                    ] as const
                  ).map((m) => (
                    <button
                      key={m.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'media'
                            ? { ...b, data: { ...b.data, mode: m.id } }
                            : b
                        )
                      }
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        d.mode === m.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
                {d.mode !== 'video' && (
                  <div className="flex items-center gap-1">
                    {(['16:9', '4:3', '1:1', '9:16'] as const).map((ar) => (
                      <button
                        key={ar}
                        type="button"
                        onClick={() =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'media'
                              ? { ...b, data: { ...b.data, aspectRatio: ar } }
                              : b
                          )
                        }
                        className={`px-1.5 py-0.5 rounded font-mono font-bold cursor-pointer ${
                          d.aspectRatio === ar
                            ? 'bg-indigo-500 text-white'
                            : 'text-slate-400 hover:text-white'
                        }`}
                      >
                        {ar}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}

            {d.mode === 'video' ? (
              <div
                className="w-full rounded-2xl overflow-hidden"
                style={{
                  backgroundColor: theme.cardBackground,
                  border: `1px solid ${theme.cardBorderColor}`,
                }}
              >
                {canInlineEdit && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="p-2.5 border-b border-white/10 bg-black/30"
                  >
                    <input
                      type="text"
                      value={d.videoUrl || ''}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'media'
                            ? { ...b, data: { ...b.data, videoUrl: e.target.value } }
                            : b
                        )
                      }
                      placeholder="Cole a URL do YouTube ou MP4..."
                      className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}
                {d.videoUrl ? (
                  <div className="aspect-video w-full bg-black flex items-center justify-center">
                    {d.videoUrl.includes('youtube.com') ||
                    d.videoUrl.includes('youtu.be') ? (
                      <iframe
                        src={d.videoUrl
                          .replace('watch?v=', 'embed/')
                          .replace('youtu.be/', 'www.youtube.com/embed/')}
                        title="Vídeo"
                        className="w-full h-full border-0"
                        allowFullScreen
                      />
                    ) : (
                      <video
                        src={d.videoUrl}
                        controls
                        className="w-full h-full object-cover"
                      />
                    )}
                  </div>
                ) : (
                  <div className="aspect-video w-full flex flex-col items-center justify-center gap-2 opacity-60 text-xs">
                    <Play className="w-8 h-8" style={{ color: theme.primaryColor }} />
                    <span>Cole uma URL do YouTube ou MP4 acima</span>
                  </div>
                )}
              </div>
            ) : (
              <>
                <div className={`grid ${gridCls} w-full`}>
                  {d.items.map((item) => {
                    const imgFailed = failedImages[`media_${item.id}`];
                    const isUrlOpen = activePopover === `media_url_${item.id}`;
                    return (
                      <figure
                        key={item.id}
                        className={`rounded-2xl overflow-hidden ${
                          d.mode === 'polaroid' ? 'p-2.5 sm:p-3 pb-3.5' : ''
                        }`}
                        style={{
                          backgroundColor: theme.cardBackground,
                          border: `1px solid ${theme.cardBorderColor}`,
                        }}
                      >
                        <div
                          className={`relative w-full ${aspectCls} overflow-hidden rounded-xl bg-black/20`}
                        >
                          {item.url && !imgFailed ? (
                            <img
                              src={item.url}
                              alt={item.caption || 'Imagem da galeria'}
                              referrerPolicy="no-referrer"
                              onError={() => handleImgError(`media_${item.id}`)}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center gap-2 opacity-60">
                              <ImageIcon
                                className="w-8 h-8"
                                style={{ color: theme.primaryColor }}
                              />
                              <span className="text-xs">{item.caption || 'Imagem'}</span>
                            </div>
                          )}

                          {canInlineEdit && (
                            <div
                              onClick={(e) => e.stopPropagation()}
                              className="absolute bottom-2 right-2 z-20 flex items-center gap-1"
                            >
                              <label className="px-2 py-1 rounded-lg bg-black/80 hover:bg-emerald-500 text-white hover:text-slate-950 border border-white/25 text-[10px] font-bold cursor-pointer flex items-center gap-1 shadow">
                                {isUploadingKey === `media_${item.id}` ? (
                                  <Spinner size="xs" />
                                ) : (
                                  <Camera className="w-3 h-3" />
                                )}
                                <span>Trocar</span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  onChange={(e) =>
                                    handleInlineImageUpload(
                                      e,
                                      `media_${item.id}`,
                                      'gallery',
                                      (url) =>
                                        onUpdateBlock!(block.id, (b) =>
                                          b.type === 'media'
                                            ? {
                                                ...b,
                                                data: {
                                                  ...b.data,
                                                  items: b.data.items.map((m) =>
                                                    m.id === item.id
                                                      ? { ...m, url }
                                                      : m
                                                  ),
                                                },
                                              }
                                            : b
                                        )
                                    )
                                  }
                                  className="hidden"
                                />
                              </label>
                              <button
                                type="button"
                                onClick={() =>
                                  setActivePopover(
                                    isUrlOpen ? null : `media_url_${item.id}`
                                  )
                                }
                                className="p-1 rounded-lg bg-black/80 text-white border border-white/25 cursor-pointer"
                              >
                                <Link2 className="w-3 h-3" />
                              </button>
                              {d.items.length > 1 && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onUpdateBlock!(block.id, (b) =>
                                      b.type === 'media'
                                        ? {
                                            ...b,
                                            data: {
                                              ...b.data,
                                              items: b.data.items.filter(
                                                (m) => m.id !== item.id
                                              ),
                                            },
                                          }
                                        : b
                                    )
                                  }
                                  className="p-1 rounded-lg bg-black/80 hover:bg-rose-600 text-white border border-white/25 cursor-pointer"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              )}
                            </div>
                          )}
                        </div>

                        {canInlineEdit && isUrlOpen && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="p-2 bg-slate-900 border-b border-slate-700 flex items-center gap-1.5 text-[11px]"
                          >
                            <input
                              type="text"
                              value={item.url}
                              onChange={(e) => {
                                setFailedImages((prev) => ({
                                  ...prev,
                                  [`media_${item.id}`]: false,
                                }));
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'media'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((m) =>
                                            m.id === item.id
                                              ? { ...m, url: e.target.value }
                                              : m
                                          ),
                                        },
                                      }
                                    : b
                                );
                              }}
                              placeholder="URL da imagem..."
                              className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-800 text-white font-mono focus:outline-none focus:border-emerald-400"
                            />
                            <button
                              type="button"
                              onClick={() => setActivePopover(null)}
                              className="text-slate-400 hover:text-white cursor-pointer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        )}

                        {canInlineEdit ? (
                          <figcaption className="px-2 pt-2 pb-1.5">
                            <input
                              type="text"
                              value={item.caption}
                              onClick={(e) => e.stopPropagation()}
                              onChange={(e) =>
                                onUpdateBlock!(block.id, (b) =>
                                  b.type === 'media'
                                    ? {
                                        ...b,
                                        data: {
                                          ...b.data,
                                          items: b.data.items.map((m) =>
                                            m.id === item.id
                                              ? { ...m, caption: e.target.value }
                                              : m
                                          ),
                                        },
                                      }
                                    : b
                                )
                              }
                              placeholder="Legenda da imagem..."
                              className={`w-full text-xs sm:text-sm ${inlineFieldCls}`}
                              style={{ color: theme.secondaryTextColor }}
                            />
                          </figcaption>
                        ) : (
                          item.caption && (
                            <figcaption
                              className="px-2.5 pt-2.5 pb-1.5 text-xs sm:text-sm truncate"
                              style={{ color: theme.secondaryTextColor }}
                            >
                              {item.caption}
                            </figcaption>
                          )
                        )}
                      </figure>
                    );
                  })}
                </div>

                {canInlineEdit && (
                  <div onClick={(e) => e.stopPropagation()}>
                    <button
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'media'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: [
                                    ...b.data.items,
                                    {
                                      id: inlineId('med'),
                                      url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
                                      caption: 'Nova Imagem',
                                      linkUrl: '',
                                    },
                                  ],
                                },
                              }
                            : b
                        )
                      }
                      className={editorAddActionBtnCls}
                    >
                      <Plus className="w-4 h-4 shrink-0" />
                      <span>Adicionar Mídia</span>
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        );
      }

      // 7. TEXTOS
      case 'text': {
        const d = block.data;
        const alignCls =
          d.align === 'center'
            ? 'text-center'
            : d.align === 'right'
            ? 'text-right'
            : 'text-left';

        return (
          <div
            className={`w-full rounded-2xl p-5 sm:p-6 space-y-2.5 ${alignCls}`}
            style={{
              backgroundColor:
                d.variant === 'heading' ? 'transparent' : theme.cardBackground,
              border:
                d.variant === 'heading'
                  ? 'none'
                  : `1px solid ${
                      d.variant === 'callout'
                        ? theme.primaryColor
                        : theme.cardBorderColor
                    }`,
            }}
          >
            {canInlineEdit && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-wrap items-center justify-between gap-2 pb-1 border-b border-white/10 text-[10px]"
              >
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: 'heading', label: 'Título' },
                      { id: 'paragraph', label: 'Parágrafo' },
                      { id: 'quote', label: 'Citação' },
                      { id: 'callout', label: 'Aviso' },
                      { id: 'checklist', label: 'Checklist' },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'text'
                            ? { ...b, data: { ...b.data, variant: v.id } }
                            : b
                        )
                      }
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        d.variant === v.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {v.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  {(['left', 'center', 'right'] as const).map((al) => (
                    <button
                      key={al}
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'text'
                            ? { ...b, data: { ...b.data, align: al } }
                            : b
                        )
                      }
                      className={`p-1 rounded cursor-pointer ${
                        d.align === al
                          ? 'bg-indigo-500 text-white'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {al === 'left' ? (
                        <AlignLeft className="w-3 h-3" />
                      ) : al === 'center' ? (
                        <AlignCenter className="w-3 h-3" />
                      ) : (
                        <AlignRight className="w-3 h-3" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {canInlineEdit ? (
              <input
                type="text"
                value={d.title}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateBlock!(block.id, (b) =>
                    b.type === 'text'
                      ? { ...b, data: { ...b.data, title: e.target.value } }
                      : b
                  )
                }
                placeholder="Título do bloco de texto..."
                className={`w-full ${
                  d.variant === 'heading'
                    ? 'text-xl sm:text-2xl'
                    : 'text-base sm:text-lg'
                } font-bold tracking-tight ${alignCls} ${inlineFieldCls}`}
                style={{ color: theme.textColor }}
              />
            ) : (
              d.title && (
                <h3
                  className={`${
                    d.variant === 'heading'
                      ? 'text-xl sm:text-2xl'
                      : 'text-base sm:text-lg'
                  } font-bold tracking-tight`}
                  style={{ color: theme.textColor }}
                >
                  {d.title}
                </h3>
              )
            )}

            {canInlineEdit ? (
              <textarea
                rows={2}
                value={d.content}
                onClick={(e) => e.stopPropagation()}
                onChange={(e) =>
                  onUpdateBlock!(block.id, (b) =>
                    b.type === 'text'
                      ? { ...b, data: { ...b.data, content: e.target.value } }
                      : b
                  )
                }
                placeholder="Escreva seu texto, citação ou aviso..."
                className={`w-full text-sm sm:text-base leading-relaxed resize-none ${
                  d.variant === 'quote' ? 'italic' : ''
                } ${alignCls} ${inlineFieldCls}`}
                style={{ color: theme.secondaryTextColor }}
              />
            ) : (
              d.content && (
                <p
                  className={`mt-2 text-sm sm:text-base leading-relaxed ${
                    d.variant === 'quote' ? 'italic' : ''
                  }`}
                  style={{ color: theme.secondaryTextColor }}
                >
                  {d.variant === 'quote' ? `“${d.content}”` : d.content}
                </p>
              )
            )}

            {d.variant === 'checklist' &&
              (canInlineEdit ? (
                <div className="pt-2 space-y-2 text-left" onClick={(e) => e.stopPropagation()}>
                  {(d.checklistItems || []).map((it, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-sm">
                      <CheckCircle2
                        className="w-4 h-4 shrink-0"
                        style={{ color: theme.primaryColor }}
                      />
                      <input
                        type="text"
                        value={it}
                        onChange={(e) =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'text'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    checklistItems: b.data.checklistItems.map((row, rIdx) =>
                                      rIdx === idx ? e.target.value : row
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        placeholder="Item da lista..."
                        className={`flex-1 ${inlineFieldCls}`}
                        style={{ color: theme.textColor }}
                      />
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'text'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    checklistItems: b.data.checklistItems.filter(
                                      (_, rIdx) => rIdx !== idx
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'text'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                checklistItems: [
                                  ...(b.data.checklistItems || []),
                                  'Novo benefício',
                                ],
                              },
                            }
                          : b
                      )
                    }
                    className="text-xs font-semibold text-emerald-400 hover:text-emerald-300 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Adicionar tópico</span>
                  </button>
                </div>
              ) : (
                d.checklistItems?.length > 0 && (
                  <ul className="mt-4 space-y-2.5 text-left">
                    {d.checklistItems
                      .filter((it) => it.trim().length > 0)
                      .map((it, idx) => (
                        <li key={idx} className="flex items-start gap-2.5 text-sm">
                          <CheckCircle2
                            className="w-4 h-4 mt-0.5 shrink-0"
                            style={{ color: theme.primaryColor }}
                          />
                          <span style={{ color: theme.textColor }}>{it}</span>
                        </li>
                      ))}
                  </ul>
                )
              ))}
          </div>
        );
      }

      // 8. DIVISORES
      case 'divider': {
        const d = block.data;
        return (
          <div className="w-full space-y-2">
            {canInlineEdit && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="flex flex-wrap items-center justify-center gap-1 p-1 rounded-xl bg-slate-900/90 border border-slate-800 text-[10px]"
              >
                {(
                  [
                    { id: 'solid', label: 'Linha' },
                    { id: 'dashed', label: 'Tracejado' },
                    { id: 'dotted', label: 'Pontilhado' },
                    { id: 'gradient', label: 'Gradiente' },
                    { id: 'labeled', label: 'Com Texto' },
                    { id: 'space', label: 'Espaço' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'divider'
                          ? { ...b, data: { ...b.data, style: st.id } }
                          : b
                      )
                    }
                    className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                      d.style === st.id
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            )}

            {d.style === 'space' ? (
              <div className="h-6 w-full" />
            ) : d.style === 'labeled' ? (
              <div className="flex items-center gap-3 w-full py-2">
                <div
                  className="h-px flex-1"
                  style={{ backgroundColor: theme.cardBorderColor }}
                />
                {canInlineEdit ? (
                  <input
                    type="text"
                    value={d.label || ''}
                    onClick={(e) => e.stopPropagation()}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'divider'
                          ? { ...b, data: { ...b.data, label: e.target.value } }
                          : b
                      )
                    }
                    placeholder="Texto do divisor..."
                    className={`text-xs font-medium uppercase tracking-wider text-center w-40 ${inlineFieldCls}`}
                    style={{ color: theme.secondaryTextColor }}
                  />
                ) : (
                  d.label && (
                    <span
                      className="text-xs font-medium uppercase tracking-wider"
                      style={{ color: theme.secondaryTextColor }}
                    >
                      {d.label}
                    </span>
                  )
                )}
                <div
                  className="h-px flex-1"
                  style={{ backgroundColor: theme.cardBorderColor }}
                />
              </div>
            ) : d.style === 'gradient' ? (
              <div
                className="h-px w-full my-2"
                style={{
                  backgroundImage: `linear-gradient(to right, transparent, ${theme.primaryColor}, transparent)`,
                }}
              />
            ) : (
              <hr
                className="w-full my-2 border-0 border-t"
                style={{
                  borderColor: theme.cardBorderColor,
                  borderStyle:
                    d.style === 'dashed'
                      ? 'dashed'
                      : d.style === 'dotted'
                      ? 'dotted'
                      : 'solid',
                }}
              />
            )}
          </div>
        );
      }

      // 9. PERGUNTAS FREQUENTES (FAQ)
      case 'faq': {
        const d = block.data;
        return (
          <div className="w-full space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              {canInlineEdit ? (
                <input
                  type="text"
                  value={d.title}
                  onClick={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'faq'
                        ? { ...b, data: { ...b.data, title: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Título da seção FAQ..."
                  className={`text-lg font-bold tracking-tight flex-1 min-w-0 ${inlineFieldCls}`}
                  style={{ color: theme.textColor }}
                />
              ) : (
                d.title && (
                  <h2
                    className="text-lg font-bold tracking-tight"
                    style={{ color: theme.textColor }}
                  >
                    {d.title}
                  </h2>
                )
              )}

              {canInlineEdit && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900/90 border border-slate-700/80 text-[10px]"
                >
                  {(
                    [
                      { id: 'accordion', label: 'Acordeão' },
                      { id: 'cards', label: 'Cartões' },
                      { id: 'support', label: '+ Suporte' },
                    ] as const
                  ).map((ly) => (
                    <button
                      key={ly.id}
                      type="button"
                      onClick={() =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'faq'
                            ? { ...b, data: { ...b.data, layout: ly.id } }
                            : b
                        )
                      }
                      className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                        d.layout === ly.id
                          ? 'bg-emerald-500 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {ly.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div
              className={
                d.layout === 'cards'
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                  : 'space-y-2.5'
              }
            >
              {d.items.map((faq) => {
                const isOpen =
                  canInlineEdit || d.layout === 'cards'
                    ? true
                    : Boolean(openFaqIds[faq.id] ?? true);

                if (canInlineEdit) {
                  return (
                    <div
                      key={faq.id}
                      onClick={(e) => e.stopPropagation()}
                      className="rounded-xl p-3.5 space-y-2"
                      style={{
                        backgroundColor: theme.cardBackground,
                        border: `1px solid ${theme.cardBorderColor}`,
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <input
                          type="text"
                          value={faq.question}
                          onChange={(e) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'faq'
                                ? {
                                    ...b,
                                    data: {
                                      ...b.data,
                                      items: b.data.items.map((f) =>
                                        f.id === faq.id
                                          ? { ...f, question: e.target.value }
                                          : f
                                      ),
                                    },
                                  }
                                : b
                            )
                          }
                          placeholder="Pergunta..."
                          className={`flex-1 font-semibold text-sm ${inlineFieldCls}`}
                          style={{ color: theme.textColor }}
                        />
                        {d.items.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'faq'
                                  ? {
                                      ...b,
                                      data: {
                                        ...b.data,
                                        items: b.data.items.filter(
                                          (f) => f.id !== faq.id
                                        ),
                                      },
                                    }
                                  : b
                              )
                            }
                            className="p-1 text-slate-400 hover:text-rose-400 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <textarea
                        rows={2}
                        value={faq.answer}
                        onChange={(e) =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'faq'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.map((f) =>
                                      f.id === faq.id
                                        ? { ...f, answer: e.target.value }
                                        : f
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        placeholder="Resposta..."
                        className={`w-full text-xs sm:text-sm leading-relaxed resize-none ${inlineFieldCls}`}
                        style={{ color: theme.secondaryTextColor }}
                      />
                    </div>
                  );
                }

                return (
                  <div
                    key={faq.id}
                    className="rounded-xl overflow-hidden"
                    style={{
                      backgroundColor: theme.cardBackground,
                      border: `1px solid ${theme.cardBorderColor}`,
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        triggerClickSpinner(`faq_${faq.id}`);
                        setOpenFaqIds((prev) => ({
                          ...prev,
                          [faq.id]: !isOpen,
                        }));
                      }}
                      className="w-full px-4 py-3.5 text-left flex items-center justify-between gap-3 font-semibold text-sm transition-colors hover:bg-white/[0.02]"
                      style={{ color: theme.textColor }}
                    >
                      <span>{faq.question}</span>
                      {d.layout !== 'cards' &&
                        (clickingItemId === `faq_${faq.id}` ? (
                          <Spinner size="xs" className="opacity-80" />
                        ) : isOpen ? (
                          <ChevronUp className="w-4 h-4 shrink-0 opacity-70 transition-transform duration-150" />
                        ) : (
                          <ChevronDown className="w-4 h-4 shrink-0 opacity-70 transition-transform duration-150" />
                        ))}
                    </button>
                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, y: -4 }}
                          animate={{ opacity: 1, y: 0 }}
                          exit={{ opacity: 0, y: -4 }}
                          transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
                          className="px-4 pb-4 text-xs sm:text-sm leading-relaxed"
                          style={{ color: theme.secondaryTextColor }}
                        >
                          {faq.answer}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                );
              })}
            </div>

            {canInlineEdit && (
              <div onClick={(e) => e.stopPropagation()} className="space-y-2">
                {d.layout === 'support' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={d.supportCtaLabel || ''}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'faq'
                            ? { ...b, data: { ...b.data, supportCtaLabel: e.target.value } }
                            : b
                        )
                      }
                      placeholder="Texto do botão de suporte..."
                      className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-emerald-400"
                    />
                    <input
                      type="text"
                      value={d.supportCtaUrl || ''}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'faq'
                            ? { ...b, data: { ...b.data, supportCtaUrl: e.target.value } }
                            : b
                        )
                      }
                      placeholder="URL WhatsApp de suporte..."
                      className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white font-mono focus:outline-none focus:border-emerald-400"
                    />
                  </div>
                )}

                <button
                  type="button"
                  onClick={() =>
                    onUpdateBlock!(block.id, (b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: [
                                ...b.data.items,
                                {
                                  id: inlineId('faq'),
                                  question: 'Nova pergunta frequente?',
                                  answer: 'Escreva aqui a resposta objetiva.',
                                },
                              ],
                            },
                          }
                        : b
                    )
                  }
                  className={editorAddActionBtnCls}
                >
                  <Plus className="w-4 h-4 shrink-0" />
                  <span>Adicionar Pergunta</span>
                </button>
              </div>
            )}

            {!canInlineEdit && d.supportCtaLabel && d.supportCtaUrl && (
              <div className="pt-2 text-center">
                <a
                  href={isEditor ? undefined : d.supportCtaUrl}
                  target={isEditor ? undefined : '_blank'}
                  rel="noopener noreferrer"
                  onClick={(e) => {
                    if (isEditor) {
                      e.preventDefault();
                      return;
                    }
                    handleOutboundClick(d.supportCtaUrl!, d.supportCtaLabel!);
                  }}
                  className="inline-flex items-center gap-2 text-xs font-semibold hover:underline"
                  style={{ color: theme.primaryColor }}
                >
                  <MessageCircle className="w-3.5 h-3.5" />
                  <span>{d.supportCtaLabel}</span>
                </a>
              </div>
            )}
          </div>
        );
      }

      // 10. LOCALIZAÇÃO E MAPA PADRONIZADO (GOOGLE MAPS)
      case 'map': {
        const d = block.data;
        const resolvedMap = resolveGoogleMapBlockUrls({
          rawInput: d.query || d.address,
          fallbackAddress: d.address,
          zoom: d.zoom,
          mapType: d.mapType,
          customLinkUrl: d.customLinkUrl,
        });

        const mapHeightCls =
          d.height === 'sm'
            ? 'h-[220px]'
            : d.height === 'lg'
            ? 'h-[360px]'
            : 'h-[280px]';

        return (
          <div
            className="w-full rounded-2xl overflow-hidden transition-all"
            style={{
              backgroundColor: theme.cardBackground,
              border: `1px solid ${theme.cardBorderColor}`,
            }}
          >
            {/* Standardized Map Card Header */}
            <div className="p-4 sm:p-5 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2.5">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0 mt-0.5"
                    style={{
                      backgroundColor: `${theme.primaryColor}20`,
                      color: theme.primaryColor,
                      border: `1px solid ${theme.primaryColor}40`,
                    }}
                  >
                    <MapPin className="w-5 h-5" />
                  </div>
                  <div className="min-w-0 flex-1 space-y-1">
                    {canInlineEdit ? (
                      <>
                        <input
                          type="text"
                          value={d.title}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'map'
                                ? { ...b, data: { ...b.data, title: e.target.value } }
                                : b
                            )
                          }
                          placeholder="Título (ex: Nossa Localização)..."
                          className={`w-full text-base sm:text-lg font-bold tracking-tight ${inlineFieldCls}`}
                          style={{ color: theme.textColor }}
                        />
                        <input
                          type="text"
                          value={d.address}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const nextAddr = e.target.value;
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'map'
                                ? {
                                    ...b,
                                    data: {
                                      ...b.data,
                                      address: nextAddr,
                                      query:
                                        !b.data.query || b.data.query === b.data.address
                                          ? nextAddr
                                          : b.data.query,
                                    },
                                  }
                                : b
                            );
                          }}
                          placeholder="Endereço exibido (ex: Av. Paulista, 1578 - São Paulo)..."
                          className={`w-full text-xs sm:text-sm ${inlineFieldCls}`}
                          style={{ color: theme.secondaryTextColor }}
                        />
                      </>
                    ) : (
                      <>
                        {d.title && (
                          <h2
                            className="text-base sm:text-lg font-bold tracking-tight"
                            style={{ color: theme.textColor }}
                          >
                            {d.title}
                          </h2>
                        )}
                        {d.address && (
                          <p
                            className="text-xs sm:text-sm leading-relaxed"
                            style={{ color: theme.secondaryTextColor }}
                          >
                            {d.address}
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Inline Map Style Controls (Editor Only) */}
                {canInlineEdit && (
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="flex flex-wrap items-center gap-1.5"
                  >
                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/95 border border-slate-700/80 text-[10px]">
                      {(
                        [
                          { id: 'roadmap', label: 'Mapa' },
                          { id: 'satellite', label: 'Satélite' },
                        ] as const
                      ).map((mt) => (
                        <button
                          key={mt.id}
                          type="button"
                          onClick={() =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'map'
                                ? { ...b, data: { ...b.data, mapType: mt.id } }
                                : b
                            )
                          }
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            d.mapType === mt.id
                              ? 'bg-emerald-500 text-slate-950'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {mt.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/95 border border-slate-700/80 text-[10px]">
                      {(
                        [
                          { id: 'sm', label: 'Compacto' },
                          { id: 'md', label: 'Padrão' },
                          { id: 'lg', label: 'Amplo' },
                        ] as const
                      ).map((ht) => (
                        <button
                          key={ht.id}
                          type="button"
                          onClick={() =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'map'
                                ? { ...b, data: { ...b.data, height: ht.id } }
                                : b
                            )
                          }
                          className={`px-2 py-0.5 rounded font-bold cursor-pointer ${
                            d.height === ht.id
                              ? 'bg-indigo-500 text-white'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {ht.label}
                        </button>
                      ))}
                    </div>

                    <div className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-900/95 border border-slate-700/80 text-[10px]">
                      {[14, 16, 18].map((zm) => (
                        <button
                          key={zm}
                          type="button"
                          title={`Zoom ${zm}x`}
                          onClick={() =>
                            onUpdateBlock!(block.id, (b) =>
                              b.type === 'map'
                                ? { ...b, data: { ...b.data, zoom: zm } }
                                : b
                            )
                          }
                          className={`px-1.5 py-0.5 rounded font-mono font-bold cursor-pointer ${
                            d.zoom === zm
                              ? 'bg-slate-700 text-white'
                              : 'text-slate-400 hover:text-white'
                          }`}
                        >
                          {zm}x
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              {/* Editor Direct Google Maps Location / URL Input Bar */}
              {canInlineEdit && (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="p-2.5 rounded-xl bg-slate-950/90 border border-slate-800 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label className="text-[11px] font-semibold text-emerald-300 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 shrink-0" />
                      <span>Localização ou Link do Google Maps:</span>
                    </label>
                    {d.address && d.query !== d.address && (
                      <button
                        type="button"
                        onClick={() =>
                          onUpdateBlock!(block.id, (b) =>
                            b.type === 'map'
                              ? { ...b, data: { ...b.data, query: b.data.address } }
                              : b
                          )
                        }
                        className="text-[10px] text-slate-400 hover:text-emerald-300 underline cursor-pointer"
                      >
                        Sincronizar com endereço acima
                      </button>
                    )}
                  </div>
                  <input
                    type="text"
                    value={d.query}
                    onChange={(e) =>
                      onUpdateBlock!(block.id, (b) =>
                        b.type === 'map'
                          ? { ...b, data: { ...b.data, query: e.target.value } }
                          : b
                      )
                    }
                    placeholder="Cole o link do Google Maps, coordenadas ou digite o endereço/CEP..."
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-400"
                  />
                  <p className="text-[10px] text-slate-400">
                    Aceita endereço completo, nome do local, coordenadas ou link copiado do Google Maps.
                  </p>
                </div>
              )}
            </div>

            {/* Standardized Responsive Google Map Embed Viewport (Strictly >= 200px height) */}
            <div
              className={`relative w-full ${mapHeightCls} min-h-[200px] bg-slate-950 border-y`}
              style={{ borderColor: theme.cardBorderColor }}
            >
              <iframe
                title={d.title || 'Localização no Google Maps'}
                width="100%"
                height="100%"
                frameBorder={0}
                style={{ border: 0, minHeight: '200px' }}
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
                loading="lazy"
                src={resolvedMap.embedSrc}
                className="w-full h-full block"
              />
            </div>

            {/* Standardized Bottom Route Action Bar */}
            <div className="p-3.5 sm:p-4">
              {canInlineEdit ? (
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2"
                >
                  <div
                    className={`flex-1 flex items-center justify-center gap-2 px-4 py-2.5 ${radiusClass}`}
                    style={getPrimaryActionColors(true)}
                  >
                    <Navigation className="w-4 h-4 shrink-0" />
                    <input
                      type="text"
                      value={d.ctaLabel}
                      onChange={(e) =>
                        onUpdateBlock!(block.id, (b) =>
                          b.type === 'map'
                            ? { ...b, data: { ...b.data, ctaLabel: e.target.value } }
                            : b
                        )
                      }
                      placeholder="Texto do botão (ex: Abrir Rota no Google Maps)"
                      className="bg-transparent text-xs sm:text-sm font-bold text-center focus:outline-none border-b border-transparent focus:border-white/50 w-full"
                      style={{ color: 'inherit' }}
                    />
                  </div>
                  <a
                    href={resolvedMap.externalUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-3 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-emerald-300 flex items-center justify-center gap-1.5 shrink-0"
                  >
                    <span>Testar no Maps</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              ) : (
                <a
                  href={resolvedMap.externalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() =>
                    handleOutboundClick(
                      resolvedMap.externalUrl,
                      d.ctaLabel || d.title || 'Google Maps'
                    )
                  }
                  className={`w-full py-3 px-4 flex items-center justify-center gap-2 font-bold text-xs sm:text-sm transition-transform hover:-translate-y-0.5 ${radiusClass}`}
                  style={getPrimaryActionColors(true)}
                >
                  <Navigation className="w-4 h-4 shrink-0" />
                  <span>{d.ctaLabel || 'Abrir Rota no Google Maps'}</span>
                  <ArrowUpRight className="w-4 h-4 shrink-0 opacity-85" />
                </a>
              )}
            </div>
          </div>
        );
      }
    }
  };

  return (
    <div
      data-d4l-drop-canvas={isEditor ? 'true' : undefined}
      data-d4l-block-count={isEditor ? String(page.blocks.length) : undefined}
      className="relative min-h-full w-full py-8 px-4 sm:px-6 transition-colors duration-200 overflow-x-hidden"
      style={getContainerBackgroundStyle()}
      onFocusCapture={(e) => {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
          setFocusedInputActive(true);
        }
      }}
      onBlurCapture={() => {
        setFocusedInputActive(false);
      }}
      onDragOver={(e) => {
        if (!isEditor) return;
        e.preventDefault();
        if (e.dataTransfer) {
          e.dataTransfer.dropEffect = activeNewBlock ? 'copy' : 'move';
        }
      }}
      onDrop={(e) => {
        if (!isEditor) return;
        e.preventDefault();
        executeDropAtSlot(page.blocks.length, e.dataTransfer);
      }}
    >
      {/* Background image or video layer when configured */}
      {theme.backgroundType === 'image' && theme.backgroundImageUrl && (
        <div
          className="absolute inset-0 pointer-events-none z-0 bg-cover bg-center"
          style={{
            backgroundImage: `url(${theme.backgroundImageUrl})`,
            filter: `blur(${theme.backgroundBlur}px) brightness(${theme.backgroundBrightness}%)`,
          }}
        />
      )}
      {theme.backgroundType === 'video' && theme.backgroundVideoUrl && (
        <video
          src={theme.backgroundVideoUrl}
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover pointer-events-none z-0"
          style={{
            filter: `blur(${theme.backgroundBlur}px) brightness(${theme.backgroundBrightness}%)`,
          }}
        />
      )}
      {(theme.backgroundType === 'image' || theme.backgroundType === 'video') && (
        <div
          className="absolute inset-0 pointer-events-none z-0"
          style={{
            backgroundColor: `rgba(0,0,0,${(theme.overlayOpacity || 40) / 100})`,
          }}
        />
      )}

      <div className={`relative z-10 mx-auto ${maxWidthClass} flex flex-col gap-3`}>
        {page.blocks.map((block, index) => {
          if (!block.visible && !isEditor) return null;
          const isSelected = isEditor && selectedBlockId === block.id;
          const isEditing = isEditor && editingBlockId === block.id;
          const isSlotHighlighted =
            isEditor && (dragOverIndex === index || touchDropSlot === index);
          const spacingCls =
            block.spacing === 'sm'
              ? 'py-1'
              : block.spacing === 'lg'
              ? 'py-3'
              : 'py-2';

          return (
            <React.Fragment key={block.id}>
              {isEditor && (
                <div
                  data-d4l-drop-slot={String(index)}
                  onDragOver={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    if (e.dataTransfer) {
                      e.dataTransfer.dropEffect = activeNewBlock ? 'copy' : 'move';
                    }
                    setDragOverIndex(index);
                    setDragOverEnd(false);
                  }}
                  onDragLeave={(e) => {
                    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                    setDragOverIndex((prev) => (prev === index ? null : prev));
                  }}
                  onDrop={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    executeDropAtSlot(index, e.dataTransfer);
                  }}
                  className={`transition-all rounded-xl flex items-center justify-center text-[11px] font-bold ${
                    isAnyDragActive
                      ? isSlotHighlighted
                        ? 'h-10 border-2 border-dashed border-emerald-400 bg-emerald-500 text-slate-950 scale-[1.01] shadow-md'
                        : 'h-7 border border-dashed border-slate-600 bg-slate-900/90 text-slate-200'
                      : 'h-1 overflow-hidden border-0 opacity-0 pointer-events-none'
                  }`}
                >
                  {isAnyDragActive &&
                    (isSlotHighlighted
                      ? 'Soltar bloco aqui'
                      : 'Posição disponível')}
                </div>
              )}

              <div
                data-d4l-block-index={isEditor ? String(index) : undefined}
                draggable={isEditor && !focusedInputActive}
                onDragStart={(e) => {
                  if (!isEditor) return;
                  const activeTag = document.activeElement?.tagName;
                  if (
                    focusedInputActive ||
                    activeTag === 'INPUT' ||
                    activeTag === 'TEXTAREA' ||
                    activeTag === 'SELECT'
                  ) {
                    e.preventDefault();
                    return;
                  }
                  e.dataTransfer.effectAllowed = 'copyMove';
                  e.dataTransfer.setData(
                    'text/plain',
                    `${TEXT_REORDER_PREFIX}${index}`
                  );
                  beginReorderDrag(index);
                  window.requestAnimationFrame(() => {
                    setDraggedIndex(index);
                  });
                }}
                onDragOver={(e) => {
                  if (!isEditor) return;
                  e.preventDefault();
                  e.stopPropagation();
                  if (e.dataTransfer) {
                    e.dataTransfer.dropEffect = activeNewBlock ? 'copy' : 'move';
                  }
                  const rect = e.currentTarget.getBoundingClientRect();
                  const dropAfter = e.clientY > rect.top + rect.height / 2;
                  const targetSlot = dropAfter ? index + 1 : index;
                  if (targetSlot >= page.blocks.length) {
                    setDragOverEnd(true);
                    setDragOverIndex(null);
                  } else {
                    setDragOverEnd(false);
                    setDragOverIndex(targetSlot);
                  }
                }}
                onDragLeave={(e) => {
                  if (e.currentTarget.contains(e.relatedTarget as Node)) return;
                  setDragOverIndex((prev) =>
                    prev === index || prev === index + 1 ? null : prev
                  );
                }}
                onDrop={(e) => {
                  if (!isEditor) return;
                  e.preventDefault();
                  e.stopPropagation();
                  const rect = e.currentTarget.getBoundingClientRect();
                  const dropAfter = e.clientY > rect.top + rect.height / 2;
                  const targetSlot = dropAfter ? index + 1 : index;
                  executeDropAtSlot(targetSlot, e.dataTransfer);
                }}
                onDragEnd={() => {
                  setDraggedIndex(null);
                  setDragOverIndex(null);
                  setDragOverEnd(false);
                  endBlockDrag();
                }}
                onClick={(e) => {
                  if (!isEditor) return;
                  e.stopPropagation();
                  if (onSelectBlock) {
                    onSelectBlock(block.id);
                  }
                }}
                className={`group/block relative ${spacingCls} transition-all ${
                  isEditor
                    ? `rounded-2xl p-2 -mx-2 ${
                        isSelected || isEditing
                          ? 'ring-2 ring-emerald-400/90 bg-emerald-500/[0.06] shadow-lg'
                          : 'hover:ring-1 hover:ring-white/25'
                      } ${!block.visible ? 'opacity-45' : ''} ${
                        dragOverIndex === index
                          ? 'border-t-2 border-emerald-400 bg-emerald-500/10'
                          : dragOverIndex === index + 1
                          ? 'border-b-2 border-emerald-400 bg-emerald-500/10'
                          : ''
                      }`
                    : ''
                }`}
              >
              {/* Editor inline floating toolbar for each block */}
              {isEditor && (
                <div
                  className={`flex flex-wrap items-center justify-between gap-2 mb-2 px-2.5 py-1.5 rounded-xl bg-slate-900/95 border border-slate-800 text-slate-300 text-xs ${
                    isSelected || isEditing
                      ? 'opacity-100'
                      : 'opacity-0 group-hover/block:opacity-100'
                  } transition-opacity`}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div className="flex items-center gap-1.5 min-w-0">
                    <GripVertical className="w-3.5 h-3.5 text-emerald-400 cursor-grab shrink-0" />
                    <span className="font-mono text-[11px] text-slate-200 uppercase font-semibold">
                      {block.type}
                    </span>

                    {/* Profile Layout & Avatar Shape quick inline controls */}
                    {canInlineEdit && block.type === 'profile' && (
                      <div className="hidden sm:flex items-center gap-1 ml-1 pl-2 border-l border-slate-700">
                        {(
                          [
                            { id: 'centered', label: 'Centro' },
                            { id: 'banner', label: 'Capa' },
                            { id: 'split', label: 'Split' },
                            { id: 'compact', label: 'Compacto' },
                          ] as const
                        ).map((ly) => (
                          <button
                            key={ly.id}
                            type="button"
                            onClick={() =>
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'profile'
                                  ? { ...b, data: { ...b.data, layout: ly.id } }
                                  : b
                              )
                            }
                            className={`px-1.5 py-0.5 rounded text-[10px] font-semibold cursor-pointer ${
                              block.data.layout === ly.id
                                ? 'bg-emerald-500 text-slate-950'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {ly.label}
                          </button>
                        ))}
                        <span className="text-slate-700 mx-0.5">|</span>
                        {(
                          [
                            { id: 'circle', label: '○' },
                            { id: 'rounded', label: '▢' },
                            { id: 'square', label: '■' },
                          ] as const
                        ).map((sh) => (
                          <button
                            key={sh.id}
                            type="button"
                            title={`Formato do avatar: ${sh.id}`}
                            onClick={() =>
                              onUpdateBlock!(block.id, (b) =>
                                b.type === 'profile'
                                  ? { ...b, data: { ...b.data, avatarShape: sh.id } }
                                  : b
                              )
                            }
                            className={`px-1.5 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                              block.data.avatarShape === sh.id
                                ? 'bg-indigo-500 text-white'
                                : 'text-slate-400 hover:text-white'
                            }`}
                          >
                            {sh.label}
                          </button>
                        ))}
                      </div>
                    )}

                    {!block.visible && (
                      <span className="text-[11px] text-amber-400">· Oculto</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    {canInlineEdit && (
                      <div className="hidden sm:flex items-center gap-0.5 mr-1 pr-1.5 border-r border-slate-800">
                        {(['sm', 'md', 'lg'] as const).map((sp) => (
                          <button
                            key={sp}
                            type="button"
                            title={`Espaçamento ${sp}`}
                            onClick={() =>
                              onUpdateBlock!(block.id, (b) => ({ ...b, spacing: sp }))
                            }
                            className={`px-1.5 py-0.5 rounded text-[10px] uppercase font-bold cursor-pointer ${
                              block.spacing === sp
                                ? 'bg-slate-700 text-white'
                                : 'text-slate-500 hover:text-slate-200'
                            }`}
                          >
                            {sp === 'sm' ? 'P' : sp === 'md' ? 'M' : 'G'}
                          </button>
                        ))}
                      </div>
                    )}

                    <InteractiveButton
                      type="button"
                      disabled={index === 0}
                      spinnerSize="xs"
                      onClick={() => onMoveBlock && onMoveBlock(index, 'up')}
                      title="Mover para cima"
                      className="p-1 hover:text-white disabled:opacity-30"
                    >
                      <ChevronUp className="w-3.5 h-3.5" />
                    </InteractiveButton>
                    <InteractiveButton
                      type="button"
                      disabled={index === page.blocks.length - 1}
                      spinnerSize="xs"
                      onClick={() => onMoveBlock && onMoveBlock(index, 'down')}
                      title="Mover para baixo"
                      className="p-1 hover:text-white disabled:opacity-30"
                    >
                      <ChevronDown className="w-3.5 h-3.5" />
                    </InteractiveButton>
                    <InteractiveButton
                      type="button"
                      spinnerSize="xs"
                      onClick={() =>
                        onToggleBlockVisibility && onToggleBlockVisibility(block.id)
                      }
                      title={block.visible ? 'Ocultar bloco' : 'Mostrar bloco'}
                      className="p-1 hover:text-white"
                    >
                      {block.visible ? (
                        <Eye className="w-3.5 h-3.5" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5 text-amber-400" />
                      )}
                    </InteractiveButton>
                    <InteractiveButton
                      type="button"
                      spinnerSize="xs"
                      onClick={() => onDuplicateBlock && onDuplicateBlock(block.id)}
                      title="Duplicar bloco"
                      className="p-1 hover:text-white"
                    >
                      <Copy className="w-3.5 h-3.5" />
                    </InteractiveButton>
                    <InteractiveButton
                      type="button"
                      spinnerSize="xs"
                      onClick={() => onDeleteBlock && onDeleteBlock(block.id)}
                      title="Excluir bloco"
                      className="p-1 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </InteractiveButton>
                  </div>
                </div>
              )}

              {renderBlockContent(block)}
              </div>
            </React.Fragment>
          );
        })}

        {/* Bottom Drag-and-Drop Landing Zone in Editor Mode */}
        {isEditor && (
          <div
            data-d4l-drop-slot={String(page.blocks.length)}
            onDragOver={(e) => {
              e.preventDefault();
              e.stopPropagation();
              if (e.dataTransfer) {
                e.dataTransfer.dropEffect = activeNewBlock ? 'copy' : 'move';
              }
              setDragOverEnd(true);
              setDragOverIndex(null);
            }}
            onDragLeave={(e) => {
              if (e.currentTarget.contains(e.relatedTarget as Node)) return;
              setDragOverEnd(false);
            }}
            onDrop={(e) => {
              e.preventDefault();
              e.stopPropagation();
              executeDropAtSlot(page.blocks.length, e.dataTransfer);
            }}
            className={`mt-2 rounded-2xl border-2 border-dashed p-5 text-center transition-all ${
              dragOverEnd || touchDropSlot === page.blocks.length
                ? 'border-emerald-400 bg-emerald-500 text-slate-950 scale-[1.01] shadow-lg'
                : isAnyDragActive
                ? 'border-emerald-400 bg-slate-900 text-emerald-300'
                : 'border-slate-700 bg-slate-900/90 text-slate-300 shadow-md'
            }`}
          >
            <p className="text-xs font-semibold">
              {dragOverEnd || touchDropSlot === page.blocks.length
                ? 'Solte para adicionar ao final da página!'
                : 'Arraste um bloco aqui para adicionar ao final da página ou clique nos elementos acima para editar diretamente.'}
            </p>
          </div>
        )}

        <footer className="pt-8 pb-4 text-center">
          <p
            className="text-xs opacity-65"
            style={{ color: theme.secondaryTextColor }}
          >
            Criado com Digit4l Builder
          </p>
        </footer>
      </div>
    </div>
  );
};
