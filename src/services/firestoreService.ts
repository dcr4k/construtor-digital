import {
  doc,
  getDoc,
  setDoc,
  updateDoc,
  deleteDoc,
  collection,
  query,
  where,
  getDocs,
  writeBatch,
  serverTimestamp,
  increment,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import {
  UserPublicProfile,
  UserPrivateProfile,
  PageDocument,
  LeadSubmission,
  AnalyticsEvent,
  SubscriptionPlan,
  PLAN_CATALOG,
} from '../types/builder';

// Sanitize strings to adhere strictly to firebase-blueprint.json maxLengths
function clampStr(val: string | undefined | null, max: number, fallback = ''): string {
  const str = (val ?? fallback).trim();
  return str.slice(0, max);
}

/**
 * Live input formatter for slug fields while the user is typing or deleting.
 * Never strips trailing hyphens mid-typing and never generates random fallback strings.
 */
export function formatSlugInput(raw: string): string {
  return raw
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-]+/g, '-')
    .replace(/-{2,}/g, '-')
    .replace(/^-+/, '')
    .slice(0, 75);
}

/**
 * Final slug normalizer used only at persistence time (save / submit).
 */
export function sanitizeSlug(raw: string): string {
  const cleaned = formatSlugInput(raw).replace(/^-+|-+$/g, '').slice(0, 75);
  return cleaned.length >= 2 ? cleaned : `pagina-${Math.random().toString(36).slice(2, 7)}`;
}

export function isValidSlugFormat(raw: string): boolean {
  const trimmed = raw.replace(/^-+|-+$/g, '');
  return trimmed.length >= 2 && trimmed.length <= 80 && /^[a-z0-9-]+$/.test(trimmed);
}

const RESERVED_SLUGS = new Set([
  'admin',
  'api',
  'auth',
  'login',
  'register',
  'cadastro',
  'entrar',
  'dashboard',
  'onboarding',
  'editor',
  'p',
  'stripe',
  'checkout',
  'webhooks',
  'configuracoes',
]);

export interface SlugAvailabilityResult {
  available: boolean;
  normalizedSlug: string;
  reason?: 'empty' | 'too_short' | 'reserved' | 'taken_public' | 'taken_own' | 'error';
  message: string;
}

export async function checkSlugAvailability(
  rawSlug: string,
  ownerUid?: string,
  excludePageId?: string
): Promise<SlugAvailabilityResult> {
  const normalized = formatSlugInput(rawSlug).replace(/^-+|-+$/g, '').slice(0, 75);

  if (!normalized) {
    return {
      available: false,
      normalizedSlug: '',
      reason: 'empty',
      message: 'Digite o link público desejado (mínimo 2 caracteres).',
    };
  }

  if (normalized.length < 2) {
    return {
      available: false,
      normalizedSlug: normalized,
      reason: 'too_short',
      message: 'O link deve ter pelo menos 2 caracteres (letras, números ou hífen).',
    };
  }

  if (RESERVED_SLUGS.has(normalized)) {
    return {
      available: false,
      normalizedSlug: normalized,
      reason: 'reserved',
      message: `O endereço /p/${normalized} é reservado pelo sistema. Escolha outro.`,
    };
  }

  try {
    // 1. Check all published pages globally (allowed by firestore.rules)
    const publishedQ = query(
      collection(db, 'pages'),
      where('slug', '==', normalized),
      where('status', '==', 'published')
    );
    const publishedSnap = await getDocs(publishedQ);
    const publicConflict = publishedSnap.docs.some((d) => d.id !== excludePageId);
    if (publicConflict) {
      return {
        available: false,
        normalizedSlug: normalized,
        reason: 'taken_public',
        message: `O link /p/${normalized} já está em uso por outra página publicada.`,
      };
    }

    // 2. Check all pages belonging to this user (including drafts)
    if (ownerUid) {
      const ownQ = query(
        collection(db, 'pages'),
        where('ownerId', '==', ownerUid),
        where('slug', '==', normalized)
      );
      const ownSnap = await getDocs(ownQ);
      const ownConflict = ownSnap.docs.some((d) => d.id !== excludePageId);
      if (ownConflict) {
        return {
          available: false,
          normalizedSlug: normalized,
          reason: 'taken_own',
          message: `Você já possui outra página usando /p/${normalized}.`,
        };
      }
    }

    return {
      available: true,
      normalizedSlug: normalized,
      message: `Link disponível: /p/${normalized}`,
    };
  } catch (error) {
    return {
      available: false,
      normalizedSlug: normalized,
      reason: 'error',
      message:
        error instanceof Error
          ? `Não foi possível verificar disponibilidade: ${error.message}`
          : 'Não foi possível verificar disponibilidade no momento.',
    };
  }
}

// ==========================================
// USER PROFILE & ACCOUNT SERVICES
// ==========================================

export async function ensureUserProfile(
  uid: string,
  displayName: string,
  email: string,
  photoURL: string
): Promise<{ publicProfile: UserPublicProfile; privateProfile: UserPrivateProfile }> {
  const userRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');

  const getChosenPlanFromStorage = (): SubscriptionPlan | null => {
    try {
      const explicit = window.localStorage.getItem('digit4l_plan_explicitly_chosen');
      const storedPlan = window.localStorage.getItem('digit4l_selected_plan') as SubscriptionPlan | null;
      if (explicit === 'true' && storedPlan && (storedPlan === 'free' || storedPlan === 'pro' || storedPlan === 'premium')) {
        window.localStorage.removeItem('digit4l_plan_explicitly_chosen');
        return storedPlan;
      }
    } catch {
      // ignore storage errors
    }
    return null;
  };

  try {
    const chosenPlan = getChosenPlanFromStorage();
    const snap = await getDoc(userRef);
    if (snap.exists()) {
      let pubData = snap.data() as UserPublicProfile;
      if (chosenPlan && chosenPlan !== pubData.plan) {
        const nextMax = PLAN_CATALOG[chosenPlan].maxPages;
        await updateDoc(userRef, {
          plan: chosenPlan,
          maxPages: nextMax,
          updatedAt: serverTimestamp(),
        });
        pubData = { ...pubData, plan: chosenPlan, maxPages: nextMax };
      }

      let privData: UserPrivateProfile = {
        uid,
        email: clampStr(email, 254),
        phone: '',
        companyName: '',
        notificationsEnabled: true,
      };
      try {
        const privSnap = await getDoc(privRef);
        if (privSnap.exists()) {
          privData = privSnap.data() as UserPrivateProfile;
        }
      } catch {
        // Fallback if private info not yet initialized
      }
      return { publicProfile: pubData, privateProfile: privData };
    }

    // Create both user public and private documents atomically in a batch
    const batch = writeBatch(db);
    const safeName = clampStr(displayName || email.split('@')[0] || 'Usuário Digit4l', 100, 'Usuário');
    const safePhoto = clampStr(photoURL, 2000, '');
    const initialPlan: SubscriptionPlan = chosenPlan || 'free';
    const initialMaxPages = PLAN_CATALOG[initialPlan].maxPages;

    const newPublic: UserPublicProfile = {
      uid,
      displayName: safeName,
      photoURL: safePhoto,
      plan: initialPlan,
      maxPages: initialMaxPages,
      pagesCount: 0,
      onboardingCompleted: false,
    };

    const newPrivate: UserPrivateProfile = {
      uid,
      email: clampStr(email, 254, 'usuario@exemplo.com'),
      phone: '',
      companyName: safeName,
      notificationsEnabled: true,
    };

    batch.set(userRef, {
      ...newPublic,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(privRef, {
      ...newPrivate,
      updatedAt: serverTimestamp(),
    });

    await batch.commit();
    return { publicProfile: newPublic, privateProfile: newPrivate };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${uid}`);
  }
}

export async function updateUserProfileData(
  uid: string,
  updates: {
    displayName?: string;
    photoURL?: string;
    phone?: string;
    companyName?: string;
    notificationsEnabled?: boolean;
    onboardingCompleted?: boolean;
  },
  currentPublic: UserPublicProfile,
  currentPrivate: UserPrivateProfile
): Promise<{ publicProfile: UserPublicProfile; privateProfile: UserPrivateProfile }> {
  const userRef = doc(db, 'users', uid);
  const privRef = doc(db, 'users', uid, 'private', 'info');

  const nextPublic: UserPublicProfile = {
    ...currentPublic,
    displayName: clampStr(updates.displayName ?? currentPublic.displayName, 100, 'Usuário'),
    photoURL: clampStr(updates.photoURL ?? currentPublic.photoURL, 2000, ''),
    onboardingCompleted: updates.onboardingCompleted ?? currentPublic.onboardingCompleted,
  };

  const nextPrivate: UserPrivateProfile = {
    ...currentPrivate,
    phone: clampStr(updates.phone ?? currentPrivate.phone, 40, ''),
    companyName: clampStr(updates.companyName ?? currentPrivate.companyName, 120, ''),
    notificationsEnabled: updates.notificationsEnabled ?? currentPrivate.notificationsEnabled,
  };

  try {
    await updateDoc(userRef, {
      displayName: nextPublic.displayName,
      photoURL: nextPublic.photoURL,
      onboardingCompleted: nextPublic.onboardingCompleted,
      updatedAt: serverTimestamp(),
    });

    await updateDoc(privRef, {
      phone: nextPrivate.phone,
      companyName: nextPrivate.companyName,
      notificationsEnabled: nextPrivate.notificationsEnabled,
      updatedAt: serverTimestamp(),
    });

    return { publicProfile: nextPublic, privateProfile: nextPrivate };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function updateSubscriptionPlan(
  uid: string,
  newPlan: SubscriptionPlan
): Promise<{ plan: SubscriptionPlan; maxPages: number }> {
  const userRef = doc(db, 'users', uid);
  const maxPages = PLAN_CATALOG[newPlan].maxPages;
  try {
    await updateDoc(userRef, {
      plan: newPlan,
      maxPages,
      updatedAt: serverTimestamp(),
    });
    return { plan: newPlan, maxPages };
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function deleteUserAccountData(uid: string): Promise<void> {
  try {
    // 1. Find all pages owned by user
    const pagesQ = query(collection(db, 'pages'), where('ownerId', '==', uid));
    const pagesSnap = await getDocs(pagesQ);

    for (const pageDoc of pagesSnap.docs) {
      await deletePageWithSubcollections(pageDoc.id);
    }

    // 2. Delete private info and user profile
    const privRef = doc(db, 'users', uid, 'private', 'info');
    try {
      await deleteDoc(privRef);
    } catch {
      // Ignore if already absent
    }
    await deleteDoc(doc(db, 'users', uid));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}`);
  }
}

// ==========================================
// PAGE SERVICES & PLAN LIMIT ENFORCEMENT
// ==========================================

export async function getUserPages(uid: string): Promise<PageDocument[]> {
  try {
    const q = query(collection(db, 'pages'), where('ownerId', '==', uid));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as PageDocument);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'pages');
  }
}

export async function getPublishedPageBySlug(slug: string): Promise<PageDocument | null> {
  try {
    const clean = sanitizeSlug(slug);
    const q = query(
      collection(db, 'pages'),
      where('slug', '==', clean),
      where('status', '==', 'published')
    );
    const snap = await getDocs(q);
    if (snap.empty) return null;
    return snap.docs[0].data() as PageDocument;
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `pages?slug=${slug}`);
  }
}

export async function getPageById(pageId: string): Promise<PageDocument | null> {
  try {
    const snap = await getDoc(doc(db, 'pages', pageId));
    if (!snap.exists()) return null;
    return snap.data() as PageDocument;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `pages/${pageId}`);
  }
}

export async function createNewPage(
  uid: string,
  page: Omit<PageDocument, 'createdAt' | 'updatedAt'>
): Promise<PageDocument> {
  const userRef = doc(db, 'users', uid);
  try {
    const userSnap = await getDoc(userRef);
    if (!userSnap.exists()) {
      throw new Error('Perfil de usuário não encontrado.');
    }
    const userData = userSnap.data() as UserPublicProfile;

    // Double-check actual pages owned to enforce strict plan limit
    const existingPages = await getUserPages(uid);
    if (existingPages.length >= userData.maxPages) {
      throw new Error(
        `Limite do plano atingido (${userData.maxPages} página${userData.maxPages > 1 ? 's' : ''}). Faça upgrade do seu plano para criar páginas adicionais.`
      );
    }

    // Self-heal pagesCount on user document before creating page if out of sync
    if (userData.pagesCount !== existingPages.length) {
      await updateDoc(userRef, {
        pagesCount: existingPages.length,
        updatedAt: serverTimestamp(),
      });
    }

    const targetSlug = sanitizeSlug(page.slug || page.title);
    const slugCheck = await checkSlugAvailability(targetSlug, uid);
    if (!slugCheck.available) {
      throw new Error(slugCheck.message);
    }

    const safePage: Omit<PageDocument, 'createdAt' | 'updatedAt'> = {
      id: clampStr(page.id, 128),
      ownerId: uid,
      title: clampStr(page.title, 120, 'Minha Página'),
      slug: slugCheck.normalizedSlug,
      templateId: clampStr(page.templateId, 64, 'custom'),
      status: page.status,
      blocks: (page.blocks || []).slice(0, 50),
      theme: page.theme,
      seo: {
        metaTitle: clampStr(page.seo.metaTitle || page.title, 120, 'Minha Página'),
        metaDescription: clampStr(page.seo.metaDescription, 300, ''),
        ogImageUrl: clampStr(page.seo.ogImageUrl, 150000, ''),
        faviconUrl: clampStr(page.seo.faviconUrl || '', 150000, ''),
        noIndex: Boolean(page.seo.noIndex),
      },
      viewsCount: 0,
      clicksCount: 0,
      whatsappClicksCount: 0,
      publishedAt: clampStr(page.publishedAt || '', 64, ''),
    };

    const pageRef = doc(db, 'pages', safePage.id);
    await setDoc(pageRef, {
      ...safePage,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    // Update user's pagesCount and onboardingCompleted
    await updateDoc(userRef, {
      pagesCount: existingPages.length + 1,
      onboardingCompleted: true,
      updatedAt: serverTimestamp(),
    });

    return safePage;
  } catch (error) {
    if (
      error instanceof Error &&
      (error.message.includes('Limite do plano') ||
        error.message.includes('já está em uso') ||
        error.message.includes('já possui') ||
        error.message.includes('reservado'))
    ) {
      throw error;
    }
    handleFirestoreError(error, OperationType.CREATE, `pages/${page.id}`);
  }
}

export async function savePageChanges(page: PageDocument): Promise<void> {
  const pageRef = doc(db, 'pages', page.id);
  try {
    await updateDoc(pageRef, {
      title: clampStr(page.title, 120, 'Minha Página'),
      slug: sanitizeSlug(page.slug || page.title),
      templateId: clampStr(page.templateId, 64, 'custom'),
      status: page.status,
      blocks: (page.blocks || []).slice(0, 50),
      theme: page.theme,
      seo: {
        metaTitle: clampStr(page.seo.metaTitle || page.title, 120, 'Minha Página'),
        metaDescription: clampStr(page.seo.metaDescription, 300, ''),
        ogImageUrl: clampStr(page.seo.ogImageUrl, 150000, ''),
        faviconUrl: clampStr(page.seo.faviconUrl || '', 150000, ''),
        noIndex: Boolean(page.seo.noIndex),
      },
      publishedAt: clampStr(page.publishedAt || '', 64, ''),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pages/${page.id}`);
  }
}

export async function updatePageSlug(
  pageId: string,
  ownerUid: string,
  rawSlug: string
): Promise<string> {
  const check = await checkSlugAvailability(rawSlug, ownerUid, pageId);
  if (!check.available) {
    throw new Error(check.message);
  }
  const pageRef = doc(db, 'pages', pageId);
  try {
    await updateDoc(pageRef, {
      slug: check.normalizedSlug,
      updatedAt: serverTimestamp(),
    });
    return check.normalizedSlug;
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `pages/${pageId}`);
  }
}

export async function deletePageWithSubcollections(pageId: string, ownerUid?: string): Promise<void> {
  const targetUid = ownerUid || auth.currentUser?.uid;
  try {
    if (targetUid) {
      try {
        const leadsQ = query(
          collection(db, 'pages', pageId, 'leads'),
          where('ownerId', '==', targetUid)
        );
        const leadsSnap = await getDocs(leadsQ);
        for (const l of leadsSnap.docs) {
          await deleteDoc(doc(db, 'pages', pageId, 'leads', l.id));
        }
      } catch {
        // Ignore if leads subcollection is empty or already removed
      }

      try {
        const analyticsQ = query(
          collection(db, 'pages', pageId, 'analytics'),
          where('ownerId', '==', targetUid)
        );
        const analyticsSnap = await getDocs(analyticsQ);
        for (const a of analyticsSnap.docs) {
          await deleteDoc(doc(db, 'pages', pageId, 'analytics', a.id));
        }
      } catch {
        // Ignore if analytics subcollection is empty or already removed
      }
    }

    await deleteDoc(doc(db, 'pages', pageId));

    if (targetUid) {
      const remaining = await getUserPages(targetUid);
      await updateDoc(doc(db, 'users', targetUid), {
        pagesCount: remaining.length,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pages/${pageId}`);
  }
}

// ==========================================
// LEADS & ANALYTICS SERVICES
// ==========================================

export async function submitPublicLead(
  page: PageDocument,
  leadInput: {
    name: string;
    email: string;
    phone: string;
    message: string;
    consentAccepted: boolean;
    sourceBlockId: string;
  }
): Promise<void> {
  const leadId = `lead_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const leadRef = doc(db, 'pages', page.id, 'leads', leadId);
  try {
    const payload: Omit<LeadSubmission, 'createdAt'> = {
      id: leadId,
      pageId: page.id,
      ownerId: page.ownerId,
      name: clampStr(leadInput.name, 120, 'Visitante'),
      email: clampStr(leadInput.email, 254, ''),
      phone: clampStr(leadInput.phone, 40, ''),
      message: clampStr(leadInput.message, 2000, ''),
      consentAccepted: Boolean(leadInput.consentAccepted),
      sourceBlockId: clampStr(leadInput.sourceBlockId, 128, 'contact'),
    };
    await setDoc(leadRef, {
      ...payload,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `pages/${page.id}/leads/${leadId}`);
  }
}

export async function getPageLeads(pageId: string, ownerId: string): Promise<LeadSubmission[]> {
  try {
    const q = query(
      collection(db, 'pages', pageId, 'leads'),
      where('ownerId', '==', ownerId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as LeadSubmission);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `pages/${pageId}/leads`);
  }
}

export async function deleteLead(pageId: string, leadId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'pages', pageId, 'leads', leadId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `pages/${pageId}/leads/${leadId}`);
  }
}

export async function recordPublicAnalyticsEvent(
  page: PageDocument,
  eventType: 'view' | 'click' | 'whatsapp_click' | 'lead_submit',
  targetLabel: string
): Promise<void> {
  if (page.status !== 'published') return;
  const eventId = `evt_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
  const eventRef = doc(db, 'pages', page.id, 'analytics', eventId);
  const pageRef = doc(db, 'pages', page.id);

  let visitorHash = 'anon';
  try {
    const stored = sessionStorage.getItem('d4b_visitor_id');
    if (stored) {
      visitorHash = stored;
    } else {
      visitorHash = `v_${Math.random().toString(36).slice(2, 10)}`;
      sessionStorage.setItem('d4b_visitor_id', visitorHash);
    }
  } catch {
    // ignore storage errors
  }

  try {
    await setDoc(eventRef, {
      id: eventId,
      pageId: page.id,
      ownerId: page.ownerId,
      eventType,
      targetLabel: clampStr(targetLabel, 160, eventType),
      visitorHash: clampStr(visitorHash, 128, 'anon'),
      createdAt: serverTimestamp(),
    });

    if (eventType === 'view') {
      await updateDoc(pageRef, { viewsCount: increment(1) });
    } else if (eventType === 'whatsapp_click') {
      await updateDoc(pageRef, {
        clicksCount: increment(1),
        whatsappClicksCount: increment(1),
      });
    } else if (eventType === 'click') {
      await updateDoc(pageRef, { clicksCount: increment(1) });
    }
  } catch {
    // Non-blocking telemetry on public pages
  }
}

export async function getPageAnalytics(pageId: string, ownerId: string): Promise<AnalyticsEvent[]> {
  try {
    const q = query(
      collection(db, 'pages', pageId, 'analytics'),
      where('ownerId', '==', ownerId)
    );
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as AnalyticsEvent);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, `pages/${pageId}/analytics`);
  }
}

// ==========================================
// CLOUD STORAGE / IMAGE UPLOAD WITH VALIDATION
// ==========================================

const MAX_UPLOAD_BYTES = 15 * 1024 * 1024; // 15 MB max input before client-side compression

export async function uploadMediaFile(
  _uid: string,
  file: File,
  folder: 'avatars' | 'covers' | 'products' | 'gallery' | 'user-avatar'
): Promise<string> {
  const isImageMime =
    file.type.startsWith('image/') ||
    /\.(jpe?g|png|webp|gif|avif|svg|bmp)$/i.test(file.name);

  if (!isImageMime) {
    throw new Error('Formato inválido. Selecione um arquivo de imagem (JPG, PNG, WEBP ou GIF).');
  }
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('O arquivo excede o tamanho máximo permitido de 15MB.');
  }

  // Account-level avatar stored in /users/{uid}.photoURL must fit within 2000 chars per firestore.rules
  if (folder === 'user-avatar') {
    const tinyWebp = await compressImageToDataUrl(file, 44, 0.55, 'image/webp');
    if (tinyWebp.length <= 1980) {
      return tinyWebp;
    }
    return compressImageToDataUrl(file, 36, 0.45, 'image/jpeg');
  }

  // Page blocks & theme images (stored inside /pages/{pageId})
  const maxDim =
    folder === 'avatars'
      ? 400
      : folder === 'covers'
      ? 920
      : 680;
  const preserveAlpha =
    file.type === 'image/png' ||
    file.type === 'image/webp' ||
    file.type === 'image/svg+xml' ||
    file.type === 'image/gif';

  return compressImageToDataUrl(
    file,
    maxDim,
    0.76,
    preserveAlpha ? 'image/webp' : 'image/jpeg'
  );
}

function loadHtmlImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    let settled = false;
    let objectUrl: string | null = null;

    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      reject(new Error('Tempo limite excedido ao processar a imagem. Tente outra foto.'));
    }, 8000);

    const finishSuccess = (img: HTMLImageElement) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      if (objectUrl) URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    const fallbackToFileReader = () => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => finishSuccess(img);
        img.onerror = () => {
          if (settled) return;
          settled = true;
          window.clearTimeout(timer);
          reject(new Error('Não foi possível decodificar esta imagem.'));
        };
        img.src = e.target?.result as string;
      };
      reader.onerror = () => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timer);
        reject(new Error('Erro ao ler o arquivo selecionado.'));
      };
      reader.readAsDataURL(file);
    };

    try {
      objectUrl = URL.createObjectURL(file);
      const img = new Image();
      img.onload = () => finishSuccess(img);
      img.onerror = () => {
        if (objectUrl) {
          URL.revokeObjectURL(objectUrl);
          objectUrl = null;
        }
        fallbackToFileReader();
      };
      img.src = objectUrl;
    } catch {
      fallbackToFileReader();
    }
  });
}

async function compressImageToDataUrl(
  file: File,
  maxDim: number,
  quality: number,
  preferredMime: 'image/webp' | 'image/jpeg' = 'image/jpeg'
): Promise<string> {
  const img = await loadHtmlImageFromFile(file);
  const canvas = document.createElement('canvas');
  let width = img.naturalWidth || img.width || maxDim;
  let height = img.naturalHeight || img.height || maxDim;

  if (width > height && width > maxDim) {
    height = Math.max(1, Math.round((height * maxDim) / width));
    width = maxDim;
  } else if (height >= width && height > maxDim) {
    width = Math.max(1, Math.round((width * maxDim) / height));
    height = maxDim;
  }

  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Falha ao inicializar processador gráfico da imagem.');
  }

  ctx.clearRect(0, 0, width, height);
  ctx.drawImage(img, 0, 0, width, height);

  let dataUrl = canvas.toDataURL(preferredMime, quality);
  // Fallback to JPEG if browser didn't encode WebP or produced an oversized string (> 90KB)
  if (
    (preferredMime === 'image/webp' && !dataUrl.startsWith('data:image/webp')) ||
    dataUrl.length > 95000
  ) {
    dataUrl = canvas.toDataURL('image/jpeg', Math.min(quality, 0.7));
  }
  return dataUrl;
}

