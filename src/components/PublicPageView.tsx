import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Share2,
  Lock,
  AlertTriangle,
  Copy,
  Check,
  Edit3,
} from 'lucide-react';
import { PageDocument } from '../types/builder';
import {
  getPublishedPageBySlug,
  recordPublicAnalyticsEvent,
} from '../services/firestoreService';
import { PageRenderer } from './PageRenderer';
import {
  Spinner,
  InteractiveButton,
  SectionTransition,
} from './ui/MotionPrimitives';

interface PublicPageViewProps {
  slug: string;
  ownerPreviewPage?: PageDocument | null;
  isOwnerAuthenticated?: boolean;
  onBackToAdmin?: () => void;
  onEditPage?: (page: PageDocument) => void;
}

export const PublicPageView: React.FC<PublicPageViewProps> = ({
  slug,
  ownerPreviewPage = null,
  isOwnerAuthenticated = false,
  onBackToAdmin,
  onEditPage,
}) => {
  const [page, setPage] = useState<PageDocument | null>(ownerPreviewPage);
  const [loading, setLoading] = useState<boolean>(!ownerPreviewPage);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (ownerPreviewPage && ownerPreviewPage.slug === slug) {
      setPage(ownerPreviewPage);
      setLoading(false);
      return;
    }

    let active = true;
    setLoading(true);
    getPublishedPageBySlug(slug)
      .then((found) => {
        if (!active) return;
        setPage(found);
        if (found) {
          recordPublicAnalyticsEvent(found, 'view', `/p/${slug}`);
        }
      })
      .catch(() => {
        if (active) setPage(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug, ownerPreviewPage]);

  // Apply dynamic SEO metadata to document head
  useEffect(() => {
    if (!page) return;
    const prevTitle = document.title;
    document.title = page.seo?.metaTitle || `${page.title} — Digit4l Builder`;

    const setMetaTag = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el && content) {
        el.setAttribute('content', content);
      }
    };

    setMetaTag('meta[name="description"]', page.seo?.metaDescription || '');
    setMetaTag('meta[property="og:title"]', page.seo?.metaTitle || page.title);
    setMetaTag('meta[property="og:description"]', page.seo?.metaDescription || '');

    return () => {
      document.title = prevTitle;
    };
  }, [page]);

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-2.5">
          <Spinner size="lg" className="text-indigo-400 mx-auto" />
          <p className="text-xs text-slate-400">Carregando página...</p>
        </div>
      </div>
    );
  }

  if (!page) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-4">
          <Lock className="w-10 h-10 text-slate-500 mx-auto" />
          <h1 className="text-xl font-bold text-white">
            Página não encontrada ou não publicada
          </h1>
          <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
            O endereço <code>/p/{slug}</code> ainda está em modo rascunho privado, foi suspenso ou não existe.
          </p>
          {onBackToAdmin && (
            <InteractiveButton
              type="button"
              onClick={onBackToAdmin}
              className="px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white inline-flex items-center gap-2"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Voltar ao Painel</span>
            </InteractiveButton>
          )}
        </div>
      </div>
    );
  }

  if (page.status === 'suspended' && !isOwnerAuthenticated) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full p-8 rounded-2xl bg-slate-900 border border-slate-800 text-center space-y-4">
          <AlertTriangle className="w-10 h-10 text-amber-400 mx-auto" />
          <h1 className="text-xl font-bold text-white">Página Temporariamente Indisponível</h1>
          <p className="text-xs text-slate-400">
            Esta página encontra-se temporariamente suspensa pelo proprietário.
          </p>
        </div>
      </div>
    );
  }

  const shareUrl = `${window.location.origin}/p/${page.slug}`;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Admin Floating Bar when owner previews their own page */}
      {isOwnerAuthenticated && onBackToAdmin && (
        <div className="sticky top-0 z-40 px-4 sm:px-6 py-2.5 bg-slate-950/95 border-b border-slate-800 text-slate-200 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 text-xs">
            <InteractiveButton
              type="button"
              spinnerSize="xs"
              onClick={onBackToAdmin}
              className="px-3 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-white font-semibold flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Painel</span>
            </InteractiveButton>
            <span className="text-slate-400 hidden sm:inline">
              Visualizando como visitante · Status:{' '}
              <strong className="text-white">
                {page.status === 'published'
                  ? 'Publicada'
                  : page.status === 'suspended'
                  ? 'Suspensa'
                  : 'Rascunho (Apenas você vê)'}
              </strong>
            </span>
          </div>

          <div className="flex items-center gap-2">
            {onEditPage && (
              <InteractiveButton
                type="button"
                spinnerSize="xs"
                onClick={() => onEditPage(page)}
                className="px-3 py-1 rounded-lg bg-indigo-600 hover:bg-indigo-500 text-xs font-semibold text-white flex items-center gap-1.5"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Editar</span>
              </InteractiveButton>
            )}
            <InteractiveButton
              type="button"
              spinnerSize="xs"
              onClick={() => {
                navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }}
              className="px-3 py-1 rounded-lg border border-slate-700 hover:bg-slate-800 text-xs font-medium text-slate-200 flex items-center gap-1.5"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Link Copiado' : 'Compartilhar'}</span>
            </InteractiveButton>
          </div>
        </div>
      )}

      {/* Visitor Floating Share Button */}
      {!isOwnerAuthenticated && (
        <div className="fixed top-4 right-4 z-30">
          <InteractiveButton
            type="button"
            spinnerSize="xs"
            onClick={() => {
              if (navigator.share) {
                navigator.share({ title: page.title, url: shareUrl }).catch(() => {});
              } else {
                navigator.clipboard.writeText(shareUrl);
                setCopied(true);
                setTimeout(() => setCopied(false), 2000);
              }
            }}
            className="p-2.5 rounded-full bg-black/60 backdrop-blur-md border border-white/15 text-white hover:bg-black/80 transition-colors"
            title="Compartilhar página"
          >
            {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Share2 className="w-4 h-4" />}
          </InteractiveButton>
        </div>
      )}

      <SectionTransition transitionKey={page.id} className="flex-1">
        <PageRenderer page={page} isEditor={false} />
      </SectionTransition>
    </div>
  );
};

