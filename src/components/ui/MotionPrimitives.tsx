import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { Loader2, Search, X } from 'lucide-react';

export const EASING_STANDARD: [number, number, number, number] = [0.16, 1, 0.3, 1];
export const OFFICIAL_LOGO_URL = '/assets/aistudio/logo-digit4lkey__1__a2c07058.png';

interface BrandLogoProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  showText?: boolean;
  subtitle?: string;
  className?: string;
}

export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 'md',
  showText = true,
  subtitle,
  className = '',
}) => {
  const imgSize =
    size === 'sm'
      ? 'w-7 h-7'
      : size === 'md'
      ? 'w-8 h-8'
      : size === 'lg'
      ? 'w-11 h-11'
      : 'w-14 h-14';

  return (
    <div className={`inline-flex items-center gap-2.5 shrink-0 ${className}`}>
      <div
        className={`${imgSize} rounded-full overflow-hidden border border-emerald-500/40 bg-slate-950 shadow-sm shrink-0 flex items-center justify-center`}
      >
        <img
          src={OFFICIAL_LOGO_URL}
          alt="Digit4l Builder Logo"
          className="w-full h-full object-contain"
        />
      </div>
      {showText && (
        <div className="flex flex-col text-left leading-tight">
          <span className="font-bold tracking-tight text-white text-base">
            Digit<span className="text-emerald-400">4</span>l Builder
          </span>
          {subtitle && (
            <span className="text-[11px] font-medium text-slate-400">
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};

interface SpinnerProps {
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
  label?: string;
}

export const Spinner: React.FC<SpinnerProps> = ({
  size = 'sm',
  className = '',
  label,
}) => {
  const sizeClass =
    size === 'xs'
      ? 'w-3.5 h-3.5'
      : size === 'sm'
      ? 'w-4 h-4'
      : size === 'md'
      ? 'w-5 h-5'
      : 'w-8 h-8';

  return (
    <span className={`inline-flex items-center gap-2 shrink-0 ${className}`}>
      <Loader2 className={`${sizeClass} animate-spin shrink-0`} />
      {label && <span className="text-xs font-medium">{label}</span>}
    </span>
  );
};

interface LogoAxisSpinnerProps {
  title?: string;
  subtitle?: string;
  progressPercent?: number;
}

export const LogoAxisSpinner: React.FC<LogoAxisSpinnerProps> = ({
  title = 'Preparando seu layout...',
  subtitle = 'Configurando blocos e identidade visual',
  progressPercent,
}) => {
  return (
    <div
      className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-md flex flex-col items-center justify-center p-6 select-none"
      role="status"
      aria-live="polite"
    >
      <div className="relative flex items-center justify-center">
        {/* Outer counter-rotating emerald ring */}
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 3, repeat: Infinity, ease: 'linear' }}
          className="w-28 h-28 sm:w-32 sm:h-32 rounded-full border-2 border-emerald-500/20 border-t-emerald-400 border-b-emerald-500/60 shadow-[0_0_50px_rgba(16,185,129,0.35)]"
        />

        {/* Official dK Logo spinning on its own axis */}
        <motion.div
          animate={{
            rotate: [0, 360],
            rotateY: [0, 180, 360],
          }}
          transition={{
            rotate: { duration: 1.5, repeat: Infinity, ease: 'linear' },
            rotateY: { duration: 3, repeat: Infinity, ease: 'easeInOut' },
          }}
          style={{ transformStyle: 'preserve-3d' }}
          className="absolute w-20 h-20 sm:w-24 sm:h-24 rounded-full overflow-hidden bg-slate-950 shadow-[0_0_30px_rgba(74,222,128,0.45)] flex items-center justify-center"
        >
          <img
            src={OFFICIAL_LOGO_URL}
            alt="Logo dK Carregando"
            className="w-full h-full object-contain"
          />
        </motion.div>
      </div>

      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.25, ease: EASING_STANDARD }}
        className="mt-7 text-center space-y-2 max-w-xs"
      >
        <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
          {title}
        </h3>
        <p className="text-xs text-slate-400">{subtitle}</p>
        {typeof progressPercent === 'number' && (
          <div className="w-48 h-1.5 rounded-full bg-slate-900 border border-slate-800 overflow-hidden mx-auto mt-3">
            <motion.div
              initial={{ width: '5%' }}
              animate={{ width: `${progressPercent}%` }}
              transition={{ duration: 0.25, ease: 'easeOut' }}
              className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-300"
            />
          </div>
        )}
      </motion.div>
    </div>
  );
};

interface SkeletonBoxProps {
  className?: string;
}

export const SkeletonBox: React.FC<SkeletonBoxProps> = ({ className = '' }) => (
  <div className={`skeleton-shimmer rounded-xl border border-slate-800/50 ${className}`} />
);

export const PageOverviewSkeleton: React.FC = () => (
  <div className="space-y-6" aria-busy="true" aria-label="Carregando dados da página">
    <div className="p-6 sm:p-8 rounded-2xl bg-slate-900 border border-slate-800 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-slate-800">
        <div className="space-y-2.5 flex-1">
          <SkeletonBox className="h-4 w-56 rounded-md" />
          <SkeletonBox className="h-8 w-72 rounded-lg" />
          <SkeletonBox className="h-4 w-96 max-w-full rounded-md" />
        </div>
        <div className="flex items-center gap-2.5">
          <SkeletonBox className="h-10 w-32 rounded-xl" />
          <SkeletonBox className="h-10 w-28 rounded-xl" />
          <SkeletonBox className="h-10 w-40 rounded-xl" />
        </div>
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-8 space-y-2.5">
          <SkeletonBox className="h-4 w-44 rounded-md" />
          <div className="flex gap-2">
            <SkeletonBox className="h-10 flex-1 rounded-xl" />
            <SkeletonBox className="h-10 w-24 rounded-xl" />
          </div>
        </div>
        <div className="lg:col-span-4">
          <SkeletonBox className="h-24 w-full rounded-xl" />
        </div>
      </div>
    </div>
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <SkeletonBox className="h-28 w-full rounded-2xl" />
      <SkeletonBox className="h-28 w-full rounded-2xl" />
      <SkeletonBox className="h-28 w-full rounded-2xl" />
    </div>
  </div>
);

export const TableListSkeleton: React.FC<{ rows?: number }> = ({ rows = 4 }) => (
  <div
    className="rounded-2xl bg-slate-900 border border-slate-800 p-5 space-y-3.5"
    aria-busy="true"
    aria-label="Carregando lista"
  >
    <div className="flex items-center justify-between pb-2 border-b border-slate-800">
      <SkeletonBox className="h-4 w-36 rounded-md" />
      <SkeletonBox className="h-4 w-24 rounded-md" />
    </div>
    {Array.from({ length: rows }).map((_, i) => (
      <div
        key={i}
        className="py-2.5 flex items-center justify-between gap-4 border-b border-slate-800/50 last:border-0"
      >
        <div className="space-y-2 flex-1">
          <SkeletonBox className="h-4 w-48 rounded-md" />
          <SkeletonBox className="h-3 w-72 max-w-full rounded-md" />
        </div>
        <SkeletonBox className="h-7 w-20 rounded-lg shrink-0" />
      </div>
    ))}
  </div>
);

export const TemplateGallerySkeleton: React.FC<{ count?: number }> = ({ count = 6 }) => (
  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="rounded-2xl bg-slate-900 border border-slate-800 overflow-hidden flex flex-col"
      >
        <SkeletonBox className="h-48 w-full rounded-none border-0" />
        <div className="p-5 space-y-3">
          <SkeletonBox className="h-5 w-44 rounded-md" />
          <SkeletonBox className="h-3.5 w-full rounded-md" />
          <SkeletonBox className="h-3.5 w-4/5 rounded-md" />
          <SkeletonBox className="h-10 w-full rounded-xl mt-3" />
        </div>
      </div>
    ))}
  </div>
);

export const BlockCatalogSkeleton: React.FC<{ count?: number }> = ({ count = 5 }) => (
  <div className="space-y-2" aria-busy="true">
    {Array.from({ length: count }).map((_, i) => (
      <div
        key={i}
        className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800/80 flex items-center gap-3"
      >
        <SkeletonBox className="w-9 h-9 rounded-lg shrink-0" />
        <div className="flex-1 space-y-1.5">
          <SkeletonBox className="h-3.5 w-28 rounded-md" />
          <SkeletonBox className="h-3 w-40 rounded-md" />
        </div>
      </div>
    ))}
  </div>
);

interface SearchInputWithSpinnerProps {
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  loading?: boolean;
  className?: string;
}

export const SearchInputWithSpinner: React.FC<SearchInputWithSpinnerProps> = ({
  value,
  onChange,
  placeholder = 'Buscar...',
  loading = false,
  className = '',
}) => {
  return (
    <div className={`relative flex items-center ${className}`}>
      <div className="absolute left-3.5 text-slate-400 pointer-events-none flex items-center">
        {loading ? (
          <Spinner size="xs" className="text-emerald-400" />
        ) : (
          <Search className="w-3.5 h-3.5" />
        )}
      </div>
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full pl-9 pr-8 py-2 rounded-xl bg-slate-950 border border-slate-800 text-xs text-white placeholder:text-slate-500 focus:outline-none focus:border-emerald-500"
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          title="Limpar busca"
          className="absolute right-2.5 p-1 text-slate-400 hover:text-white rounded-md"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
};

interface AnimatedToggleSwitchProps {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  size?: 'sm' | 'md';
  disabled?: boolean;
}

export const AnimatedToggleSwitch: React.FC<AnimatedToggleSwitchProps> = ({
  checked,
  onChange,
  label,
  size = 'sm',
  disabled = false,
}) => {
  const trackCls =
    size === 'sm' ? 'w-9 h-5 p-0.5' : 'w-11 h-6 p-0.5';
  const thumbCls =
    size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      disabled={disabled}
      onClick={() => onChange(!checked)}
      className="inline-flex items-center gap-2 cursor-pointer disabled:opacity-50 select-none"
    >
      <span
        className={`${trackCls} rounded-full transition-colors duration-200 flex items-center ${
          checked
            ? 'bg-emerald-600 justify-end'
            : 'bg-slate-800 border border-slate-700 justify-start'
        }`}
      >
        <motion.span
          layout
          transition={{ type: 'spring', stiffness: 520, damping: 32 }}
          className={`${thumbCls} rounded-full bg-white shadow-sm block`}
        />
      </span>
      {label && (
        <span className="text-xs font-medium text-slate-300">{label}</span>
      )}
    </button>
  );
};

interface ScreenTransitionProps {
  transitionKey: string;
  children: React.ReactNode;
  className?: string;
}

export const ScreenTransition: React.FC<ScreenTransitionProps> = ({
  transitionKey,
  children,
  className = '',
}) => {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={transitionKey}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -6 }}
        transition={{ duration: 0.2, ease: EASING_STANDARD }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

interface SectionTransitionProps {
  transitionKey: string;
  children: React.ReactNode;
  className?: string;
}

export const SectionTransition: React.FC<SectionTransitionProps> = ({
  transitionKey,
  children,
  className = '',
}) => {
  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={transitionKey}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: -4 }}
        transition={{ duration: 0.18, ease: EASING_STANDARD }}
        className={className}
      >
        {children}
      </motion.div>
    </AnimatePresence>
  );
};

interface ModalBackdropProps {
  isOpen: boolean;
  onClose?: () => void;
  children: React.ReactNode;
}

export const ModalTransition: React.FC<ModalBackdropProps> = ({
  isOpen,
  onClose,
  children,
}) => {
  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16, ease: EASING_STANDARD }}
          onClick={onClose}
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: EASING_STANDARD }}
            onClick={(e) => e.stopPropagation()}
            className="w-full flex items-center justify-center"
          >
            {children}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface InteractiveButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  loading?: boolean;
  loadingText?: string;
  spinnerSize?: 'xs' | 'sm' | 'md';
  autoSpinnerMs?: number;
  icon?: React.ReactNode;
}

/**
 * Standardized button with tactile press/hover transitions and automatic or controlled spinner feedback.
 */
export const InteractiveButton: React.FC<InteractiveButtonProps> = ({
  loading = false,
  loadingText,
  spinnerSize = 'xs',
  autoSpinnerMs = 220,
  icon,
  children,
  onClick,
  disabled,
  className = '',
  ...rest
}) => {
  const [internalBusy, setInternalBusy] = useState(false);
  const isBusy = loading || internalBusy;

  const handleClick = async (e: React.MouseEvent<HTMLButtonElement>) => {
    if (isBusy || disabled) return;
    if (!onClick) return;

    setInternalBusy(true);
    try {
      const result = onClick(e) as unknown;
      if (result && typeof (result as Promise<unknown>).then === 'function') {
        await (result as Promise<unknown>);
      } else if (autoSpinnerMs > 0) {
        await new Promise((r) => setTimeout(r, autoSpinnerMs));
      }
    } finally {
      setInternalBusy(false);
    }
  };

  return (
    <button
      {...rest}
      disabled={disabled || isBusy}
      onClick={handleClick}
      className={`transition-all duration-150 ease-[cubic-bezier(0.16,1,0.3,1)] active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed ${className}`}
    >
      {isBusy ? (
        <span className="inline-flex items-center justify-center gap-2">
          <Spinner size={spinnerSize} />
          <span>{loadingText ?? children}</span>
        </span>
      ) : (
        <>
          {icon}
          {children}
        </>
      )}
    </button>
  );
};

