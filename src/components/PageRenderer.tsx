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
  Edit3,
} from 'lucide-react';
import {
  PageDocument,
  PageBlock,
  SocialPlatform,
} from '../types/builder';
import {
  submitPublicLead,
  recordPublicAnalyticsEvent,
} from '../services/firestoreService';
import { AnimatePresence, motion } from 'motion/react';
import { Spinner, InteractiveButton } from './ui/MotionPrimitives';

interface PageRendererProps {
  page: PageDocument;
  isEditor?: boolean;
  selectedBlockId?: string | null;
  editingBlockId?: string | null;
  onSelectBlock?: (blockId: string) => void;
  onOpenEditBlock?: (blockId: string) => void;
  onMoveBlock?: (index: number, direction: 'up' | 'down') => void;
  onDuplicateBlock?: (blockId: string) => void;
  onDeleteBlock?: (blockId: string) => void;
  onToggleBlockVisibility?: (blockId: string) => void;
  onReorderDrag?: (fromIndex: number, toIndex: number) => void;
  onUpdateBlock?: (blockId: string, updater: (block: PageBlock) => PageBlock) => void;
}

export const PageRenderer: React.FC<PageRendererProps> = ({
  page,
  isEditor = false,
  selectedBlockId = null,
  editingBlockId = null,
  onSelectBlock,
  onOpenEditBlock,
  onMoveBlock,
  onDuplicateBlock,
  onDeleteBlock,
  onToggleBlockVisibility,
  onReorderDrag,
  onUpdateBlock,
}) => {
  const { theme } = page;
  const [openFaqIds, setOpenFaqIds] = useState<Record<string, boolean>>({});
  const [draggedIndex, setDraggedIndex] = useState<number | null>(null);
  const [dragOverIndex, setDragOverIndex] = useState<number | null>(null);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [clickingItemId, setClickingItemId] = useState<string | null>(null);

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

  const getPrimaryActionColors = (isHighlight = true): React.CSSProperties => {
    if (theme.buttonStyle === 'outline') {
      return {
        backgroundColor: isHighlight ? `${theme.primaryColor}18` : 'transparent',
        border: `1.5px solid ${theme.primaryColor}`,
        color: theme.textColor,
        boxShadow: getButtonShadowStyle(isHighlight),
      };
    }
    if (theme.buttonStyle === 'soft') {
      return {
        backgroundColor: isHighlight ? `${theme.primaryColor}33` : theme.cardBackground,
        border: `1px solid ${theme.primaryColor}66`,
        color: theme.textColor,
        boxShadow: getButtonShadowStyle(false),
      };
    }
    if (theme.buttonStyle === 'glass') {
      return {
        backgroundColor: isHighlight ? `${theme.primaryColor}40` : 'rgba(255,255,255,0.08)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.22)',
        color: '#FFFFFF',
        boxShadow: getButtonShadowStyle(isHighlight),
      };
    }
    // Default 'solid'
    return {
      backgroundColor: isHighlight ? theme.primaryColor : theme.cardBackground,
      border: `1px solid ${isHighlight ? theme.primaryColor : theme.cardBorderColor}`,
      color: isHighlight ? '#FFFFFF' : theme.textColor,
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
        return '#34d399';
      case 'instagram':
        return '#f472b6';
      case 'tiktok':
        return '#ffffff';
      case 'youtube':
        return '#f87171';
      case 'linkedin':
        return '#60a5fa';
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
                className="relative h-36 sm:h-44 w-full rounded-2xl overflow-hidden mb-[-44px]"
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
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                {d.statusText && (
                  <div className="absolute top-3 right-3 px-3 py-1 rounded-full bg-black/75 backdrop-blur-md border border-white/15 text-[11px] font-bold text-white shadow">
                    {d.statusText}
                  </div>
                )}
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
              <div
                className={`relative shrink-0 ${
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

              <div
                className={
                  d.layout === 'centered' || d.layout === 'banner'
                    ? 'mt-3.5 max-w-lg'
                    : 'flex-1 min-w-0'
                }
              >
                <div
                  className={`flex items-center gap-2 ${
                    d.layout === 'centered' || d.layout === 'banner'
                      ? 'justify-center'
                      : 'justify-start'
                  }`}
                >
                  <h1
                    className="text-xl sm:text-3xl font-extrabold tracking-tight truncate"
                    style={{ color: theme.textColor, textWrap: 'balance' }}
                  >
                    {d.name}
                  </h1>
                  {d.verifiedBadge && (
                    <span
                      className="w-5 h-5 rounded-full bg-sky-500/25 border border-sky-400 text-sky-300 inline-flex items-center justify-center text-[11px] font-bold shrink-0"
                      aria-label="Verificado"
                    >
                      ✓
                    </span>
                  )}
                </div>

                {d.locationText && (
                  <p
                    className="mt-0.5 text-xs sm:text-sm font-semibold tracking-tight"
                    style={{ color: theme.primaryColor }}
                  >
                    {d.locationText}
                  </p>
                )}

                {d.bio && (
                  <p
                    className="mt-2 text-xs sm:text-sm leading-relaxed opacity-90"
                    style={{ color: theme.secondaryTextColor }}
                  >
                    {d.bio}
                  </p>
                )}

                {d.statusText && d.layout !== 'banner' && (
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
                )}
              </div>
            </div>
          </div>
        );
      }

      // 2. LINKS E BOTÕES (Suporta 1 coluna ou 2 por linha no Mobile e Desktop + Animações)
      case 'links': {
        const d = block.data;
        const isDouble = d.layout === 'double';
        return (
          <div className="w-full space-y-3">
            {d.sectionTitle && (
              <h2
                className="text-base font-bold tracking-tight mb-2"
                style={{ color: theme.textColor }}
              >
                {d.sectionTitle}
              </h2>
            )}
            <div
              className={
                isDouble
                  ? 'grid grid-cols-2 gap-2.5 sm:gap-3'
                  : 'flex flex-col gap-3'
              }
            >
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
                    className={`group flex items-center justify-between ${
                      isDouble ? 'gap-2 px-3 py-3 sm:px-4 sm:py-3.5' : 'gap-4 px-5 py-4'
                    } ${radiusClass} transition-all duration-150 ${animCls} active:scale-[0.99]`}
                    style={styleProps}
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3.5 min-w-0">
                      <span
                        className={`${
                          isDouble ? 'p-1.5 rounded-lg' : 'p-2 rounded-xl'
                        } shrink-0`}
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
                          <span
                            className={`font-bold ${
                              isDouble ? 'text-xs sm:text-sm' : 'text-sm sm:text-base'
                            } truncate`}
                          >
                            {item.title}
                          </span>
                          {item.badgeText && !isDouble && (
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
          </div>
        );
      }

      // 3. REDES SOCIAIS
      case 'social': {
        const d = block.data;
        const isCircularDock = d.presentation === 'dock';
        const containerCls =
          d.presentation === 'grid'
            ? 'grid grid-cols-2 sm:grid-cols-3 gap-2.5 w-full'
            : isCircularDock
            ? 'flex flex-wrap items-center justify-center gap-4'
            : 'flex flex-wrap items-center justify-center gap-2.5';

        return (
          <div className="w-full flex justify-center py-1">
            <div className={containerCls}>
              {d.items.map((soc) => {
                const iconColor = getSocialPlatformColor(soc.platform);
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
                    className={
                      isCircularDock
                        ? 'w-12 h-12 rounded-full border border-white/15 bg-black/25 hover:bg-black/40 flex items-center justify-center shadow-inner transition-all duration-150 hover:-translate-y-0.5 active:scale-95'
                        : `flex items-center justify-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium transition-all duration-150 hover:-translate-y-0.5 active:scale-[0.98] ${
                            d.presentation === 'pills' ? 'rounded-full' : radiusClass
                          }`
                    }
                    style={
                      isCircularDock
                        ? { color: iconColor }
                        : {
                            backgroundColor: theme.cardBackground,
                            border: `1px solid ${theme.cardBorderColor}`,
                            color: theme.textColor,
                          }
                    }
                  >
                    <span style={{ color: iconColor }}>
                      {clickingItemId === `soc_${soc.id}` ? (
                        <Spinner size="xs" />
                      ) : (
                        getSocialIcon(soc.platform)
                      )}
                    </span>
                    {!isCircularDock && (
                      <span className="whitespace-nowrap">
                        {soc.label || soc.platform}
                      </span>
                    )}
                  </a>
                );
              })}
            </div>
          </div>
        );
      }

      // 4. PRODUTOS E CATÁLOGO (Funciona imediatamente em 1, 2 ou 3 produtos por linha em qualquer tela!)
      case 'products': {
        const d = block.data;
        const cols = d.columns || 1;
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
          cols === 1 ? 'p-4 gap-3.5' : cols === 2 ? 'p-3 gap-2.5' : 'p-2 sm:p-2.5 gap-2';

        const titleSizeCls =
          cols === 1
            ? 'text-base sm:text-lg'
            : cols === 2
            ? 'text-xs sm:text-sm'
            : 'text-[11px] sm:text-xs';

        return (
          <div className="w-full space-y-3.5">
            <div className="flex items-center justify-between gap-2">
              {d.sectionTitle ? (
                <h2
                  className="text-base sm:text-lg font-bold tracking-tight"
                  style={{ color: theme.textColor }}
                >
                  {d.sectionTitle}
                </h2>
              ) : (
                <span />
              )}

              <div className="flex items-center gap-2">
                {/* Quick 1 / 2 / 3 Columns Switcher directly inside the Editor Canvas */}
                {isEditor && onUpdateBlock && (
                  <div
                    className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900/90 border border-slate-700/80"
                    onClick={(e) => e.stopPropagation()}
                  >
                    {([1, 2, 3] as const).map((c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() =>
                          onUpdateBlock(block.id, (b) =>
                            b.type === 'products'
                              ? { ...b, data: { ...b.data, columns: c } }
                              : b
                          )
                        }
                        title={`Exibir ${c} ${
                          c === 1 ? 'produto' : 'produtos'
                        } por linha`}
                        className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                          cols === c
                            ? 'bg-emerald-500 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        {c}x
                      </button>
                    ))}
                  </div>
                )}

                <span
                  className="text-xs font-mono tabular-nums opacity-80"
                  style={{ color: theme.secondaryTextColor }}
                >
                  {d.items.length} {d.items.length === 1 ? 'item' : 'itens'}
                </span>
              </div>
            </div>

            <div className={`grid ${gridCols}`}>
              {d.items.map((prod) => {
                const imgFailed = failedImages[`prod_${prod.id}`];
                const btnColors = getPrimaryActionColors(true);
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

                      {/* Floating Pill Badge */}
                      {prod.promoBadge && (
                        <div
                          className={`absolute ${
                            cols === 3
                              ? 'top-1.5 left-1.5 px-1.5 py-0.5 text-[9px]'
                              : 'top-2.5 left-2.5 px-2.5 py-0.5 text-[10px] sm:text-xs'
                          } rounded-full bg-black/80 backdrop-blur-md border border-white/15 font-bold text-white flex items-center gap-1 shadow-md max-w-[90%] truncate`}
                        >
                          <span className="truncate">{prod.promoBadge}</span>
                        </div>
                      )}
                    </div>

                    <div
                      className={`${bodyPadCls} flex-1 flex flex-col justify-between`}
                    >
                      <div>
                        <h3
                          className={`font-bold ${titleSizeCls} leading-snug line-clamp-2`}
                          style={{ color: theme.textColor }}
                        >
                          {prod.name}
                        </h3>
                        {prod.description && (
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
                        )}
                      </div>

                      <div
                        className={`${
                          cols === 3 ? 'pt-1.5 space-y-1.5' : 'pt-2.5 space-y-2.5'
                        } border-t border-white/10`}
                      >
                        <div className="flex items-baseline justify-between gap-1 font-mono tabular-nums">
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
                          {prod.originalPrice && cols !== 3 && (
                            <span
                              className="text-[10px] sm:text-xs line-through opacity-70 shrink-0"
                              style={{ color: theme.secondaryTextColor }}
                            >
                              {prod.originalPrice}
                            </span>
                          )}
                        </div>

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
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        );
      }

      // 5. CONTATO & CAPTURA DE LEADS
      case 'contact': {
        const d = block.data;
        const fState = getFormValues(block.id);
        const btnColors = getPrimaryActionColors(true);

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
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-black/25 border focus:outline-none"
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
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-black/25 border focus:outline-none"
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
                      className="w-full px-4 py-2.5 rounded-xl text-sm bg-black/25 border focus:outline-none"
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
                    className="w-full px-4 py-2.5 rounded-xl text-sm bg-black/25 border focus:outline-none resize-none"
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

      // 6. IMAGENS E VÍDEOS (Suporta Galeria Dupla 2 por linha no Mobile/Desktop + Proporção configurável)
      case 'media': {
        const d = block.data;
        if (d.mode === 'video' && d.videoUrl) {
          return (
            <div
              className="w-full rounded-2xl overflow-hidden"
              style={{
                backgroundColor: theme.cardBackground,
                border: `1px solid ${theme.cardBorderColor}`,
              }}
            >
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
            </div>
          );
        }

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
          <div className={`grid ${gridCls} w-full`}>
            {d.items.map((item) => {
              const imgFailed = failedImages[`media_${item.id}`];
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
                    className={`w-full ${aspectCls} overflow-hidden rounded-xl bg-black/20`}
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
                  </div>
                  {item.caption && (
                    <figcaption
                      className="px-2.5 pt-2.5 pb-1.5 text-xs sm:text-sm truncate"
                      style={{ color: theme.secondaryTextColor }}
                    >
                      {item.caption}
                    </figcaption>
                  )}
                </figure>
              );
            })}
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
            className={`w-full rounded-2xl p-5 sm:p-6 ${alignCls}`}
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
            {d.title && (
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
            )}
            {d.content && (
              <p
                className={`mt-2 text-sm sm:text-base leading-relaxed ${
                  d.variant === 'quote' ? 'italic' : ''
                }`}
                style={{ color: theme.secondaryTextColor }}
              >
                {d.variant === 'quote' ? `“${d.content}”` : d.content}
              </p>
            )}
            {d.variant === 'checklist' && d.checklistItems?.length > 0 && (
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
            )}
          </div>
        );
      }

      // 8. DIVISORES
      case 'divider': {
        const d = block.data;
        if (d.style === 'space') {
          return <div className="h-6 w-full" />;
        }
        if (d.style === 'labeled' && d.label) {
          return (
            <div className="flex items-center gap-3 w-full py-2">
              <div
                className="h-px flex-1"
                style={{ backgroundColor: theme.cardBorderColor }}
              />
              <span
                className="text-xs font-medium uppercase tracking-wider"
                style={{ color: theme.secondaryTextColor }}
              >
                {d.label}
              </span>
              <div
                className="h-px flex-1"
                style={{ backgroundColor: theme.cardBorderColor }}
              />
            </div>
          );
        }
        if (d.style === 'gradient') {
          return (
            <div
              className="h-px w-full my-2"
              style={{
                backgroundImage: `linear-gradient(to right, transparent, ${theme.primaryColor}, transparent)`,
              }}
            />
          );
        }
        return (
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
        );
      }

      // 9. PERGUNTAS FREQUENTES (FAQ)
      case 'faq': {
        const d = block.data;
        return (
          <div className="w-full space-y-3">
            {d.title && (
              <h2
                className="text-lg font-bold tracking-tight"
                style={{ color: theme.textColor }}
              >
                {d.title}
              </h2>
            )}

            <div
              className={
                d.layout === 'cards'
                  ? 'grid grid-cols-1 sm:grid-cols-2 gap-3'
                  : 'space-y-2.5'
              }
            >
              {d.items.map((faq) => {
                const isOpen =
                  d.layout === 'cards' ? true : Boolean(openFaqIds[faq.id] ?? true);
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

            {d.supportCtaLabel && d.supportCtaUrl && (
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
    }
  };

  return (
    <div
      className="relative min-h-full w-full py-8 px-4 sm:px-6 transition-colors duration-200 overflow-x-hidden"
      style={getContainerBackgroundStyle()}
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

      <div className={`relative z-10 mx-auto ${maxWidthClass} flex flex-col gap-5`}>
        {page.blocks.map((block, index) => {
          if (!block.visible && !isEditor) return null;
          const isSelected = isEditor && selectedBlockId === block.id;
          const isEditing = isEditor && editingBlockId === block.id;
          const spacingCls =
            block.spacing === 'sm'
              ? 'py-1'
              : block.spacing === 'lg'
              ? 'py-3'
              : 'py-2';

          return (
            <div
              key={block.id}
              draggable={isEditor}
              onDragStart={() => {
                if (!isEditor) return;
                setDraggedIndex(index);
              }}
              onDragOver={(e) => {
                if (!isEditor) return;
                e.preventDefault();
                setDragOverIndex(index);
              }}
              onDrop={() => {
                if (
                  isEditor &&
                  draggedIndex !== null &&
                  draggedIndex !== index &&
                  onReorderDrag
                ) {
                  onReorderDrag(draggedIndex, index);
                }
                setDraggedIndex(null);
                setDragOverIndex(null);
              }}
              onDragEnd={() => {
                setDraggedIndex(null);
                setDragOverIndex(null);
              }}
              onClick={(e) => {
                if (!isEditor) return;
                e.stopPropagation();
                if (isSelected) {
                  if (onOpenEditBlock) {
                    onOpenEditBlock(block.id);
                  }
                } else if (onSelectBlock) {
                  onSelectBlock(block.id);
                }
              }}
              className={`group/block relative ${spacingCls} transition-all ${
                isEditor
                  ? `cursor-pointer rounded-2xl p-2 -mx-2 ${
                      isEditing
                        ? 'ring-2 ring-emerald-400 bg-emerald-500/10 shadow-lg'
                        : isSelected
                        ? 'ring-2 ring-indigo-500/80 bg-indigo-500/5'
                        : 'hover:ring-1 hover:ring-slate-700'
                    } ${!block.visible ? 'opacity-45' : ''} ${
                      dragOverIndex === index ? 'border-t-2 border-indigo-400' : ''
                    }`
                  : ''
              }`}
            >
              {/* Editor floating toolbar for each block */}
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
                    <GripVertical className="w-3.5 h-3.5 text-slate-500 cursor-grab shrink-0" />
                    <span className="font-mono text-[11px] text-slate-300 uppercase font-semibold">
                      {block.type}
                    </span>
                    {isEditing ? (
                      <span className="text-[11px] font-semibold text-emerald-400">
                        · Editando
                      </span>
                    ) : isSelected ? (
                      <span className="text-[11px] text-slate-400 hidden sm:inline">
                        · Selecionado (2º toque edita)
                      </span>
                    ) : null}
                    {!block.visible && (
                      <span className="text-[11px] text-amber-400">· Oculto</span>
                    )}
                  </div>

                  <div className="flex items-center gap-1">
                    <InteractiveButton
                      type="button"
                      spinnerSize="xs"
                      autoSpinnerMs={130}
                      onClick={() => onOpenEditBlock && onOpenEditBlock(block.id)}
                      title="Abrir edição deste bloco"
                      icon={<Edit3 className="w-3 h-3" />}
                      className={`px-2 py-1 rounded-lg text-[11px] font-semibold flex items-center gap-1 mr-1 ${
                        isEditing
                          ? 'bg-emerald-600 text-white'
                          : 'bg-indigo-600 hover:bg-indigo-500 text-white'
                      }`}
                    >
                      <span>{isEditing ? 'Editando' : 'Editar'}</span>
                    </InteractiveButton>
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
          );
        })}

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
