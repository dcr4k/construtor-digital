import {
  TemplateDefinition,
  SmartOnboardingInput,
  SmartOnboardingProductInput,
  PageBlock,
  BlockType,
  PageDocument,
} from '../types/builder';
import { sanitizeSlug } from '../services/firestoreService';

export const GENERATED_ASSETS = {
  storeFashion:
    'https://images.unsplash.com/photo-1441986300917-64674bd600d8?auto=format&fit=crop&w=800&q=80',
  bistroGourmet:
    'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
  portfolioStudio:
    'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
  creatorAvatar:
    'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
};

export type MockupLayoutVariant =
  | 'creator-bio'
  | 'gourmet-menu'
  | 'catalog-pro'
  | 'store-grid'
  | 'service-landing'
  | 'visual-portfolio';

export interface CoverflowMockupCard {
  templateId: string;
  layoutVariant: MockupLayoutVariant;
  defaultColumns: 1 | 2 | 3;
  brandName: string;
  subtitle: string;
  subtitleColor: string;
  statusTag: string;
  bio: string;
  phoneBgGradient: string;
  phoneBorderColor: string;
  iconBg: string;
  iconImage: string;
  bannerImage: string;
  bannerBadge: string;
  bannerLightBg?: boolean;
  pillCategory: string;
  pillGoal: string;
  layoutTitle: string;
  layoutDescription: string;
  defaultProducts: SmartOnboardingProductInput[];
  quickLinks: { title: string; badge?: string }[];
  checklistHighlights?: string[];
  galleryImages?: { url: string; caption: string }[];
  primaryCtaLabel: string;
}

export const COVERFLOW_LAYOUTS: CoverflowMockupCard[] = [
  // 1. LINK NA BIO / CRIADORES — Avatar circular, pílulas de links empilhadas e destaque VIP
  {
    templateId: 'link-in-bio-pro',
    layoutVariant: 'creator-bio',
    defaultColumns: 1,
    brandName: 'Aura Creator',
    subtitle: '@auracreator · 240k seguidores',
    subtitleColor: '#5eead4',
    statusTag: '🟢 Aula Ao Vivo Hoje às 20h',
    bio: 'Conteúdo diário, mentorias exclusivas, parcerias e links oficiais em um só lugar.',
    phoneBgGradient: 'linear-gradient(180deg, #115e59 0%, #04201d 100%)',
    phoneBorderColor: 'rgba(45, 212, 191, 0.55)',
    iconBg: 'linear-gradient(135deg, #14b8a6 0%, #0f766e 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=400&q=80',
    bannerImage:
      'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=800&q=80',
    bannerBadge: 'Comunidade VIP ✨',
    pillCategory: 'Criadores & Bio',
    pillGoal: 'Links & Engajamento',
    layoutTitle: 'Link na Bio / Criadores',
    layoutDescription:
      'Avatar circular, botões em pílula empilhados com selos de destaque e vitrine para infoprodutos.',
    primaryCtaLabel: 'Entrar na Comunidade VIP',
    quickLinks: [
      { title: 'Mentoria & Comunidade Criativa', badge: 'Vagas Abertas' },
      { title: 'Pack de Presets & Edição Mobile', badge: 'Download' },
      { title: 'Canal Oficial no YouTube', badge: 'Novo Vídeo' },
    ],
    defaultProducts: [
      {
        name: 'Mentoria & Comunidade Criativa VIP',
        description: 'Acesso imediato às aulas semanais, templates e grupo exclusivo de networking.',
        price: 'R$ 197,00',
        promoBadge: 'Destaque ✨',
        image:
          'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Pack de Presets & Identidade Digital',
        description: 'Kit completo para elevar o padrão visual dos seus conteúdos no Instagram e TikTok.',
        price: 'R$ 89,90',
        promoBadge: 'Mais Baixado 🔥',
        image:
          'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=600&q=80',
      },
      {
        name: 'E-book Guia de Monetização para Criadores',
        description: 'Estratégias práticas para fechar parcerias com grandes marcas.',
        price: 'R$ 47,00',
        promoBadge: 'E-book PDF',
        image:
          'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=600&q=80',
      },
    ],
  },

  // 2. RESTAURANTE / CARDÁPIO — Capa panorâmica no topo + Cardápio Gourmet em 2 colunas
  {
    templateId: 'bistro-cardapio',
    layoutVariant: 'gourmet-menu',
    defaultColumns: 2,
    brandName: 'Aura Coffee Co.',
    subtitle: 'Cafeteria & Brunch Artesanal',
    subtitleColor: '#86efac',
    statusTag: '☕ Aberto Agora · Delivery 25 min',
    bio: 'Cafés especiais torrados na hora, croissants franceses e entregas quentinhas.',
    phoneBgGradient: 'linear-gradient(180deg, #2d5a3c 0%, #13281a 100%)',
    phoneBorderColor: 'rgba(134, 239, 172, 0.5)',
    iconBg: 'linear-gradient(135deg, #3f2e21 0%, #1f1610 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=400&q=80',
    bannerImage:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
    bannerBadge: 'Mais Pedido 🔥',
    pillCategory: 'Gastronomia & Delivery',
    pillGoal: 'Cardápio Interativo',
    layoutTitle: 'Restaurante / Cardápio',
    layoutDescription:
      'Cabeçalho com capa panorâmica, aviso de funcionamento e cardápio visual com preços e pedido no WhatsApp.',
    primaryCtaLabel: 'Fazer Pedido no WhatsApp',
    quickLinks: [
      { title: 'Cardápio Completo Digital', badge: 'Sem Taxas' },
      { title: 'Reservar Mesa para Brunch', badge: 'Ter–Dom' },
    ],
    defaultProducts: [
      {
        name: 'Combo Latte Caramel + Croissant',
        description: 'Espresso duplo 100% arábica com calda de caramelo e croissant francês.',
        price: 'R$ 34,90',
        promoBadge: 'Mais Pedido 🔥',
        image:
          'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Torta Basca Cremosa com Frutas',
        description: 'Fatia generosa assada diariamente com cream cheese artesanal.',
        price: 'R$ 28,00',
        promoBadge: 'Chef ⭐',
        image:
          'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Toast Avocado & Ovos Pochê',
        description: 'Pão de fermentação natural sourdough, avocado temperado e sementes.',
        price: 'R$ 32,00',
        promoBadge: 'Brunch 🥑',
        image:
          'https://images.unsplash.com/photo-1525351484163-7529414344d8?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },

  // 3. NEGÓCIO / CATÁLOGO — App Icon em destaque, Dock Social e Catálogo Comercial
  {
    templateId: 'catalogo-digital',
    layoutVariant: 'catalog-pro',
    defaultColumns: 1,
    brandName: 'Aura Sneaker Co.',
    subtitle: 'Loja Oficial Certificada',
    subtitleColor: '#34d399',
    statusTag: '🚚 Frete Grátis para Todo o Brasil',
    bio: 'Sneakers exclusivos, streetwear e edições limitadas. Enviamos com seguro e nota fiscal.',
    phoneBgGradient: 'linear-gradient(180deg, #0d4230 0%, #07261b 100%)',
    phoneBorderColor: '#34d399',
    iconBg: 'linear-gradient(135deg, #ef233c 0%, #b91c1c 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=500&q=85',
    bannerImage:
      'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
    bannerBadge: 'Mais Vendido 🔥',
    pillCategory: 'Vendas & Negócios',
    pillGoal: 'Conversão',
    layoutTitle: 'Negócio / Catálogo',
    layoutDescription:
      'Focado em produtos em destaque, ofertas com selo promocional e fechamento rápido no WhatsApp.',
    primaryCtaLabel: 'Comprar Agora pelo WhatsApp',
    quickLinks: [
      { title: 'Consultar Numerações no WhatsApp', badge: 'Online' },
      { title: 'Garantia de Autenticidade Oficial', badge: '100% Original' },
    ],
    defaultProducts: [
      {
        name: 'Air Jordan 1 High Chicago Edition',
        description: 'Couro premium legítimo, caixa original certificada e envio imediato com seguro.',
        price: 'R$ 899,90',
        promoBadge: 'Mais Vendido 🔥',
        image:
          'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
      },
      {
        name: 'Nike Red Runner Pro Streetwear',
        description: 'Amortecimento responsivo ultraleve para treino e uso urbano diário.',
        price: 'R$ 649,90',
        promoBadge: 'Frete Grátis ⚡',
        image:
          'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=85',
      },
      {
        name: 'Dunk Low Retro Panda Limited',
        description: 'Clássico urbano versátil com acabamento premium e sola antiderrapante.',
        price: 'R$ 749,90',
        promoBadge: 'Últimos Pares 🔥',
        image:
          'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=85',
      },
    ],
  },

  // 4. LOJA VIRTUAL / VITRINE — Cabeçalho Split E-commerce + Grade de 3 Produtos por Linha
  {
    templateId: 'lojinha-virtual',
    layoutVariant: 'store-grid',
    defaultColumns: 3,
    brandName: 'Aura Tech',
    subtitle: '★ 4.9 · Loja Oficial Gadgets',
    subtitleColor: '#fca5a5',
    statusTag: '⚡ Ofertas Relâmpago · Até 12x sem juros',
    bio: 'Smartphones, áudio premium e acessórios inteligentes com garantia oficial de 1 ano.',
    phoneBgGradient: 'linear-gradient(180deg, #991b1b 0%, #450a0a 100%)',
    phoneBorderColor: 'rgba(248, 113, 113, 0.55)',
    iconBg: 'linear-gradient(135deg, #111827 0%, #030712 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=400&q=80',
    bannerImage:
      'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?auto=format&fit=crop&w=800&q=80',
    bannerBadge: 'Top Gadgets 🔥',
    bannerLightBg: true,
    pillCategory: 'E-commerce & Vitrine',
    pillGoal: 'Grade Multi-Colunas',
    layoutTitle: 'Loja Virtual / Vitrine',
    layoutDescription:
      'Cabeçalho estilo loja oficial com vitrine configurável em 1, 2 ou 3 produtos por linha e checkout rápido.',
    primaryCtaLabel: 'Falar com Especialista no WhatsApp',
    quickLinks: [
      { title: 'Atendimento & Checkout no WhatsApp', badge: '12x s/ Juros' },
      { title: 'Política de Garantia Apple & Tech', badge: 'Nota Fiscal' },
    ],
    defaultProducts: [
      {
        name: 'Pro Max 256GB Titanium',
        description: 'Tela OLED 120Hz, câmera tripla 48MP e garantia de 1 ano.',
        price: 'R$ 4.890',
        promoBadge: 'Oferta 🔥',
        image:
          'https://images.unsplash.com/photo-1511707171634-5f897ff02aa9?auto=format&fit=crop&w=600&q=80',
      },
      {
        name: 'Headphone Studio ANC',
        description: 'Cancelamento ativo de ruído e bateria para 40 horas.',
        price: 'R$ 1.249',
        promoBadge: 'Top Som ⚡',
        image:
          'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=600&q=80',
      },
      {
        name: 'Smartwatch Ultra GPS',
        description: 'Caixa em titânio resistente à água e monitor cardíaco.',
        price: 'R$ 1.890',
        promoBadge: 'Novo ✨',
        image:
          'https://images.unsplash.com/photo-1523275335684-37898b6baf30?auto=format&fit=crop&w=600&q=80',
      },
    ],
  },

  // 5. LANDING PAGE / SERVIÇOS — Autoridade Executiva + Checklist de Benefícios + Captura de Leads
  {
    templateId: 'landing-page',
    layoutVariant: 'service-landing',
    defaultColumns: 2,
    brandName: 'Aura Consultoria',
    subtitle: 'Especialistas em Escala Comercial',
    subtitleColor: '#93c5fd',
    statusTag: '📈 +320 Empresas Atendidas no Brasil',
    bio: 'Estratégia digital, gestão de tráfego e funis de alta conversão para escalar seu faturamento.',
    phoneBgGradient: 'linear-gradient(180deg, #1e3a8a 0%, #0f172a 100%)',
    phoneBorderColor: 'rgba(96, 165, 250, 0.5)',
    iconBg: 'linear-gradient(135deg, #2563eb 0%, #1d4ed8 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=400&q=80',
    bannerImage:
      'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
    bannerBadge: 'Alta Conversão 🔥',
    pillCategory: 'Serviços & Empresas',
    pillGoal: 'Geração de Leads',
    layoutTitle: 'Landing Page / Serviços',
    layoutDescription:
      'Estrutura executiva com checklist de benefícios, planos de serviço, botões duplos e captura de clientes.',
    primaryCtaLabel: 'Agendar Diagnóstico Gratuito',
    checklistHighlights: [
      'Diagnóstico completo do seu funil comercial',
      'Campanhas de captação previsível todos os dias',
      'Acompanhamento executivo individual',
    ],
    quickLinks: [
      { title: 'Agendar Reunião', badge: 'Gratuito' },
      { title: 'Ver Estudos de Caso', badge: 'Resultados' },
    ],
    defaultProducts: [
      {
        name: 'Consultoria Executiva de Escala',
        description: 'Diagnóstico + implementação completa de funil comercial previsível.',
        price: 'R$ 1.490,00',
        promoBadge: 'Mais Contratado 🔥',
        image:
          'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Sessão Estratégica Individual',
        description: 'Análise prática de 60 minutos com plano de ação imediato.',
        price: 'R$ 390,00',
        promoBadge: 'Agenda Aberta',
        image:
          'https://images.unsplash.com/photo-1560250097-0b93528c311a?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },

  // 6. PORTFÓLIO / GALERIA VISUAL — Editorial Minimal + Galeria Dupla de Projetos + Orçamento
  {
    templateId: 'portfolio-galeria',
    layoutVariant: 'visual-portfolio',
    defaultColumns: 2,
    brandName: 'Aura Studio',
    subtitle: 'Arquitetura & Direção de Arte',
    subtitleColor: '#c4b5fd',
    statusTag: '✦ Prêmio Design Autoral 2026',
    bio: 'Projetos autorais de arquitetura minimalista, interiores e identidade visual para marcas.',
    phoneBgGradient: 'linear-gradient(180deg, #3b1d5e 0%, #160a26 100%)',
    phoneBorderColor: 'rgba(167, 139, 250, 0.5)',
    iconBg: 'linear-gradient(135deg, #6d28d9 0%, #4c1d95 100%)',
    iconImage:
      'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=400&q=80',
    bannerImage:
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
    bannerBadge: 'Projeto Premiado 🔥',
    pillCategory: 'Portfólio & Criativos',
    pillGoal: 'Galeria Visual',
    layoutTitle: 'Portfólio / Galeria Visual',
    layoutDescription:
      'Exibição em galeria visual dupla para destacar fotos de projetos, escopos criativos e solicitação de orçamento.',
    primaryCtaLabel: 'Solicitar Orçamento de Projeto',
    galleryImages: [
      {
        url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
        caption: 'Residência Horizonte · São Paulo',
      },
      {
        url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
        caption: 'Pavilhão Minimalista · Curitiba',
      },
    ],
    quickLinks: [
      { title: 'Solicitar Proposta Personalizada', badge: 'Orçamento' },
      { title: 'Baixar Portfólio Completo (PDF)', badge: 'Book 2026' },
    ],
    defaultProducts: [
      {
        name: 'Projeto Arquitetônico & Interiores',
        description: 'Conceito autoral, detalhamento executivo, iluminação e mobiliário.',
        price: 'Sob Consulta',
        promoBadge: 'Projeto Premiado 🔥',
        image:
          'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
      },
      {
        name: 'Consultoria de Ambiente & Décor',
        description: 'Transformação rápida de ambientes residenciais ou comerciais.',
        price: 'A partir de R$ 2.800',
        promoBadge: 'Autoral ✨',
        image:
          'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
      },
    ],
  },
];

function makeId(prefix: string): string {
  return `${prefix}_${Math.random().toString(36).slice(2, 9)}`;
}

function formatWhatsAppUrl(phone: string, text?: string): string {
  const digits = phone.replace(/\D/g, '');
  const cleanDigits =
    digits.length >= 10
      ? digits.startsWith('55')
        ? digits
        : `55${digits}`
      : '5511999999999';
  const encoded = text ? `?text=${encodeURIComponent(text)}` : '';
  return `https://wa.me/${cleanDigits}${encoded}`;
}

function buildStandardSocialBlock(
  input: SmartOnboardingInput,
  waLink: string,
  presentation: 'dock' | 'pills' | 'row' | 'grid' = 'dock'
): PageBlock {
  return {
    id: makeId('blk'),
    type: 'social',
    spacing: 'sm',
    visible: true,
    data: {
      presentation,
      items: [
        {
          id: makeId('soc'),
          platform: 'whatsapp',
          url: waLink,
          label: 'WhatsApp',
        },
        {
          id: makeId('soc'),
          platform: 'instagram',
          url: input.instagram
            ? `https://instagram.com/${input.instagram.replace('@', '')}`
            : 'https://instagram.com',
          label: 'Instagram',
        },
        {
          id: makeId('soc'),
          platform: 'tiktok',
          url: input.website || 'https://tiktok.com',
          label: 'TikTok',
        },
      ],
    },
  };
}

export const TEMPLATES_CATALOG: TemplateDefinition[] = [
  // 1. Negócio / Catálogo (Aura Sneaker Co.) — Layout Catálogo Comercial
  {
    id: 'catalogo-digital',
    name: 'Negócio / Catálogo',
    category: 'vendas',
    categoryLabel: 'Vendas & Negócios',
    tagline:
      'Sneakers exclusivos, streetwear e edições limitadas. Enviamos com frete grátis para todo o Brasil.',
    description:
      'Focado em produtos, ofertas, atendimento no WhatsApp e conversão de vendas rápida.',
    previewImage:
      'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
    accentColor: '#10b981',
    bgPreview: '#07261b',
    recommendedFields: {
      productsLabel: 'Produtos e Ofertas do Catálogo',
      productsPlaceholder: 'Ex: Air Jordan 1 High Chicago, Nike Red Runner Pro',
      primaryCtaPlaceholder: 'Comprar Agora pelo WhatsApp',
      showCatalogSection: true,
      showFaqSection: true,
      showGallerySection: false,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#07261b',
      gradientFrom: '#0d4230',
      gradientTo: '#07261b',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 30,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#10b981',
      textColor: '#ffffff',
      secondaryTextColor: '#d1fae5',
      cardBackground: '#051c14',
      cardBorderColor: 'rgba(52, 211, 153, 0.3)',
      maxWidth: 'md',
      buttonRadius: 'lg',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'catalogo-digital')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá! Vim pela página ${input.businessName || preset.brandName} e quero fazer um pedido.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'md',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'rounded',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'centered',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        buildStandardSocialBlock(input, waLink, 'dock'),
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Catálogo em Destaque',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description:
                p.description ||
                'Produto original certificado com envio imediato para todo o Brasil.',
              price: p.price || 'R$ 899,90',
              originalPrice: '',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Comprar no WhatsApp',
              buyUrl:
                p.buyUrl ||
                formatWhatsAppUrl(
                  input.whatsapp,
                  `Olá! Quero comprar o item: ${p.name} (${p.price})`
                ),
            })),
          },
        },
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Atendimento & Garantia',
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || preset.primaryCtaLabel,
                subtitle: 'Atendimento prioritário e consulta de numerações',
                url: input.primaryCtaUrl || waLink,
                icon: 'MessageCircle',
                highlight: true,
                animation: 'lift',
                badgeText: 'Online',
              },
              {
                id: makeId('lnk'),
                title: input.secondaryCtaTitle || 'Rastrear Pedido / Garantia de Autenticidade',
                subtitle: 'Todos os produtos acompanham certificado oficial',
                url: input.secondaryCtaUrl || waLink,
                icon: 'ShieldCheck',
                highlight: false,
                animation: 'none',
              },
            ],
          },
        },
      ];
    },
  },

  // 2. Restaurante / Cardápio (Aura Coffee Co.) — Capa Banner Panorâmica + Cardápio em 2 Colunas
  {
    id: 'bistro-cardapio',
    name: 'Restaurante / Cardápio',
    category: 'gastronomia',
    categoryLabel: 'Gastronomia & Delivery',
    tagline:
      'Cafés especiais torrados na hora, brunch artesanal e entregas rápidas em toda a região.',
    description:
      'Cabeçalho com capa panorâmica, aviso de funcionamento e cardápio visual interativo.',
    previewImage:
      'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
    accentColor: '#22c55e',
    bgPreview: '#13281a',
    recommendedFields: {
      productsLabel: 'Pratos, Bebidas ou Combos do Cardápio',
      productsPlaceholder: 'Ex: Combo Latte Caramel + Croissant, Torta Basca Cremosa',
      primaryCtaPlaceholder: 'Fazer Pedido no WhatsApp',
      showCatalogSection: true,
      showFaqSection: true,
      showGallerySection: false,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#13281a',
      gradientFrom: '#2d5a3c',
      gradientTo: '#13281a',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 35,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#22c55e',
      textColor: '#ffffff',
      secondaryTextColor: '#dcfce7',
      cardBackground: '#0f2216',
      cardBorderColor: 'rgba(134, 239, 172, 0.3)',
      maxWidth: 'md',
      buttonRadius: 'lg',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'bistro-cardapio')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá! Gostaria de fazer um pedido no ${input.businessName || preset.brandName}.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'md',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'rounded',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'banner',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'sm',
          visible: true,
          data: {
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || 'Pedir Delivery',
                subtitle: 'Entrega em 25 min',
                url: input.primaryCtaUrl || waLink,
                icon: 'Utensils',
                highlight: true,
                animation: 'lift',
                badgeText: 'Rápido',
              },
              {
                id: makeId('lnk'),
                title: input.secondaryCtaTitle || 'Reservar Mesa',
                subtitle: 'Ter–Dom · 08h–21h',
                url: input.secondaryCtaUrl || waLink,
                icon: 'Calendar',
                highlight: false,
                animation: 'none',
              },
            ],
          },
        },
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Cardápio & Mais Pedidos',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description:
                p.description || 'Preparado na hora com ingredientes selecionados.',
              price: p.price || 'R$ 34,90',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Pedir Agora',
              buyUrl:
                p.buyUrl ||
                formatWhatsAppUrl(
                  input.whatsapp,
                  `Olá! Quero pedir: ${p.name} (${p.price})`
                ),
            })),
          },
        },
        buildStandardSocialBlock(input, waLink, 'pills'),
      ];
    },
  },

  // 3. Loja Virtual / Vitrine (Aura Tech) — Cabeçalho Split + Vitrine Grade de 3 Colunas
  {
    id: 'lojinha-virtual',
    name: 'Loja Virtual / Vitrine',
    category: 'vendas',
    categoryLabel: 'E-commerce & Vitrine',
    tagline:
      'Smartphones, áudio premium e acessórios inteligentes com garantia oficial e envio expresso.',
    description:
      'Cabeçalho compacto estilo e-commerce e grade de produtos configurável em 1, 2 ou 3 por linha.',
    previewImage:
      'https://images.unsplash.com/photo-1468495244123-6c6c332eeece?auto=format&fit=crop&w=800&q=80',
    accentColor: '#ef4444',
    bgPreview: '#450a0a',
    recommendedFields: {
      productsLabel: 'Produtos da sua Vitrine (1, 2 ou 3 por linha)',
      productsPlaceholder: 'Ex: Pro Max 256GB, Headphone Studio ANC, Smartwatch Ultra',
      primaryCtaPlaceholder: 'Falar com Especialista no WhatsApp',
      showCatalogSection: true,
      showFaqSection: true,
      showGallerySection: false,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#450a0a',
      gradientFrom: '#991b1b',
      gradientTo: '#450a0a',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 35,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#ef4444',
      textColor: '#ffffff',
      secondaryTextColor: '#fee2e2',
      cardBackground: '#3b0909',
      cardBorderColor: 'rgba(252, 165, 165, 0.32)',
      maxWidth: 'md',
      buttonRadius: 'md',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'lojinha-virtual')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá! Vim pela vitrine da ${input.businessName || preset.brandName} e gostaria de comprar.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'sm',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'rounded',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'split',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Vitrine de Ofertas',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description:
                p.description || 'Produto lacrado com garantia oficial de 12 meses.',
              price: p.price || 'R$ 1.249',
              originalPrice: '',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Comprar',
              buyUrl:
                p.buyUrl ||
                formatWhatsAppUrl(
                  input.whatsapp,
                  `Olá! Quero comprar o item: ${p.name} (${p.price})`
                ),
            })),
          },
        },
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Atendimento & Suporte Oficial',
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || preset.primaryCtaLabel,
                subtitle: 'Tire dúvidas sobre parcelamento em até 12x e entrega expressa',
                url: input.primaryCtaUrl || waLink,
                icon: 'MessageCircle',
                highlight: true,
                animation: 'lift',
                badgeText: 'Online',
              },
              {
                id: makeId('lnk'),
                title: input.secondaryCtaTitle || 'Garantia Oficial de 1 Ano & Nota Fiscal',
                subtitle: 'Envio imediato com seguro total',
                url: input.secondaryCtaUrl || waLink,
                icon: 'ShieldCheck',
                highlight: false,
                animation: 'none',
              },
            ],
          },
        },
        buildStandardSocialBlock(input, waLink, 'dock'),
      ];
    },
  },

  // 4. Link na Bio / Criadores (Aura Creator) — Avatar Circular + Botões Pílula Empilhados
  {
    id: 'link-in-bio-pro',
    name: 'Link na Bio / Criadores',
    category: 'criadores',
    categoryLabel: 'Criadores & Bio',
    tagline:
      'Conteúdo diário, mentorias exclusivas, parcerias e links oficiais em um só lugar.',
    description:
      'Avatar circular, botões em pílula empilhados e destaque para comunidade ou produtos digitais.',
    previewImage:
      'https://images.unsplash.com/photo-1611162617213-7d7a39e9b1d7?auto=format&fit=crop&w=800&q=80',
    accentColor: '#14b8a6',
    bgPreview: '#04201d',
    recommendedFields: {
      productsLabel: 'Produtos Digitais, Mentorias ou Destaques',
      productsPlaceholder: 'Ex: Mentoria VIP, Pack de Presets, E-book Oficial',
      primaryCtaPlaceholder: 'Entrar na Comunidade VIP',
      showCatalogSection: true,
      showFaqSection: false,
      showGallerySection: false,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#04201d',
      gradientFrom: '#115e59',
      gradientTo: '#04201d',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 35,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'Outfit',
      primaryColor: '#14b8a6',
      textColor: '#ffffff',
      secondaryTextColor: '#ccfbf1',
      cardBackground: '#06221f',
      cardBorderColor: 'rgba(45, 212, 191, 0.3)',
      maxWidth: 'sm',
      buttonRadius: 'full',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'link-in-bio-pro')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá ${input.businessName || preset.brandName}! Vim pelo seu Link na Bio.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'md',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'circle',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'centered',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        buildStandardSocialBlock(input, waLink, 'dock'),
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Meus Links & Conteúdos Oficiais',
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || preset.primaryCtaLabel,
                subtitle: 'Aulas semanais, networking e materiais exclusivos',
                url: input.primaryCtaUrl || waLink,
                icon: 'Sparkles',
                highlight: true,
                animation: 'pulse',
                badgeText: 'VIP',
              },
              {
                id: makeId('lnk'),
                title: input.secondaryCtaTitle || 'Assessoria & Parcerias Comerciais',
                subtitle: 'Fale diretamente com minha equipe no WhatsApp',
                url: input.secondaryCtaUrl || waLink,
                icon: 'MessageCircle',
                highlight: false,
                animation: 'lift',
                badgeText: 'Mídia Kit',
              },
              {
                id: makeId('lnk'),
                title: 'Canal Oficial no YouTube',
                subtitle: 'Vídeos novos toda semana',
                url: 'https://youtube.com',
                icon: 'Play',
                highlight: false,
                animation: 'none',
              },
            ],
          },
        },
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Produtos Digitais & Mentorias',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description: p.description || 'Acesso imediato e conteúdo exclusivo.',
              price: p.price || 'R$ 197,00',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Acessar Agora',
              buyUrl: p.buyUrl || waLink,
            })),
          },
        },
      ];
    },
  },

  // 5. Landing Page / Serviços (Aura Consultoria) — Autoridade + Checklist + Planos + Formulário
  {
    id: 'landing-page',
    name: 'Landing Page / Serviços',
    category: 'servicos',
    categoryLabel: 'Serviços & Empresas',
    tagline:
      'Estratégia digital, gestão de tráfego e alta performance para escalar suas vendas.',
    description:
      'Estrutura de alta conversão com checklist de diferenciais, soluções e captura de clientes.',
    previewImage:
      'https://images.unsplash.com/photo-1552664730-d307ca884978?auto=format&fit=crop&w=800&q=80',
    accentColor: '#3b82f6',
    bgPreview: '#0f172a',
    recommendedFields: {
      productsLabel: 'Serviços, Planos ou Pacotes',
      productsPlaceholder: 'Ex: Consultoria Executiva, Sessão Estratégica Individual',
      primaryCtaPlaceholder: 'Agendar Diagnóstico Gratuito',
      showCatalogSection: true,
      showFaqSection: true,
      showGallerySection: false,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#0f172a',
      gradientFrom: '#1e3a8a',
      gradientTo: '#0f172a',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 35,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'Plus Jakarta Sans',
      primaryColor: '#3b82f6',
      textColor: '#ffffff',
      secondaryTextColor: '#dbeafe',
      cardBackground: '#0f1b3d',
      cardBorderColor: 'rgba(147, 197, 253, 0.3)',
      maxWidth: 'md',
      buttonRadius: 'lg',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'landing-page')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá! Vi a página da ${input.businessName || preset.brandName} e gostaria de agendar um diagnóstico.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'md',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'rounded',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'split',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        {
          id: makeId('blk'),
          type: 'text',
          spacing: 'sm',
          visible: true,
          data: {
            variant: 'checklist',
            title: 'Por que escolher nossa metodologia?',
            content: 'Estrutura validada para negócios que buscam crescimento previsível:',
            checklistItems: preset.checklistHighlights || [
              'Diagnóstico completo do seu funil comercial',
              'Campanhas de captação previsível todos os dias',
              'Acompanhamento executivo individual',
            ],
            align: 'left',
          },
        },
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'sm',
          visible: true,
          data: {
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || preset.primaryCtaLabel,
                subtitle: 'Atendimento imediato',
                url: input.primaryCtaUrl || waLink,
                icon: 'Calendar',
                highlight: true,
                animation: 'lift',
                badgeText: 'Gratuito',
              },
              {
                id: makeId('lnk'),
                title: 'Falar no WhatsApp',
                subtitle: 'Tire dúvidas agora',
                url: waLink,
                icon: 'MessageCircle',
                highlight: false,
                animation: 'none',
              },
            ],
          },
        },
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Programas & Soluções',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description:
                p.description || 'Acompanhamento estratégico com foco em resultados.',
              price: p.price || 'R$ 1.490,00',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Solicitar Proposta',
              buyUrl: p.buyUrl || waLink,
            })),
          },
        },
        {
          id: makeId('blk'),
          type: 'contact',
          spacing: 'md',
          visible: true,
          data: {
            title: 'Solicite um Diagnóstico Personalizado',
            subtitle: 'Preencha seus dados para receber o contato de um especialista.',
            mode: 'form',
            whatsappNumber: input.whatsapp || '5511999999999',
            destinationEmail: input.email || 'contato@empresa.com.br',
            showPhoneField: true,
            showMessageField: true,
            buttonLabel: 'Receber Contato Prioritário',
            privacyText: 'Seus dados estão protegidos e livres de spam.',
          },
        },
      ];
    },
  },

  // 6. Portfólio / Galeria Visual (Aura Studio) — Editorial + Galeria Dupla + Escopos
  {
    id: 'portfolio-galeria',
    name: 'Portfólio / Galeria Visual',
    category: 'criadores',
    categoryLabel: 'Portfólio & Criativos',
    tagline:
      'Projetos autorais de arquitetura, fotografia e identidade visual para marcas globais.',
    description:
      'Galeria visual dupla de projetos, escopos criativos e captação de orçamentos.',
    previewImage:
      'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
    accentColor: '#8b5cf6',
    bgPreview: '#160a26',
    recommendedFields: {
      productsLabel: 'Projetos ou Escopos em Destaque',
      productsPlaceholder: 'Ex: Projeto Arquitetônico Completo, Consultoria de Interiores',
      primaryCtaPlaceholder: 'Solicitar Orçamento de Projeto',
      showCatalogSection: true,
      showFaqSection: false,
      showGallerySection: true,
    },
    defaultTheme: {
      backgroundType: 'gradient',
      backgroundColor: '#160a26',
      gradientFrom: '#3b1d5e',
      gradientTo: '#160a26',
      gradientDirection: 'to bottom',
      backgroundImageUrl: '',
      backgroundVideoUrl: '',
      overlayOpacity: 35,
      backgroundBlur: 0,
      backgroundBrightness: 100,
      fontFamily: 'DM Sans',
      primaryColor: '#8b5cf6',
      textColor: '#ffffff',
      secondaryTextColor: '#ede9fe',
      cardBackground: '#160b26',
      cardBorderColor: 'rgba(196, 181, 253, 0.3)',
      maxWidth: 'md',
      buttonRadius: 'lg',
      buttonStyle: 'solid',
      buttonShadow: 'glow',
      highlightEffect: 'border-glow',
    },
    buildBlocks: (input: SmartOnboardingInput): PageBlock[] => {
      const preset = COVERFLOW_LAYOUTS.find((c) => c.templateId === 'portfolio-galeria')!;
      const waLink = formatWhatsAppUrl(
        input.whatsapp,
        `Olá! Vi o portfólio do ${input.businessName || preset.brandName} e gostaria de conversar sobre um projeto.`
      );
      const productsSource =
        input.products && input.products.some((p) => p.name.trim())
          ? input.products.filter((p) => p.name.trim())
          : preset.defaultProducts;

      return [
        {
          id: makeId('blk'),
          type: 'profile',
          spacing: 'md',
          visible: true,
          data: {
            name: input.businessName || preset.brandName,
            bio: input.bio || preset.bio,
            avatarUrl: input.avatarUrl || preset.iconImage,
            avatarShape: 'square',
            verifiedBadge: true,
            coverUrl: input.coverUrl || preset.bannerImage,
            layout: 'centered',
            locationText: input.addressOrHours || preset.subtitle,
            statusText: preset.statusTag,
          },
        },
        {
          id: makeId('blk'),
          type: 'media',
          spacing: 'md',
          visible: true,
          data: {
            mode: 'double',
            aspectRatio: '4:3',
            items: (preset.galleryImages || []).map((g) => ({
              id: makeId('med'),
              url: g.url,
              caption: g.caption,
              linkUrl: '',
            })),
          },
        },
        {
          id: makeId('blk'),
          type: 'products',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Escopos & Serviços Autorais',
            columns: input.productColumns || preset.defaultColumns,
            items: productsSource.map((p, idx) => ({
              id: makeId('prd'),
              image:
                p.image ||
                preset.defaultProducts[idx]?.image ||
                preset.bannerImage,
              name: p.name,
              description: p.description || 'Projeto autoral sob medida.',
              price: p.price || 'Sob Consulta',
              promoBadge: p.promoBadge || preset.bannerBadge,
              buyLabel: 'Solicitar Orçamento',
              buyUrl: p.buyUrl || waLink,
            })),
          },
        },
        {
          id: makeId('blk'),
          type: 'links',
          spacing: 'md',
          visible: true,
          data: {
            sectionTitle: 'Contato & Apresentação',
            layout: 'single',
            items: [
              {
                id: makeId('lnk'),
                title: input.primaryCtaTitle || preset.primaryCtaLabel,
                subtitle: 'Resposta em até 2 horas úteis pelo WhatsApp',
                url: input.primaryCtaUrl || waLink,
                icon: 'ArrowUpRight',
                highlight: true,
                animation: 'lift',
                badgeText: 'Agenda Aberta',
              },
            ],
          },
        },
        buildStandardSocialBlock(input, waLink, 'dock'),
      ];
    },
  },
];

export function getTemplateById(id: string): TemplateDefinition {
  return TEMPLATES_CATALOG.find((t) => t.id === id) || TEMPLATES_CATALOG[0];
}

export function getCoverflowCardByTemplateId(id: string): CoverflowMockupCard {
  return (
    COVERFLOW_LAYOUTS.find((c) => c.templateId === id) || COVERFLOW_LAYOUTS[2]
  );
}

export function buildPageFromSmartInput(
  ownerId: string,
  templateId: string,
  input: SmartOnboardingInput
): Omit<PageDocument, 'createdAt' | 'updatedAt'> {
  const template = getTemplateById(templateId);

  const blocks = template.buildBlocks(input);
  const title = (input.businessName || template.name).trim();
  const slug = sanitizeSlug(input.slug || title);

  return {
    id: `page_${ownerId}_${Date.now().toString(36)}`,
    ownerId,
    title,
    slug,
    templateId: template.id,
    status: 'draft',
    blocks,
    theme: { ...template.defaultTheme },
    seo: {
      metaTitle: `${title} — Página Oficial`,
      metaDescription:
        input.bio ||
        `Acesse os links, catálogo e canais de atendimento oficiais de ${title}.`,
      ogImageUrl: input.coverUrl || input.avatarUrl || template.previewImage,
      faviconUrl: input.avatarUrl || '',
      noIndex: false,
    },
    viewsCount: 0,
    clicksCount: 0,
    whatsappClicksCount: 0,
    publishedAt: '',
  };
}

export function createDefaultBlock(type: BlockType): PageBlock {
  const id = makeId('blk');
  switch (type) {
    case 'profile':
      return {
        id,
        type: 'profile',
        spacing: 'md',
        visible: true,
        data: {
          name: 'Aura Sneaker Co.',
          bio: 'Sneakers exclusivos, streetwear e edições limitadas. Enviamos com frete grátis para todo o Brasil.',
          avatarUrl:
            'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=500&q=85',
          avatarShape: 'rounded',
          verifiedBadge: true,
          coverUrl:
            'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
          layout: 'centered',
          locationText: 'Loja Oficial Certificada',
          statusText: '🚚 Frete Grátis para Todo o Brasil',
        },
      };
    case 'links':
      return {
        id,
        type: 'links',
        spacing: 'md',
        visible: true,
        data: {
          sectionTitle: 'Links Importantes',
          layout: 'single',
          items: [
            {
              id: makeId('lnk'),
              title: 'Atendimento via WhatsApp',
              subtitle: 'Clique para iniciar uma conversa agora',
              url: 'https://wa.me/5511999999999',
              icon: 'MessageCircle',
              highlight: true,
              animation: 'lift',
              badgeText: 'Online',
            },
            {
              id: makeId('lnk'),
              title: 'Catálogo & Novidades',
              subtitle: 'Confira os lançamentos da semana',
              url: 'https://wa.me/5511999999999',
              icon: 'Sparkles',
              highlight: false,
              animation: 'none',
            },
          ],
        },
      };
    case 'social':
      return {
        id,
        type: 'social',
        spacing: 'sm',
        visible: true,
        data: {
          presentation: 'dock',
          items: [
            {
              id: makeId('soc'),
              platform: 'whatsapp',
              url: 'https://wa.me/5511999999999',
              label: 'WhatsApp',
            },
            {
              id: makeId('soc'),
              platform: 'instagram',
              url: 'https://instagram.com',
              label: 'Instagram',
            },
            {
              id: makeId('soc'),
              platform: 'tiktok',
              url: 'https://tiktok.com',
              label: 'TikTok',
            },
          ],
        },
      };
    case 'products':
      return {
        id,
        type: 'products',
        spacing: 'lg',
        visible: true,
        data: {
          sectionTitle: 'Catálogo em Destaque',
          columns: 2,
          items: [
            {
              id: makeId('prd'),
              image:
                'https://images.unsplash.com/photo-1552346154-21d32810aba3?auto=format&fit=crop&w=800&q=85',
              name: 'Air Jordan 1 High Edition',
              description: 'Couro legítimo e envio imediato.',
              price: 'R$ 899,90',
              originalPrice: '',
              promoBadge: 'Mais Vendido 🔥',
              buyLabel: 'Comprar',
              buyUrl: 'https://wa.me/5511999999999',
            },
            {
              id: makeId('prd'),
              image:
                'https://images.unsplash.com/photo-1542291026-7eec264c27ff?auto=format&fit=crop&w=800&q=85',
              name: 'Nike Red Runner Pro',
              description: 'Amortecimento responsivo ultraleve.',
              price: 'R$ 649,90',
              originalPrice: '',
              promoBadge: 'Oferta ⚡',
              buyLabel: 'Comprar',
              buyUrl: 'https://wa.me/5511999999999',
            },
            {
              id: makeId('prd'),
              image:
                'https://images.unsplash.com/photo-1600185365926-3a2ce3cdb9eb?auto=format&fit=crop&w=800&q=85',
              name: 'Dunk Low Retro Limited',
              description: 'Edição numerada com frete grátis.',
              price: 'R$ 749,90',
              originalPrice: '',
              promoBadge: 'Novo ✨',
              buyLabel: 'Comprar',
              buyUrl: 'https://wa.me/5511999999999',
            },
          ],
        },
      };
    case 'contact':
      return {
        id,
        type: 'contact',
        spacing: 'lg',
        visible: true,
        data: {
          title: 'Fale Conosco',
          subtitle: 'Envie sua mensagem e retornaremos em breve.',
          mode: 'form',
          whatsappNumber: '5511999999999',
          destinationEmail: 'contato@empresa.com',
          showPhoneField: true,
          showMessageField: true,
          buttonLabel: 'Enviar Mensagem',
          privacyText: 'Seus dados estão seguros conosco.',
        },
      };
    case 'media':
      return {
        id,
        type: 'media',
        spacing: 'md',
        visible: true,
        data: {
          mode: 'double',
          aspectRatio: '4:3',
          items: [
            {
              id: makeId('med'),
              url: 'https://images.unsplash.com/photo-1600607687939-ce8a6c25118c?auto=format&fit=crop&w=800&q=80',
              caption: 'Projeto Destaque #1',
              linkUrl: '',
            },
            {
              id: makeId('med'),
              url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=800&q=80',
              caption: 'Projeto Destaque #2',
              linkUrl: '',
            },
          ],
        },
      };
    case 'text':
      return {
        id,
        type: 'text',
        spacing: 'md',
        visible: true,
        data: {
          variant: 'callout',
          title: 'Informação em Destaque',
          content:
            'Adicione avisos importantes, horários de atendimento, citações ou listas de benefícios.',
          checklistItems: [
            'Atendimento personalizado',
            'Garantia de qualidade',
            'Suporte dedicado',
          ],
          align: 'left',
        },
      };
    case 'divider':
      return {
        id,
        type: 'divider',
        spacing: 'sm',
        visible: true,
        data: {
          style: 'gradient',
          label: '',
        },
      };
    case 'faq':
      return {
        id,
        type: 'faq',
        spacing: 'md',
        visible: true,
        data: {
          title: 'Perguntas Frequentes',
          layout: 'accordion',
          items: [
            {
              id: makeId('faq'),
              question: 'Como funciona o atendimento?',
              answer:
                'Nosso atendimento é realizado de segunda a sábado com suporte direto via WhatsApp.',
            },
          ],
          supportCtaLabel: 'Falar com Suporte',
          supportCtaUrl: 'https://wa.me/5511999999999',
        },
      };
    case 'map':
      return {
        id,
        type: 'map',
        spacing: 'md',
        visible: true,
        data: {
          title: 'Nossa Localização',
          address: 'Av. Paulista, 1578 - Bela Vista, São Paulo - SP',
          query: 'Av. Paulista, 1578 - Bela Vista, São Paulo - SP',
          zoom: 16,
          mapType: 'roadmap',
          height: 'md',
          ctaLabel: 'Abrir Rota no Google Maps',
          customLinkUrl: '',
        },
      };
  }
}
