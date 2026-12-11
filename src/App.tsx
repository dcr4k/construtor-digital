/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { onAuthStateChanged, User as FirebaseUser } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  UserPublicProfile,
  UserPrivateProfile,
  PageDocument,
} from './types/builder';
import {
  ensureUserProfile,
  getUserPages,
  createNewPage,
  updateSubscriptionPlan,
} from './services/firestoreService';
import { verifyStripeSessionFromUrl } from './services/stripeService';
import { AuthScreen } from './components/AuthScreen';
import { LandingHomePage } from './components/LandingHomePage';
import { DashboardWorkspace } from './components/DashboardWorkspace';
import { TemplateAndOnboardingFlow } from './components/TemplateAndOnboardingFlow';
import { VisualEditor } from './components/VisualEditor';
import { PublicPageView } from './components/PublicPageView';
import {
  ScreenTransition,
  Spinner,
  BrandLogo,
  PageOverviewSkeleton,
} from './components/ui/MotionPrimitives';

type AppView =
  | { type: 'home' }
  | { type: 'auth'; initialMode: 'login' | 'register' }
  | { type: 'dashboard' }
  | { type: 'onboarding'; isFirstAccess: boolean }
  | { type: 'editor'; page: PageDocument }
  | { type: 'public'; slug: string };

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState<boolean>(false);

  const [publicProfile, setPublicProfile] = useState<UserPublicProfile | null>(null);
  const [privateProfile, setPrivateProfile] = useState<UserPrivateProfile | null>(null);
  const [pages, setPages] = useState<PageDocument[]>([]);
  const [loadingProfile, setLoadingProfile] = useState<boolean>(false);
  const [routeTransitioning, setRouteTransitioning] = useState<boolean>(false);
  const [stripeBanner, setStripeBanner] = useState<string | null>(null);

  const getInitialViewFromLocation = (): AppView => {
    const path = window.location.pathname;
    if (path.startsWith('/p/')) {
      const slug = decodeURIComponent(path.replace('/p/', '').split('/')[0] || '');
      if (slug) {
        return { type: 'public', slug };
      }
    }
    const params = new URLSearchParams(window.location.search);
    if (params.get('stripe_session_id') || params.get('stripe_canceled')) {
      return { type: 'auth', initialMode: 'register' };
    }
    return { type: 'home' };
  };

  const [view, setView] = useState<AppView>(getInitialViewFromLocation);

  // Verify returning Stripe Checkout Session automatically
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const sessionId = params.get('stripe_session_id');
    const fallbackPlan = params.get('stripe_plan');

    if (!sessionId) return;

    try {
      window.history.replaceState({}, '', window.location.pathname);
    } catch {
      // ignore
    }

    verifyStripeSessionFromUrl(sessionId).then(async (result) => {
      if (result.paid && result.plan) {
        try {
          window.localStorage.setItem('digit4l_selected_plan', result.plan);
          window.localStorage.setItem('digit4l_plan_explicitly_chosen', 'true');
          window.sessionStorage.setItem('digit4l_verified_stripe_plan', result.plan);
        } catch {
          // ignore
        }
        setStripeBanner(
          `Pagamento confirmado na Stripe (${result.amountBrl || ''})! Plano ${
            result.plan === 'premium' ? 'Agência & Escala' : 'Profissional'
          } liberado.`
        );
        if (auth.currentUser) {
          try {
            const updated = await updateSubscriptionPlan(auth.currentUser.uid, result.plan);
            window.sessionStorage.removeItem('digit4l_verified_stripe_plan');
            setPublicProfile((prev) =>
              prev ? { ...prev, plan: updated.plan, maxPages: updated.maxPages } : prev
            );
          } catch {
            // handled on next profile load
          }
        }
      } else if (fallbackPlan === 'pro' || fallbackPlan === 'premium') {
        try {
          window.localStorage.setItem('digit4l_selected_plan', fallbackPlan);
          window.localStorage.setItem('digit4l_plan_explicitly_chosen', 'true');
        } catch {
          // ignore
        }
      }
    });
  }, []);

  useEffect(() => {
    const onPopState = () => {
      setView(getInitialViewFromLocation());
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const loadUserWorkspace = useCallback(async (user: FirebaseUser) => {
    setLoadingProfile(true);
    try {
      let { publicProfile: pub, privateProfile: priv } = await ensureUserProfile(
        user.uid,
        user.displayName || '',
        user.email || '',
        user.photoURL || ''
      );

      // Apply any verified Stripe payment that completed while Auth was hydrating
      try {
        const pendingVerifiedPlan = window.sessionStorage.getItem(
          'digit4l_verified_stripe_plan'
        );
        if (pendingVerifiedPlan === 'pro' || pendingVerifiedPlan === 'premium') {
          const updatedPlan = await updateSubscriptionPlan(user.uid, pendingVerifiedPlan);
          pub = { ...pub, ...updatedPlan };
          window.sessionStorage.removeItem('digit4l_verified_stripe_plan');
        }
      } catch {
        // ignore
      }

      const userPages = await getUserPages(user.uid);
      setPublicProfile(pub);
      setPrivateProfile(priv);
      setPages(userPages);

      setView((currentView) => {
        if (currentView.type === 'public' || currentView.type === 'home') {
          return currentView;
        }
        if (currentView.type === 'auth') {
          if (userPages.length === 0 && !pub.onboardingCompleted) {
            return { type: 'onboarding', isFirstAccess: true };
          }
          return { type: 'dashboard' };
        }
        if (userPages.length === 0 && !pub.onboardingCompleted) {
          return { type: 'onboarding', isFirstAccess: true };
        }
        return currentView;
      });
    } catch (err) {
      console.error('Failed to load user workspace:', err);
    } finally {
      setLoadingProfile(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (user) {
        loadUserWorkspace(user);
      } else {
        setPublicProfile(null);
        setPrivateProfile(null);
        setPages([]);
      }
    });
    return () => unsubscribe();
  }, [loadUserWorkspace]);

  const triggerSmoothViewChange = (nextView: AppView, urlPath?: string) => {
    setRouteTransitioning(true);
    try {
      if (urlPath) {
        window.history.pushState({}, '', urlPath);
      }
    } catch {
      // ignore in sandboxed iframes if pushState is restricted
    }
    window.setTimeout(() => {
      setView(nextView);
      setRouteTransitioning(false);
    }, 180);
  };

  const navigateToPublicSlug = (slug: string) => {
    triggerSmoothViewChange({ type: 'public', slug }, `/p/${slug}`);
  };

  const navigateToAdminView = (nextView: AppView) => {
    const resetPath = window.location.pathname.startsWith('/p/') ? '/' : undefined;
    triggerSmoothViewChange(nextView, resetPath);
  };

  // Global micro-overlay spinner during screen transition + Stripe confirmation banner
  const renderTransitionOverlay = () => (
    <>
      {routeTransitioning && (
        <div className="fixed top-4 right-4 z-50 px-3.5 py-2 rounded-xl bg-slate-900/95 border border-slate-800 text-slate-200 shadow-lg flex items-center gap-2 pointer-events-none">
          <Spinner size="xs" className="text-emerald-400" />
          <span className="text-xs font-medium">Carregando tela...</span>
        </div>
      )}
      {stripeBanner && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 px-4 py-3 rounded-2xl bg-emerald-950/95 border border-emerald-400/60 text-emerald-100 shadow-[0_12px_35px_rgba(16,185,129,0.35)] flex items-center gap-3 max-w-lg w-[92%]">
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping shrink-0" />
          <span className="text-xs font-bold flex-1">{stripeBanner}</span>
          <button
            type="button"
            onClick={() => setStripeBanner(null)}
            className="text-xs text-emerald-300 hover:text-white font-semibold px-2 py-0.5 rounded bg-emerald-900/60 cursor-pointer"
          >
            OK
          </button>
        </div>
      )}
    </>
  );

  // 1. Direct Public Page Access (/p/:slug)
  if (view.type === 'public') {
    const ownedMatch = pages.find((p) => p.slug === view.slug) || null;
    return (
      <>
        {renderTransitionOverlay()}
        <ScreenTransition transitionKey={`public_${view.slug}`}>
          <PublicPageView
            slug={view.slug}
            ownerPreviewPage={ownedMatch}
            isOwnerAuthenticated={Boolean(firebaseUser && ownedMatch)}
            onBackToAdmin={
              firebaseUser
                ? () => navigateToAdminView({ type: 'dashboard' })
                : () => navigateToAdminView({ type: 'home' })
            }
            onEditPage={
              firebaseUser && ownedMatch
                ? (p) => navigateToAdminView({ type: 'editor', page: p })
                : undefined
            }
          />
        </ScreenTransition>
      </>
    );
  }

  // 2. New Landing Home Page (adapted from sketch + tilted smartphone mockup)
  if (view.type === 'home') {
    return (
      <>
        {renderTransitionOverlay()}
        <ScreenTransition transitionKey="landing_home_page">
          <LandingHomePage
            isAuthenticated={Boolean(firebaseUser)}
            userDisplayName={publicProfile?.displayName || firebaseUser?.displayName || ''}
            onStartNow={() => {
              if (firebaseUser) {
                navigateToAdminView({ type: 'onboarding', isFirstAccess: false });
              } else {
                navigateToAdminView({ type: 'auth', initialMode: 'register' });
              }
            }}
            onGoToDashboard={() => navigateToAdminView({ type: 'dashboard' })}
            onGoToAuth={(mode = 'login') =>
              navigateToAdminView({ type: 'auth', initialMode: mode })
            }
          />
        </ScreenTransition>
      </>
    );
  }

  // 3. Wait for Firebase Auth initialization with Brand Logo + Skeleton Screen
  if (!authReady || (firebaseUser && loadingProfile && !publicProfile)) {
    return (
      <div className="min-h-screen bg-slate-950 text-slate-200 flex flex-col p-6 sm:p-10">
        <div className="max-w-5xl w-full mx-auto space-y-8 my-auto">
          <div className="flex items-center justify-between border-b border-slate-900 pb-5">
            <BrandLogo size="md" subtitle="Sincronizando ambiente seguro..." />
            <div className="flex items-center gap-2 text-xs text-emerald-400 font-medium">
              <Spinner size="sm" />
              <span>Carregando workspace...</span>
            </div>
          </div>
          <PageOverviewSkeleton />
        </div>
      </div>
    );
  }

  // 4. Unauthenticated or explicit Auth View -> Render AuthScreen
  if (!firebaseUser || !publicProfile || !privateProfile) {
    return (
      <>
        {renderTransitionOverlay()}
        <ScreenTransition transitionKey="auth_screen">
          <AuthScreen
            initialMode={view.type === 'auth' ? view.initialMode : 'login'}
            onBackToHome={() => navigateToAdminView({ type: 'home' })}
          />
        </ScreenTransition>
      </>
    );
  }

  // 5. Template Gallery & Smart Fill Onboarding
  if (view.type === 'onboarding') {
    return (
      <>
        {renderTransitionOverlay()}
        <ScreenTransition transitionKey="onboarding_flow">
          <TemplateAndOnboardingFlow
            uid={firebaseUser.uid}
            userDisplayName={publicProfile.displayName}
            userEmail={privateProfile.email}
            currentPlan={publicProfile.plan}
            onSelectPlan={async (plan) => {
              const updated = await updateSubscriptionPlan(firebaseUser.uid, plan);
              setPublicProfile((prev) =>
                prev ? { ...prev, plan: updated.plan, maxPages: updated.maxPages } : prev
              );
            }}
            isFirstAccess={view.isFirstAccess}
            onCancel={() =>
              navigateToAdminView(
                pages.length > 0 ? { type: 'dashboard' } : { type: 'home' }
              )
            }
            onCompleteCreatePage={async (pageData, openInEditor) => {
              const created = await createNewPage(firebaseUser.uid, pageData);
              await loadUserWorkspace(firebaseUser);
              if (openInEditor) {
                navigateToAdminView({ type: 'editor', page: created });
              } else {
                navigateToAdminView({ type: 'dashboard' });
              }
            }}
          />
        </ScreenTransition>
      </>
    );
  }

  // 6. Complete Visual Editor
  if (view.type === 'editor') {
    return (
      <>
        {renderTransitionOverlay()}
        <ScreenTransition transitionKey={`editor_${view.page.id}`}>
          <VisualEditor
            uid={firebaseUser.uid}
            initialPage={view.page}
            userPlan={publicProfile.plan}
            onOpenPlans={() => navigateToAdminView({ type: 'dashboard' })}
            onBackToDashboard={async () => {
              await loadUserWorkspace(firebaseUser);
              navigateToAdminView({ type: 'dashboard' });
            }}
            onOpenPublicView={(slug) => navigateToPublicSlug(slug)}
          />
        </ScreenTransition>
      </>
    );
  }

  // 7. Default: Principal SaaS Dashboard
  return (
    <>
      {renderTransitionOverlay()}
      <ScreenTransition transitionKey="dashboard_workspace">
        <DashboardWorkspace
          firebaseUser={firebaseUser}
          publicProfile={publicProfile}
          privateProfile={privateProfile}
          pages={pages}
          onStartCreateNewPage={() =>
            navigateToAdminView({ type: 'onboarding', isFirstAccess: false })
          }
          onOpenEditor={(page) => navigateToAdminView({ type: 'editor', page })}
          onOpenPublicView={(slug) => navigateToPublicSlug(slug)}
          onRefreshState={() => loadUserWorkspace(firebaseUser)}
        />
      </ScreenTransition>
    </>
  );
}
