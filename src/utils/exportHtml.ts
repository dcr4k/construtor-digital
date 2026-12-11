import { PageDocument, PageBlock } from '../types/builder';

function escapeHtml(str: string | undefined): string {
  if (!str) return '';
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function renderBlockHtml(block: PageBlock, page: PageDocument): string {
  if (!block.visible) return '';
  const { theme } = page;
  const radiusMap = {
    none: '0px',
    sm: '6px',
    md: '12px',
    lg: '18px',
    full: '9999px',
  };
  const btnRadius = radiusMap[theme.buttonRadius] || '12px';

  switch (block.type) {
    case 'profile': {
      const d = block.data;
      const shapeRadius =
        d.avatarShape === 'circle' ? '50%' : d.avatarShape === 'rounded' ? '18px' : '4px';
      return `
      <section class="block-section profile-block" style="text-align: ${d.layout === 'split' ? 'left' : 'center'};">
        ${
          d.layout === 'banner' && d.coverUrl
            ? `<div style="height: 180px; border-radius: 16px; overflow: hidden; margin-bottom: -48px; background: #1e293b;">
                 <img src="${escapeHtml(d.coverUrl)}" alt="Capa" style="width: 100%; height: 100%; object-fit: cover;" />
               </div>`
            : ''
        }
        <div style="${d.layout === 'split' ? 'display: flex; align-items: center; gap: 20px;' : ''}">
          ${
            d.avatarUrl
              ? `<img src="${escapeHtml(d.avatarUrl)}" alt="${escapeHtml(d.name)}" style="width: 96px; height: 96px; object-fit: cover; border-radius: ${shapeRadius}; border: 3px solid ${theme.primaryColor}; display: inline-block; background: ${theme.cardBackground};" />`
              : ''
          }
          <div style="margin-top: 12px;">
            <h1 style="font-size: 1.65rem; font-weight: 700; margin: 0 0 8px; color: ${theme.textColor};">
              ${escapeHtml(d.name)} ${d.verifiedBadge ? `<span style="color: ${theme.primaryColor}; font-size: 1rem;">✓</span>` : ''}
            </h1>
            <p style="font-size: 0.98rem; line-height: 1.6; color: ${theme.secondaryTextColor}; margin: 0 0 8px;">
              ${escapeHtml(d.bio)}
            </p>
            ${
              d.locationText
                ? `<p style="font-size: 0.82rem; color: ${theme.secondaryTextColor}; opacity: 0.85; margin: 0;">${escapeHtml(d.locationText)}</p>`
                : ''
            }
          </div>
        </div>
      </section>`;
    }

    case 'links': {
      const d = block.data;
      const gridStyle = 'display: flex; flex-direction: column; gap: 12px;';
      return `
      <section class="block-section">
        ${d.sectionTitle ? `<h2 class="section-title">${escapeHtml(d.sectionTitle)}</h2>` : ''}
        <div style="${gridStyle}">
          ${d.items
            .map(
              (item) => `
            <a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer" class="btn-link" style="
              display: flex;
              align-items: center;
              justify-content: space-between;
              padding: 16px 20px;
              border-radius: ${btnRadius};
              text-decoration: none;
              background: ${item.highlight ? theme.primaryColor : theme.cardBackground};
              color: ${item.highlight ? '#ffffff' : theme.textColor};
              border: 1px solid ${item.highlight ? theme.primaryColor : theme.cardBorderColor};
              transition: transform 0.15s ease;
            ">
              <div>
                <div style="font-weight: 600; font-size: 1rem;">${escapeHtml(item.title)}</div>
                ${
                  item.subtitle
                    ? `<div style="font-size: 0.84rem; opacity: 0.82; margin-top: 2px;">${escapeHtml(item.subtitle)}</div>`
                    : ''
                }
              </div>
              <span style="font-weight: 600;">→</span>
            </a>`
            )
            .join('')}
        </div>
      </section>`;
    }

    case 'social': {
      const d = block.data;
      const isRow = d.presentation === 'row';
      const isGrid = d.presentation === 'grid';
      const isPills = d.presentation === 'pills';
      const isDock = d.presentation === 'dock';
      const wrapperStyle = isGrid
        ? 'display: grid; grid-template-columns: repeat(auto-fit, minmax(120px, 1fr)); gap: 10px;'
        : isRow
        ? 'display: flex; flex-direction: column; gap: 8px;'
        : 'display: flex; flex-wrap: wrap; gap: 10px; justify-content: center;';
      const itemRadius = isDock || isPills ? '9999px' : btnRadius;
      return `
      <section class="block-section" style="${wrapperStyle}">
        ${d.items
          .map(
            (s) => `
          <a href="${escapeHtml(s.url)}" target="_blank" rel="noopener noreferrer" style="
            display: flex;
            align-items: center;
            justify-content: ${isRow ? 'space-between' : 'center'};
            padding: ${isDock ? '12px' : isRow ? '12px 16px' : '9px 15px'};
            border-radius: ${itemRadius};
            background: ${theme.cardBackground};
            border: 1px solid ${theme.cardBorderColor};
            color: ${theme.textColor};
            text-decoration: none;
            font-size: 0.88rem;
            font-weight: 600;
          "><span>${escapeHtml(s.label || s.platform)}</span>${isRow ? '<span>↗</span>' : ''}</a>`
          )
          .join('')}
      </section>`;
    }

    case 'products': {
      const d = block.data;
      return `
      <section class="block-section">
        ${d.sectionTitle ? `<h2 class="section-title">${escapeHtml(d.sectionTitle)}</h2>` : ''}
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px;">
          ${d.items
            .map(
              (p) => `
            <div style="background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 16px; overflow: hidden; display: flex; flex-direction: column;">
              ${
                p.image
                  ? `<img src="${escapeHtml(p.image)}" alt="${escapeHtml(p.name)}" style="width: 100%; height: 180px; object-fit: cover;" />`
                  : ''
              }
              <div style="padding: 16px; flex: 1; display: flex; flex-direction: column; justify-content: space-between;">
                <div>
                  ${
                    p.promoBadge
                      ? `<div style="font-size: 0.75rem; color: ${theme.primaryColor}; font-weight: 600; margin-bottom: 4px;">${escapeHtml(p.promoBadge)}</div>`
                      : ''
                  }
                  <h3 style="margin: 0 0 6px; font-size: 1.05rem; color: ${theme.textColor};">${escapeHtml(p.name)}</h3>
                  <p style="margin: 0 0 12px; font-size: 0.86rem; color: ${theme.secondaryTextColor}; line-height: 1.5;">${escapeHtml(p.description)}</p>
                </div>
                <div>
                  <div style="font-weight: 700; font-size: 1.1rem; color: ${theme.textColor}; margin-bottom: 12px;">
                    ${escapeHtml(p.price)}
                    ${p.originalPrice ? `<span style="text-decoration: line-through; font-size: 0.82rem; color: ${theme.secondaryTextColor}; margin-left: 6px;">${escapeHtml(p.originalPrice)}</span>` : ''}
                  </div>
                  <a href="${escapeHtml(p.buyUrl)}" target="_blank" rel="noopener noreferrer" style="
                    display: block;
                    text-align: center;
                    padding: 11px 16px;
                    background: ${theme.primaryColor};
                    color: #ffffff;
                    border-radius: ${btnRadius};
                    text-decoration: none;
                    font-weight: 600;
                    font-size: 0.9rem;
                  ">${escapeHtml(p.buyLabel || 'Comprar')}</a>
                </div>
              </div>
            </div>`
            )
            .join('')}
        </div>
      </section>`;
    }

    case 'text': {
      const d = block.data;
      return `
      <section class="block-section" style="background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 16px; padding: 20px; text-align: ${d.align};">
        ${d.title ? `<h3 style="margin: 0 0 8px; font-size: 1.15rem; color: ${theme.textColor};">${escapeHtml(d.title)}</h3>` : ''}
        ${d.content ? `<p style="margin: 0 0 12px; color: ${theme.secondaryTextColor}; line-height: 1.6;">${escapeHtml(d.content)}</p>` : ''}
        ${
          d.variant === 'checklist' && d.checklistItems?.length
            ? `<ul style="list-style: none; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 8px;">
                ${d.checklistItems
                  .map(
                    (it) => `<li style="color: ${theme.textColor}; font-size: 0.92rem;">✓ ${escapeHtml(it)}</li>`
                  )
                  .join('')}
               </ul>`
            : ''
        }
      </section>`;
    }

    case 'media': {
      const d = block.data;
      return `
      <section class="block-section">
        <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); gap: 14px;">
          ${d.items
            .map(
              (m) => `
            <figure style="margin: 0; background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 14px; overflow: hidden;">
              <img src="${escapeHtml(m.url)}" alt="${escapeHtml(m.caption)}" style="width: 100%; height: 220px; object-fit: cover; display: block;" />
              ${m.caption ? `<figcaption style="padding: 10px 14px; font-size: 0.84rem; color: ${theme.secondaryTextColor};">${escapeHtml(m.caption)}</figcaption>` : ''}
            </figure>`
            )
            .join('')}
        </div>
      </section>`;
    }

    case 'faq': {
      const d = block.data;
      return `
      <section class="block-section">
        ${d.title ? `<h2 class="section-title">${escapeHtml(d.title)}</h2>` : ''}
        <div style="display: flex; flex-direction: column; gap: 10px;">
          ${d.items
            .map(
              (f) => `
            <details style="background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 12px; padding: 14px 18px;">
              <summary style="font-weight: 600; cursor: pointer; color: ${theme.textColor};">${escapeHtml(f.question)}</summary>
              <p style="margin: 10px 0 0; font-size: 0.9rem; color: ${theme.secondaryTextColor}; line-height: 1.55;">${escapeHtml(f.answer)}</p>
            </details>`
            )
            .join('')}
        </div>
      </section>`;
    }

    case 'contact': {
      const d = block.data;
      const waHref = d.whatsappNumber
        ? `https://wa.me/${d.whatsappNumber.replace(/\D/g, '')}`
        : `mailto:${escapeHtml(d.destinationEmail)}`;
      return `
      <section class="block-section" style="background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 16px; padding: 24px; text-align: center;">
        <h2 style="margin: 0 0 8px; font-size: 1.25rem; color: ${theme.textColor};">${escapeHtml(d.title)}</h2>
        <p style="margin: 0 0 18px; font-size: 0.92rem; color: ${theme.secondaryTextColor};">${escapeHtml(d.subtitle)}</p>
        <a href="${waHref}" target="_blank" rel="noopener noreferrer" style="
          display: inline-block;
          padding: 13px 24px;
          background: ${theme.primaryColor};
          color: #ffffff;
          border-radius: ${btnRadius};
          text-decoration: none;
          font-weight: 600;
        ">${escapeHtml(d.buttonLabel || 'Entrar em Contato')}</a>
      </section>`;
    }

    case 'divider': {
      const d = block.data;
      if (d.style === 'space') {
        return `<div style="height: 28px;"></div>`;
      }
      return `<hr style="border: 0; border-top: 1px ${d.style === 'dashed' ? 'dashed' : d.style === 'dotted' ? 'dotted' : 'solid'} ${theme.cardBorderColor}; margin: 24px 0;" />`;
    }

    case 'map': {
      const d = block.data;
      const heightPx = d.height === 'sm' ? '220px' : d.height === 'lg' ? '360px' : '280px';
      const targetQuery = d.query || d.address || 'São Paulo, SP';
      const embedUrl = `https://maps.google.com/maps?q=${encodeURIComponent(
        targetQuery
      )}&t=${d.mapType === 'satellite' ? 'k' : 'm'}&z=${d.zoom || 16}&hl=pt-BR&ie=UTF8&iwloc=&output=embed`;
      const externalUrl =
        d.customLinkUrl && d.customLinkUrl.startsWith('http')
          ? d.customLinkUrl
          : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(targetQuery)}`;

      return `
      <section class="block-section" style="background: ${theme.cardBackground}; border: 1px solid ${theme.cardBorderColor}; border-radius: 16px; overflow: hidden;">
        <div style="padding: 16px 20px;">
          ${d.title ? `<h2 style="margin: 0 0 4px; font-size: 1.1rem; color: ${theme.textColor};">${escapeHtml(d.title)}</h2>` : ''}
          ${d.address ? `<p style="margin: 0; font-size: 0.88rem; color: ${theme.secondaryTextColor};">${escapeHtml(d.address)}</p>` : ''}
        </div>
        <div style="width: 100%; height: ${heightPx}; min-height: 200px; background: #0f172a;">
          <iframe
            width="100%"
            height="100%"
            frameborder="0"
            style="border: 0; width: 100%; height: 100%; min-height: 200px; display: block;"
            referrerpolicy="strict-origin-when-cross-origin"
            allowfullscreen
            loading="lazy"
            src="${escapeHtml(embedUrl)}"
          ></iframe>
        </div>
        <div style="padding: 14px 20px; text-align: center;">
          <a href="${escapeHtml(externalUrl)}" target="_blank" rel="noopener noreferrer" style="
            display: inline-block;
            width: 100%;
            padding: 11px 18px;
            background: ${theme.primaryColor};
            color: #ffffff;
            border-radius: ${btnRadius};
            text-decoration: none;
            font-weight: 600;
            font-size: 0.9rem;
          ">${escapeHtml(d.ctaLabel || 'Abrir Rota no Google Maps')}</a>
        </div>
      </section>`;
    }
  }
}

export function generateStandaloneHtml(page: PageDocument): string {
  const { theme, seo } = page;
  const maxWidthPx = theme.maxWidth === 'sm' ? '480px' : theme.maxWidth === 'lg' ? '820px' : '640px';
  const bgStyle =
    theme.backgroundType === 'gradient'
      ? `linear-gradient(${theme.gradientDirection || 'to bottom'}, ${theme.gradientFrom}, ${theme.gradientTo})`
      : theme.backgroundColor;

  const blocksMarkup = page.blocks.map((b) => renderBlockHtml(b, page)).join('\n');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(seo.metaTitle || page.title)}</title>
  <meta name="description" content="${escapeHtml(seo.metaDescription)}" />
  <meta property="og:title" content="${escapeHtml(seo.metaTitle || page.title)}" />
  <meta property="og:description" content="${escapeHtml(seo.metaDescription)}" />
  ${seo.ogImageUrl ? `<meta property="og:image" content="${escapeHtml(seo.ogImageUrl)}" />` : ''}
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;700&family=Outfit:wght@400;600;700&family=Playfair+Display:wght@500;700&family=Plus+Jakarta+Sans:wght@400;600;700&display=swap" rel="stylesheet">
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 32px 16px 64px;
      min-height: 100vh;
      font-family: '${theme.fontFamily}', sans-serif;
      background: ${bgStyle};
      color: ${theme.textColor};
      -webkit-font-smoothing: antialiased;
    }
    .page-container {
      max-width: ${maxWidthPx};
      margin: 0 auto;
      display: flex;
      flex-direction: column;
      gap: 20px;
    }
    .section-title {
      font-size: 1.1rem;
      font-weight: 700;
      margin: 0 0 12px;
      color: ${theme.textColor};
    }
    .btn-link:hover {
      transform: translateY(-2px);
    }
    footer {
      margin-top: 40px;
      text-align: center;
      font-size: 0.78rem;
      color: ${theme.secondaryTextColor};
      opacity: 0.75;
    }
  </style>
</head>
<body>
  <main class="page-container">
    ${blocksMarkup}
  </main>
  <footer>
    Página criada com Digit4l Builder
  </footer>
</body>
</html>`;
}

export interface BackupJsonPayload {
  schemaVersion: '1.0';
  exportedAt: string;
  product: 'Digit4l Builder';
  page: Omit<PageDocument, 'createdAt' | 'updatedAt'>;
}

export function exportPageToJsonString(page: PageDocument): string {
  const payload: BackupJsonPayload = {
    schemaVersion: '1.0',
    exportedAt: new Date().toISOString(),
    product: 'Digit4l Builder',
    page: {
      id: page.id,
      ownerId: page.ownerId,
      title: page.title,
      slug: page.slug,
      templateId: page.templateId,
      status: page.status,
      blocks: page.blocks,
      theme: page.theme,
      seo: page.seo,
      viewsCount: page.viewsCount,
      clicksCount: page.clicksCount,
      whatsappClicksCount: page.whatsappClicksCount,
      publishedAt: page.publishedAt,
    },
  };
  return JSON.stringify(payload, null, 2);
}

export function validateAndParseBackupJson(rawJson: string): Omit<PageDocument, 'createdAt' | 'updatedAt'> {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    throw new Error('O arquivo selecionado não é um JSON válido.');
  }

  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Estrutura de backup inválida.');
  }

  const record = parsed as Record<string, unknown>;
  const pageObj = (record.page && typeof record.page === 'object' ? record.page : record) as Record<
    string,
    unknown
  >;

  if (
    typeof pageObj.title !== 'string' ||
    !Array.isArray(pageObj.blocks) ||
    !pageObj.theme ||
    typeof pageObj.theme !== 'object'
  ) {
    throw new Error(
      'Incompatibilidade detectada: o arquivo JSON não contém os campos obrigatórios (title, blocks, theme) do Digit4l Builder.'
    );
  }

  if (pageObj.blocks.length > 50) {
    throw new Error('O arquivo excede o limite máximo de 50 blocos por página.');
  }

  return {
    id: typeof pageObj.id === 'string' ? pageObj.id : `page_restored_${Date.now()}`,
    ownerId: typeof pageObj.ownerId === 'string' ? pageObj.ownerId : '',
    title: pageObj.title.slice(0, 120),
    slug: typeof pageObj.slug === 'string' ? pageObj.slug : 'pagina-restaurada',
    templateId: typeof pageObj.templateId === 'string' ? pageObj.templateId : 'custom',
    status:
      pageObj.status === 'published' || pageObj.status === 'suspended' ? pageObj.status : 'draft',
    blocks: pageObj.blocks as PageBlock[],
    theme: pageObj.theme as PageDocument['theme'],
    seo:
      pageObj.seo && typeof pageObj.seo === 'object'
        ? (pageObj.seo as PageDocument['seo'])
        : {
            metaTitle: pageObj.title.slice(0, 120),
            metaDescription: '',
            ogImageUrl: '',
          },
    viewsCount: typeof pageObj.viewsCount === 'number' ? pageObj.viewsCount : 0,
    clicksCount: typeof pageObj.clicksCount === 'number' ? pageObj.clicksCount : 0,
    whatsappClicksCount:
      typeof pageObj.whatsappClicksCount === 'number' ? pageObj.whatsappClicksCount : 0,
    publishedAt: typeof pageObj.publishedAt === 'string' ? pageObj.publishedAt : '',
  };
}
