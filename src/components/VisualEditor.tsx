import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  ArrowLeft,
  Undo2,
  Redo2,
  Save,
  Smartphone,
  Tablet,
  Monitor,
  Plus,
  Palette,
  Settings2,
  Globe,
  Code2,
  Download,
  Upload,
  Check,
  Clock,
  Layers,
  User,
  Link2,
  Share2,
  ShoppingBag,
  Mail,
  Image as ImageIcon,
  Type,
  Minus,
  HelpCircle,
  Trash2,
  Copy,
  ChevronUp,
  ChevronDown,
  ExternalLink,
  AlertCircle,
  QrCode,
  Edit3,
  Lock,
  Crown,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import {
  PageDocument,
  PageBlock,
  BlockType,
  PageTheme,
  SocialPlatform,
  SubscriptionPlan,
  PLAN_CATALOG,
} from '../types/builder';
import { createDefaultBlock } from '../data/templates';
import { PageRenderer } from './PageRenderer';
import {
  savePageChanges,
  uploadMediaFile,
  sanitizeSlug,
  formatSlugInput,
  updatePageSlug,
} from '../services/firestoreService';
import { useSlugAvailability } from '../hooks/useSlugAvailability';
import { SlugStatusFeedback } from './SlugStatusFeedback';
import {
  generateStandaloneHtml,
  exportPageToJsonString,
  validateAndParseBackupJson,
} from '../utils/exportHtml';
import {
  Spinner,
  SectionTransition,
  ModalTransition,
  InteractiveButton,
  BrandLogo,
  BlockCatalogSkeleton,
  SearchInputWithSpinner,
  AnimatedToggleSwitch,
} from './ui/MotionPrimitives';

interface VisualEditorProps {
  uid: string;
  initialPage: PageDocument;
  userPlan?: SubscriptionPlan;
  onOpenPlans?: () => void;
  onBackToDashboard: (updatedPage: PageDocument) => void;
  onOpenPublicView: (slug: string) => void;
}

interface HistoryEntry {
  timestamp: string;
  label: string;
  pageState: PageDocument;
}

const BLOCK_CATALOG: {
  type: BlockType;
  label: string;
  description: string;
  icon: React.ReactNode;
}[] = [
  {
    type: 'profile',
    label: 'Perfil e Identidade',
    description: 'Avatar, capa, nome, bio, selo e layout',
    icon: <User className="w-4 h-4" />,
  },
  {
    type: 'links',
    label: 'Links e Botões',
    description: 'Botões destacados, duplos, ícones e URLs',
    icon: <Link2 className="w-4 h-4" />,
  },
  {
    type: 'social',
    label: 'Redes Sociais',
    description: 'Instagram, WhatsApp, YouTube, TikTok e mais',
    icon: <Share2 className="w-4 h-4" />,
  },
  {
    type: 'products',
    label: 'Produtos e Catálogo',
    description: 'Grade 1 a 3 colunas com preço e compra',
    icon: <ShoppingBag className="w-4 h-4" />,
  },
  {
    type: 'contact',
    label: 'Contato e Captura',
    description: 'Formulário, WhatsApp, e-mail ou newsletter',
    icon: <Mail className="w-4 h-4" />,
  },
  {
    type: 'media',
    label: 'Imagens e Vídeos',
    description: 'Imagem única, galeria dupla, polaroid ou vídeo',
    icon: <ImageIcon className="w-4 h-4" />,
  },
  {
    type: 'text',
    label: 'Textos e Listas',
    description: 'Títulos, parágrafos, citações, avisos e checklists',
    icon: <Type className="w-4 h-4" />,
  },
  {
    type: 'divider',
    label: 'Divisores e Espaço',
    description: 'Linhas sólidas, gradientes, etiquetas ou respiro',
    icon: <Minus className="w-4 h-4" />,
  },
  {
    type: 'faq',
    label: 'Perguntas Frequentes',
    description: 'Acordeão ou cartões de dúvidas + suporte',
    icon: <HelpCircle className="w-4 h-4" />,
  },
];

export const VisualEditor: React.FC<VisualEditorProps> = ({
  uid,
  initialPage,
  userPlan = 'free',
  onOpenPlans,
  onBackToDashboard,
  onOpenPublicView,
}) => {
  const planLimits = PLAN_CATALOG[userPlan] || PLAN_CATALOG.free;
  const [page, setPage] = useState<PageDocument>(initialPage);
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(
    initialPage.blocks[0]?.id || null
  );
  const [editingBlockId, setEditingBlockId] = useState<string | null>(null);
  const [rightTab, setRightTab] = useState<'block' | 'theme' | 'seo'>('block');
  const [switchingRightTab, setSwitchingRightTab] = useState<
    'block' | 'theme' | 'seo' | null
  >(null);
  const [device, setDevice] = useState<'mobile' | 'tablet' | 'desktop'>('mobile');

  // Block Insertion Tab Toggle & Search State
  const [insertionSectionExpanded, setInsertionSectionExpanded] = useState<boolean>(true);
  const [layersSectionExpanded, setLayersSectionExpanded] = useState<boolean>(true);
  const [blockSearchQuery, setBlockSearchQuery] = useState<string>('');
  const [searchingBlocks, setSearchingBlocks] = useState<boolean>(false);

  const handleBlockSearch = (val: string) => {
    setBlockSearchQuery(val);
    setSearchingBlocks(true);
    window.setTimeout(() => setSearchingBlocks(false), 200);
  };

  const filteredBlockCatalog = BLOCK_CATALOG.filter((item) => {
    if (!blockSearchQuery.trim()) return true;
    const q = blockSearchQuery.toLowerCase();
    return (
      item.label.toLowerCase().includes(q) ||
      item.description.toLowerCase().includes(q) ||
      item.type.toLowerCase().includes(q)
    );
  });

  // Mobile responsive bottom drawer state
  const [mobileSheet, setMobileSheet] = useState<
    'none' | 'add' | 'edit' | 'theme' | 'publish'
  >('none');

  // History Undo/Redo state
  const [history, setHistory] = useState<HistoryEntry[]>([
    {
      timestamp: new Date().toLocaleTimeString('pt-BR'),
      label: 'Estado Inicial',
      pageState: initialPage,
    },
  ]);
  const [historyIndex, setHistoryIndex] = useState<number>(0);
  const [showHistoryModal, setShowHistoryModal] = useState(false);

  // Save & action states
  const [saveStatus, setSaveStatus] = useState<'saved' | 'pending' | 'saving' | 'error'>(
    'saved'
  );
  const [addingBlockType, setAddingBlockType] = useState<BlockType | null>(null);
  const [changingPublishStatus, setChangingPublishStatus] = useState<
    'draft' | 'published' | 'suspended' | null
  >(null);
  const [errorBanner, setErrorBanner] = useState('');
  const [uploadingKey, setUploadingKey] = useState<string | null>(null);

  // Export / Import / Publish Modals
  const [showExportModal, setShowExportModal] = useState(false);
  const [showPublishModal, setShowPublishModal] = useState(false);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [importError, setImportError] = useState('');
  const [importingJson, setImportingJson] = useState(false);
  const [slugDraft, setSlugDraft] = useState(initialPage.slug);
  const [savingSlug, setSavingSlug] = useState(false);
  const [editingPublishSlug, setEditingPublishSlug] = useState(false);

  const debounceTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setSlugDraft(page.slug);
  }, [page.slug]);

  const normalizedSlugDraft = formatSlugInput(slugDraft).replace(/^-+|-+$/g, '');
  const isSlugUnchanged = normalizedSlugDraft === page.slug;
  const slugCheck = useSlugAvailability(
    slugDraft,
    uid,
    page.id,
    (rightTab === 'seo' || editingPublishSlug) && !isSlugUnchanged
  );

  const handleApplySlugChange = async () => {
    setErrorBanner('');
    setSavingSlug(true);
    try {
      const nextSlug = await updatePageSlug(page.id, uid, slugDraft);
      setPage((prev) => ({ ...prev, slug: nextSlug }));
      setSlugDraft(nextSlug);
      setEditingPublishSlug(false);
      setSaveStatus('saved');
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Não foi possível atualizar o link público.'
      );
    } finally {
      setSavingSlug(false);
    }
  };

  const handleSelectRightTab = (tab: 'block' | 'theme' | 'seo') => {
    if (tab === rightTab) return;
    setSwitchingRightTab(tab);
    window.setTimeout(() => {
      setRightTab(tab);
      setSwitchingRightTab(null);
    }, 130);
  };

  // Generate QR Code whenever slug or publish modal opens
  useEffect(() => {
    const publicUrl = `${window.location.origin}/p/${page.slug}`;
    QRCode.toDataURL(publicUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#040d08', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [page.slug, showPublishModal]);

  // Persist to Firestore helper
  const performCloudSave = useCallback(async (targetPage: PageDocument) => {
    setSaveStatus('saving');
    setErrorBanner('');
    try {
      await savePageChanges(targetPage);
      try {
        localStorage.setItem(`d4b_cache_${targetPage.id}`, JSON.stringify(targetPage));
      } catch {
        // ignore localStorage quota
      }
      setSaveStatus('saved');
    } catch (err) {
      setSaveStatus('error');
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Falha ao sincronizar na nuvem. Suas alterações estão salvas no cache local.'
      );
    }
  }, []);

  // Push state change with Undo/Redo history and debounced auto-save
  const applyPageChange = useCallback(
    (updater: (prev: PageDocument) => PageDocument, actionLabel = 'Alteração') => {
      setPage((prev) => {
        const next = updater(prev);
        setSaveStatus('pending');

        setHistory((hPrev) => {
          const sliced = hPrev.slice(0, historyIndex + 1);
          const nextHistory = [
            ...sliced.slice(-29),
            {
              timestamp: new Date().toLocaleTimeString('pt-BR'),
              label: actionLabel,
              pageState: next,
            },
          ];
          setHistoryIndex(nextHistory.length - 1);
          return nextHistory;
        });

        if (debounceTimerRef.current) {
          window.clearTimeout(debounceTimerRef.current);
        }
        debounceTimerRef.current = window.setTimeout(() => {
          performCloudSave(next);
        }, 1400);

        return next;
      });
    },
    [historyIndex, performCloudSave]
  );

  // Undo / Redo handlers
  const handleUndo = useCallback(() => {
    if (historyIndex <= 0) return;
    const nextIdx = historyIndex - 1;
    const target = history[nextIdx].pageState;
    setHistoryIndex(nextIdx);
    setPage(target);
    setSaveStatus('pending');
    performCloudSave(target);
  }, [history, historyIndex, performCloudSave]);

  const handleRedo = useCallback(() => {
    if (historyIndex >= history.length - 1) return;
    const nextIdx = historyIndex + 1;
    const target = history[nextIdx].pageState;
    setHistoryIndex(nextIdx);
    setPage(target);
    setSaveStatus('pending');
    performCloudSave(target);
  }, [history, historyIndex, performCloudSave]);

  // Keyboard shortcuts: Ctrl+S, Ctrl+Z, Ctrl+Y
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        performCloudSave(page);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !e.shiftKey) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleUndo();
      } else if (
        (e.ctrlKey || e.metaKey) &&
        (e.key.toLowerCase() === 'y' || (e.shiftKey && e.key.toLowerCase() === 'z'))
      ) {
        const tag = (e.target as HTMLElement)?.tagName;
        if (tag === 'INPUT' || tag === 'TEXTAREA') return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [page, performCloudSave, handleUndo, handleRedo]);

  // Block Manipulation Actions
  const handleAddBlock = (type: BlockType) => {
    if (page.blocks.length >= planLimits.maxBlocksPerPage) {
      setErrorBanner(
        `Limite de ${planLimits.maxBlocksPerPage} blocos por página atingido no plano ${planLimits.name}. Faça upgrade para adicionar mais blocos.`
      );
      return;
    }
    setAddingBlockType(type);
    window.setTimeout(() => {
      const newBlock = createDefaultBlock(type);
      applyPageChange(
        (prev) => ({
          ...prev,
          blocks: [...prev.blocks, newBlock],
        }),
        `Adicionado bloco ${type}`
      );
      setSelectedBlockId(newBlock.id);
      setEditingBlockId(newBlock.id);
      setRightTab('block');
      setMobileSheet('edit');
      setAddingBlockType(null);
    }, 180);
  };

  const handleMoveBlock = (index: number, direction: 'up' | 'down') => {
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= page.blocks.length) return;
    applyPageChange((prev) => {
      const nextBlocks = [...prev.blocks];
      const [moved] = nextBlocks.splice(index, 1);
      nextBlocks.splice(targetIndex, 0, moved);
      return { ...prev, blocks: nextBlocks };
    }, 'Reordenação de bloco');
  };

  const handleReorderDrag = (fromIndex: number, toIndex: number) => {
    applyPageChange((prev) => {
      const nextBlocks = [...prev.blocks];
      const [moved] = nextBlocks.splice(fromIndex, 1);
      nextBlocks.splice(toIndex, 0, moved);
      return { ...prev, blocks: nextBlocks };
    }, 'Arrastar e reordenar bloco');
  };

  const handleDuplicateBlock = (blockId: string) => {
    if (page.blocks.length >= planLimits.maxBlocksPerPage) {
      setErrorBanner(
        `Limite de ${planLimits.maxBlocksPerPage} blocos atingido no plano ${planLimits.name}. Exclua um bloco ou faça upgrade.`
      );
      return;
    }
    applyPageChange((prev) => {
      const idx = prev.blocks.findIndex((b) => b.id === blockId);
      if (idx === -1) return prev;
      const orig = prev.blocks[idx];
      const clone: PageBlock = JSON.parse(JSON.stringify(orig));
      clone.id = `blk_${Math.random().toString(36).slice(2, 9)}`;
      const nextBlocks = [...prev.blocks];
      nextBlocks.splice(idx + 1, 0, clone);
      return { ...prev, blocks: nextBlocks };
    }, 'Duplicar bloco');
  };

  const handleDeleteBlock = (blockId: string) => {
    applyPageChange((prev) => {
      const nextBlocks = prev.blocks.filter((b) => b.id !== blockId);
      return { ...prev, blocks: nextBlocks };
    }, 'Excluir bloco');
    if (selectedBlockId === blockId) {
      setSelectedBlockId(null);
    }
    if (editingBlockId === blockId) {
      setEditingBlockId(null);
    }
  };

  const handleToggleBlockVisibility = (blockId: string) => {
    applyPageChange((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, visible: !b.visible } : b
      ),
    }), 'Alternar visibilidade');
  };

  const updateSelectedBlock = (updater: (block: PageBlock) => PageBlock) => {
    if (!selectedBlockId) return;
    applyPageChange((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) => (b.id === selectedBlockId ? updater(b) : b)),
    }), 'Edição de conteúdo do bloco');
  };

  const updateTheme = (patch: Partial<PageTheme>) => {
    applyPageChange(
      (prev) => ({
        ...prev,
        theme: { ...prev.theme, ...patch },
      }),
      'Personalização visual global'
    );
  };

  const handlePublishStatusChange = async (newStatus: 'draft' | 'published' | 'suspended') => {
    setChangingPublishStatus(newStatus);
    try {
      const nowIso = newStatus === 'published' ? new Date().toISOString() : page.publishedAt;
      const updated: PageDocument = {
        ...page,
        status: newStatus,
        publishedAt: nowIso,
      };
      setPage(updated);
      await performCloudSave(updated);
    } finally {
      setChangingPublishStatus(null);
    }
  };

  const handleImportJsonFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError('');
    setImportingJson(true);
    const reader = new FileReader();
    reader.onload = (ev) => {
      try {
        const raw = ev.target?.result as string;
        const parsed = validateAndParseBackupJson(raw);
        applyPageChange(
          (prev) => ({
            ...prev,
            title: parsed.title,
            blocks: parsed.blocks,
            theme: parsed.theme,
            seo: parsed.seo,
          }),
          'Restauração de Backup JSON'
        );
        setShowExportModal(false);
      } catch (err) {
        setImportError(
          err instanceof Error ? err.message : 'Arquivo JSON incompatível.'
        );
      } finally {
        setImportingJson(false);
      }
    };
    reader.readAsText(file);
  };

  const selectedBlock = page.blocks.find((b) => b.id === selectedBlockId) || null;
  const publicUrl = `${window.location.origin}/p/${page.slug}`;

  // Helper to upload image inside block inspector
  const handleInspectorImageUpload = async (
    e: React.ChangeEvent<HTMLInputElement>,
    keyName: string,
    onUrlReady: (url: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingKey(keyName);
    try {
      const url = await uploadMediaFile(uid, file, 'gallery');
      onUrlReady(url);
    } catch (err) {
      setErrorBanner(err instanceof Error ? err.message : 'Erro no upload de imagem.');
    } finally {
      setUploadingKey(null);
    }
  };

  // Render Right Inspector Content (shared between Desktop Right Sidebar and Mobile Drawer)
  const renderInspectorPanelContent = () => {
    if (rightTab === 'theme') {
      const t = page.theme;
      return (
        <div className="space-y-5 text-xs">
          <div>
            <h3 className="text-sm font-bold text-white">Identidade Visual Global</h3>
            <p className="text-slate-400 mt-0.5">
              Personalize fundo, tipografia, cartões e botões de toda a página.
            </p>
          </div>

          {/* Background Type */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block font-semibold text-slate-300">Tipo de Fundo</label>
              {!planLimits.allowVideoAndImageBg && (
                <span className="text-[10px] text-amber-400 flex items-center gap-1">
                  <Lock className="w-3 h-3" /> Imagem/Vídeo no Profissional
                </span>
              )}
            </div>
            <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
              {(['solid', 'gradient', 'image', 'video'] as const).map((bgType) => {
                const locked =
                  !planLimits.allowVideoAndImageBg &&
                  (bgType === 'image' || bgType === 'video');
                return (
                  <InteractiveButton
                    key={bgType}
                    type="button"
                    autoSpinnerMs={110}
                    onClick={() => {
                      if (locked) {
                        setErrorBanner(
                          `Fundo com ${
                            bgType === 'image' ? 'Imagem' : 'Vídeo'
                          } disponível a partir do plano Profissional.`
                        );
                        return;
                      }
                      updateTheme({ backgroundType: bgType });
                    }}
                    className={`py-1.5 px-2 rounded-lg font-medium capitalize flex items-center justify-center gap-1 ${
                      locked
                        ? 'text-slate-600 cursor-not-allowed'
                        : t.backgroundType === bgType
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>
                      {bgType === 'solid'
                        ? 'Sólido'
                        : bgType === 'gradient'
                        ? 'Gradiente'
                        : bgType === 'image'
                        ? 'Imagem'
                        : 'Vídeo'}
                    </span>
                    {locked && <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                  </InteractiveButton>
                );
              })}
            </div>
          </div>

          {t.backgroundType === 'solid' && (
            <div className="flex items-center justify-between">
              <span className="text-slate-300">Cor de Fundo</span>
              <input
                type="color"
                value={t.backgroundColor}
                onChange={(e) => updateTheme({ backgroundColor: e.target.value })}
                className="w-10 h-8 rounded cursor-pointer bg-transparent"
              />
            </div>
          )}

          {t.backgroundType === 'gradient' && (
            <div className="space-y-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Cor Inicial</span>
                <input
                  type="color"
                  value={t.gradientFrom}
                  onChange={(e) => updateTheme({ gradientFrom: e.target.value })}
                  className="w-10 h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Cor Final</span>
                <input
                  type="color"
                  value={t.gradientTo}
                  onChange={(e) => updateTheme({ gradientTo: e.target.value })}
                  className="w-10 h-7 rounded cursor-pointer bg-transparent"
                />
              </div>
              <div>
                <label className="block text-slate-400 mb-1">Direção do Gradiente</label>
                <select
                  value={t.gradientDirection}
                  onChange={(e) =>
                    updateTheme({
                      gradientDirection: e.target.value as PageTheme['gradientDirection'],
                    })
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                >
                  <option value="to bottom">Vertical (Topo → Base)</option>
                  <option value="to right">Horizontal (Esquerda → Direita)</option>
                  <option value="135deg">Diagonal (135°)</option>
                  <option value="45deg">Diagonal Invertida (45°)</option>
                </select>
              </div>
            </div>
          )}

          {t.backgroundType === 'image' && (
            <div className="space-y-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <label className="block text-slate-300 mb-1">URL da Imagem de Fundo</label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={t.backgroundImageUrl}
                    onChange={(e) => updateTheme({ backgroundImageUrl: e.target.value })}
                    placeholder="https://..."
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                  <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer flex items-center gap-1">
                    {uploadingKey === 'bg_img' && <Spinner size="xs" />}
                    <span>{uploadingKey === 'bg_img' ? 'Enviando' : 'Upload'}</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleInspectorImageUpload(e, 'bg_img', (url) =>
                          updateTheme({ backgroundImageUrl: url })
                        )
                      }
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
              <div>
                <label className="flex justify-between text-slate-400 mb-1">
                  <span>Opacidade de Sobreposição</span>
                  <span className="font-mono">{t.overlayOpacity}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={t.overlayOpacity}
                  onChange={(e) =>
                    updateTheme({ overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
              <div>
                <label className="flex justify-between text-slate-400 mb-1">
                  <span>Desfoque (Blur)</span>
                  <span className="font-mono">{t.backgroundBlur}px</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={20}
                  value={t.backgroundBlur}
                  onChange={(e) =>
                    updateTheme({ backgroundBlur: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>
          )}

          {t.backgroundType === 'video' && (
            <div className="space-y-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <div>
                <label className="block text-slate-300 mb-1">URL do Vídeo MP4 de Fundo</label>
                <input
                  type="text"
                  value={t.backgroundVideoUrl}
                  onChange={(e) => updateTheme({ backgroundVideoUrl: e.target.value })}
                  placeholder="https://.../video.mp4"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="flex justify-between text-slate-400 mb-1">
                  <span>Opacidade de Sobreposição</span>
                  <span className="font-mono">{t.overlayOpacity}%</span>
                </label>
                <input
                  type="range"
                  min={0}
                  max={90}
                  value={t.overlayOpacity}
                  onChange={(e) =>
                    updateTheme({ overlayOpacity: Number(e.target.value) })
                  }
                  className="w-full"
                />
              </div>
            </div>
          )}

          {/* Typography */}
          <div>
            <label className="block font-semibold text-slate-300 mb-1.5">
              Família Tipográfica
            </label>
            <select
              value={t.fontFamily}
              onChange={(e) =>
                updateTheme({
                  fontFamily: e.target.value as PageTheme['fontFamily'],
                })
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
            >
              <option value="Plus Jakarta Sans">Plus Jakarta Sans (SaaS Moderno)</option>
              <option value="DM Sans">DM Sans (Editorial Limpo)</option>
              <option value="Outfit">Outfit (Geométrico Criativo)</option>
              <option value="Playfair Display">Playfair Display (Gourmet & Luxo)</option>
              <option value="Fraunces">Fraunces (Autoral Clássico)</option>
              <option value="JetBrains Mono">JetBrains Mono (Técnico)</option>
            </select>
          </div>

          {/* Colors Palette */}
          <div className="space-y-2.5 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
            <div className="font-semibold text-slate-300 mb-1">Cores do Tema</div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Cor Principal (Destaque/CTAs)</span>
              <input
                type="color"
                value={t.primaryColor}
                onChange={(e) => updateTheme({ primaryColor: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Cor dos Textos Principais</span>
              <input
                type="color"
                value={t.textColor}
                onChange={(e) => updateTheme({ textColor: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Cor dos Textos Secundários</span>
              <input
                type="color"
                value={t.secondaryTextColor}
                onChange={(e) => updateTheme({ secondaryTextColor: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Fundo dos Cartões</span>
              <input
                type="color"
                value={t.cardBackground}
                onChange={(e) => updateTheme({ cardBackground: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
              />
            </div>
            <div className="flex items-center justify-between">
              <span className="text-slate-400">Bordas dos Cartões</span>
              <input
                type="color"
                value={t.cardBorderColor}
                onChange={(e) => updateTheme({ cardBorderColor: e.target.value })}
                className="w-8 h-7 rounded cursor-pointer bg-transparent"
              />
            </div>
          </div>

          {/* Button Radius, Style, Shadow, Highlight & Page Width */}
          <div className="space-y-3">
            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Arredondamento dos Botões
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
                    onClick={() => updateTheme({ buttonRadius: r.id })}
                    className={`py-1.5 rounded-lg font-medium ${
                      t.buttonRadius === r.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {r.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Estilo dos Botões
              </label>
              <div className="grid grid-cols-4 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'solid', label: 'Sólido' },
                    { id: 'outline', label: 'Contorno' },
                    { id: 'soft', label: 'Suave' },
                    { id: 'glass', label: 'Glass' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.id}
                    type="button"
                    onClick={() => updateTheme({ buttonStyle: st.id })}
                    className={`py-1.5 rounded-lg font-medium ${
                      t.buttonStyle === st.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Sombra dos Botões
              </label>
              <div className="grid grid-cols-4 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'none', label: 'Sem' },
                    { id: 'sm', label: 'Suave' },
                    { id: 'md', label: 'Média' },
                    { id: 'glow', label: 'Brilho' },
                  ] as const
                ).map((sh) => (
                  <button
                    key={sh.id}
                    type="button"
                    onClick={() => updateTheme({ buttonShadow: sh.id })}
                    className={`py-1.5 rounded-lg font-medium ${
                      t.buttonShadow === sh.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {sh.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Efeito de Destaque nos Cartões
              </label>
              <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'none', label: 'Padrão' },
                    { id: 'border-glow', label: 'Borda Brilhante' },
                    { id: 'subtle-scale', label: 'Escala Suave' },
                  ] as const
                ).map((ef) => (
                  <button
                    key={ef.id}
                    type="button"
                    onClick={() => updateTheme({ highlightEffect: ef.id })}
                    className={`py-1.5 rounded-lg font-medium ${
                      t.highlightEffect === ef.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {ef.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-300 mb-1.5">
                Largura Máxima da Página
              </label>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {(
                  [
                    { id: 'sm', label: 'Compacta (480px)' },
                    { id: 'md', label: 'Padrão (640px)' },
                    { id: 'lg', label: 'Ampla (820px)' },
                  ] as const
                ).map((w) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => updateTheme({ maxWidth: w.id })}
                    className={`py-1.5 rounded-lg font-medium ${
                      t.maxWidth === w.id
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      );
    }

    if (rightTab === 'seo') {
      return (
        <div className="space-y-4 text-xs">
          <div>
            <h3 className="text-sm font-bold text-white">SEO, URL & Compartilhamento</h3>
            <p className="text-slate-400 mt-0.5">
              Configure como sua página aparece no Google, WhatsApp e redes sociais.
            </p>
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Nome Interno da Página
            </label>
            <input
              type="text"
              value={page.title}
              onChange={(e) =>
                applyPageChange((p) => ({ ...p, title: e.target.value }), 'Título da página')
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1">
              Slug Personalizado (/p/seu-endereco)
            </label>
            <div className="flex items-center gap-1.5">
              <div
                className={`flex-1 flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
                  !isSlugUnchanged && slugCheck.result && !slugCheck.result.available
                    ? slugCheck.result.reason === 'empty' ||
                      slugCheck.result.reason === 'too_short'
                      ? 'border-amber-500/60'
                      : 'border-rose-500/70'
                    : !isSlugUnchanged && slugCheck.result?.available
                    ? 'border-emerald-500/60'
                    : 'border-slate-800'
                }`}
              >
                <span className="pl-3 pr-1 text-slate-500 font-mono select-none">/p/</span>
                <input
                  type="text"
                  value={slugDraft}
                  placeholder="seu-link-aqui"
                  onChange={(e) => setSlugDraft(formatSlugInput(e.target.value))}
                  className="w-full pr-3 py-2 bg-transparent text-white font-mono focus:outline-none"
                />
              </div>
              {!isSlugUnchanged && (
                <button
                  type="button"
                  disabled={
                    savingSlug ||
                    slugCheck.checking ||
                    !slugCheck.result?.available
                  }
                  onClick={handleApplySlugChange}
                  className="px-3 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 font-bold shrink-0 flex items-center gap-1 cursor-pointer"
                >
                  {savingSlug && <Spinner size="xs" className="text-slate-950" />}
                  <span>{savingSlug ? 'Salvando' : 'Aplicar'}</span>
                </button>
              )}
            </div>
            <SlugStatusFeedback
              checking={slugCheck.checking}
              result={slugCheck.result}
              unchanged={isSlugUnchanged}
            />
          </div>

          {!planLimits.customSeo && (
            <div className="p-3 rounded-xl bg-amber-950/30 border border-amber-500/30 space-y-2">
              <div className="flex items-center gap-1.5 text-amber-300 font-semibold">
                <Lock className="w-3.5 h-3.5 shrink-0" />
                <span>SEO Avançado & Open Graph bloqueados no plano {planLimits.name}</span>
              </div>
              <p className="text-[11px] text-amber-100/70">
                Você pode editar o nome e o slug gratuitamente. Para personalizar Meta Title, Descrição e imagem de preview no Google/WhatsApp, ative o plano Profissional.
              </p>
              {onOpenPlans && (
                <button
                  type="button"
                  onClick={onOpenPlans}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                >
                  <Crown className="w-3 h-3" />
                  <span>Ver Planos</span>
                </button>
              )}
            </div>
          )}

          <div>
            <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
              <span>Título SEO (Meta Title)</span>
              {!planLimits.customSeo && <Lock className="w-3 h-3 text-amber-400" />}
            </label>
            <input
              type="text"
              disabled={!planLimits.customSeo}
              value={page.seo.metaTitle}
              onChange={(e) =>
                applyPageChange(
                  (p) => ({
                    ...p,
                    seo: { ...p.seo, metaTitle: e.target.value },
                  }),
                  'Meta Title SEO'
                )
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
              <span>Meta Descrição (Resumo para Google e WhatsApp)</span>
              {!planLimits.customSeo && <Lock className="w-3 h-3 text-amber-400" />}
            </label>
            <textarea
              rows={3}
              disabled={!planLimits.customSeo}
              value={page.seo.metaDescription}
              onChange={(e) =>
                applyPageChange(
                  (p) => ({
                    ...p,
                    seo: { ...p.seo, metaDescription: e.target.value },
                  }),
                  'Meta Description SEO'
                )
              }
              className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white resize-none disabled:opacity-50 disabled:cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-300 mb-1 flex items-center gap-1.5">
              <span>Imagem de Compartilhamento (Open Graph)</span>
              {!planLimits.customSeo && <Lock className="w-3 h-3 text-amber-400" />}
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                disabled={!planLimits.customSeo}
                value={page.seo.ogImageUrl}
                onChange={(e) =>
                  applyPageChange(
                    (p) => ({
                      ...p,
                      seo: { ...p.seo, ogImageUrl: e.target.value },
                    }),
                    'Imagem Open Graph'
                  )
                }
                className="flex-1 px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white disabled:opacity-50 disabled:cursor-not-allowed"
              />
              <label
                className={`px-3 py-2 rounded-xl bg-slate-800 text-white shrink-0 flex items-center gap-1 ${
                  planLimits.customSeo
                    ? 'hover:bg-slate-700 cursor-pointer'
                    : 'opacity-40 cursor-not-allowed'
                }`}
              >
                {uploadingKey === 'og_img' && <Spinner size="xs" />}
                <span>{uploadingKey === 'og_img' ? 'Enviando' : 'Upload'}</span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={!planLimits.customSeo}
                  onChange={(e) =>
                    handleInspectorImageUpload(e, 'og_img', (url) =>
                      applyPageChange((p) => ({
                        ...p,
                        seo: { ...p.seo, ogImageUrl: url },
                      }))
                    )
                  }
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      );
    }

    // Default: Selected Block Editor (Two-step: 1st touch selects, 2nd touch or Edit button opens full form)
    if (!selectedBlock) {
      return (
        <div className="py-12 text-center space-y-2.5 text-xs text-slate-400">
          <Layers className="w-8 h-8 text-slate-600 mx-auto" />
          <p className="font-semibold text-slate-200">Nenhum bloco selecionado</p>
          <p className="leading-relaxed">
            1º toque no bloco: <strong>seleciona</strong>.<br />
            2º toque ou botão <strong>Editar</strong>: abre a edição completa.
          </p>
        </div>
      );
    }

    const isBlockOpenForEditing = editingBlockId === selectedBlock.id;

    if (!isBlockOpenForEditing) {
      return (
        <div className="p-4 rounded-2xl bg-slate-900 border border-slate-800 space-y-4 text-xs">
          <div className="flex items-center justify-between">
            <div>
              <span className="text-[11px] font-mono uppercase text-indigo-400">
                Bloco Selecionado
              </span>
              <h3 className="text-sm font-bold text-white capitalize mt-0.5">
                {selectedBlock.type}
              </h3>
            </div>
            <AnimatedToggleSwitch
              checked={selectedBlock.visible}
              onChange={() => handleToggleBlockVisibility(selectedBlock.id)}
              label={selectedBlock.visible ? 'Visível' : 'Oculto'}
            />
          </div>

          <p className="text-slate-400 leading-relaxed">
            Este bloco está selecionado na página. Toque nele uma segunda vez ou clique no botão abaixo para abrir seus campos de edição.
          </p>

          <InteractiveButton
            type="button"
            autoSpinnerMs={140}
            onClick={() => setEditingBlockId(selectedBlock.id)}
            icon={<Edit3 className="w-3.5 h-3.5" />}
            loadingText="Abrindo Edição..."
            className="w-full py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white font-semibold flex items-center justify-center gap-2"
          >
            <span>Abrir Edição do Bloco</span>
          </InteractiveButton>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between gap-2">
            <InteractiveButton
              type="button"
              autoSpinnerMs={150}
              onClick={() => handleDuplicateBlock(selectedBlock.id)}
              icon={<Copy className="w-3.5 h-3.5" />}
              className="flex-1 py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium flex items-center justify-center gap-1.5"
            >
              <span>Duplicar</span>
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={150}
              onClick={() => handleDeleteBlock(selectedBlock.id)}
              icon={<Trash2 className="w-3.5 h-3.5" />}
              className="flex-1 py-2 px-3 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300 font-medium flex items-center justify-center gap-1.5"
            >
              <span>Excluir</span>
            </InteractiveButton>
          </div>
        </div>
      );
    }

    return (
      <div className="space-y-4 text-xs">
        <div className="flex items-center justify-between pb-3 border-b border-slate-800">
          <div>
            <span className="text-[11px] font-mono uppercase text-emerald-400">
              Editando Bloco: {selectedBlock.type}
            </span>
            <h3 className="text-sm font-bold text-white">Personalizar Conteúdo</h3>
          </div>
          <div className="flex items-center gap-1">
            <InteractiveButton
              type="button"
              autoSpinnerMs={120}
              onClick={() => setEditingBlockId(null)}
              title="Concluir edição deste bloco"
              className="px-2 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-[11px] font-medium text-slate-300"
            >
              Concluir
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={150}
              onClick={() => handleDuplicateBlock(selectedBlock.id)}
              title="Duplicar"
              className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200"
            >
              <Copy className="w-3.5 h-3.5" />
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={150}
              onClick={() => handleDeleteBlock(selectedBlock.id)}
              title="Excluir"
              className="p-1.5 rounded-lg bg-rose-950/60 hover:bg-rose-900 text-rose-300"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </InteractiveButton>
          </div>
        </div>

        {/* Common Spacing Control */}
        <div>
          <label className="block font-semibold text-slate-300 mb-1">
            Espaçamento Vertical
          </label>
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-950 rounded-xl border border-slate-800">
            {(['sm', 'md', 'lg'] as const).map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() =>
                  updateSelectedBlock((b) => ({ ...b, spacing: sp }))
                }
                className={`py-1 rounded-lg font-medium ${
                  selectedBlock.spacing === sp
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {sp === 'sm' ? 'Compacto' : sp === 'md' ? 'Médio' : 'Amplo'}
              </button>
            ))}
          </div>
        </div>

        {/* Specific Block Type Controls */}
        {selectedBlock.type === 'profile' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Nome / Marca</label>
              <input
                type="text"
                value={selectedBlock.data.name}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'profile'
                      ? { ...b, data: { ...b.data, name: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Biografia / Descrição</label>
              <textarea
                rows={3}
                value={selectedBlock.data.bio}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'profile'
                      ? { ...b, data: { ...b.data, bio: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-2 rounded-xl bg-slate-950 border border-slate-800 text-white resize-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">Localização / Horário</label>
                <input
                  type="text"
                  value={selectedBlock.data.locationText || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? { ...b, data: { ...b.data, locationText: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Ex: São Paulo · SP"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Selo de Status (Pílula)</label>
                <input
                  type="text"
                  value={selectedBlock.data.statusText || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? { ...b, data: { ...b.data, statusText: e.target.value } }
                        : b
                    )
                  }
                  placeholder="Ex: Loja Oficial"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Foto de Perfil / Avatar</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={selectedBlock.data.avatarUrl}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? { ...b, data: { ...b.data, avatarUrl: e.target.value } }
                        : b
                    )
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer flex items-center gap-1">
                  {uploadingKey === 'prof_av' && <Spinner size="xs" />}
                  <span>{uploadingKey === 'prof_av' ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleInspectorImageUpload(e, 'prof_av', (url) =>
                        updateSelectedBlock((b) =>
                          b.type === 'profile'
                            ? { ...b, data: { ...b.data, avatarUrl: url } }
                            : b
                        )
                      )
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Imagem de Capa</label>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={selectedBlock.data.coverUrl}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? { ...b, data: { ...b.data, coverUrl: e.target.value } }
                        : b
                    )
                  }
                  className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer flex items-center gap-1">
                  {uploadingKey === 'prof_cov' && <Spinner size="xs" />}
                  <span>{uploadingKey === 'prof_cov' ? '...' : 'Upload'}</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(e) =>
                      handleInspectorImageUpload(e, 'prof_cov', (url) =>
                        updateSelectedBlock((b) =>
                          b.type === 'profile'
                            ? { ...b, data: { ...b.data, coverUrl: url } }
                            : b
                        )
                      )
                    }
                    className="hidden"
                  />
                </label>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">Layout</label>
                <select
                  value={selectedBlock.data.layout}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              layout: e.target.value as typeof b.data.layout,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="centered">Centralizado</option>
                  <option value="banner">Com Capa Banner</option>
                  <option value="split">Dividido (Horizontal)</option>
                  <option value="compact">Compacto</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Formato Avatar</label>
                <select
                  value={selectedBlock.data.avatarShape}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'profile'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              avatarShape: e.target.value as typeof b.data.avatarShape,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="circle">Circular</option>
                  <option value="rounded">Arredondado</option>
                  <option value="square">Quadrado</option>
                </select>
              </div>
            </div>

            <label className="flex items-center gap-2 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={selectedBlock.data.verifiedBadge}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'profile'
                      ? { ...b, data: { ...b.data, verifiedBadge: e.target.checked } }
                      : b
                  )
                }
              />
              <span className="text-slate-300">Exibir selo de verificação</span>
            </label>
          </div>
        )}

        {selectedBlock.type === 'links' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Título da Seção (Opcional)</label>
              <input
                type="text"
                value={selectedBlock.data.sectionTitle || ''}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'links'
                      ? { ...b, data: { ...b.data, sectionTitle: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="block text-slate-300 mb-1">Disposição dos Botões</label>
              <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {(['single', 'double'] as const).map((ly) => (
                  <button
                    key={ly}
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) =>
                        b.type === 'links' ? { ...b, data: { ...b.data, layout: ly } } : b
                      )
                    }
                    className={`py-1 rounded-lg font-medium ${
                      selectedBlock.data.layout === ly
                        ? 'bg-indigo-600 text-white'
                        : 'text-slate-400'
                    }`}
                  >
                    {ly === 'single' ? 'Lista (1 por linha)' : 'Botões Duplos (2 por linha)'}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-300">Botões ({selectedBlock.data.items.length})</span>
                <InteractiveButton
                  type="button"
                  autoSpinnerMs={140}
                  onClick={() =>
                    updateSelectedBlock((b) =>
                      b.type === 'links'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: [
                                ...b.data.items,
                                {
                                  id: `lnk_${Date.now()}`,
                                  title: 'Novo Link ou Botão',
                                  subtitle: '',
                                  url: 'https://',
                                  icon: 'ExternalLink',
                                  highlight: false,
                                  animation: 'none',
                                },
                              ],
                            },
                          }
                        : b
                    )
                  }
                  icon={<Plus className="w-3 h-3" />}
                  className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"
                >
                  <span>Adicionar</span>
                </InteractiveButton>
              </div>

              {selectedBlock.data.items.map((item, idx) => (
                <div
                  key={item.id}
                  className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] text-slate-400">
                      Botão #{idx + 1}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        updateSelectedBlock((b) =>
                          b.type === 'links'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: b.data.items.filter((i) => i.id !== item.id),
                                },
                              }
                            : b
                        )
                      }
                      className="text-rose-400 hover:underline text-[11px]"
                    >
                      Remover
                    </button>
                  </div>
                  <input
                    type="text"
                    value={item.title}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'links'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === item.id ? { ...i, title: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Título do botão"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                  <input
                    type="text"
                    value={item.subtitle}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'links'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === item.id ? { ...i, subtitle: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Subtítulo opcional"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                  <input
                    type="text"
                    value={item.url}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'links'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === item.id ? { ...i, url: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="https://wa.me/..."
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                  />
                  <div className="grid grid-cols-3 gap-1.5">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Ícone</label>
                      <select
                        value={item.icon || 'ExternalLink'}
                        onChange={(e) =>
                          updateSelectedBlock((b) =>
                            b.type === 'links'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.map((i) =>
                                      i.id === item.id ? { ...i, icon: e.target.value } : i
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white text-[11px]"
                      >
                        <option value="ExternalLink">Link</option>
                        <option value="MessageCircle">WhatsApp</option>
                        <option value="ShoppingBag">Sacola</option>
                        <option value="Calendar">Agenda</option>
                        <option value="Sparkles">Destaque</option>
                        <option value="Play">Play</option>
                        <option value="Star">Estrela</option>
                        <option value="Heart">Coração</option>
                        <option value="Gift">Presente</option>
                        <option value="Award">Selo</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Selo (Badge)</label>
                      <input
                        type="text"
                        value={item.badgeText || ''}
                        onChange={(e) =>
                          updateSelectedBlock((b) =>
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
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white text-[11px]"
                      />
                    </div>
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-0.5">Animação</label>
                      <select
                        value={item.animation || 'none'}
                        onChange={(e) =>
                          updateSelectedBlock((b) =>
                            b.type === 'links'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.map((i) =>
                                      i.id === item.id
                                        ? {
                                            ...i,
                                            animation: e.target.value as typeof i.animation,
                                          }
                                        : i
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white text-[11px]"
                      >
                        <option value="none">Nenhuma</option>
                        <option value="pulse">Pulso</option>
                        <option value="lift">Flutuar</option>
                        <option value="glow">Brilho</option>
                      </select>
                    </div>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={item.highlight}
                      onChange={(e) =>
                        updateSelectedBlock((b) =>
                          b.type === 'links'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: b.data.items.map((i) =>
                                    i.id === item.id
                                      ? { ...i, highlight: e.target.checked }
                                      : i
                                  ),
                                },
                              }
                            : b
                        )
                      }
                    />
                    <span className="text-slate-300">Destacar com cor principal</span>
                  </label>
                </div>
              ))}
            </div>
          </div>
        )}

        {selectedBlock.type === 'social' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Estilo de Exibição</label>
              <select
                value={selectedBlock.data.presentation}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'social'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            presentation: e.target.value as typeof b.data.presentation,
                          },
                        }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              >
                <option value="pills">Pílulas com Rótulo</option>
                <option value="row">Linha Horizontal</option>
                <option value="grid">Grade</option>
                <option value="dock">Dock Minimalista (Ícones)</option>
              </select>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-300">Redes Cadastradas</span>
              <InteractiveButton
                type="button"
                autoSpinnerMs={140}
                onClick={() =>
                  updateSelectedBlock((b) =>
                    b.type === 'social'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            items: [
                              ...b.data.items,
                              {
                                id: `soc_${Date.now()}`,
                                platform: 'instagram',
                                url: 'https://instagram.com',
                                label: 'Instagram',
                              },
                            ],
                          },
                        }
                      : b
                  )
                }
                icon={<Plus className="w-3 h-3" />}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"
              >
                <span>Adicionar Rede</span>
              </InteractiveButton>
            </div>

            {selectedBlock.data.items.map((soc) => (
              <div
                key={soc.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between gap-2">
                  <select
                    value={soc.platform}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'social'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((s) =>
                                  s.id === soc.id
                                    ? {
                                        ...s,
                                        platform: e.target.value as SocialPlatform,
                                        label: e.target.value,
                                      }
                                    : s
                                ),
                              },
                            }
                          : b
                      )
                    }
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-800 text-white capitalize"
                  >
                    <option value="instagram">Instagram</option>
                    <option value="whatsapp">WhatsApp</option>
                    <option value="youtube">YouTube</option>
                    <option value="tiktok">TikTok</option>
                    <option value="linkedin">LinkedIn</option>
                    <option value="twitter">X / Twitter</option>
                    <option value="github">GitHub</option>
                    <option value="spotify">Spotify</option>
                    <option value="facebook">Facebook</option>
                    <option value="email">E-mail</option>
                    <option value="website">Website</option>
                  </select>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) =>
                        b.type === 'social'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.filter((s) => s.id !== soc.id),
                              },
                            }
                          : b
                      )
                    }
                    className="text-rose-400 text-[11px]"
                  >
                    Remover
                  </button>
                </div>
                <input
                  type="text"
                  value={soc.label}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'social'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((s) =>
                                s.id === soc.id ? { ...s, label: e.target.value } : s
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="Rótulo visível"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                />
                <input
                  type="text"
                  value={soc.url}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'social'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((s) =>
                                s.id === soc.id ? { ...s, url: e.target.value } : s
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="URL completa"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                />
              </div>
            ))}
          </div>
        )}

        {selectedBlock.type === 'products' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Título da Vitrine</label>
              <input
                type="text"
                value={selectedBlock.data.sectionTitle}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'products'
                      ? { ...b, data: { ...b.data, sectionTitle: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="block text-slate-300">
                  Produtos por Linha (Mobile & Desktop)
                </label>
                {planLimits.maxProductColumns < 3 && (
                  <span className="text-[10px] text-amber-400 flex items-center gap-1">
                    <Lock className="w-2.5 h-2.5" /> 3 colunas no Profissional
                  </span>
                )}
              </div>
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-slate-950 rounded-xl border border-slate-800">
                {([1, 2, 3] as const).map((col) => {
                  const locked = col > planLimits.maxProductColumns;
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => {
                        if (locked) {
                          setErrorBanner(
                            `A grade com ${col} produtos por linha é liberada a partir do plano Profissional.`
                          );
                          return;
                        }
                        updateSelectedBlock((b) =>
                          b.type === 'products'
                            ? { ...b, data: { ...b.data, columns: col } }
                            : b
                        );
                      }}
                      className={`py-1.5 rounded-lg font-semibold transition-all flex items-center justify-center gap-1 ${
                        locked
                          ? 'text-slate-600 cursor-not-allowed'
                          : selectedBlock.data.columns === col
                          ? 'bg-emerald-500 text-slate-950 shadow'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      <span>{col} por linha</span>
                      {locked && <Lock className="w-2.5 h-2.5 text-amber-400 shrink-0" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-300">
                Produtos ({selectedBlock.data.items.length}/{planLimits.maxProductsPerBlock})
              </span>
              <InteractiveButton
                type="button"
                autoSpinnerMs={140}
                onClick={() => {
                  if (selectedBlock.data.items.length >= planLimits.maxProductsPerBlock) {
                    setErrorBanner(
                      `Limite de ${planLimits.maxProductsPerBlock} itens por catálogo atingido no plano ${planLimits.name}.`
                    );
                    return;
                  }
                  updateSelectedBlock((b) =>
                    b.type === 'products'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            items: [
                              ...b.data.items,
                              {
                                id: `prd_${Date.now()}`,
                                image: '',
                                name: 'Novo Produto',
                                description: 'Descrição do item',
                                price: 'R$ 99,00',
                                originalPrice: '',
                                promoBadge: 'Novo',
                                buyLabel: 'Comprar no WhatsApp',
                                buyUrl: 'https://wa.me/5511999999999',
                              },
                            ],
                          },
                        }
                      : b
                  );
                }}
                icon={
                  selectedBlock.data.items.length >= planLimits.maxProductsPerBlock ? (
                    <Lock className="w-3 h-3" />
                  ) : (
                    <Plus className="w-3 h-3" />
                  )
                }
                className={`px-2.5 py-1 rounded-lg font-semibold flex items-center gap-1 ${
                  selectedBlock.data.items.length >= planLimits.maxProductsPerBlock
                    ? 'bg-slate-800 text-amber-300 border border-amber-500/30'
                    : 'bg-indigo-600 text-white'
                }`}
              >
                <span>
                  {selectedBlock.data.items.length >= planLimits.maxProductsPerBlock
                    ? 'Limite'
                    : 'Novo Item'}
                </span>
              </InteractiveButton>
            </div>

            {selectedBlock.data.items.map((prod, idx) => (
              <div
                key={prod.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] text-slate-400">
                    Produto #{idx + 1}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.filter((i) => i.id !== prod.id),
                              },
                            }
                          : b
                      )
                    }
                    className="text-rose-400 text-[11px]"
                  >
                    Remover
                  </button>
                </div>
                <input
                  type="text"
                  value={prod.name}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'products'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((i) =>
                                i.id === prod.id ? { ...i, name: e.target.value } : i
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="Nome do produto"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                />
                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    value={prod.price}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id ? { ...i, price: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Preço"
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                  />
                  <input
                    type="text"
                    value={prod.originalPrice || ''}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id
                                    ? { ...i, originalPrice: e.target.value }
                                    : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="De: R$..."
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                  />
                  <input
                    type="text"
                    value={prod.promoBadge || ''}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id
                                    ? { ...i, promoBadge: e.target.value }
                                    : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Selo"
                    className="w-full px-2 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                </div>
                <textarea
                  rows={2}
                  value={prod.description}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'products'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((i) =>
                                i.id === prod.id
                                  ? { ...i, description: e.target.value }
                                  : i
                              ),
                            },
                          }
                        : b
                    )
                  }
                  placeholder="Descrição"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white resize-none"
                />
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    value={prod.image}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id ? { ...i, image: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="URL da foto"
                    className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                  <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white cursor-pointer flex items-center gap-1">
                    {uploadingKey === `prd_${prod.id}` && <Spinner size="xs" />}
                    <span>Foto</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) =>
                        handleInspectorImageUpload(e, `prd_${prod.id}`, (url) =>
                          updateSelectedBlock((b) =>
                            b.type === 'products'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.map((i) =>
                                      i.id === prod.id ? { ...i, image: url } : i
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
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <input
                    type="text"
                    value={prod.buyLabel}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id ? { ...i, buyLabel: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Texto do botão"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                  />
                  <input
                    type="text"
                    value={prod.buyUrl}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'products'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.map((i) =>
                                  i.id === prod.id ? { ...i, buyUrl: e.target.value } : i
                                ),
                              },
                            }
                          : b
                      )
                    }
                    placeholder="Link Compra / WhatsApp"
                    className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white font-mono"
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        {selectedBlock.type === 'contact' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Modo de Contato</label>
              <select
                value={selectedBlock.data.mode}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'contact'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            mode: e.target.value as typeof b.data.mode,
                          },
                        }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              >
                <option value="form">Formulário Completo (Salva Leads)</option>
                <option value="newsletter">Captura de Newsletter</option>
                <option value="whatsapp">Ação Direta para WhatsApp</option>
                <option value="email">Ação Direta por E-mail</option>
              </select>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Título</label>
              <input
                type="text"
                value={selectedBlock.data.title}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'contact'
                      ? { ...b, data: { ...b.data, title: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Subtítulo</label>
              <input
                type="text"
                value={selectedBlock.data.subtitle}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'contact'
                      ? { ...b, data: { ...b.data, subtitle: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Texto do Botão</label>
              <input
                type="text"
                value={selectedBlock.data.buttonLabel}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'contact'
                      ? { ...b, data: { ...b.data, buttonLabel: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">WhatsApp (DDD+Número)</label>
                <input
                  type="text"
                  value={selectedBlock.data.whatsappNumber || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, whatsappNumber: e.target.value } }
                        : b
                    )
                  }
                  placeholder="5511999999999"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">E-mail de Destino</label>
                <input
                  type="text"
                  value={selectedBlock.data.destinationEmail || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'contact'
                        ? { ...b, data: { ...b.data, destinationEmail: e.target.value } }
                        : b
                    )
                  }
                  placeholder="contato@empresa.com"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            </div>
            {selectedBlock.data.mode === 'form' && (
              <div className="flex items-center gap-4 pt-1">
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBlock.data.showPhoneField}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'contact'
                          ? { ...b, data: { ...b.data, showPhoneField: e.target.checked } }
                          : b
                      )
                    }
                  />
                  <span className="text-slate-300">Campo WhatsApp</span>
                </label>
                <label className="flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={selectedBlock.data.showMessageField}
                    onChange={(e) =>
                      updateSelectedBlock((b) =>
                        b.type === 'contact'
                          ? { ...b, data: { ...b.data, showMessageField: e.target.checked } }
                          : b
                      )
                    }
                  />
                  <span className="text-slate-300">Campo Mensagem</span>
                </label>
              </div>
            )}
          </div>
        )}

        {selectedBlock.type === 'text' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">Formato do Texto</label>
                <select
                  value={selectedBlock.data.variant}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'text'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              variant: e.target.value as typeof b.data.variant,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="heading">Título de Seção</option>
                  <option value="paragraph">Texto Comum</option>
                  <option value="quote">Citação</option>
                  <option value="callout">Aviso Destacado</option>
                  <option value="checklist">Lista / Checklist</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Alinhamento</label>
                <select
                  value={selectedBlock.data.align}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'text'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              align: e.target.value as typeof b.data.align,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="left">Esquerda</option>
                  <option value="center">Centralizado</option>
                  <option value="right">Direita</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Título</label>
              <input
                type="text"
                value={selectedBlock.data.title}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'text'
                      ? { ...b, data: { ...b.data, title: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              />
            </div>
            <div>
              <label className="block text-slate-300 mb-1">Conteúdo</label>
              <textarea
                rows={3}
                value={selectedBlock.data.content}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'text'
                      ? { ...b, data: { ...b.data, content: e.target.value } }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white resize-none"
              />
            </div>
            {selectedBlock.data.variant === 'checklist' && (
              <div>
                <label className="block text-slate-300 mb-1">
                  Itens da Lista (1 por linha)
                </label>
                <textarea
                  rows={4}
                  value={(selectedBlock.data.checklistItems || []).join('\n')}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'text'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              checklistItems: e.target.value.split('\n'),
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white resize-none"
                />
              </div>
            )}
          </div>
        )}

        {selectedBlock.type === 'media' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">Modo de Mídia</label>
                <select
                  value={selectedBlock.data.mode}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'media'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              mode: e.target.value as typeof b.data.mode,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="single">Imagem Individual</option>
                  <option value="double">Galeria Dupla (2 col)</option>
                  <option value="polaroid">Moldura Polaroid</option>
                  <option value="video">Vídeo (YouTube/MP4)</option>
                </select>
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Proporção</label>
                <select
                  value={selectedBlock.data.aspectRatio}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'media'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              aspectRatio: e.target.value as typeof b.data.aspectRatio,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="16:9">16:9 (Horizontal)</option>
                  <option value="4:3">4:3 (Clássico)</option>
                  <option value="1:1">1:1 (Quadrado)</option>
                  <option value="9:16">9:16 (Vertical/Reels)</option>
                </select>
              </div>
            </div>

            {selectedBlock.data.mode === 'video' ? (
              <div>
                <label className="block text-slate-300 mb-1">URL do Vídeo (YouTube)</label>
                <input
                  type="text"
                  value={selectedBlock.data.videoUrl || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'media'
                        ? { ...b, data: { ...b.data, videoUrl: e.target.value } }
                        : b
                    )
                  }
                  placeholder="https://www.youtube.com/watch?v=..."
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
            ) : (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-300">
                    Imagens ({selectedBlock.data.items.length})
                  </span>
                  <InteractiveButton
                    type="button"
                    autoSpinnerMs={120}
                    onClick={() =>
                      updateSelectedBlock((b) =>
                        b.type === 'media'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: [
                                  ...b.data.items,
                                  {
                                    id: `med_${Date.now()}`,
                                    url: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=700&auto=format&fit=crop&q=80',
                                    caption: 'Nova imagem da galeria',
                                  },
                                ],
                              },
                            }
                          : b
                      )
                    }
                    icon={<Plus className="w-3 h-3" />}
                    className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"
                  >
                    <span>Adicionar Imagem</span>
                  </InteractiveButton>
                </div>

                {selectedBlock.data.items.map((m, idx) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-[11px] text-slate-400">
                        Imagem #{idx + 1}
                      </span>
                      {selectedBlock.data.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() =>
                            updateSelectedBlock((b) =>
                              b.type === 'media'
                                ? {
                                    ...b,
                                    data: {
                                      ...b.data,
                                      items: b.data.items.filter((it) => it.id !== m.id),
                                    },
                                  }
                                : b
                            )
                          }
                          className="text-rose-400 text-[11px]"
                        >
                          Remover
                        </button>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={m.url}
                        onChange={(e) =>
                          updateSelectedBlock((b) =>
                            b.type === 'media'
                              ? {
                                  ...b,
                                  data: {
                                    ...b.data,
                                    items: b.data.items.map((it) =>
                                      it.id === m.id ? { ...it, url: e.target.value } : it
                                    ),
                                  },
                                }
                              : b
                          )
                        }
                        className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                      />
                      <label className="px-2.5 py-1.5 rounded-lg bg-slate-800 text-white cursor-pointer flex items-center gap-1">
                        {uploadingKey === `med_${m.id}` && <Spinner size="xs" />}
                        <span>Upload</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={(e) =>
                            handleInspectorImageUpload(e, `med_${m.id}`, (url) =>
                              updateSelectedBlock((b) =>
                                b.type === 'media'
                                  ? {
                                      ...b,
                                      data: {
                                        ...b.data,
                                        items: b.data.items.map((it) =>
                                          it.id === m.id ? { ...it, url } : it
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
                    </div>
                    <input
                      type="text"
                      value={m.caption}
                      onChange={(e) =>
                        updateSelectedBlock((b) =>
                          b.type === 'media'
                            ? {
                                ...b,
                                data: {
                                  ...b.data,
                                  items: b.data.items.map((it) =>
                                    it.id === m.id
                                      ? { ...it, caption: e.target.value }
                                      : it
                                  ),
                                },
                              }
                            : b
                        )
                      }
                      placeholder="Legenda da imagem"
                      className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                    />
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {selectedBlock.type === 'divider' && (
          <div className="space-y-3">
            <div>
              <label className="block text-slate-300 mb-1">Estilo do Divisor</label>
              <select
                value={selectedBlock.data.style}
                onChange={(e) =>
                  updateSelectedBlock((b) =>
                    b.type === 'divider'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            style: e.target.value as typeof b.data.style,
                          },
                        }
                      : b
                  )
                }
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
              >
                <option value="gradient">Linha em Gradiente</option>
                <option value="solid">Linha Sólida</option>
                <option value="dashed">Linha Tracejada</option>
                <option value="dotted">Pontilhado</option>
                <option value="labeled">Divisor com Etiqueta</option>
                <option value="space">Apenas Espaço em Branco</option>
              </select>
            </div>
            {selectedBlock.data.style === 'labeled' && (
              <div>
                <label className="block text-slate-300 mb-1">Texto da Etiqueta</label>
                <input
                  type="text"
                  value={selectedBlock.data.label || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'divider'
                        ? { ...b, data: { ...b.data, label: e.target.value } }
                        : b
                    )
                  }
                  className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
            )}
          </div>
        )}

        {selectedBlock.type === 'faq' && (
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-slate-300 mb-1">Título do Bloco FAQ</label>
                <input
                  type="text"
                  value={selectedBlock.data.title}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? { ...b, data: { ...b.data, title: e.target.value } }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="block text-slate-300 mb-1">Estilo de Exibição</label>
                <select
                  value={selectedBlock.data.layout}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              layout: e.target.value as typeof b.data.layout,
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                >
                  <option value="accordion">Acordeão Expansível</option>
                  <option value="cards">Cartões Abertos</option>
                  <option value="support">Acordeão + Botão Suporte</option>
                </select>
              </div>
            </div>

            {selectedBlock.data.layout === 'support' && (
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={selectedBlock.data.supportCtaLabel || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: { ...b.data, supportCtaLabel: e.target.value },
                          }
                        : b
                    )
                  }
                  placeholder="Rótulo do botão suporte"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white"
                />
                <input
                  type="text"
                  value={selectedBlock.data.supportCtaUrl || ''}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: { ...b.data, supportCtaUrl: e.target.value },
                          }
                        : b
                    )
                  }
                  placeholder="URL WhatsApp suporte"
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-white font-mono"
                />
              </div>
            )}

            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-300">Perguntas</span>
              <InteractiveButton
                type="button"
                autoSpinnerMs={140}
                onClick={() =>
                  updateSelectedBlock((b) =>
                    b.type === 'faq'
                      ? {
                          ...b,
                          data: {
                            ...b.data,
                            items: [
                              ...b.data.items,
                              {
                                id: `faq_${Date.now()}`,
                                question: 'Nova pergunta frequente?',
                                answer: 'Resposta detalhada aqui.',
                              },
                            ],
                          },
                        }
                      : b
                  )
                }
                icon={<Plus className="w-3 h-3" />}
                className="px-2.5 py-1 rounded-lg bg-indigo-600 text-white font-semibold flex items-center gap-1"
              >
                <span>Adicionar</span>
              </InteractiveButton>
            </div>

            {selectedBlock.data.items.map((fq) => (
              <div
                key={fq.id}
                className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-2"
              >
                <div className="flex justify-between">
                  <span className="text-[11px] text-slate-400">Pergunta</span>
                  <button
                    type="button"
                    onClick={() =>
                      updateSelectedBlock((b) =>
                        b.type === 'faq'
                          ? {
                              ...b,
                              data: {
                                ...b.data,
                                items: b.data.items.filter((i) => i.id !== fq.id),
                              },
                            }
                          : b
                      )
                    }
                    className="text-rose-400 text-[11px]"
                  >
                    Remover
                  </button>
                </div>
                <input
                  type="text"
                  value={fq.question}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((i) =>
                                i.id === fq.id ? { ...i, question: e.target.value } : i
                              ),
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white"
                />
                <textarea
                  rows={2}
                  value={fq.answer}
                  onChange={(e) =>
                    updateSelectedBlock((b) =>
                      b.type === 'faq'
                        ? {
                            ...b,
                            data: {
                              ...b.data,
                              items: b.data.items.map((i) =>
                                i.id === fq.id ? { ...i, answer: e.target.value } : i
                              ),
                            },
                          }
                        : b
                    )
                  }
                  className="w-full px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-white resize-none"
                />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-screen bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Editor Top Header */}
      <header className="h-14 px-4 sm:px-6 border-b border-slate-900 bg-slate-950 flex items-center justify-between gap-4 shrink-0 z-30">
        {/* Left: Back, Brand Logo & Page Title */}
        <div className="flex items-center gap-3 min-w-0">
          <InteractiveButton
            type="button"
            onClick={() => onBackToDashboard(page)}
            className="p-2 rounded-lg border border-slate-800 text-slate-300 hover:text-white hover:bg-slate-900 transition-colors shrink-0"
            title="Voltar ao Dashboard"
          >
            <ArrowLeft className="w-4 h-4" />
          </InteractiveButton>

          <BrandLogo size="sm" showText={false} />

          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-bold text-sm text-white truncate">
                {page.title}
              </span>
              <span className="text-xs text-slate-500 hidden sm:inline">
                · /p/{page.slug}
              </span>
              <span className="hidden lg:inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-950/60 border border-emerald-500/30 text-emerald-300">
                {planLimits.name} · {page.blocks.length}/{planLimits.maxBlocksPerPage} blocos
              </span>
            </div>
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5">
              {saveStatus === 'saving' && (
                <Spinner size="xs" className="text-indigo-400" />
              )}
              <span>
                {saveStatus === 'saving'
                  ? 'Sincronizando na nuvem...'
                  : saveStatus === 'pending'
                  ? 'Alterações pendentes (salvamento automático ativo)'
                  : saveStatus === 'error'
                  ? 'Erro ao sincronizar — salvo em cache local'
                  : 'Todas as alterações salvas no Cloud Firestore'}
              </span>
            </div>
          </div>
        </div>

        {/* Center: Device Preview Switcher & Undo/Redo */}
        <div className="hidden md:flex items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-xl">
            <InteractiveButton
              type="button"
              autoSpinnerMs={110}
              onClick={() => setDevice('mobile')}
              icon={<Smartphone className="w-3.5 h-3.5" />}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                device === 'mobile'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Mobile</span>
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={110}
              onClick={() => setDevice('tablet')}
              icon={<Tablet className="w-3.5 h-3.5" />}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                device === 'tablet'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Tablet</span>
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={110}
              onClick={() => setDevice('desktop')}
              icon={<Monitor className="w-3.5 h-3.5" />}
              className={`px-2.5 py-1 rounded-lg text-xs font-medium flex items-center gap-1.5 ${
                device === 'desktop'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <span>Desktop</span>
            </InteractiveButton>
          </div>

          <div className="flex items-center gap-1 bg-slate-900 border border-slate-800 rounded-xl p-1">
            <InteractiveButton
              type="button"
              autoSpinnerMs={130}
              onClick={handleUndo}
              disabled={historyIndex <= 0}
              title="Desfazer (Ctrl+Z)"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-30"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={130}
              onClick={handleRedo}
              disabled={historyIndex >= history.length - 1}
              title="Refazer (Ctrl+Y)"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white disabled:opacity-30"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </InteractiveButton>
            <InteractiveButton
              type="button"
              autoSpinnerMs={130}
              onClick={() => setShowHistoryModal(true)}
              title="Histórico de Alterações"
              className="p-1.5 rounded-lg text-slate-300 hover:text-white"
            >
              <Clock className="w-3.5 h-3.5" />
            </InteractiveButton>
          </div>
        </div>

        {/* Right: Save, Export & Publish */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={saveStatus === 'saving'}
            onClick={() => performCloudSave(page)}
            title="Salvar Manualmente (Ctrl+S)"
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            {saveStatus === 'saving' ? (
              <Spinner size="xs" className="text-indigo-400" />
            ) : (
              <Save className="w-3.5 h-3.5 text-indigo-400" />
            )}
            <span>{saveStatus === 'saving' ? 'Salvando...' : 'Salvar'}</span>
          </button>

          <InteractiveButton
            type="button"
            autoSpinnerMs={140}
            onClick={() => setShowExportModal(true)}
            icon={<Code2 className="w-3.5 h-3.5 text-indigo-400" />}
            className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-800 bg-slate-900 hover:bg-slate-800 text-xs font-medium text-slate-200 whitespace-nowrap"
          >
            <span>HTML / Backup</span>
          </InteractiveButton>

          <InteractiveButton
            type="button"
            autoSpinnerMs={150}
            onClick={() => setShowPublishModal(true)}
            icon={<Globe className="w-3.5 h-3.5" />}
            className="px-4 py-1.5 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5 whitespace-nowrap"
          >
            <span>
              {page.status === 'published' ? 'Publicada · Opções' : 'Publicar Página'}
            </span>
          </InteractiveButton>
        </div>
      </header>

      {errorBanner && (
        <div className="px-6 py-2 bg-rose-950/80 border-b border-rose-800 text-rose-200 text-xs flex items-center justify-between">
          <span className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 text-rose-400" />
            {errorBanner}
          </span>
          <button
            type="button"
            onClick={() => setErrorBanner('')}
            className="underline"
          >
            Fechar
          </button>
        </div>
      )}

      {/* Main 3-Column Editor Workspace */}
      <div className="flex-1 flex overflow-hidden relative">
        {/* LEFT SIDEBAR: Add Blocks with Toggle-Style Animation & Block Layers (Desktop) */}
        <aside className="hidden lg:flex w-80 border-r border-slate-900 bg-slate-950 flex-col overflow-y-auto p-4 space-y-5 shrink-0">
          {/* Toggleable Block Insertion Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Inserir Blocos ({filteredBlockCatalog.length})
              </h2>
              <AnimatedToggleSwitch
                checked={insertionSectionExpanded}
                onChange={setInsertionSectionExpanded}
                size="sm"
              />
            </div>

            <AnimatePresence initial={false}>
              {insertionSectionExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0, y: -6 }}
                  animate={{ opacity: 1, height: 'auto', y: 0 }}
                  exit={{ opacity: 0, height: 0, y: -6 }}
                  transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-2.5 overflow-hidden"
                >
                  <SearchInputWithSpinner
                    value={blockSearchQuery}
                    onChange={handleBlockSearch}
                    loading={searchingBlocks}
                    placeholder="Buscar bloco por nome ou função..."
                  />

                  {searchingBlocks ? (
                    <BlockCatalogSkeleton count={5} />
                  ) : filteredBlockCatalog.length === 0 ? (
                    <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-center text-xs text-slate-400">
                      Nenhum bloco encontrado para “{blockSearchQuery}”.
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 gap-2">
                      {filteredBlockCatalog.map((item) => {
                        const isAddingThis = addingBlockType === item.type;
                        return (
                          <motion.button
                            key={item.type}
                            layout
                            whileHover={{ scale: 1.01 }}
                            whileTap={{ scale: 0.985 }}
                            type="button"
                            disabled={addingBlockType !== null}
                            onClick={() => handleAddBlock(item.type)}
                            className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all group ${
                              isAddingThis
                                ? 'bg-indigo-950/80 border-indigo-500'
                                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800/90'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 group-hover:bg-indigo-600 group-hover:text-white transition-colors shrink-0">
                                {isAddingThis ? (
                                  <Spinner size="xs" />
                                ) : (
                                  item.icon
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="text-xs font-semibold text-white">
                                  {item.label}
                                </div>
                                <div className="text-[11px] text-slate-400 truncate mt-0.5">
                                  {item.description}
                                </div>
                              </div>
                            </div>

                            {/* Toggle-Style Quick-Insert Switch Pill */}
                            <div
                              className={`w-9 h-5 rounded-full p-0.5 flex items-center shrink-0 transition-colors ${
                                isAddingThis
                                  ? 'bg-emerald-500 justify-end'
                                  : 'bg-slate-950 border border-slate-700 group-hover:border-indigo-500/60 justify-start'
                              }`}
                            >
                              <motion.span
                                layout
                                transition={{ type: 'spring', stiffness: 520, damping: 30 }}
                                className={`w-3.5 h-3.5 rounded-full flex items-center justify-center ${
                                  isAddingThis
                                    ? 'bg-white text-slate-950'
                                    : 'bg-indigo-400 text-slate-950'
                                }`}
                              >
                                <Plus className="w-2.5 h-2.5 stroke-[2.5]" />
                              </motion.span>
                            </div>
                          </motion.button>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Current Page Block Layers with Toggle-Style Visibility & 2-Step Edit */}
          <div className="space-y-2.5 pt-4 border-t border-slate-900">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                Estrutura da Página ({page.blocks.length})
              </h2>
              <AnimatedToggleSwitch
                checked={layersSectionExpanded}
                onChange={setLayersSectionExpanded}
                size="sm"
              />
            </div>

            <AnimatePresence initial={false}>
              {layersSectionExpanded && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
                  className="space-y-1.5 overflow-hidden"
                >
                  {page.blocks.map((blk, idx) => {
                    const isSel = selectedBlockId === blk.id;
                    const isEd = editingBlockId === blk.id;
                    return (
                      <div
                        key={blk.id}
                        onClick={() => {
                          if (isSel) {
                            setEditingBlockId(blk.id);
                            handleSelectRightTab('block');
                          } else {
                            setSelectedBlockId(blk.id);
                            setEditingBlockId(null);
                          }
                        }}
                        className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-pointer transition-all ${
                          isEd
                            ? 'bg-emerald-600/15 border-emerald-500 text-white'
                            : isSel
                            ? 'bg-indigo-600/15 border-indigo-500 text-white'
                            : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-1.5">
                          <span className="font-medium capitalize truncate">
                            {idx + 1}. {blk.type}
                          </span>
                          {isEd && (
                            <span className="text-[10px] text-emerald-400 font-semibold">
                              · Editando
                            </span>
                          )}
                        </div>
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedBlockId(blk.id);
                              setEditingBlockId(blk.id);
                              handleSelectRightTab('block');
                            }}
                            title="Editar bloco"
                            className="p-1 rounded hover:bg-slate-800 text-indigo-400 hover:text-white"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <AnimatedToggleSwitch
                            checked={blk.visible}
                            onChange={() => handleToggleBlockVisibility(blk.id)}
                            size="sm"
                          />
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveBlock(idx, 'up')}
                            className="p-0.5 hover:text-white disabled:opacity-25"
                          >
                            <ChevronUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === page.blocks.length - 1}
                            onClick={() => handleMoveBlock(idx, 'down')}
                            className="p-0.5 hover:text-white disabled:opacity-25"
                          >
                            <ChevronDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </aside>

        {/* CENTER CANVAS: Interactive Page Preview */}
        <main
          className="flex-1 bg-slate-900/50 overflow-y-auto p-4 sm:p-8 pb-24 lg:pb-8 flex justify-center items-start"
          onClick={() => {
            setSelectedBlockId(null);
            setEditingBlockId(null);
          }}
        >
          <div
            className={`w-full transition-all duration-200 rounded-3xl border-4 border-slate-800 shadow-2xl overflow-hidden ${
              device === 'mobile'
                ? 'max-w-[412px]'
                : device === 'tablet'
                ? 'max-w-[768px]'
                : 'max-w-5xl'
            }`}
          >
            <PageRenderer
              page={page}
              isEditor={true}
              selectedBlockId={selectedBlockId}
              editingBlockId={editingBlockId}
              onSelectBlock={(id) => {
                // 1st touch: selects the block without opening the edition drawer yet
                setSelectedBlockId(id);
                setEditingBlockId(null);
              }}
              onOpenEditBlock={(id) => {
                // 2nd touch or clicking "Editar" button on the block: opens full edition
                setSelectedBlockId(id);
                setEditingBlockId(id);
                setRightTab('block');
                if (window.innerWidth < 1024) {
                  setMobileSheet('edit');
                }
              }}
              onMoveBlock={handleMoveBlock}
              onDuplicateBlock={handleDuplicateBlock}
              onDeleteBlock={handleDeleteBlock}
              onToggleBlockVisibility={handleToggleBlockVisibility}
              onReorderDrag={handleReorderDrag}
              onUpdateBlock={(blockId, updater) => {
                applyPageChange(
                  (prev) => ({
                    ...prev,
                    blocks: prev.blocks.map((b) => (b.id === blockId ? updater(b) : b)),
                  }),
                  'Alterar configuração rápida do bloco'
                );
              }}
            />
          </div>
        </main>

        {/* RIGHT SIDEBAR: Block Inspector, Global Theme & SEO (Desktop) */}
        <aside className="hidden lg:flex w-80 border-l border-slate-900 bg-slate-950 flex-col shrink-0">
          {/* Inspector Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 p-2 border-b border-slate-900 bg-slate-950">
            <button
              type="button"
              onClick={() => handleSelectRightTab('block')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'block'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {switchingRightTab === 'block' ? (
                <Spinner size="xs" />
              ) : (
                <Settings2 className="w-3.5 h-3.5" />
              )}
              <span>Bloco</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRightTab('theme')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'theme'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {switchingRightTab === 'theme' ? (
                <Spinner size="xs" />
              ) : (
                <Palette className="w-3.5 h-3.5" />
              )}
              <span>Estilo Global</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectRightTab('seo')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                rightTab === 'seo'
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {switchingRightTab === 'seo' ? (
                <Spinner size="xs" />
              ) : (
                <Globe className="w-3.5 h-3.5" />
              )}
              <span>SEO & URL</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <SectionTransition transitionKey={`${rightTab}_${selectedBlockId || 'none'}_${editingBlockId || 'closed'}`}>
              {renderInspectorPanelContent()}
            </SectionTransition>
          </div>
        </aside>

        {/* MOBILE BOTTOM NAVIGATION BAR (< 1024px) */}
        <div className="lg:hidden fixed bottom-0 left-0 right-0 h-14 bg-slate-950 border-t border-slate-800 grid grid-cols-5 z-40">
          <button
            type="button"
            onClick={() => setMobileSheet('none')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              mobileSheet === 'none' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Smartphone className="w-4 h-4" />
            <span>Página</span>
          </button>
          <button
            type="button"
            onClick={() => setMobileSheet(mobileSheet === 'add' ? 'none' : 'add')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              mobileSheet === 'add' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Plus className="w-4 h-4" />
            <span>Blocos</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRightTab('block');
              if (selectedBlockId) {
                setEditingBlockId(selectedBlockId);
              }
              setMobileSheet(mobileSheet === 'edit' ? 'none' : 'edit');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              mobileSheet === 'edit' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Settings2 className="w-4 h-4" />
            <span>Editar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setRightTab('theme');
              setMobileSheet(mobileSheet === 'theme' ? 'none' : 'theme');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              mobileSheet === 'theme' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span>Estilo</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPublishModal(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-400"
          >
            <Globe className="w-4 h-4 text-indigo-400" />
            <span>Publicar</span>
          </button>
        </div>

        {/* MOBILE SLIDING BOTTOM DRAWER WITH TOGGLE ANIMATION */}
        <AnimatePresence>
          {mobileSheet !== 'none' && (
            <motion.div
              initial={{ opacity: 0, y: 28 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 28 }}
              transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
              className="lg:hidden fixed inset-x-0 bottom-14 z-40 bg-slate-900 border-t border-slate-800 rounded-t-2xl max-h-[72vh] flex flex-col shadow-2xl"
            >
              <div className="px-4 py-3 border-b border-slate-800 flex items-center justify-between">
                <span className="text-xs font-bold text-white">
                  {mobileSheet === 'add'
                    ? 'Inserir Novo Bloco'
                    : mobileSheet === 'edit'
                    ? 'Editar Bloco Selecionado'
                    : 'Personalização Global & SEO'}
                </span>
                <button
                  type="button"
                  onClick={() => setMobileSheet('none')}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Fechar
                </button>
              </div>
              <div className="p-4 overflow-y-auto space-y-3">
                {mobileSheet === 'add' ? (
                  <>
                    <SearchInputWithSpinner
                      value={blockSearchQuery}
                      onChange={handleBlockSearch}
                      loading={searchingBlocks}
                      placeholder="Buscar bloco por nome ou função..."
                    />
                    {searchingBlocks ? (
                      <BlockCatalogSkeleton count={4} />
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {filteredBlockCatalog.map((item) => {
                          const isAddingThis = addingBlockType === item.type;
                          return (
                            <button
                              key={item.type}
                              type="button"
                              disabled={addingBlockType !== null}
                              onClick={() => handleAddBlock(item.type)}
                              className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-left flex items-center justify-between gap-3"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <div className="p-2 rounded-lg bg-indigo-500/10 text-indigo-400 shrink-0">
                                  {isAddingThis ? (
                                    <Spinner size="xs" />
                                  ) : (
                                    item.icon
                                  )}
                                </div>
                                <div className="min-w-0">
                                  <div className="text-xs font-semibold text-white">
                                    {item.label}
                                  </div>
                                  <div className="text-[11px] text-slate-400 truncate">
                                    {item.description}
                                  </div>
                                </div>
                              </div>
                              <div
                                className={`w-8 h-4 rounded-full p-0.5 flex items-center shrink-0 ${
                                  isAddingThis
                                    ? 'bg-emerald-500 justify-end'
                                    : 'bg-slate-900 border border-slate-700 justify-start'
                                }`}
                              >
                                <span className="w-3 h-3 rounded-full bg-indigo-400 block" />
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </>
                ) : (
                  renderInspectorPanelContent()
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MODAL: PUBLISH, PUBLIC LINK & QR CODE */}
      <ModalTransition
        isOpen={showPublishModal}
        onClose={() => setShowPublishModal(false)}
      >
        <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-6 space-y-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">
                Publicação e Endereço Público
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Gerencie a disponibilidade pública e o QR Code da sua página.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPublishModal(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Fechar
            </button>
          </div>

          {/* Publication Status Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              Status da Página
            </label>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                disabled={changingPublishStatus !== null}
                onClick={() => handlePublishStatusChange('published')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  page.status === 'published'
                    ? 'bg-emerald-600/20 border-emerald-500 text-emerald-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {changingPublishStatus === 'published' && <Spinner size="xs" />}
                <span>Publicada (Online)</span>
              </button>
              <button
                type="button"
                disabled={changingPublishStatus !== null}
                onClick={() => handlePublishStatusChange('draft')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  page.status === 'draft'
                    ? 'bg-amber-600/20 border-amber-500 text-amber-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {changingPublishStatus === 'draft' && <Spinner size="xs" />}
                <span>Rascunho (Privada)</span>
              </button>
              <button
                type="button"
                disabled={changingPublishStatus !== null}
                onClick={() => handlePublishStatusChange('suspended')}
                className={`py-2.5 px-3 rounded-xl border text-xs font-semibold flex items-center justify-center gap-1.5 ${
                  page.status === 'suspended'
                    ? 'bg-rose-600/20 border-rose-500 text-rose-300'
                    : 'bg-slate-950 border-slate-800 text-slate-400'
                }`}
              >
                {changingPublishStatus === 'suspended' && <Spinner size="xs" />}
                <span>Suspensa</span>
              </button>
            </div>
          </div>

          {/* Public Link, Edit Slug & Copy */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-300">
                Link Público Oficial
              </label>
              {!editingPublishSlug && (
                <button
                  type="button"
                  onClick={() => {
                    setSlugDraft(page.slug);
                    setEditingPublishSlug(true);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-400 hover:text-indigo-300 cursor-pointer"
                >
                  <Edit3 className="w-3.5 h-3.5" />
                  <span>Editar Link</span>
                </button>
              )}
            </div>

            {editingPublishSlug ? (
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div
                    className={`flex-1 flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
                      !isSlugUnchanged && slugCheck.result && !slugCheck.result.available
                        ? slugCheck.result.reason === 'empty' ||
                          slugCheck.result.reason === 'too_short'
                          ? 'border-amber-500/60'
                          : 'border-rose-500/70'
                        : !isSlugUnchanged && slugCheck.result?.available
                        ? 'border-emerald-500/60'
                        : 'border-slate-700'
                    }`}
                  >
                    <span className="pl-3 pr-1 text-xs text-slate-500 font-mono select-none">
                      /p/
                    </span>
                    <input
                      type="text"
                      autoFocus
                      value={slugDraft}
                      placeholder="seu-link-aqui"
                      onChange={(e) => setSlugDraft(formatSlugInput(e.target.value))}
                      className="w-full pr-3 py-2.5 bg-transparent text-xs text-white font-mono focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={
                      savingSlug ||
                      slugCheck.checking ||
                      isSlugUnchanged ||
                      !slugCheck.result?.available
                    }
                    onClick={handleApplySlugChange}
                    className="px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    {savingSlug && <Spinner size="xs" className="text-slate-950" />}
                    <span>{savingSlug ? 'Salvando...' : 'Salvar'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={savingSlug}
                    onClick={() => {
                      setEditingPublishSlug(false);
                      setSlugDraft(page.slug);
                    }}
                    className="px-3 py-2.5 rounded-xl border border-slate-700 text-xs text-slate-300 hover:text-white shrink-0 cursor-pointer"
                  >
                    Cancelar
                  </button>
                </div>
                <SlugStatusFeedback
                  checking={slugCheck.checking}
                  result={slugCheck.result}
                  unchanged={isSlugUnchanged}
                />
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  className="flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono"
                />
                <InteractiveButton
                  type="button"
                  autoSpinnerMs={160}
                  onClick={() => {
                    navigator.clipboard.writeText(publicUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0"
                >
                  {copiedUrl ? 'Copiado!' : 'Copiar Link'}
                </InteractiveButton>
              </div>
            )}
          </div>

          {/* QR Code Display */}
          {qrDataUrl && (
            <div className="p-4 rounded-xl bg-slate-950 border border-slate-800 flex items-center gap-4">
              <img
                src={qrDataUrl}
                alt="QR Code da Página"
                className="w-24 h-24 rounded-lg bg-white p-1 shrink-0"
              />
              <div className="space-y-2">
                <div className="text-xs font-semibold text-white flex items-center gap-1.5">
                  <QrCode className="w-4 h-4 text-indigo-400" />
                  <span>QR Code Pronto para Impressão</span>
                </div>
                <p className="text-xs text-slate-400">
                  Use em cartões de visita, embalagens, mesas de restaurante ou vitrines.
                </p>
                <a
                  href={qrDataUrl}
                  download={`qrcode-${page.slug}.png`}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-indigo-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Baixar QR Code (PNG)</span>
                </a>
              </div>
            </div>
          )}

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <InteractiveButton
              type="button"
              onClick={() => {
                setShowPublishModal(false);
                onOpenPublicView(page.slug);
              }}
              icon={<ExternalLink className="w-3.5 h-3.5" />}
              loadingText="Abrindo..."
              className="px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <span>Abrir Página Pública</span>
            </InteractiveButton>
          </div>
        </div>
      </ModalTransition>

      {/* MODAL: EXPORT HTML & BACKUP JSON */}
      <ModalTransition
        isOpen={showExportModal}
        onClose={() => setShowExportModal(false)}
      >
        <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-2xl w-full p-6 space-y-5 max-h-[90vh] flex flex-col">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-white">
                Exportação HTML Independente & Backup JSON
              </h3>
              <p className="text-xs text-slate-400">
                Exporte o código HTML completo ou salve/restaure um backup estruturado do seu projeto.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowExportModal(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Fechar
            </button>
          </div>

          <div className="space-y-2 flex-1 overflow-hidden flex flex-col">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
                <span>Código HTML + CSS Independente</span>
                {!planLimits.htmlExport && <Lock className="w-3.5 h-3.5 text-amber-400" />}
              </span>
              {planLimits.htmlExport && (
                <div className="flex items-center gap-2">
                  <InteractiveButton
                    type="button"
                    autoSpinnerMs={160}
                    onClick={() => {
                      navigator.clipboard.writeText(generateStandaloneHtml(page));
                      setCopiedCode(true);
                      setTimeout(() => setCopiedCode(false), 2000);
                    }}
                    icon={
                      copiedCode ? (
                        <Check className="w-3.5 h-3.5" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )
                    }
                    className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs font-medium text-white flex items-center gap-1"
                  >
                    <span>{copiedCode ? 'Copiado!' : 'Copiar HTML'}</span>
                  </InteractiveButton>
                  <InteractiveButton
                    type="button"
                    autoSpinnerMs={200}
                    onClick={() => {
                      const html = generateStandaloneHtml(page);
                      const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement('a');
                      a.href = url;
                      a.download = `${page.slug || 'pagina'}.html`;
                      a.click();
                      URL.revokeObjectURL(url);
                    }}
                    icon={<Download className="w-3.5 h-3.5" />}
                    className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1"
                  >
                    <span>Baixar .HTML</span>
                  </InteractiveButton>
                </div>
              )}
            </div>

            {planLimits.htmlExport ? (
              <textarea
                readOnly
                value={generateStandaloneHtml(page)}
                className="w-full h-48 p-3 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 resize-none"
              />
            ) : (
              <div className="p-5 rounded-xl bg-slate-950 border border-amber-500/30 text-center space-y-2.5">
                <Lock className="w-6 h-6 text-amber-400 mx-auto" />
                <div className="text-xs font-bold text-white">
                  Exportação HTML disponível a partir do Plano Profissional
                </div>
                <p className="text-[11px] text-slate-400 max-w-md mx-auto">
                  Seu plano atual ({planLimits.name}) inclui hospedagem pública gratuita e Backup JSON completo. Faça upgrade para baixar o código-fonte HTML independente.
                </p>
                {onOpenPlans && (
                  <button
                    type="button"
                    onClick={() => {
                      setShowExportModal(false);
                      onOpenPlans();
                    }}
                    className="px-4 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Crown className="w-3.5 h-3.5" />
                    <span>Fazer Upgrade de Plano</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* JSON Backup & Restore */}
          <div className="pt-4 border-t border-slate-800 space-y-3">
            <div className="text-xs font-semibold text-white">
              Backup Completo do Projeto (JSON)
            </div>
            {importError && (
              <div className="p-3 rounded-xl bg-rose-950/60 border border-rose-800 text-rose-200 text-xs">
                {importError}
              </div>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <InteractiveButton
                type="button"
                autoSpinnerMs={200}
                onClick={() => {
                  const json = exportPageToJsonString(page);
                  const blob = new Blob([json], { type: 'application/json' });
                  const url = URL.createObjectURL(blob);
                  const a = document.createElement('a');
                  a.href = url;
                  a.download = `backup-${page.slug}.json`;
                  a.click();
                  URL.revokeObjectURL(url);
                }}
                icon={<Download className="w-3.5 h-3.5" />}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white flex items-center gap-2"
              >
                <span>Exportar Backup (.JSON)</span>
              </InteractiveButton>

              <label className="px-4 py-2 rounded-xl border border-slate-700 hover:border-slate-600 text-xs font-semibold text-slate-200 cursor-pointer flex items-center gap-2">
                {importingJson ? (
                  <Spinner size="xs" />
                ) : (
                  <Upload className="w-3.5 h-3.5" />
                )}
                <span>
                  {importingJson
                    ? 'Validando e Restaurando...'
                    : 'Importar e Restaurar JSON'}
                </span>
                <input
                  type="file"
                  accept=".json,application/json"
                  onChange={handleImportJsonFile}
                  className="hidden"
                />
              </label>
            </div>
          </div>
        </div>
      </ModalTransition>

      {/* MODAL: VERSION HISTORY */}
      <ModalTransition
        isOpen={showHistoryModal}
        onClose={() => setShowHistoryModal(false)}
      >
        <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-white">
              Histórico de Alterações da Sessão
            </h3>
            <button
              type="button"
              onClick={() => setShowHistoryModal(false)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Fechar
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto space-y-2">
            {history.map((h, i) => (
              <div
                key={i}
                className={`p-3 rounded-xl border flex items-center justify-between text-xs ${
                  i === historyIndex
                    ? 'bg-indigo-600/15 border-indigo-500 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300'
                }`}
              >
                <div>
                  <div className="font-semibold">{h.label}</div>
                  <div className="text-[11px] text-slate-500 font-mono">
                    {h.timestamp}
                  </div>
                </div>
                {i !== historyIndex && (
                  <InteractiveButton
                    type="button"
                    autoSpinnerMs={160}
                    onClick={() => {
                      setHistoryIndex(i);
                      setPage(h.pageState);
                      performCloudSave(h.pageState);
                      setShowHistoryModal(false);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-medium"
                  >
                    Restaurar
                  </InteractiveButton>
                )}
              </div>
            ))}
          </div>
        </div>
      </ModalTransition>
    </div>
  );
};
