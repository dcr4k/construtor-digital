import { useState, useEffect } from 'react';
import {
  checkSlugAvailability,
  formatSlugInput,
  SlugAvailabilityResult,
} from '../services/firestoreService';

export function useSlugAvailability(
  rawSlug: string,
  ownerUid?: string,
  excludePageId?: string,
  enabled = true
) {
  const [checking, setChecking] = useState(false);
  const [result, setResult] = useState<SlugAvailabilityResult | null>(null);

  useEffect(() => {
    if (!enabled) {
      setChecking(false);
      setResult(null);
      return;
    }

    const trimmed = formatSlugInput(rawSlug).replace(/^-+|-+$/g, '').slice(0, 75);

    if (!trimmed) {
      setChecking(false);
      setResult({
        available: false,
        normalizedSlug: '',
        reason: 'empty',
        message: 'Digite o link público desejado (mínimo 2 caracteres).',
      });
      return;
    }

    if (trimmed.length < 2) {
      setChecking(false);
      setResult({
        available: false,
        normalizedSlug: trimmed,
        reason: 'too_short',
        message: 'Digite pelo menos 2 caracteres (letras, números ou hífen).',
      });
      return;
    }

    let cancelled = false;
    setChecking(true);

    const timer = window.setTimeout(async () => {
      const check = await checkSlugAvailability(trimmed, ownerUid, excludePageId);
      if (!cancelled) {
        setResult(check);
        setChecking(false);
      }
    }, 350);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [rawSlug, ownerUid, excludePageId, enabled]);

  return { checking, result };
}
