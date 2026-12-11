import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  ArrowDownRight,
  ArrowRight,
  Wifi,
  Battery,
  Signal,
  MessageCircle,
  Instagram,
  Music2,
  ShoppingBag,
  Sparkles,
  CheckCircle2,
  LayoutDashboard,
  LogIn,
  UserPlus,
  X,
  ArrowUpRight,
  Calendar,
} from 'lucide-react';
import {
  OFFICIAL_LOGO_URL,
  Spinner,
  EASING_STANDARD,
} from './ui/MotionPrimitives';
import { COVERFLOW_LAYOUTS, CoverflowMockupCard } from '../data/templates';

interface LandingHomePageProps {
  isAuthenticated: boolean;
  userDisplayName?: string;
  onStartNow: () => void;
  onGoToDashboard?: () => void;
  onGoToAuth?: (initialMode?: 'login' | 'register') => void;
}

// Card width + gap in pixels for seamless infinite loop calculation
const CARD_WIDTH_PX = 212;
const CARD_GAP_PX = 18;
const ITEM_STRIDE_PX = CARD_WIDTH_PX + CARD_GAP_PX;
const SINGLE_SET_WIDTH_PX = COVERFLOW_LAYOUTS.length * ITEM_STRIDE_PX;

// Duplicate items 3x so dragging in either direction is always seamless
const INFINITE_CARDS: CoverflowMockupCard[] = [
  ...COVERFLOW_LAYOUTS,
  ...COVERFLOW_LAYOUTS,
  ...COVERFLOW_LAYOUTS,
];

function wrapOffset(offset: number): number {
  const mod =
    ((offset % SINGLE_SET_WIDTH_PX) + SINGLE_SET_WIDTH_PX) % SINGLE_SET_WIDTH_PX;
  return mod + SINGLE_SET_WIDTH_PX;
}

export const LandingHomePage: React.FC<LandingHomePageProps> = ({
  isAuthenticated,
  userDisplayName,
  onStartNow,
  onGoToDashboard,
  onGoToAuth,
}) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const [startingBusy, setStartingBusy] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  const trackRef = useRef<HTMLDivElement | null>(null);
  const offsetPxRef = useRef<number>(SINGLE_SET_WIDTH_PX);
  const isPausedRef = useRef<boolean>(false);
  const isDraggingRef = useRef<boolean>(false);
  const dragStartXRef = useRef<number>(0);
  const dragStartOffsetRef = useRef<number>(SINGLE_SET_WIDTH_PX);

  // Continuous 60fps flat horizontal infinite scroll
  useEffect(() => {
    let rafId: number;
    let lastTime = performance.now();
    const autoSpeedPxPerSec = 44;

    const applyTransform = () => {
      if (trackRef.current) {
        trackRef.current.style.transform = `translate3d(${-offsetPxRef.current}px, 0px, 0px)`;
      }
    };

    applyTransform();

    const animate = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      if (!isPausedRef.current && !isDraggingRef.current) {
        offsetPxRef.current = wrapOffset(
          offsetPxRef.current + autoSpeedPxPerSec * dt
        );
        applyTransform();
      }

      rafId = window.requestAnimationFrame(animate);
    };

    rafId = window.requestAnimationFrame(animate);
    return () => {
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  const handleTriggerStart = () => {
    if (startingBusy) return;
    setStartingBusy(true);
    window.setTimeout(() => {
      setStartingBusy(false);
      onStartNow();
    }, 320);
  };

  // Immediate pause on touch/hold + manual horizontal drag without click actions
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isPausedRef.current = true;
    isDraggingRef.current = true;
    setIsDragging(true);

    dragStartXRef.current = e.clientX;
    dragStartOffsetRef.current = offsetPxRef.current;

    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    const deltaX = e.clientX - dragStartXRef.current;
    offsetPxRef.current = wrapOffset(dragStartOffsetRef.current - deltaX);

    if (trackRef.current) {
      trackRef.current.style.transform = `translate3d(${-offsetPxRef.current}px, 0px, 0px)`;
    }
  };

  const handlePointerUpOrCancel = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    isPausedRef.current = false;
    setIsDragging(false);

    if (e.currentTarget.hasPointerCapture?.(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  return (
    <div className="h-[100dvh] max-h-[100dvh] bg-[#070b0a] text-white flex flex-col justify-between relative overflow-hidden select-none">
      {/* Subtle ambient background lighting */}
      <div
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 12% 10%, rgba(30, 58, 47, 0.38) 0%, rgba(11, 18, 15, 0.85) 42%, #050807 100%)',
        }}
      />
      <div
        className="pointer-events-none absolute -bottom-24 left-1/2 -translate-x-1/2 w-[560px] h-[300px] rounded-full blur-3xl opacity-35"
        style={{
          background:
            'radial-gradient(circle, rgba(16, 185, 129, 0.4) 0%, rgba(20, 184, 166, 0.12) 55%, transparent 78%)',
        }}
      />

      {/* TOP HEADER */}
      <header className="relative z-30 w-full max-w-6xl mx-auto px-6 sm:px-10 pt-5 sm:pt-7 flex items-center justify-between gap-4 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 sm:w-10 sm:h-10 rounded-full overflow-hidden bg-slate-950 border border-emerald-500/35 shadow-[0_0_18px_rgba(16,185,129,0.25)] flex items-center justify-center shrink-0">
            <img
              src={OFFICIAL_LOGO_URL}
              alt="Digit4l Builder Logo"
              className="w-full h-full object-contain"
            />
          </div>
          <span className="text-lg sm:text-xl font-extrabold tracking-tight text-white">
            Digit<span className="text-emerald-400">4</span>l.
          </span>
        </div>

        <div className="flex items-center gap-3">
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-slate-400 mr-2">
            <button
              type="button"
              onClick={handleTriggerStart}
              className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
            >
              Modelos Prontos
            </button>
            {isAuthenticated && onGoToDashboard ? (
              <button
                type="button"
                onClick={onGoToDashboard}
                className="text-emerald-400 hover:text-emerald-300 font-semibold transition-colors whitespace-nowrap cursor-pointer"
              >
                Meu Painel
              </button>
            ) : (
              onGoToAuth && (
                <button
                  type="button"
                  onClick={() => onGoToAuth('login')}
                  className="hover:text-white transition-colors whitespace-nowrap cursor-pointer"
                >
                  Entrar
                </button>
              )
            )}
          </nav>

          {/* Minimal 2-line menu button ('=') */}
          <button
            type="button"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label="Abrir menu de navegação"
            className="w-10 h-10 rounded-xl bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 flex flex-col items-center justify-center gap-1.5 transition-all active:scale-95 cursor-pointer"
          >
            {menuOpen ? (
              <X className="w-4 h-4 text-slate-200" />
            ) : (
              <>
                <span className="w-4.5 h-[2px] rounded-full bg-slate-200 block" />
                <span className="w-4.5 h-[2px] rounded-full bg-slate-200 block" />
              </>
            )}
          </button>
        </div>

        {/* Slide-down Navigation Menu when '=' is clicked */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -10, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -8, scale: 0.98 }}
              transition={{ duration: 0.18, ease: EASING_STANDARD }}
              className="absolute top-18 right-4 sm:right-10 z-50 w-[calc(100vw-2rem)] max-w-72 rounded-2xl bg-[#0e1714]/95 backdrop-blur-xl border border-emerald-500/25 p-4 shadow-2xl space-y-2"
            >
              <div className="px-3 py-1.5 text-[11px] font-medium text-slate-400 border-b border-slate-800/80 pb-2">
                {isAuthenticated
                  ? `Conectado como ${userDisplayName || 'Criador'}`
                  : 'Construtor Inteligente de Páginas'}
              </div>

              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  handleTriggerStart();
                }}
                className="w-full px-3.5 py-2.5 rounded-xl bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 text-xs font-semibold flex items-center justify-between transition-colors cursor-pointer"
              >
                <span className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4" />
                  <span>Escolher Layout e Criar Página</span>
                </span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>

              {isAuthenticated && onGoToDashboard ? (
                <button
                  type="button"
                  onClick={() => {
                    setMenuOpen(false);
                    onGoToDashboard();
                  }}
                  className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/5 text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
                >
                  <LayoutDashboard className="w-4 h-4 text-emerald-400" />
                  <span>Acessar Meu Painel</span>
                </button>
              ) : (
                onGoToAuth && (
                  <div className="pt-1 border-t border-slate-800/80 space-y-1.5">
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onGoToAuth('login');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/5 text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <LogIn className="w-4 h-4 text-emerald-400" />
                      <span>Entrar na Minha Conta</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onGoToAuth('register');
                      }}
                      className="w-full px-3.5 py-2.5 rounded-xl hover:bg-white/5 text-slate-200 text-xs font-medium flex items-center gap-2.5 transition-colors cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4 text-teal-400" />
                      <span>Criar Conta Gratuita</span>
                    </button>
                  </div>
                )
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      {/* HERO TEXT + CTA SECTION */}
      <div className="relative z-20 w-full max-w-6xl mx-auto px-6 sm:px-10 flex flex-col justify-center shrink-0">
        <div className="max-w-xl space-y-3.5 sm:space-y-4 text-left">
          <motion.h1
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.32, ease: EASING_STANDARD }}
            className="text-[32px] sm:text-[44px] lg:text-[50px] font-normal tracking-[-0.03em] text-white leading-[1.06]"
          >
            A Melhor
            <br />
            Experiência em
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-white via-emerald-100 to-emerald-400">
              Páginas Digitais
            </span>
          </motion.h1>

          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, delay: 0.04, ease: EASING_STANDARD }}
            className="pt-0.5"
          >
            <button
              type="button"
              onClick={handleTriggerStart}
              disabled={startingBusy}
              className="group relative px-6 py-3.5 sm:px-7 sm:py-4 rounded-xl bg-[#1a2220]/95 hover:bg-[#212c29] border border-white/[0.08] hover:border-emerald-500/40 text-white text-sm sm:text-base font-semibold inline-flex items-center gap-3.5 shadow-[0_14px_32px_rgba(0,0,0,0.65)] transition-all duration-200 active:scale-[0.98] cursor-pointer"
            >
              {startingBusy ? (
                <>
                  <Spinner size="sm" className="text-emerald-400" />
                  <span>Preparando...</span>
                </>
              ) : (
                <>
                  <span>Começar agora</span>
                  <ArrowDownRight className="w-4 h-4 sm:w-5 sm:h-5 text-emerald-400 group-hover:translate-x-0.5 group-hover:translate-y-0.5 transition-transform" />
                </>
              )}
            </button>
          </motion.div>

          <motion.p
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.38, delay: 0.08, ease: EASING_STANDARD }}
            className="text-xs sm:text-sm text-slate-400 font-normal leading-relaxed max-w-md"
          >
            Crie a página profissional mais rápida e simples para o seu negócio vender todos os dias.
          </motion.p>
        </div>
      </div>

      {/* FLAT INFINITE HORIZONTAL MOCKUP CAROUSEL (Each Card Personalized by Layout Variant) */}
      <div className="relative z-10 w-full pb-3 sm:pb-5 shrink-0">
        {/* Soft left & right edge fades */}
        <div className="pointer-events-none absolute inset-y-0 left-0 w-10 sm:w-20 bg-gradient-to-r from-[#070b0a] to-transparent z-20" />
        <div className="pointer-events-none absolute inset-y-0 right-0 w-10 sm:w-20 bg-gradient-to-l from-[#070b0a] to-transparent z-20" />

        <div
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUpOrCancel}
          onPointerCancel={handlePointerUpOrCancel}
          style={{ touchAction: 'pan-y' }}
          className={`w-full overflow-hidden py-1 ${
            isDragging ? 'cursor-grabbing' : 'cursor-grab'
          }`}
        >
          <div
            ref={trackRef}
            style={{
              gap: `${CARD_GAP_PX}px`,
            }}
            className="flex items-center will-change-transform"
          >
            {INFINITE_CARDS.map((card, index) => (
              <CompactPhoneMockup
                key={`${card.templateId}-${index}`}
                card={card}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CompactPhoneMockupProps {
  card: CoverflowMockupCard;
}

const CompactPhoneMockup: React.FC<CompactPhoneMockupProps> = ({ card }) => {
  return (
    <div
      style={{ width: `${CARD_WIDTH_PX}px` }}
      className="shrink-0 h-[318px] sm:h-[344px] rounded-[30px] p-[6px] bg-gradient-to-b from-slate-700 via-slate-900 to-slate-950 shadow-[0_14px_34px_rgba(0,0,0,0.75)] select-none pointer-events-none"
    >
      {/* Inner Phone Screen */}
      <div
        style={{
          background: card.phoneBgGradient,
          borderColor: card.phoneBorderColor,
        }}
        className="w-full h-full rounded-[24px] border p-2.5 flex flex-col justify-between overflow-hidden relative"
      >
        {/* Top Status Bar */}
        <div className="flex items-center justify-between text-[8px] font-semibold text-white/85 px-1 shrink-0">
          <span>9:41</span>
          <div className="w-10 h-2 rounded-full bg-black/80 border border-white/10" />
          <div className="flex items-center gap-0.5">
            <Signal className="w-2 h-2" />
            <Wifi className="w-2 h-2" />
            <Battery className="w-2.5 h-2.5" />
          </div>
        </div>

        {/* Personalized Body per Layout Variant */}
        {card.layoutVariant === 'creator-bio' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* Circular Avatar + Live Status Pill */}
            <div className="flex flex-col items-center text-center">
              <div className="relative">
                <div
                  style={{ background: card.iconBg }}
                  className="w-12 h-12 rounded-full p-0.5 shadow-lg border border-teal-300/50 overflow-hidden"
                >
                  <img
                    src={card.iconImage}
                    alt={card.brandName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-full"
                  />
                </div>
                <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-full bg-emerald-500 text-slate-950 text-[7px] font-extrabold uppercase">
                  LIVE
                </span>
              </div>
              <div className="flex items-center gap-1 mt-1.5">
                <span className="text-[11px] font-extrabold text-white">
                  {card.brandName}
                </span>
                <CheckCircle2 className="w-3 h-3 text-sky-400" />
              </div>
              <span
                style={{ color: card.subtitleColor }}
                className="text-[8px] font-semibold"
              >
                {card.subtitle}
              </span>
            </div>

            {/* Stacked Rounded-Full Pill Link Buttons */}
            <div className="space-y-1.5 my-1">
              {card.quickLinks.map((lnk, i) => (
                <div
                  key={i}
                  style={{
                    backgroundColor:
                      i === 0 ? card.subtitleColor : 'rgba(0,0,0,0.35)',
                    color: i === 0 ? '#042f2e' : '#ffffff',
                  }}
                  className="w-full px-2.5 py-1.5 rounded-full border border-white/15 flex items-center justify-between text-[8px] font-bold shadow-sm"
                >
                  <span className="truncate">{lnk.title}</span>
                  <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
                </div>
              ))}
            </div>

            {/* Mini Product Spotlight */}
            <div className="p-1.5 rounded-xl bg-black/40 border border-white/15 flex items-center gap-2">
              <img
                src={card.bannerImage}
                alt={card.brandName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-lg object-cover shrink-0"
              />
              <div className="min-w-0 flex-1 text-left">
                <div className="text-[8px] font-bold text-white truncate">
                  {card.defaultProducts[0]?.name}
                </div>
                <div
                  style={{ color: card.subtitleColor }}
                  className="text-[8px] font-extrabold font-mono"
                >
                  {card.defaultProducts[0]?.price}
                </div>
              </div>
            </div>
          </div>
        )}

        {card.layoutVariant === 'gourmet-menu' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* Panoramic Cover Banner + Overlapping Icon */}
            <div>
              <div className="relative h-14 w-full rounded-xl overflow-hidden border border-white/15">
                <img
                  src={card.bannerImage}
                  alt={card.brandName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                <span className="absolute top-1 right-1 px-1.5 py-0.5 rounded-full bg-emerald-500/90 text-slate-950 text-[7px] font-extrabold">
                  Delivery 25m
                </span>
              </div>
              <div className="flex items-center gap-2 -mt-3 px-1.5 relative z-10">
                <div className="w-9 h-9 rounded-xl p-0.5 bg-amber-950 border border-white/30 shadow-md overflow-hidden shrink-0">
                  <img
                    src={card.iconImage}
                    alt={card.brandName}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover rounded-lg"
                  />
                </div>
                <div className="min-w-0 text-left pt-2">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-extrabold text-white truncate">
                      {card.brandName}
                    </span>
                    <CheckCircle2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                  </div>
                  <div
                    style={{ color: card.subtitleColor }}
                    className="text-[8px] font-semibold truncate"
                  >
                    {card.subtitle}
                  </div>
                </div>
              </div>
            </div>

            {/* 2-Column Gourmet Menu Grid */}
            <div className="grid grid-cols-2 gap-1.5 my-1">
              {card.defaultProducts.slice(0, 2).map((item, idx) => (
                <div
                  key={idx}
                  className="rounded-xl bg-black/40 border border-white/15 overflow-hidden flex flex-col"
                >
                  <div className="h-12 w-full overflow-hidden relative">
                    <img
                      src={item.image || card.bannerImage}
                      alt={item.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="p-1.5 text-left">
                    <div className="text-[8px] font-bold text-white truncate">
                      {item.name}
                    </div>
                    <div className="flex items-center justify-between mt-0.5">
                      <span
                        style={{ color: card.subtitleColor }}
                        className="text-[8px] font-extrabold font-mono"
                      >
                        {item.price}
                      </span>
                      <span className="px-1 py-0.2 rounded bg-emerald-500 text-slate-950 text-[7px] font-extrabold">
                        + Pedir
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Primary Order CTA */}
            <div
              style={{ backgroundColor: card.subtitleColor }}
              className="w-full py-1.5 px-2 rounded-lg text-slate-950 font-extrabold text-[8px] flex items-center justify-center gap-1"
            >
              <MessageCircle className="w-2.5 h-2.5" />
              <span className="truncate">{card.primaryCtaLabel}</span>
            </div>
          </div>
        )}

        {card.layoutVariant === 'catalog-pro' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* Classic App Icon + Verified Title + Social Dock */}
            <div className="flex flex-col items-center text-center">
              <div
                style={{ background: card.iconBg }}
                className="w-11 h-11 rounded-[14px] p-1 shadow-lg border border-white/20 overflow-hidden"
              >
                <img
                  src={card.iconImage}
                  alt={card.brandName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover rounded-[10px]"
                />
              </div>
              <div className="flex items-center justify-center gap-1 mt-1">
                <h2 className="text-[11px] font-extrabold text-white truncate">
                  {card.brandName}
                </h2>
                <CheckCircle2 className="w-3 h-3 text-sky-400 shrink-0" />
              </div>
              <span
                style={{ color: card.subtitleColor }}
                className="text-[8px] font-semibold"
              >
                {card.subtitle}
              </span>
            </div>

            {/* Social Dock */}
            <div className="flex items-center justify-center gap-2">
              <div className="w-5.5 h-5.5 rounded-full bg-black/25 border border-white/15 flex items-center justify-center text-emerald-400">
                <MessageCircle className="w-2.5 h-2.5" />
              </div>
              <div className="w-5.5 h-5.5 rounded-full bg-black/25 border border-white/15 flex items-center justify-center text-pink-400">
                <Instagram className="w-2.5 h-2.5" />
              </div>
              <div className="w-5.5 h-5.5 rounded-full bg-black/25 border border-white/15 flex items-center justify-center text-white">
                <Music2 className="w-2.5 h-2.5" />
              </div>
            </div>

            {/* Featured Sneaker Card + CTA */}
            <div className="rounded-xl bg-black/40 border border-white/15 overflow-hidden shadow-md">
              <div className="relative h-16 w-full overflow-hidden">
                <img
                  src={card.bannerImage}
                  alt={card.brandName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/20 to-transparent" />
                <div className="absolute top-1.5 left-1.5 px-1.5 py-0.5 rounded-full bg-black/85 border border-white/15 text-[7px] font-bold text-white">
                  {card.bannerBadge}
                </div>
                <div className="absolute bottom-1 left-2 right-2 flex items-end justify-between gap-1">
                  <span className="text-[8px] font-bold text-white truncate">
                    {card.defaultProducts[0]?.name}
                  </span>
                  <span
                    style={{ color: card.subtitleColor }}
                    className="text-[8px] font-extrabold font-mono shrink-0"
                  >
                    {card.defaultProducts[0]?.price}
                  </span>
                </div>
              </div>
              <div className="p-1.5 bg-black/55">
                <div
                  style={{ backgroundColor: card.subtitleColor }}
                  className="w-full py-1 px-2 rounded-lg text-slate-950 font-extrabold text-[8px] flex items-center justify-center gap-1"
                >
                  <ShoppingBag className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">{card.primaryCtaLabel}</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {card.layoutVariant === 'store-grid' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* E-commerce Split Header + Promo Bar */}
            <div className="space-y-1.5">
              <div className="flex items-center gap-2 p-1.5 rounded-xl bg-black/30 border border-white/15">
                <img
                  src={card.iconImage}
                  alt={card.brandName}
                  referrerPolicy="no-referrer"
                  className="w-8 h-8 rounded-lg object-cover shrink-0"
                />
                <div className="min-w-0 text-left">
                  <div className="flex items-center gap-1">
                    <span className="text-[10px] font-extrabold text-white truncate">
                      {card.brandName}
                    </span>
                    <CheckCircle2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                  </div>
                  <div
                    style={{ color: card.subtitleColor }}
                    className="text-[8px] font-semibold truncate"
                  >
                    {card.subtitle}
                  </div>
                </div>
              </div>
              <div className="px-2 py-0.5 rounded-md bg-white/10 text-[7px] font-bold text-rose-200 text-center truncate">
                {card.statusTag}
              </div>
            </div>

            {/* 3-Products-Per-Row Mini Vitrine Grid */}
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[7px] text-white/75 px-0.5">
                <span className="font-bold uppercase">Vitrine 3 por linha</span>
                <span className="font-mono">3 itens</span>
              </div>
              <div className="grid grid-cols-3 gap-1">
                {card.defaultProducts.slice(0, 3).map((prod, idx) => (
                  <div
                    key={idx}
                    className="rounded-lg bg-black/45 border border-white/15 overflow-hidden flex flex-col"
                  >
                    <div className="h-11 w-full bg-white/90 overflow-hidden">
                      <img
                        src={prod.image || card.bannerImage}
                        alt={prod.name}
                        referrerPolicy="no-referrer"
                        className="w-full h-full object-cover"
                      />
                    </div>
                    <div className="p-1 text-left">
                      <div className="text-[7px] font-bold text-white truncate">
                        {prod.name}
                      </div>
                      <div
                        style={{ color: card.subtitleColor }}
                        className="text-[7px] font-extrabold font-mono mt-0.5"
                      >
                        {prod.price}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Checkout CTA */}
            <div
              style={{ backgroundColor: card.subtitleColor }}
              className="w-full py-1.5 px-2 rounded-lg text-slate-950 font-extrabold text-[8px] flex items-center justify-center gap-1"
            >
              <ShoppingBag className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{card.primaryCtaLabel}</span>
            </div>
          </div>
        )}

        {card.layoutVariant === 'service-landing' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* Executive Split Profile */}
            <div className="flex items-center gap-2 p-1.5 rounded-xl bg-black/30 border border-white/15">
              <img
                src={card.iconImage}
                alt={card.brandName}
                referrerPolicy="no-referrer"
                className="w-9 h-9 rounded-xl object-cover shrink-0 border border-blue-400/40"
              />
              <div className="min-w-0 text-left">
                <div className="flex items-center gap-1">
                  <span className="text-[10px] font-extrabold text-white truncate">
                    {card.brandName}
                  </span>
                  <CheckCircle2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                </div>
                <span
                  style={{ color: card.subtitleColor }}
                  className="text-[8px] font-semibold block truncate"
                >
                  {card.subtitle}
                </span>
              </div>
            </div>

            {/* Authority Checklist Box */}
            <div className="p-2 rounded-xl bg-black/35 border border-blue-400/25 space-y-1 text-left">
              <div className="text-[8px] font-bold text-blue-200 uppercase tracking-wider">
                Diferenciais Exclusivos
              </div>
              {(card.checklistHighlights || []).slice(0, 3).map((item, i) => (
                <div key={i} className="flex items-center gap-1 text-[8px] text-white/90">
                  <CheckCircle2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>

            {/* 2-Column Double CTA Buttons + Lead Capture */}
            <div className="space-y-1.5">
              <div className="grid grid-cols-2 gap-1">
                <div
                  style={{ backgroundColor: card.subtitleColor }}
                  className="py-1.5 px-1.5 rounded-lg text-slate-950 font-extrabold text-[8px] flex items-center justify-center gap-1"
                >
                  <Calendar className="w-2.5 h-2.5 shrink-0" />
                  <span className="truncate">Agendar</span>
                </div>
                <div className="py-1.5 px-1.5 rounded-lg bg-black/40 border border-white/20 text-white font-bold text-[8px] flex items-center justify-center gap-1">
                  <MessageCircle className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                  <span className="truncate">WhatsApp</span>
                </div>
              </div>
              <div className="px-2 py-1 rounded-lg bg-black/40 border border-white/10 text-[7px] text-blue-200 text-center truncate">
                {card.statusTag}
              </div>
            </div>
          </div>
        )}

        {card.layoutVariant === 'visual-portfolio' && (
          <div className="flex-1 flex flex-col justify-between pt-1">
            {/* Editorial Square Avatar Header */}
            <div className="flex items-center justify-between gap-2 px-0.5">
              <div className="text-left min-w-0">
                <div className="flex items-center gap-1">
                  <span className="text-[11px] font-extrabold text-white truncate">
                    {card.brandName}
                  </span>
                  <CheckCircle2 className="w-2.5 h-2.5 text-sky-400 shrink-0" />
                </div>
                <span
                  style={{ color: card.subtitleColor }}
                  className="text-[8px] font-semibold block truncate"
                >
                  {card.subtitle}
                </span>
              </div>
              <img
                src={card.iconImage}
                alt={card.brandName}
                referrerPolicy="no-referrer"
                className="w-8 h-8 rounded-md object-cover border border-purple-300/40 shrink-0"
              />
            </div>

            {/* 2-Column Visual Gallery Showcase */}
            <div className="grid grid-cols-2 gap-1.5 my-1">
              {(card.galleryImages || []).slice(0, 2).map((img, i) => (
                <div
                  key={i}
                  className="p-1 rounded-xl bg-black/45 border border-white/15 space-y-1"
                >
                  <div className="h-16 w-full rounded-lg overflow-hidden">
                    <img
                      src={img.url}
                      alt={img.caption}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-[7px] font-medium text-purple-200 truncate text-left px-0.5">
                    {img.caption}
                  </div>
                </div>
              ))}
            </div>

            {/* Quote Request CTA */}
            <div
              style={{ backgroundColor: card.subtitleColor }}
              className="w-full py-1.5 px-2 rounded-lg text-slate-950 font-extrabold text-[8px] flex items-center justify-center gap-1"
            >
              <ArrowUpRight className="w-2.5 h-2.5 shrink-0" />
              <span className="truncate">{card.primaryCtaLabel}</span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
