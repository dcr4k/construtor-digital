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
  Globe,
  Code2,
  Download,
  Upload,
  Check,
  Clock,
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
  GripVertical,
  MapPin,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import QRCode from 'qrcode';
import {
  PageDocument,
  PageBlock,
  BlockType,
  PageTheme,
  SubscriptionPlan,
  PLAN_CATALOG,
} from '../types/builder';
import { createDefaultBlock } from '../data/templates';
import { PageRenderer } from './PageRenderer';
import {
  savePageChanges,
  uploadMediaFile,
  formatSlugInput,
  updatePageSlug,
} from '../services/firestoreService';
import { useSlugAvailability } from '../hooks/useSlugAvailability';
import { SlugStatusFeedback } from './SlugStatusFeedback';
import { QuickPageCreativeBar } from './QuickPageCreativeBar';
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
  {
    type: 'map',
    label: 'Localização (Maps)',
    description: 'Mapa interativo do Google Maps e botão de rota',
    icon: <MapPin className="w-4 h-4" />,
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
  const [rightTab, setRightTab] = useState<'theme' | 'seo'>('theme');
  const [switchingRightTab, setSwitchingRightTab] = useState<'theme' | 'seo' | null>(
    null
  );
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
  const [mobileSheet, setMobileSheet] = useState<'none' | 'add' | 'theme' | 'seo'>(
    'none'
  );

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
  const [reorderHoverSlot, setReorderHoverSlot] = useState<number | null>(null);
  const [reorderingFromIdx, setReorderingFromIdx] = useState<number | null>(null);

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
  const slugCheck = useSlugAvailability(slugDraft, uid, page.id, !isSlugUnchanged);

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

  const handleSelectRightTab = (tab: 'theme' | 'seo') => {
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
  const createClampedBlock = (type: BlockType): PageBlock => {
    let newBlock = createDefaultBlock(type);
    if (newBlock.type === 'products') {
      newBlock = {
        ...newBlock,
        data: {
          ...newBlock.data,
          columns:
            newBlock.data.columns > planLimits.maxProductColumns
              ? planLimits.maxProductColumns
              : newBlock.data.columns,
          items: newBlock.data.items.slice(0, planLimits.maxProductsPerBlock),
        },
      };
    }
    return newBlock;
  };

  const handleInsertBlockAt = (type: BlockType, insertIndex: number) => {
    if (page.blocks.length >= planLimits.maxBlocksPerPage) {
      setErrorBanner(
        `Limite de ${planLimits.maxBlocksPerPage} blocos por página atingido no plano ${planLimits.name}. Faça upgrade para adicionar mais blocos.`
      );
      return;
    }
    const newBlock = createClampedBlock(type);
    applyPageChange((prev) => {
      const nextBlocks = [...prev.blocks];
      const safeIdx = Math.max(0, Math.min(insertIndex, nextBlocks.length));
      nextBlocks.splice(safeIdx, 0, newBlock);
      return { ...prev, blocks: nextBlocks };
    }, `Adicionado bloco ${type}`);
    setSelectedBlockId(newBlock.id);
    setMobileSheet('none');
  };

  const handleAddBlock = (type: BlockType) => {
    if (page.blocks.length >= planLimits.maxBlocksPerPage) {
      setErrorBanner(
        `Limite de ${planLimits.maxBlocksPerPage} blocos por página atingido no plano ${planLimits.name}. Faça upgrade para adicionar mais blocos.`
      );
      return;
    }
    setAddingBlockType(type);
    window.setTimeout(() => {
      handleInsertBlockAt(type, page.blocks.length);
      setAddingBlockType(null);
    }, 150);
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
  };

  const handleToggleBlockVisibility = (blockId: string) => {
    applyPageChange((prev) => ({
      ...prev,
      blocks: prev.blocks.map((b) =>
        b.id === blockId ? { ...b, visible: !b.visible } : b
      ),
    }), 'Alternar visibilidade');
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
      e.target.value = '';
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
              Personalize fundo, códigos HEX (#RRGGBB), paletas padronizadas, tipografia e botões.
            </p>
          </div>

          {/* 1-Click Standardized Palettes */}
          <StandardPaletteSelector
            currentTheme={t}
            onApplyPalette={(patch) => updateTheme(patch)}
          />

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
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800">
              <HexColorControl
                label="Cor de Fundo (HEX)"
                value={t.backgroundColor}
                onChange={(hex) => updateTheme({ backgroundColor: hex })}
                showQuickSwatches
              />
            </div>
          )}

          {t.backgroundType === 'gradient' && (
            <div className="space-y-3 p-3 rounded-xl bg-slate-950 border border-slate-800">
              <HexColorControl
                label="Cor Inicial (Topo)"
                value={t.gradientFrom}
                onChange={(hex) => updateTheme({ gradientFrom: hex })}
              />
              <HexColorControl
                label="Cor Final (Base)"
                value={t.gradientTo}
                onChange={(hex) => updateTheme({ gradientTo: hex })}
              />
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

          {/* Colors Palette with HEX inputs */}
          <div className="space-y-3 p-3.5 rounded-xl bg-slate-950 border border-slate-800">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-slate-200">Cores do Tema (Código HEX)</span>
              <span className="text-[10px] font-mono text-slate-500">#RRGGBB</span>
            </div>
            <HexColorControl
              label="Cor Principal (Destaque/CTAs)"
              value={t.primaryColor}
              onChange={(hex) => updateTheme({ primaryColor: hex })}
              showQuickSwatches
            />
            <HexColorControl
              label="Textos Principais"
              value={t.textColor}
              onChange={(hex) => updateTheme({ textColor: hex })}
            />
            <HexColorControl
              label="Textos Secundários"
              value={t.secondaryTextColor}
              onChange={(hex) => updateTheme({ secondaryTextColor: hex })}
            />
            <HexColorControl
              label="Fundo dos Cartões"
              value={t.cardBackground}
              onChange={(hex) => updateTheme({ cardBackground: hex })}
            />
            <HexColorControl
              label="Bordas dos Cartões"
              value={t.cardBorderColor}
              onChange={(hex) => updateTheme({ cardBorderColor: hex })}
            />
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
            <h3 className="text-sm font-bold text-white">SEO & Compartilhamento</h3>
            <p className="text-slate-400 mt-0.5 leading-relaxed">
              Configure como sua página aparece no Google e WhatsApp. O nome e o link <span className="font-mono text-emerald-300">/p/{page.slug}</span> podem ser editados diretamente no topo da página.
            </p>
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

    return null;
  };

  return (
    <div className="h-screen w-full overflow-x-clip bg-slate-950 text-slate-100 flex flex-col overflow-hidden">
      {/* Editor Top Header */}
      <header className="h-14 px-3 sm:px-6 border-b border-slate-900 bg-slate-950 flex items-center justify-between gap-2 sm:gap-4 shrink-0 z-30">
        {/* Left: Back, Brand Logo & Page Title */}
        <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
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
            <div className="text-[11px] text-slate-400 flex items-center gap-1.5 min-w-0">
              {saveStatus === 'saving' && (
                <Spinner size="xs" className="text-indigo-400 shrink-0" />
              )}
              <span className="truncate">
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
        {/* LEFT SIDEBAR: Drag-and-Drop Blocks & Block Layers (Desktop) */}
        <aside className="hidden lg:flex w-80 border-r border-slate-900 bg-slate-950 flex-col overflow-y-auto p-4 space-y-5 shrink-0">
          {/* Toggleable Block Insertion Section */}
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h2 className="text-xs font-bold uppercase tracking-wider text-slate-300">
                  Arrastar Blocos ({filteredBlockCatalog.length})
                </h2>
                <p className="text-[10px] text-slate-500 mt-0.5">
                  Arraste para a página ao lado ou clique para inserir
                </p>
              </div>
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
                  className="space-y-2.5"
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
                          <div
                            key={item.type}
                            role="button"
                            tabIndex={0}
                            draggable={addingBlockType === null}
                            onDragStart={(e) => {
                              beginNewBlockDrag(item.type);
                              e.dataTransfer.effectAllowed = 'copyMove';
                              e.dataTransfer.setData(NEW_BLOCK_DND_MIME, item.type);
                              e.dataTransfer.setData(
                                'text/plain',
                                `${TEXT_NEW_PREFIX}${item.type}`
                              );
                            }}
                            onDragEnd={() => {
                              endBlockDrag();
                            }}
                            onPointerDown={(e) =>
                              startTouchPaletteDrag(
                                e,
                                item.type,
                                item.label,
                                handleInsertBlockAt
                              )
                            }
                            onClick={() => {
                              if (wasJustDragging()) return;
                              handleAddBlock(item.type);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                handleAddBlock(item.type);
                              }
                            }}
                            className={`p-2.5 rounded-xl border text-left flex items-center justify-between gap-2.5 transition-all group cursor-grab active:cursor-grabbing select-none ${
                              isAddingThis
                                ? 'bg-indigo-950/80 border-indigo-500'
                                : 'bg-slate-900/90 hover:bg-slate-800 border-slate-800/90 hover:border-emerald-500/40'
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

                            <div className="flex items-center gap-1 shrink-0 text-slate-500 group-hover:text-emerald-400">
                              <GripVertical className="w-3.5 h-3.5" />
                              <Plus className="w-3.5 h-3.5" />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Current Page Block Layers */}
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
                  data-d4l-reorder-list="editor"
                  className="space-y-1.5"
                >
                  {page.blocks.map((blk, idx) => {
                    const isSel = selectedBlockId === blk.id;
                    const catalogMeta = BLOCK_CATALOG.find((c) => c.type === blk.type);
                    const isBeingDragged = reorderingFromIdx === idx;
                    const showTopLine = reorderHoverSlot === idx;
                    const showBottomLine =
                      idx === page.blocks.length - 1 &&
                      reorderHoverSlot === page.blocks.length;
                    return (
                      <div
                        key={blk.id}
                        data-reorder-row-idx={String(idx)}
                        onPointerDown={(e) =>
                          startPointerListReorder(
                            e,
                            idx,
                            `${idx + 1}. ${catalogMeta?.label || blk.type}`,
                            '[data-d4l-reorder-list="editor"]',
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
                        className={`px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-2 cursor-grab active:cursor-grabbing select-none touch-none transition-all ${
                          isBeingDragged
                            ? 'opacity-45 border-emerald-400 bg-emerald-500/10'
                            : isSel
                            ? 'bg-emerald-600/15 border-emerald-500 text-white'
                            : 'bg-slate-900/60 border-slate-800/80 text-slate-300 hover:border-slate-700'
                        } ${
                          showTopLine
                            ? 'border-t-2 border-t-emerald-400'
                            : showBottomLine
                            ? 'border-b-2 border-b-emerald-400'
                            : ''
                        }`}
                      >
                        <div className="min-w-0 flex items-center gap-1.5">
                          <GripVertical className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                          <span className="font-medium truncate">
                            {idx + 1}. {catalogMeta?.label || blk.type}
                          </span>
                        </div>
                        <div
                          className="flex items-center gap-1.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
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

        {/* CENTER CANVAS: Interactive Direct On-Page Editor */}
        <main
          className="flex-1 bg-slate-900/50 overflow-y-auto p-4 sm:p-8 pb-24 lg:pb-8 flex justify-center items-start"
          onClick={() => setSelectedBlockId(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className={`w-full transition-all duration-200 rounded-3xl border-4 border-slate-800 shadow-2xl overflow-hidden bg-slate-950 ${
              device === 'mobile'
                ? 'max-w-[412px]'
                : device === 'tablet'
                ? 'max-w-[768px]'
                : 'max-w-5xl'
            }`}
          >
            {/* Integrated On-Page Identity, Slug & Publish Bar (Edited directly on page) */}
            <div className="px-3.5 py-3 bg-slate-950/95 border-b border-slate-800 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <input
                  type="text"
                  value={page.title}
                  placeholder="Nome da Página / Marca"
                  onChange={(e) =>
                    applyPageChange(
                      (p) => ({ ...p, title: e.target.value }),
                      'Título da página'
                    )
                  }
                  className="flex-1 min-w-0 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 hover:border-slate-700 focus:border-emerald-400 text-xs font-bold text-white focus:outline-none"
                />

                <div className="flex items-center gap-1 p-0.5 rounded-lg bg-slate-900 border border-slate-800 shrink-0">
                  <button
                    type="button"
                    disabled={changingPublishStatus !== null}
                    onClick={() => handlePublishStatusChange('published')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold flex items-center gap-1 cursor-pointer ${
                      page.status === 'published'
                        ? 'bg-emerald-500 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Globe className="w-3 h-3" />
                    <span>Online</span>
                  </button>
                  <button
                    type="button"
                    disabled={changingPublishStatus !== null}
                    onClick={() => handlePublishStatusChange('draft')}
                    className={`px-2 py-1 rounded-md text-[10px] font-bold cursor-pointer ${
                      page.status === 'draft'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <span>Rascunho</span>
                  </button>
                </div>
              </div>

              <div className="space-y-1">
                <div className="flex items-center gap-1.5">
                  <div
                    className={`flex-1 flex items-center rounded-lg bg-slate-900 border overflow-hidden transition-colors ${
                      !isSlugUnchanged &&
                      slugCheck.result &&
                      !slugCheck.result.available
                        ? slugCheck.result.reason === 'empty' ||
                          slugCheck.result.reason === 'too_short'
                          ? 'border-amber-500/60'
                          : 'border-rose-500/70'
                        : !isSlugUnchanged && slugCheck.result?.available
                        ? 'border-emerald-500/60'
                        : 'border-slate-800'
                    }`}
                  >
                    <span className="pl-2.5 pr-1 text-[11px] text-slate-500 font-mono select-none shrink-0">
                      /p/
                    </span>
                    <input
                      type="text"
                      value={slugDraft}
                      placeholder="seu-link-aqui"
                      onChange={(e) => setSlugDraft(formatSlugInput(e.target.value))}
                      className="w-full pr-2.5 py-1 bg-transparent text-[11px] text-white font-mono focus:outline-none"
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
                      className="px-2.5 py-1 rounded-lg bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-[11px] font-bold shrink-0 flex items-center gap-1 cursor-pointer"
                    >
                      {savingSlug && <Spinner size="xs" className="text-slate-950" />}
                      <span>{savingSlug ? 'Salvando' : 'Aplicar'}</span>
                    </button>
                  )}
                </div>
                {!isSlugUnchanged && (
                  <SlugStatusFeedback
                    checking={slugCheck.checking}
                    result={slugCheck.result}
                    unchanged={isSlugUnchanged}
                  />
                )}
              </div>
            </div>

            <QuickPageCreativeBar
              page={page}
              maxProductsPerBlock={planLimits.maxProductsPerBlock}
              onApplyPageUpdate={(updater, label) =>
                applyPageChange(updater, label || 'Assistente rápido da página')
              }
              onPlanLimitWarning={setErrorBanner}
            />

            <PageRenderer
              page={page}
              isEditor={true}
              uid={uid}
              maxProductColumns={planLimits.maxProductColumns}
              maxProductsPerBlock={planLimits.maxProductsPerBlock}
              selectedBlockId={selectedBlockId}
              onSelectBlock={(id) => setSelectedBlockId(id)}
              onMoveBlock={handleMoveBlock}
              onDuplicateBlock={handleDuplicateBlock}
              onDeleteBlock={handleDeleteBlock}
              onToggleBlockVisibility={handleToggleBlockVisibility}
              onReorderDrag={handleReorderDrag}
              onInsertBlockAt={handleInsertBlockAt}
              onUpdateBlock={(blockId, updater) => {
                applyPageChange(
                  (prev) => ({
                    ...prev,
                    blocks: prev.blocks.map((b) => (b.id === blockId ? updater(b) : b)),
                  }),
                  'Edição direta na página'
                );
              }}
              onPlanLimitWarning={setErrorBanner}
            />
          </div>
        </main>

        {/* RIGHT SIDEBAR: Global Theme & SEO (Desktop) */}
        <aside className="hidden lg:flex w-80 border-l border-slate-900 bg-slate-950 flex-col shrink-0">
          {/* Inspector Mode Tabs */}
          <div className="grid grid-cols-2 gap-1 p-2 border-b border-slate-900 bg-slate-950">
            <button
              type="button"
              onClick={() => handleSelectRightTab('theme')}
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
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
              className={`py-2 px-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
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
              <span>SEO & Preview</span>
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-4">
            <SectionTransition transitionKey={rightTab}>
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
            onClick={() => {
              setRightTab('seo');
              setMobileSheet(mobileSheet === 'seo' ? 'none' : 'seo');
            }}
            className={`flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium ${
              mobileSheet === 'seo' ? 'text-indigo-400' : 'text-slate-400'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>SEO</span>
          </button>
          <button
            type="button"
            onClick={() => setShowPublishModal(true)}
            className="flex flex-col items-center justify-center gap-0.5 text-[11px] font-medium text-slate-400"
          >
            <ExternalLink className="w-4 h-4 text-emerald-400" />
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
                    ? 'Inserir Novo Bloco na Página'
                    : mobileSheet === 'seo'
                    ? 'SEO & Compartilhamento'
                    : 'Estilo Visual Global'}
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
                              <Plus className="w-4 h-4 text-emerald-400 shrink-0" />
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
        <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-lg w-full p-4 sm:p-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="min-w-0">
              <h3 className="text-base sm:text-lg font-bold text-white">
                Publicação e Endereço Público
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Gerencie a disponibilidade pública e o QR Code da sua página.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPublishModal(false)}
              className="text-xs text-slate-400 hover:text-white shrink-0"
            >
              Fechar
            </button>
          </div>

          {/* Publication Status Selector */}
          <div className="space-y-2">
            <label className="block text-xs font-semibold text-slate-300">
              Status da Página
            </label>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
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
                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 min-w-0">
                  <div
                    className={`flex-1 min-w-0 flex items-center rounded-xl bg-slate-950 border overflow-hidden transition-colors ${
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
                    <span className="pl-3 pr-1 text-xs text-slate-500 font-mono select-none shrink-0">
                      /p/
                    </span>
                    <input
                      type="text"
                      autoFocus
                      value={slugDraft}
                      placeholder="seu-link-aqui"
                      onChange={(e) => setSlugDraft(formatSlugInput(e.target.value))}
                      className="w-full min-w-0 pr-3 py-2.5 bg-transparent text-xs text-white font-mono focus:outline-none"
                    />
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      disabled={
                        savingSlug ||
                        slugCheck.checking ||
                        isSlugUnchanged ||
                        !slugCheck.result?.available
                      }
                      onClick={handleApplySlugChange}
                      className="flex-1 sm:flex-initial justify-center px-3.5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-40 disabled:cursor-not-allowed text-slate-950 text-xs font-bold flex items-center gap-1 shrink-0 cursor-pointer"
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
                </div>
                <SlugStatusFeedback
                  checking={slugCheck.checking}
                  result={slugCheck.result}
                  unchanged={isSlugUnchanged}
                />
              </div>
            ) : (
              <div className="flex flex-col sm:flex-row sm:items-center gap-2 min-w-0">
                <input
                  type="text"
                  readOnly
                  value={publicUrl}
                  onClick={(e) => e.currentTarget.select()}
                  className="w-full min-w-0 sm:flex-1 px-3 py-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs text-slate-200 font-mono truncate"
                />
                <InteractiveButton
                  type="button"
                  autoSpinnerMs={160}
                  onClick={() => {
                    navigator.clipboard.writeText(publicUrl);
                    setCopiedUrl(true);
                    setTimeout(() => setCopiedUrl(false), 2000);
                  }}
                  className="w-full sm:w-auto justify-center px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white shrink-0"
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
