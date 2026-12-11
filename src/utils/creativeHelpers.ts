import { PageDocument, PageBlock, ProductItem } from '../types/builder';

/**
 * Determines whether a HEX color (#RGB or #RRGGBB) is visually light.
 * Used to guarantee high contrast for buttons, text, and editor controls.
 */
export function isLightHexColor(hex?: string): boolean {
  if (!hex || typeof hex !== 'string') return false;
  const clean = hex.trim().replace(/^#/, '');
  let r = 0;
  let g = 0;
  let b = 0;

  if (clean.length === 3) {
    r = parseInt(clean[0] + clean[0], 16);
    g = parseInt(clean[1] + clean[1], 16);
    b = parseInt(clean[2] + clean[2], 16);
  } else if (clean.length >= 6) {
    r = parseInt(clean.slice(0, 2), 16);
    g = parseInt(clean.slice(2, 4), 16);
    b = parseInt(clean.slice(4, 6), 16);
  } else {
    return false;
  }

  if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return false;
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.6;
}

/**
 * Returns a high-contrast text color (#090D16 or #FFFFFF) for a given HEX background.
 */
export function getContrastTextForHex(bgHex?: string): string {
  return isLightHexColor(bgHex) ? '#090D16' : '#FFFFFF';
}

/**
 * Smart Brazilian currency (R$) formatter on blur.
 * - "25" -> "R$ 25,00"
 * - "24,9" or "24.90" -> "R$ 24,90"
 * - "R$ 19,90" -> "R$ 19,90"
 * - Preserves non-numeric labels like "Sob consulta" or "Grátis"
 */
export function formatBrlPriceInput(raw: string): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return 'R$ 0,00';

  // Strip "R$" prefix and spaces to inspect if the rest is numeric
  const stripped = trimmed.replace(/^R\$\s*/i, '').trim();
  // Match numbers like "25", "25,90", "25.9", "1.250,00"
  if (/^\d+([.,]\d{1,2})?$/.test(stripped)) {
    const normalized = parseFloat(stripped.replace(',', '.'));
    if (!Number.isNaN(normalized)) {
      return `R$ ${normalized.toFixed(2).replace('.', ',')}`;
    }
  }
  return trimmed;
}

/**
 * Increments or decrements a BRL price string by `delta` reais.
 */
export function adjustBrlPrice(currentPrice: string, delta: number): string {
  const stripped = (currentPrice || '')
    .replace(/^R\$\s*/i, '')
    .replace(/\./g, '')
    .replace(',', '.')
    .trim();
  const num = parseFloat(stripped);
  const base = Number.isNaN(num) ? 0 : num;
  const next = Math.max(0, base + delta);
  return `R$ ${next.toFixed(2).replace('.', ',')}`;
}

/**
 * Builds a pre-filled WhatsApp order link for a specific product.
 */
export function buildWhatsAppProductOrderUrl(
  whatsappRaw: string,
  productName: string,
  price?: string
): string {
  const digits = (whatsappRaw || '').replace(/\D/g, '');
  const fullDigits =
    digits.length >= 10 && digits.length <= 11 && !digits.startsWith('55')
      ? `55${digits}`
      : digits || '5511999999999';
  const msg = price
    ? `Olá! Gostaria de pedir: *${productName}* (${price})`
    : `Olá! Gostaria de saber mais sobre: *${productName}*`;
  return `https://wa.me/${fullDigits}?text=${encodeURIComponent(msg)}`;
}

/**
 * Parses a multi-line bulk product list into ProductItem objects.
 * Supports lines like:
 * - "Gelatto Pistache - 24,90"
 * - "Gelatto Chocolate Belga | R$ 22,00 | Mais Vendido"
 * - "Casquinha Artesanal 15,00"
 */
export function parseBulkProductsText(params: {
  rawText: string;
  defaultImage: string;
  defaultBuyLabel?: string;
  whatsappRaw?: string;
}): ProductItem[] {
  const {
    rawText,
    defaultImage,
    defaultBuyLabel = 'Pedir no WhatsApp',
    whatsappRaw = '',
  } = params;

  const lines = (rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  return lines.map((line, idx) => {
    let name = line;
    let price = 'R$ 29,90';
    let promoBadge = '';

    // Check pipe or dash separator: "Nome - 24,90" or "Nome | 24,90 | Novo"
    const parts = line.includes('|')
      ? line.split('|').map((p) => p.trim())
      : line.split(/\s+[-–—]\s+/).map((p) => p.trim());

    if (parts.length >= 2) {
      name = parts[0] || `Produto #${idx + 1}`;
      price = formatBrlPriceInput(parts[1]);
      if (parts[2]) {
        promoBadge = parts[2];
      }
    } else {
      // Check trailing price pattern: "Gelatto Morango 19,90" or "Gelatto Morango R$ 19,90"
      const trailingMatch = line.match(/^(.*?)\s+(R\$\s*\d+[.,]?\d*|\d+[.,]\d{1,2})$/i);
      if (trailingMatch && trailingMatch[1].trim()) {
        name = trailingMatch[1].trim();
        price = formatBrlPriceInput(trailingMatch[2]);
      }
    }

    const buyUrl = buildWhatsAppProductOrderUrl(whatsappRaw, name, price);

    return {
      id: `prd_${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      image: defaultImage,
      name,
      description: '',
      price,
      promoBadge,
      buyLabel: defaultBuyLabel,
      buyUrl,
    };
  });
}

export interface QuickBrandSyncInput {
  brandName?: string;
  bio?: string;
  whatsapp?: string;
  instagram?: string;
  address?: string;
  productBuyLabel?: string;
}

/**
 * Synchronizes core business data (Brand Name, Bio, WhatsApp, Instagram, Address,
 * and Product order links) across all blocks of a page in 1 click.
 */
export function applyGlobalQuickBrandSync(
  page: PageDocument,
  input: QuickBrandSyncInput
): PageDocument {
  const brandName = input.brandName?.trim();
  const bio = input.bio?.trim();
  const rawWa = (input.whatsapp || '').replace(/\D/g, '');
  const waDigits =
    rawWa.length >= 10 && rawWa.length <= 11 && !rawWa.startsWith('55')
      ? `55${rawWa}`
      : rawWa;
  const igHandle = (input.instagram || '')
    .trim()
    .replace(/^https?:\/\/(www\.)?instagram\.com\//i, '')
    .replace(/^@/, '')
    .replace(/\/$/, '');
  const address = input.address?.trim();
  const productBuyLabel = input.productBuyLabel?.trim();

  const nextBlocks: PageBlock[] = page.blocks.map((block) => {
    if (block.type === 'profile') {
      return {
        ...block,
        data: {
          ...block.data,
          name: brandName || block.data.name,
          bio: bio !== undefined && bio !== '' ? bio : block.data.bio,
          locationText:
            address ||
            (igHandle ? `@${igHandle}` : block.data.locationText),
        },
      };
    }

    if (block.type === 'links' && waDigits) {
      return {
        ...block,
        data: {
          ...block.data,
          items: block.data.items.map((item) => {
            const isWaLink =
              item.url.includes('wa.me') ||
              item.url.includes('whatsapp') ||
              item.icon === 'MessageCircle' ||
              item.title.toLowerCase().includes('whatsapp') ||
              item.title.toLowerCase().includes('pedido');
            if (!isWaLink) return item;
            return {
              ...item,
              url: `https://wa.me/${waDigits}?text=${encodeURIComponent(
                `Olá! Vim pela página ${brandName || page.title} e gostaria de atendimento.`
              )}`,
            };
          }),
        },
      };
    }

    if (block.type === 'social') {
      return {
        ...block,
        data: {
          ...block.data,
          items: block.data.items.map((soc) => {
            if (soc.platform === 'whatsapp' && waDigits) {
              return {
                ...soc,
                url: `https://wa.me/${waDigits}`,
              };
            }
            if (soc.platform === 'instagram' && igHandle) {
              return {
                ...soc,
                label: `@${igHandle}`,
                url: `https://instagram.com/${igHandle}`,
              };
            }
            return soc;
          }),
        },
      };
    }

    if (block.type === 'products') {
      return {
        ...block,
        data: {
          ...block.data,
          items: block.data.items.map((prod) => ({
            ...prod,
            buyLabel: productBuyLabel || prod.buyLabel,
            buyUrl: waDigits
              ? buildWhatsAppProductOrderUrl(waDigits, prod.name, prod.price)
              : prod.buyUrl,
          })),
        },
      };
    }

    if (block.type === 'contact' && waDigits) {
      return {
        ...block,
        data: {
          ...block.data,
          whatsappNumber: waDigits,
        },
      };
    }

    if (block.type === 'map' && address) {
      return {
        ...block,
        data: {
          ...block.data,
          address,
          query: address,
        },
      };
    }

    return block;
  });

  return {
    ...page,
    title: brandName || page.title,
    blocks: nextBlocks,
  };
}
