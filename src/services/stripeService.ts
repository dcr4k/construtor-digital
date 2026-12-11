import { SubscriptionPlan } from '../types/builder';

export interface StripeServerStatus {
  configured: boolean;
  mode: 'live' | 'test' | 'unconfigured';
  hasProPriceId: boolean;
  hasPremiumPriceId: boolean;
  hasWorkspaceWebhook: boolean;
}

export interface LocalStripeLinksConfig {
  proPaymentLink: string;
  premiumPaymentLink: string;
  workspaceSheetWebhookUrl: string;
  preferPaymentLinks?: boolean;
}

const STORAGE_KEY = 'digit4l_stripe_config';

function normalizeExternalHttpsUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function getLocalStripeConfig(): LocalStripeLinksConfig {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return {
        proPaymentLink: parsed.proPaymentLink || '',
        premiumPaymentLink: parsed.premiumPaymentLink || '',
        workspaceSheetWebhookUrl: parsed.workspaceSheetWebhookUrl || '',
        preferPaymentLinks: Boolean(parsed.preferPaymentLinks),
      };
    }
  } catch {
    // ignore
  }
  return {
    proPaymentLink: '',
    premiumPaymentLink: '',
    workspaceSheetWebhookUrl: '',
    preferPaymentLinks: false,
  };
}

export function saveLocalStripeConfig(config: LocalStripeLinksConfig): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

export async function fetchStripeServerStatus(): Promise<StripeServerStatus> {
  try {
    const res = await fetch('/api/stripe/status');
    if (!res.ok) {
      throw new Error('Status check failed');
    }
    return (await res.json()) as StripeServerStatus;
  } catch {
    return {
      configured: false,
      mode: 'unconfigured',
      hasProPriceId: false,
      hasPremiumPriceId: false,
      hasWorkspaceWebhook: false,
    };
  }
}

function buildPaymentLinkUrl(
  rawLink: string,
  uid?: string,
  email?: string
): string | null {
  const normalized = normalizeExternalHttpsUrl(rawLink);
  if (!normalized) return null;
  try {
    const urlObj = new URL(normalized);
    if (email && email.includes('@')) {
      urlObj.searchParams.set('prefilled_email', email.trim());
    }
    if (uid) {
      urlObj.searchParams.set('client_reference_id', uid);
    }
    return urlObj.toString();
  } catch {
    return null;
  }
}

function isInsideIframe(): boolean {
  try {
    return window.self !== window.top;
  } catch {
    return true;
  }
}

function dispatchCheckoutUrl(url: string): {
  redirected: boolean;
  checkoutUrl: string;
  inIframe: boolean;
} {
  // Stripe Checkout (checkout.stripe.com / buy.stripe.com) blocks rendering inside iframes via X-Frame-Options: DENY.
  // Inside preview iframes, hand the URL back to the UI so the user can click a native target="_blank" link safely.
  if (isInsideIframe()) {
    return {
      redirected: false,
      checkoutUrl: url,
      inIframe: true,
    };
  }
  window.location.assign(url);
  return {
    redirected: true,
    checkoutUrl: url,
    inIframe: false,
  };
}

export async function startStripeCheckoutFlow(params: {
  plan: 'pro' | 'premium';
  uid?: string;
  email?: string;
}): Promise<{
  redirected: boolean;
  checkoutUrl?: string;
  inIframe?: boolean;
  needsSetup?: boolean;
  error?: string;
}> {
  const { plan, uid, email } = params;
  const localConfig = getLocalStripeConfig();
  const configuredPaymentLink = buildPaymentLinkUrl(
    plan === 'pro' ? localConfig.proPaymentLink : localConfig.premiumPaymentLink,
    uid,
    email
  );

  // 0. If user explicitly saved Payment Links and opted to prioritize them, open the Payment Link directly
  if (localConfig.preferPaymentLinks && configuredPaymentLink) {
    return dispatchCheckoutUrl(configuredPaymentLink);
  }

  // 1. Create a dynamic Stripe Checkout Session via backend API
  try {
    const res = await fetch('/api/stripe/create-checkout-session', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        plan,
        uid,
        email,
        originUrl: window.location.origin,
      }),
    });

    const data = await res.json();
    if (res.ok && data.url) {
      return dispatchCheckoutUrl(data.url);
    }

    // 2. Fallback to saved Payment Link whenever backend key is missing OR API checkout fails
    if (configuredPaymentLink) {
      return dispatchCheckoutUrl(configuredPaymentLink);
    }

    if (data.code === 'STRIPE_NOT_CONFIGURED') {
      return {
        redirected: false,
        needsSetup: true,
        error: data.error,
      };
    }

    return {
      redirected: false,
      error: data.error || 'Não foi possível iniciar o checkout da Stripe.',
    };
  } catch (err) {
    if (configuredPaymentLink) {
      return dispatchCheckoutUrl(configuredPaymentLink);
    }
    return {
      redirected: false,
      error:
        err instanceof Error
          ? err.message
          : 'Erro de conexão com o servidor de pagamentos.',
    };
  }
}

export async function verifyStripeSessionFromUrl(
  sessionId: string
): Promise<{
  paid: boolean;
  plan?: SubscriptionPlan;
  customerEmail?: string;
  amountBrl?: string;
  error?: string;
}> {
  try {
    const localConfig = getLocalStripeConfig();
    const qs = new URLSearchParams({
      session_id: sessionId,
    });
    if (localConfig.workspaceSheetWebhookUrl) {
      qs.set('workspace_webhook', localConfig.workspaceSheetWebhookUrl);
    }

    const res = await fetch(`/api/stripe/verify-session?${qs.toString()}`);
    const data = await res.json();
    if (!res.ok) {
      return { paid: false, error: data.error || 'Falha ao validar sessão na Stripe.' };
    }

    return {
      paid: Boolean(data.paid),
      plan: data.plan === 'premium' ? 'premium' : 'pro',
      customerEmail: data.customerEmail,
      amountBrl: data.amountBrl,
    };
  } catch (err) {
    return {
      paid: false,
      error: err instanceof Error ? err.message : 'Erro ao verificar sessão Stripe.',
    };
  }
}

export async function testGoogleWorkspaceWebhook(webhookUrl: string): Promise<{
  ok: boolean;
  message: string;
}> {
  try {
    const res = await fetch('/api/workspace/notify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        webhookUrl,
        isTest: true,
        plan: 'pro',
        customerName: 'Teste de Integração Digit4lKey',
        customerEmail: 'digit4lkey@gmail.com',
        amountBrl: 'R$ 39,00',
      }),
    });
    const data = await res.json();
    return {
      ok: Boolean(data.ok),
      message: data.message || (res.ok ? 'Conectado com sucesso!' : 'Falha ao testar Webhook.'),
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Erro ao testar Webhook.',
    };
  }
}

export const GOOGLE_APPS_SCRIPT_TEMPLATE = `// COLE ESTE CÓDIGO NO SEU GOOGLE SHEETS (Extensões > Apps Script)
// Depois clique em "Implantar" > "Nova implantação" > Tipo: "App da Web"
// Executar como: "Eu" | Quem pode acessar: "Qualquer pessoa"

function doPost(e) {
  try {
    var sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    var data = JSON.parse(e.postData.contents);

    // Cria cabeçalho se a planilha estiver vazia
    if (sheet.getLastRow() === 0) {
      sheet.appendRow([
        "Data/Hora",
        "Evento",
        "Plano",
        "Valor",
        "Nome do Cliente",
        "E-mail",
        "UID Firebase",
        "ID Sessão Stripe"
      ]);
    }

    sheet.appendRow([
      new Date(),
      data.eventType || "subscription",
      data.planName || data.plan || "",
      data.amountBrl || "",
      data.customerName || "",
      data.customerEmail || "",
      data.uid || "",
      data.sessionId || ""
    ]);

    // Envia e-mail automático de boas-vindas pelo seu Gmail do Google Workspace
    if (data.customerEmail && data.customerEmail.indexOf("@") !== -1) {
      MailApp.sendEmail({
        to: data.customerEmail,
        subject: "✅ Assinatura Confirmada — Digit4l Builder (" + (data.planName || data.plan) + ")",
        body: "Olá! Recebemos a confirmação da sua assinatura no Digit4l Builder.\\n\\n" +
              "Plano ativado: " + (data.planName || data.plan) + "\\n" +
              "Valor: " + (data.amountBrl || "Confirmado") + "\\n\\n" +
              "Acesse seu painel para criar e publicar suas páginas profissionais!"
      });
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: err.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;
