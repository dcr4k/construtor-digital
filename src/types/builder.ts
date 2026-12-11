export type SubscriptionPlan = 'free' | 'pro' | 'premium';

export type PageStatus = 'draft' | 'published' | 'suspended';

export interface PlanLimits {
  id: SubscriptionPlan;
  name: string;
  targetAudience: string;
  priceMonthly: string;
  maxPages: number;
  maxBlocksPerPage: number;
  maxProductsPerBlock: number;
  maxProductColumns: 2 | 3;
  allowVideoAndImageBg: boolean;
  customSeo: boolean;
  htmlExport: boolean;
  analyticsRetentionDays: number;
  leadsLimit: number;
}

export const PLAN_CATALOG: Record<SubscriptionPlan, PlanLimits> = {
  free: {
    id: 'free',
    name: 'Essencial (Gratuito)',
    targetAudience: 'Para profissionais autônomos e pequenos negócios iniciando presença digital',
    priceMonthly: 'R$ 0/mês',
    maxPages: 1,
    maxBlocksPerPage: 6,
    maxProductsPerBlock: 4,
    maxProductColumns: 2,
    allowVideoAndImageBg: false,
    customSeo: false,
    htmlExport: false,
    analyticsRetentionDays: 30,
    leadsLimit: 100,
  },
  pro: {
    id: 'pro',
    name: 'Profissional',
    targetAudience: 'Para negócios em expansão com múltiplos catálogos e campanhas',
    priceMonthly: 'R$ 39/mês',
    maxPages: 5,
    maxBlocksPerPage: 15,
    maxProductsPerBlock: 20,
    maxProductColumns: 3,
    allowVideoAndImageBg: true,
    customSeo: true,
    htmlExport: true,
    analyticsRetentionDays: 180,
    leadsLimit: 1000,
  },
  premium: {
    id: 'premium',
    name: 'Agência & Escala',
    targetAudience: 'Para operações comerciais, franquias e gestores de múltiplas marcas',
    priceMonthly: 'R$ 97/mês',
    maxPages: 25,
    maxBlocksPerPage: 50,
    maxProductsPerBlock: 50,
    maxProductColumns: 3,
    allowVideoAndImageBg: true,
    customSeo: true,
    htmlExport: true,
    analyticsRetentionDays: 365,
    leadsLimit: 10000,
  },
};

export interface UserPublicProfile {
  uid: string;
  displayName: string;
  photoURL: string;
  plan: SubscriptionPlan;
  maxPages: number;
  pagesCount: number;
  onboardingCompleted: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface UserPrivateProfile {
  uid: string;
  email: string;
  phone: string;
  companyName: string;
  notificationsEnabled: boolean;
  updatedAt?: unknown;
}

// ==========================================
// BLOCK DEFINITIONS (9 MANDATORY CATEGORIES)
// ==========================================

export type BlockType =
  | 'profile'
  | 'links'
  | 'social'
  | 'products'
  | 'contact'
  | 'media'
  | 'text'
  | 'divider'
  | 'faq'
  | 'map';

export interface BaseBlock {
  id: string;
  type: BlockType;
  spacing: 'sm' | 'md' | 'lg';
  visible: boolean;
}

// 1. Perfil e Identidade
export interface ProfileBlock extends BaseBlock {
  type: 'profile';
  data: {
    name: string;
    bio: string;
    avatarUrl: string;
    avatarShape: 'circle' | 'rounded' | 'square';
    verifiedBadge: boolean;
    coverUrl: string;
    layout: 'centered' | 'banner' | 'compact' | 'split';
    locationText?: string;
    statusText?: string;
  };
}

// 2. Links e Botões
export interface LinkItem {
  id: string;
  title: string;
  subtitle: string;
  url: string;
  icon: string;
  highlight: boolean;
  animation: 'none' | 'pulse' | 'lift' | 'glow';
  badgeText?: string;
}

export interface LinksBlock extends BaseBlock {
  type: 'links';
  data: {
    sectionTitle?: string;
    layout: 'single' | 'double';
    items: LinkItem[];
  };
}

// 3. Redes Sociais
export type SocialPlatform =
  | 'instagram'
  | 'whatsapp'
  | 'youtube'
  | 'tiktok'
  | 'linkedin'
  | 'twitter'
  | 'github'
  | 'spotify'
  | 'facebook'
  | 'email'
  | 'website';

export interface SocialItem {
  id: string;
  platform: SocialPlatform;
  url: string;
  label: string;
}

export interface SocialBlock extends BaseBlock {
  type: 'social';
  data: {
    presentation: 'row' | 'grid' | 'pills' | 'dock';
    items: SocialItem[];
  };
}

// 4. Produtos e Catálogo
export interface ProductItem {
  id: string;
  image: string;
  name: string;
  description: string;
  price: string;
  originalPrice?: string;
  promoBadge?: string;
  buyLabel: string;
  buyUrl: string;
}

export interface ProductsBlock extends BaseBlock {
  type: 'products';
  data: {
    sectionTitle: string;
    columns: 1 | 2 | 3;
    items: ProductItem[];
  };
}

// 5. Contato
export interface ContactBlock extends BaseBlock {
  type: 'contact';
  data: {
    title: string;
    subtitle: string;
    mode: 'form' | 'whatsapp' | 'email' | 'newsletter';
    whatsappNumber: string;
    destinationEmail: string;
    showPhoneField: boolean;
    showMessageField: boolean;
    buttonLabel: string;
    privacyText: string;
  };
}

// 6. Imagens e Vídeos
export interface MediaItem {
  id: string;
  url: string;
  caption: string;
  linkUrl?: string;
}

export interface MediaBlock extends BaseBlock {
  type: 'media';
  data: {
    mode: 'single' | 'double' | 'polaroid' | 'video';
    aspectRatio: '16:9' | '4:3' | '1:1' | '9:16';
    videoUrl?: string;
    items: MediaItem[];
  };
}

// 7. Textos
export interface TextBlock extends BaseBlock {
  type: 'text';
  data: {
    variant: 'heading' | 'paragraph' | 'quote' | 'callout' | 'checklist';
    title: string;
    content: string;
    checklistItems: string[];
    align: 'left' | 'center' | 'right';
  };
}

// 8. Divisores
export interface DividerBlock extends BaseBlock {
  type: 'divider';
  data: {
    style: 'solid' | 'dashed' | 'dotted' | 'gradient' | 'space' | 'labeled';
    label?: string;
  };
}

// 9. Perguntas Frequentes (FAQ)
export interface FaqItem {
  id: string;
  question: string;
  answer: string;
}

export interface FaqBlock extends BaseBlock {
  type: 'faq';
  data: {
    title: string;
    layout: 'accordion' | 'cards' | 'support';
    items: FaqItem[];
    supportCtaLabel?: string;
    supportCtaUrl?: string;
  };
}

// 10. Localização e Mapa (Google Maps)
export interface MapBlock extends BaseBlock {
  type: 'map';
  data: {
    title: string;
    address: string;
    query: string;
    zoom: number;
    mapType: 'roadmap' | 'satellite';
    height: 'sm' | 'md' | 'lg';
    ctaLabel: string;
    customLinkUrl?: string;
  };
}

export type PageBlock =
  | ProfileBlock
  | LinksBlock
  | SocialBlock
  | ProductsBlock
  | ContactBlock
  | MediaBlock
  | TextBlock
  | DividerBlock
  | FaqBlock
  | MapBlock;

// ==========================================
// GLOBAL PAGE CUSTOMIZATION & SEO
// ==========================================

export interface PageTheme {
  backgroundType: 'solid' | 'gradient' | 'image' | 'video';
  backgroundColor: string;
  gradientFrom: string;
  gradientTo: string;
  gradientDirection: string;
  backgroundImageUrl: string;
  backgroundVideoUrl: string;
  overlayOpacity: number; // 0 to 90
  backgroundBlur: number; // 0 to 20
  backgroundBrightness: number; // 50 to 120
  fontFamily: 'Plus Jakarta Sans' | 'DM Sans' | 'Outfit' | 'Playfair Display' | 'Fraunces' | 'JetBrains Mono';
  primaryColor: string;
  textColor: string;
  secondaryTextColor: string;
  cardBackground: string;
  cardBorderColor: string;
  maxWidth: 'sm' | 'md' | 'lg'; // 480px, 640px, 820px
  buttonRadius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  buttonStyle: 'solid' | 'outline' | 'soft' | 'glass';
  buttonShadow: 'none' | 'sm' | 'md' | 'glow';
  highlightEffect: 'none' | 'border-glow' | 'subtle-scale';
}

export interface PageSeo {
  metaTitle: string;
  metaDescription: string;
  ogImageUrl: string;
  faviconUrl?: string;
  noIndex?: boolean;
}

export interface PageDocument {
  id: string;
  ownerId: string;
  title: string;
  slug: string;
  templateId: string;
  status: PageStatus;
  blocks: PageBlock[];
  theme: PageTheme;
  seo: PageSeo;
  viewsCount: number;
  clicksCount: number;
  whatsappClicksCount: number;
  publishedAt: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface LeadSubmission {
  id: string;
  pageId: string;
  ownerId: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  consentAccepted: boolean;
  sourceBlockId: string;
  createdAt?: unknown;
}

export interface AnalyticsEvent {
  id: string;
  pageId: string;
  ownerId: string;
  eventType: 'view' | 'click' | 'whatsapp_click' | 'lead_submit';
  targetLabel: string;
  visitorHash: string;
  createdAt?: unknown;
}

// ==========================================
// TEMPLATES & SMART ONBOARDING FORM
// ==========================================

export type TemplateCategory =
  | 'todos'
  | 'vendas'
  | 'servicos'
  | 'criadores'
  | 'gastronomia';

export interface TemplateDefinition {
  id: string;
  name: string;
  category: TemplateCategory;
  categoryLabel: string;
  tagline: string;
  description: string;
  previewImage: string;
  accentColor: string;
  bgPreview: string;
  recommendedFields: {
    productsLabel: string;
    productsPlaceholder: string;
    primaryCtaPlaceholder: string;
    showCatalogSection: boolean;
    showFaqSection: boolean;
    showGallerySection: boolean;
  };
  defaultTheme: PageTheme;
  buildBlocks: (input: SmartOnboardingInput) => PageBlock[];
}

export interface SmartOnboardingProductInput {
  name: string;
  description: string;
  price: string;
  promoBadge?: string;
  image?: string;
  buyUrl?: string;
}

export interface SmartOnboardingInput {
  businessName: string;
  slug: string;
  bio: string;
  avatarUrl: string;
  coverUrl: string;
  whatsapp: string;
  instagram: string;
  email: string;
  website: string;
  primaryCtaTitle: string;
  primaryCtaUrl: string;
  secondaryCtaTitle: string;
  secondaryCtaUrl: string;
  addressOrHours: string;
  productColumns?: 1 | 2 | 3;
  products: SmartOnboardingProductInput[];
}
