import React, { useState, useEffect } from 'react';
import { Check, Copy, Palette, Sparkles } from 'lucide-react';
import { PageTheme } from '../../types/builder';

/**
 * Normalizes any valid 3-digit or 6-digit hex color string into uppercase #RRGGBB.
 * Returns null if invalid.
 */
export function normalizeHexColor(raw: string): string | null {
  const cleaned = raw.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{6}$/.test(cleaned)) {
    return `#${cleaned.toUpperCase()}`;
  }
  if (/^[0-9a-fA-F]{3}$/.test(cleaned)) {
    const expanded = cleaned
      .split('')
      .map((ch) => ch + ch)
      .join('')
      .toUpperCase();
    return `#${expanded}`;
  }
  return null;
}

export const QUICK_HEX_SWATCHES = [
  '#10B981', // Emerald
  '#38BDF8', // Sky
  '#6366F1', // Indigo
  '#A855F7', // Purple
  '#F43F5E', // Rose
  '#F59E0B', // Amber
  '#FFFFFF', // White
  '#040D08', // Deep Dark
];

export interface StandardThemePalette {
  id: string;
  name: string;
  badge: string;
  previewColors: [string, string, string];
  themePatch: Pick<
    PageTheme,
    | 'backgroundColor'
    | 'gradientFrom'
    | 'gradientTo'
    | 'primaryColor'
    | 'textColor'
    | 'secondaryTextColor'
    | 'cardBackground'
    | 'cardBorderColor'
  >;
}

export const STANDARD_THEME_PALETTES: StandardThemePalette[] = [
  {
    id: 'emerald-dark',
    name: 'Esmeralda Pro',
    badge: 'Padrão',
    previewColors: ['#040D08', '#10B981', '#0B1F17'],
    themePatch: {
      backgroundColor: '#040D08',
      gradientFrom: '#0B291E',
      gradientTo: '#040D08',
      primaryColor: '#10B981',
      textColor: '#F8FAFC',
      secondaryTextColor: '#94A3B8',
      cardBackground: '#0B1F17',
      cardBorderColor: '#1E3A2F',
    },
  },
  {
    id: 'ocean-tech',
    name: 'Oceano Tech',
    badge: 'Moderno',
    previewColors: ['#060D1A', '#38BDF8', '#0F1D33'],
    themePatch: {
      backgroundColor: '#060D1A',
      gradientFrom: '#0F2942',
      gradientTo: '#060D1A',
      primaryColor: '#38BDF8',
      textColor: '#F8FAFC',
      secondaryTextColor: '#94A3B8',
      cardBackground: '#0F1D33',
      cardBorderColor: '#1E3A5F',
    },
  },
  {
    id: 'royal-creator',
    name: 'Violeta Criador',
    badge: 'Bio & VIP',
    previewColors: ['#0D071A', '#A855F7', '#19102C'],
    themePatch: {
      backgroundColor: '#0D071A',
      gradientFrom: '#27124B',
      gradientTo: '#0D071A',
      primaryColor: '#A855F7',
      textColor: '#FAF5FF',
      secondaryTextColor: '#C4B5FD',
      cardBackground: '#19102C',
      cardBorderColor: '#3B2364',
    },
  },
  {
    id: 'ruby-store',
    name: 'Rubi Comercial',
    badge: 'Vendas',
    previewColors: ['#16060A', '#F43F5E', '#260C13'],
    themePatch: {
      backgroundColor: '#16060A',
      gradientFrom: '#3B0D19',
      gradientTo: '#16060A',
      primaryColor: '#F43F5E',
      textColor: '#FFF1F2',
      secondaryTextColor: '#FDA4AF',
      cardBackground: '#260C13',
      cardBorderColor: '#4C1726',
    },
  },
  {
    id: 'amber-gourmet',
    name: 'Âmbar Gourmet',
    badge: 'Cardápio',
    previewColors: ['#160E05', '#F59E0B', '#25180A'],
    themePatch: {
      backgroundColor: '#160E05',
      gradientFrom: '#36210B',
      gradientTo: '#160E05',
      primaryColor: '#F59E0B',
      textColor: '#FFFBEB',
      secondaryTextColor: '#FCD34D',
      cardBackground: '#25180A',
      cardBorderColor: '#482F14',
    },
  },
  {
    id: 'graphite-luxury',
    name: 'Grafite Luxo',
    badge: 'Minimal',
    previewColors: ['#09090B', '#E4E4E7', '#18181B'],
    themePatch: {
      backgroundColor: '#09090B',
      gradientFrom: '#27272A',
      gradientTo: '#09090B',
      primaryColor: '#22C55E',
      textColor: '#FAFAFA',
      secondaryTextColor: '#A1A1AA',
      cardBackground: '#18181B',
      cardBorderColor: '#27272A',
    },
  },
  {
    id: 'clean-light',
    name: 'Clean Claro',
    badge: 'Light',
    previewColors: ['#F8FAFC', '#0F172A', '#FFFFFF'],
    themePatch: {
      backgroundColor: '#F8FAFC',
      gradientFrom: '#E2E8F0',
      gradientTo: '#F8FAFC',
      primaryColor: '#059669',
      textColor: '#0F172A',
      secondaryTextColor: '#475569',
      cardBackground: '#FFFFFF',
      cardBorderColor: '#E2E8F0',
    },
  },
  {
    id: 'sand-editorial',
    name: 'Areia Editorial',
    badge: 'Boutique',
    previewColors: ['#FAF6F0', '#B45309', '#FFFFFF'],
    themePatch: {
      backgroundColor: '#FAF6F0',
      gradientFrom: '#F3EAE0',
      gradientTo: '#FAF6F0',
      primaryColor: '#B45309',
      textColor: '#1C1917',
      secondaryTextColor: '#57534E',
      cardBackground: '#FFFFFF',
      cardBorderColor: '#E7E0D6',
    },
  },
];

interface HexColorControlProps {
  label: string;
  value: string;
  onChange: (nextHex: string) => void;
  showQuickSwatches?: boolean;
  swatches?: string[];
  compact?: boolean;
}

export const HexColorControl: React.FC<HexColorControlProps> = ({
  label,
  value,
  onChange,
  showQuickSwatches = false,
  swatches = QUICK_HEX_SWATCHES,
  compact = false,
}) => {
  const safeNormalized = normalizeHexColor(value) || '#10B981';
  const [draftHex, setDraftHex] = useState<string>(safeNormalized);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    const norm = normalizeHexColor(value);
    if (norm) {
      setDraftHex(norm);
    }
  }, [value]);

  const handleTextChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let raw = e.target.value.toUpperCase().replace(/[^0-9A-F#]/g, '');
    if (!raw.startsWith('#')) {
      raw = `#${raw.replace(/#/g, '')}`;
    } else {
      raw = `#${raw.slice(1).replace(/#/g, '')}`;
    }
    raw = raw.slice(0, 7);
    setDraftHex(raw);

    // Apply immediately when user finishes typing a 6-digit hex code
    if (/^#[0-9A-F]{6}$/.test(raw)) {
      onChange(raw);
    }
  };

  const handleBlur = () => {
    const norm = normalizeHexColor(draftHex);
    if (norm) {
      setDraftHex(norm);
      if (norm !== safeNormalized) {
        onChange(norm);
      }
    } else {
      setDraftHex(safeNormalized);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleBlur();
    }
  };

  const handleCopyHex = () => {
    try {
      navigator.clipboard.writeText(safeNormalized);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1400);
    } catch {
      // ignore
    }
  };

  const isInvalidDraft =
    draftHex.length > 1 &&
    !/^#[0-9A-F]{3}$/.test(draftHex) &&
    !/^#[0-9A-F]{6}$/.test(draftHex);

  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      <div className="flex items-center justify-between gap-2">
        <span className="text-slate-300 font-medium text-xs truncate" title={label}>
          {label}
        </span>

        <div className="flex items-center gap-1.5 shrink-0">
          {/* Visual Color Swatch Picker */}
          <label
            title="Clique para abrir o seletor visual de cor"
            className="relative w-7 h-7 rounded-lg border border-white/20 overflow-hidden cursor-pointer shrink-0 shadow-inner"
            style={{ backgroundColor: safeNormalized }}
          >
            <input
              type="color"
              value={safeNormalized}
              onChange={(e) => {
                const norm = normalizeHexColor(e.target.value) || '#10B981';
                setDraftHex(norm);
                onChange(norm);
              }}
              className="sr-only"
            />
          </label>

          {/* HEX Code Direct Input */}
          <div
            className={`flex items-center rounded-lg bg-slate-900 border transition-colors ${
              isInvalidDraft
                ? 'border-amber-500/70'
                : 'border-slate-800 focus-within:border-emerald-400'
            }`}
          >
            <input
              type="text"
              value={draftHex}
              onChange={handleTextChange}
              onBlur={handleBlur}
              onKeyDown={handleKeyDown}
              maxLength={7}
              placeholder="#10B981"
              aria-label={`Código HEX para ${label}`}
              className="w-[74px] px-2 py-1 bg-transparent text-[11px] font-mono font-bold text-white uppercase focus:outline-none"
            />
            <button
              type="button"
              onClick={handleCopyHex}
              title="Copiar código HEX"
              className="pr-1.5 pl-0.5 py-1 text-slate-500 hover:text-emerald-400 cursor-pointer transition-colors"
            >
              {copied ? (
                <Check className="w-3 h-3 text-emerald-400" />
              ) : (
                <Copy className="w-3 h-3" />
              )}
            </button>
          </div>
        </div>
      </div>

      {showQuickSwatches && (
        <div className="flex items-center gap-1.5 flex-wrap pt-0.5">
          {swatches.map((hex) => {
            const normSwatch = normalizeHexColor(hex) || hex;
            const isSelected = normSwatch === safeNormalized;
            return (
              <button
                key={normSwatch}
                type="button"
                title={`Aplicar cor ${normSwatch}`}
                onClick={() => {
                  setDraftHex(normSwatch);
                  onChange(normSwatch);
                }}
                style={{ backgroundColor: normSwatch }}
                className={`w-5 h-5 rounded-md border transition-transform cursor-pointer ${
                  isSelected
                    ? 'border-white scale-110 ring-2 ring-emerald-400/60'
                    : 'border-white/20 hover:scale-105'
                }`}
              />
            );
          })}
        </div>
      )}
    </div>
  );
};

interface StandardPaletteSelectorProps {
  currentTheme: PageTheme;
  onApplyPalette: (patch: Partial<PageTheme>) => void;
}

export const StandardPaletteSelector: React.FC<StandardPaletteSelectorProps> = ({
  currentTheme,
  onApplyPalette,
}) => {
  return (
    <div className="space-y-2 p-3 rounded-xl bg-slate-950 border border-slate-800">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-semibold text-slate-200 text-xs">
          <Palette className="w-3.5 h-3.5 text-emerald-400" />
          <span>Paletas Padronizadas (1-Clique)</span>
        </div>
        <span className="text-[10px] text-emerald-400 flex items-center gap-0.5 font-medium">
          <Sparkles className="w-2.5 h-2.5" /> Harmonia automática
        </span>
      </div>
      <p className="text-[11px] text-slate-400 leading-relaxed">
        Escolha uma combinação padronizada para atualizar fundo, cartões, textos e destaques em harmonia, ou digite qualquer código <span className="font-mono text-slate-200">#HEX</span> abaixo:
      </p>

      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-2 gap-1.5 pt-1">
        {STANDARD_THEME_PALETTES.map((pal) => {
          const isCurrent =
            normalizeHexColor(currentTheme.primaryColor) ===
              normalizeHexColor(pal.themePatch.primaryColor) &&
            normalizeHexColor(currentTheme.backgroundColor) ===
              normalizeHexColor(pal.themePatch.backgroundColor);

          return (
            <button
              key={pal.id}
              type="button"
              onClick={() => onApplyPalette(pal.themePatch)}
              className={`p-2 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
                isCurrent
                  ? 'bg-emerald-950/40 border-emerald-500/70 ring-1 ring-emerald-500/40'
                  : 'bg-slate-900/80 border-slate-800 hover:border-slate-700'
              }`}
            >
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-white truncate">
                  {pal.name}
                </div>
                <div className="text-[9px] text-slate-400 font-mono truncate">
                  {pal.themePatch.primaryColor}
                </div>
              </div>
              <div className="flex items-center -space-x-1 shrink-0">
                {pal.previewColors.map((col, idx) => (
                  <span
                    key={idx}
                    style={{ backgroundColor: col }}
                    className="w-4 h-4 rounded-full border border-white/25 shadow-sm inline-block"
                  />
                ))}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
};
