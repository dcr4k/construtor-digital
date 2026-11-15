import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import express from 'express';
import dotenv from 'dotenv';
import Stripe from 'stripe';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

function getStripeInstance(): Stripe | null {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  if (!secretKey || secretKey === 'MY_STRIPE_SECRET_KEY') {
    return null;
  }
  return new Stripe(secretKey);
}

const PLAN_PRICING = {
  pro: {
    name: 'Digit4l Builder — Plano Profissional (Até 5 Páginas)',
    description:
      'Assinatura mensal do Plano Profissional: até 5 páginas publicadas, captura avançada de leads e métricas de 180 dias.',
    unitAmountBrl: 3900, // R$ 39,00
  },
  premium: {
    name: 'Digit4l Builder — Plano Agência & Escala (Até 25 Páginas)',
    description:
      'Assinatura mensal do Plano Agência & Escala: até 25 páginas publicadas, backup multi-projeto e métricas anuais.',
    unitAmountBrl: 9700, // R$ 97,00
  },
} as const;

async function notifyGoogleWorkspaceWebhook(
  webhookUrl: string,
  payload: Record<string, unknown>
): Promise<{ ok: boolean; status?: number; message?: string }> {
  if (!webhookUrl || !webhookUrl.startsWith('https://')) {
    return { ok: false, message: 'URL de Webhook do Google Workspace inválida ou não configurada.' };
  }
  try {
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        source: 'Digit4lBuilder_Stripe',
        timestamp: new Date().toISOString(),
        ...payload,
      }),
    });
    return {
      ok: response.ok,
      status: response.status,
      message: response.ok
        ? 'Evento registrado com sucesso no Google Workspace (Sheets / Gmail).'
        : `Resposta HTTP ${response.status} do Google Apps Script.`,
    };
  } catch (err) {
    return {
      ok: false,
      message: err instanceof Error ? err.message : 'Falha ao conectar ao Webhook do Google Workspace.',
    };
  }
}

async function startServer() {
  const app = express();
  app.use(express.json());

  // 1. Check Stripe & Google Workspace configuration status (safe boolean flags only)
  app.get('/api/stripe/status', (_req, res) => {
    const stripe = getStripeInstance();
    const key = process.env.STRIPE_SECRET_KEY?.trim() || '';
    const mode = key.startsWith('sk_live_')
      ? 'live'
      : key.startsWith('sk_test_')
      ? 'test'
      : 'unconfigured';

    res.json({
      configured: Boolean(stripe),
      mode,
      hasProPriceId: Boolean(process.env.STRIPE_PRO_PRICE_ID?.trim()),
      hasPremiumPriceId: Boolean(process.env.STRIPE_PREMIUM_PRICE_ID?.trim()),
      hasWorkspaceWebhook: Boolean(process.env.GOOGLE_WORKSPACE_WEBHOOK_URL?.trim()),
    });
  });

  // 2. Create a Stripe Checkout Session (supports dynamic BRL pricing + Google Pay + Card)
  app.post('/api/stripe/create-checkout-session', async (req, res) => {
    try {
      const { plan, uid, email, originUrl } = req.body as {
        plan?: 'pro' | 'premium';
        uid?: string;
        email?: string;
        originUrl?: string;
      };

      if (plan !== 'pro' && plan !== 'premium') {
        res.status(400).json({ error: 'Plano inválido para checkout. Escolha "pro" ou "premium".' });
        return;
      }

      const stripe = getStripeInstance();
      if (!stripe) {
        res.status(400).json({
          error:
            'A chave STRIPE_SECRET_KEY ainda não foi adicionada nos Secrets do AI Studio. Siga o passo a passo no Assistente Stripe para ativar o Checkout automático ou informe um Payment Link.',
          code: 'STRIPE_NOT_CONFIGURED',
        });
        return;
      }

      const baseUrl = (originUrl || process.env.APP_URL || `http://localhost:${PORT}`).replace(
        /\/$/,
        ''
      );

      const configuredPriceId =
        plan === 'pro'
          ? process.env.STRIPE_PRO_PRICE_ID?.trim()
          : process.env.STRIPE_PREMIUM_PRICE_ID?.trim();

      const planSpec = PLAN_PRICING[plan];

      const lineItem: Stripe.Checkout.SessionCreateParams.LineItem = configuredPriceId
        ? {
            price: configuredPriceId,
            quantity: 1,
          }
        : {
            price_data: {
              currency: 'brl',
              unit_amount: planSpec.unitAmountBrl,
              recurring: {
                interval: 'month',
              },
              product_data: {
                name: planSpec.name,
                description: planSpec.description,
              },
            },
            quantity: 1,
          };

      const session = await stripe.checkout.sessions.create({
        mode: 'subscription',
        line_items: [lineItem],
        customer_email: email && email.includes('@') ? email.trim() : undefined,
        client_reference_id: uid || undefined,
        metadata: {
          plan,
          uid: uid || 'guest_pre_signup',
          app: 'Digit4lBuilder',
        },
        success_url: `${baseUrl}/?stripe_session_id={CHECKOUT_SESSION_ID}&stripe_plan=${plan}`,
        cancel_url: `${baseUrl}/?stripe_canceled=1`,
      });

      res.json({
        sessionId: session.id,
        url: session.url,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Erro inesperado ao criar sessão no Stripe.';
      res.status(500).json({ error: message });
    }
  });

  // 3. Verify a completed Stripe Checkout Session on return & notify Google Workspace
  app.get('/api/stripe/verify-session', async (req, res) => {
    try {
      const sessionId = String(req.query.session_id || '').trim();
      const customWebhookUrl = String(req.query.workspace_webhook || '').trim();

      if (!sessionId) {
        res.status(400).json({ error: 'session_id ausente.' });
        return;
      }

      const stripe = getStripeInstance();
      if (!stripe) {
        res.status(400).json({ error: 'STRIPE_SECRET_KEY não configurada no servidor.' });
        return;
      }

      const session = await stripe.checkout.sessions.retrieve(sessionId);
      const isPaid =
        session.payment_status === 'paid' ||
        session.status === 'complete' ||
        session.payment_status === 'no_payment_required';

      const rawPlan = session.metadata?.plan;
      const plan: 'pro' | 'premium' = rawPlan === 'premium' ? 'premium' : 'pro';
      const customerEmail =
        session.customer_details?.email || session.customer_email || '';
      const customerName = session.customer_details?.name || '';
      const amountTotalBrl = session.amount_total ? (session.amount_total / 100).toFixed(2) : '0.00';

      // Trigger Google Workspace Webhook (Google Sheets + Gmail) if configured
      const targetWebhook =
        customWebhookUrl || process.env.GOOGLE_WORKSPACE_WEBHOOK_URL?.trim() || '';
      let workspaceSyncResult = null;
      if (isPaid && targetWebhook) {
        workspaceSyncResult = await notifyGoogleWorkspaceWebhook(targetWebhook, {
          eventType: 'checkout.session.completed',
          sessionId: session.id,
          plan,
          planName: PLAN_PRICING[plan].name,
          customerEmail,
          customerName,
          amountBrl: `R$ ${amountTotalBrl}`,
          uid: session.metadata?.uid || '',
        });
      }

      res.json({
        paid: isPaid,
        status: session.status,
        paymentStatus: session.payment_status,
        plan,
        customerEmail,
        customerName,
        amountBrl: `R$ ${amountTotalBrl}`,
        workspaceSyncResult,
      });
    } catch (err) {
      const message =
        err instanceof Error ? err.message : 'Não foi possível verificar a sessão do Stripe.';
      res.status(500).json({ error: message });
    }
  });

  // 4. Test or trigger Google Workspace (Google Sheets + Gmail) Webhook directly
  app.post('/api/workspace/notify', async (req, res) => {
    const { webhookUrl, plan, customerEmail, customerName, amountBrl, isTest } = req.body as {
      webhookUrl?: string;
      plan?: string;
      customerEmail?: string;
      customerName?: string;
      amountBrl?: string;
      isTest?: boolean;
    };

    const targetUrl =
      webhookUrl?.trim() || process.env.GOOGLE_WORKSPACE_WEBHOOK_URL?.trim() || '';
    const result = await notifyGoogleWorkspaceWebhook(targetUrl, {
      eventType: isTest ? 'test.connection' : 'subscription.activated',
      plan: plan || 'pro',
      planName:
        plan === 'premium'
          ? PLAN_PRICING.premium.name
          : PLAN_PRICING.pro.name,
      customerEmail: customerEmail || 'cliente.teste@empresa.com.br',
      customerName: customerName || 'Cliente Teste Digit4l',
      amountBrl: amountBrl || 'R$ 39,00',
    });

    res.status(result.ok ? 200 : 400).json(result);
  });

  // Vite middleware for development vs static dist for production
  const distPath = path.join(process.cwd(), 'dist');
  const distIndexHtml = path.join(distPath, 'index.html');
  const isProduction =
    (process.env.NODE_ENV === 'production' || process.cwd() === '/workspace') &&
    fs.existsSync(distIndexHtml);

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(distIndexHtml);
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
