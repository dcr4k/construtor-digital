import React from 'react';
import { CheckCircle2, AlertCircle } from 'lucide-react';
import { SlugAvailabilityResult } from '../services/firestoreService';
import { Spinner } from './ui/MotionPrimitives';

interface SlugStatusFeedbackProps {
  checking: boolean;
  result: SlugAvailabilityResult | null;
  unchanged?: boolean;
}

export const SlugStatusFeedback: React.FC<SlugStatusFeedbackProps> = ({
  checking,
  result,
  unchanged = false,
}) => {
  if (unchanged && !checking) {
    return (
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
        <span>Endereço atual da página</span>
      </div>
    );
  }

  if (checking) {
    return (
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-slate-400">
        <Spinner size="xs" className="text-indigo-400" />
        <span>Verificando disponibilidade...</span>
      </div>
    );
  }

  if (!result) return null;

  if (result.available) {
    return (
      <div className="mt-1.5 flex items-center gap-1.5 text-[11px] text-emerald-400 font-medium">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>{result.message}</span>
      </div>
    );
  }

  const isWarning = result.reason === 'empty' || result.reason === 'too_short';

  return (
    <div
      className={`mt-1.5 flex items-center gap-1.5 text-[11px] font-medium ${
        isWarning ? 'text-amber-400' : 'text-rose-400'
      }`}
    >
      <AlertCircle className="w-3.5 h-3.5 shrink-0" />
      <span>{result.message}</span>
    </div>
  );
};
