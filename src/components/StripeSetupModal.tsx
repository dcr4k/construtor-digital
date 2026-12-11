import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  CreditCard,
  CheckCircle2,
  AlertCircle,
  Copy,
  Check,
  RefreshCw,
  FileSpreadsheet,
  ExternalLink,
  X,
  KeyRound,
  Send,
  Link2,
} from 'lucide-react';
import {
  StripeServerStatus,
  LocalStripeLinksConfig,
  fetchStripeServerStatus,
  getLocalStripeConfig,
  saveLocalStripeConfig,
  testGoogleWorkspaceWebhook,
  GOOGLE_APPS_SCRIPT_TEMPLATE,
} from '../services/stripeService';
import { Spinner } from './ui/MotionPrimitives';

interface StripeSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
  onTestCheckout?: (plan: 'pro' | 'premium') => void;
}

export const StripeSetupModal: React.FC<StripeSetupModalProps> = ({
  isOpen,
  onClose,
  onTestCheckout,
}) => {
  const [activeTab, setActiveTab] = useState<'links' | 'api' | 'sheets'>('links');
  const [serverStatus, setServerStatus] = useState<StripeServerStatus>({
    configured: false,
    mode: 'unconfigured',
    hasProPriceId: false,
    hasPremiumPriceId: false,
    hasWorkspaceWebhook: false,
  });
  const [checkingStatus, setCheckingStatus] = useState(false);

  const [localConfig, setLocalConfig] = useState<LocalStripeLinksConfig>(getLocalStripeConfig);
  const [savedBanner, setSavedBanner] = useState(false);
  const [copiedScript, setCopiedScript] = useState(false);

  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookFeedback, setWebhookFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const refreshStatus = async () => {
    setCheckingStatus(true);
    const st = await fetchStripeServerStatus();
    setServerStatus(st);
    setCheckingStatus(false);
  };

  useEffect(() => {
    if (isOpen) {
      refreshStatus();
      setLocalConfig(getLocalStripeConfig());
      setWebhookFeedback(null);
    }
  }, [isOpen]);

  const handleSaveConfig = (e: React.FormEvent) => {
    e.preventDefault();
    saveLocalStripeConfig(localConfig);
    setSavedBanner(true);
    window.setTimeout(() => setSavedBanner(false), 2600);
  };

  const handleCopyAppsScript = async () => {
    try {
      await navigator.clipboard.writeText(GOOGLE_APPS_SCRIPT_TEMPLATE);
      setCopiedScript(true);
      window.setTimeout(() => setCopiedScript(false), 2500);
    } catch {
      // fallback
    }
  };

  const handleTestWebhook = async () => {
    setTestingWebhook(true);
    setWebhookFeedback(null);
    saveLocalStripeConfig(localConfig);
    const result = await testGoogleWorkspaceWebhook(localConfig.workspaceSheetWebhookUrl);
    setWebhookFeedback(result);
    setTestingWebhook(false);
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-6 bg-black/80 backdrop-blur-md overflow-y-auto"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 12 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-3xl rounded-3xl bg-[#08120f] border border-emerald-500/40 shadow-[0_25px_80px_rgba(0,0,0,0.85)] overflow-hidden my-auto"
          >
            {/* Header */}
            <div className="px-6 py-4 bg-[#0b1814] border-b border-emerald-900/60 flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white">
                    Pagamentos Stripe & Integrações
                  </h3>
                  <p className="text-xs text-slate-400">
                    Configuração simples direto no seu painel (não exige chave do Google Workspace)
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={onClose}
                className="p-2 rounded-xl bg-slate-900 text-slate-400 hover:text-white border border-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Live Connection Status Bar */}
            <div className="px-6 py-3 bg-[#060d0b] border-b border-emerald-950 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                {serverStatus.configured ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/50 text-xs font-bold text-emerald-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>
                      Stripe API Ativa (
                      {serverStatus.mode === 'live' ? 'Produção' : 'Modo Teste'})
                    </span>
                  </span>
                ) : localConfig.proPaymentLink || localConfig.premiumPaymentLink ? (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/20 border border-cyan-400/50 text-xs font-bold text-cyan-300">
                    <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Links de Pagamento Stripe Configurados</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/40 text-xs font-semibold text-amber-200">
                    <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                    <span>Escolha abaixo como deseja receber: Link Direto ou Chave API</span>
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={refreshStatus}
                disabled={checkingStatus}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${checkingStatus ? 'animate-spin text-emerald-400' : ''}`}
                />
                <span>Atualizar Status</span>
              </button>
            </div>

            {/* Step Navigation Tabs */}
            <div className="px-6 pt-4 flex items-center gap-2 border-b border-slate-800/80 overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('links')}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'links'
                    ? 'border-emerald-400 text-emerald-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                1. Links de Pagamento Stripe (Mais Simples)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('api')}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'api'
                    ? 'border-cyan-400 text-cyan-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                2. Chave API Stripe (Avançado)
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('sheets')}
                className={`pb-3 px-3 text-xs font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === 'sheets'
                    ? 'border-purple-400 text-purple-300'
                    : 'border-transparent text-slate-400 hover:text-white'
                }`}
              >
                3. Planilha Google (Opcional)
              </button>
            </div>

            {/* Body */}
            <div className="p-6 space-y-5 max-h-[72vh] overflow-y-auto">
              {/* TAB 1: DIRECT STRIPE PAYMENT LINKS (EASIEST) */}
              {activeTab === 'links' && (
                <form onSubmit={handleSaveConfig} className="space-y-4">
                  <div className="p-4 rounded-2xl bg-emerald-950/35 border border-emerald-500/30 text-xs text-slate-300 leading-relaxed space-y-1.5">
                    <div className="flex items-center gap-2 font-bold text-emerald-300">
                      <Link2 className="w-4 h-4" />
                      <span>Jeito mais rápido (Sem precisar configurar Secrets nem chaves):</span>
                    </div>
                    <p>
                      No painel da sua Stripe (<em>Pagamentos &gt; Links de pagamento</em>), crie um link para o plano de <strong>R$ 39/mês</strong> e outro para <strong>R$ 97/mês</strong> e cole abaixo. O sistema redireciona o assinante automaticamente!
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Payment Link — Plano Profissional (R$ 39/mês)
                      </label>
                      <input
                        type="url"
                        value={localConfig.proPaymentLink}
                        onChange={(e) =>
                          setLocalConfig((c) => ({ ...c, proPaymentLink: e.target.value }))
                        }
                        placeholder="https://buy.stripe.com/..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-400"
                      />
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        Payment Link — Plano Agência & Escala (R$ 97/mês)
                      </label>
                      <input
                        type="url"
                        value={localConfig.premiumPaymentLink}
                        onChange={(e) =>
                          setLocalConfig((c) => ({ ...c, premiumPaymentLink: e.target.value }))
                        }
                        placeholder="https://buy.stripe.com/..."
                        className="w-full px-3.5 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-purple-400"
                      />
                    </div>
                  </div>

                  <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-900/70 border border-slate-800 cursor-pointer text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={Boolean(localConfig.preferPaymentLinks)}
                      onChange={(e) =>
                        setLocalConfig((c) => ({
                          ...c,
                          preferPaymentLinks: e.target.checked,
                        }))
                      }
                      className="mt-0.5 rounded border-slate-700 accent-emerald-500"
                    />
                    <span>
                      <strong>Usar meus Payment Links acima como opção principal</strong> neste navegador (mesmo quando a Chave API Stripe estiver configurada no servidor).
                    </span>
                  </label>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    {savedBanner ? (
                      <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        Links da Stripe salvos com sucesso!
                      </span>
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Salvo no navegador atual. Você também pode alterar a qualquer momento.
                      </span>
                    )}
                    <button
                      type="submit"
                      className="px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer shrink-0"
                    >
                      Salvar Links
                    </button>
                  </div>
                </form>
              )}

              {/* TAB 2: AUTOMATIC STRIPE API CHECKOUT */}
              {activeTab === 'api' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-cyan-950/30 border border-cyan-500/30 space-y-3">
                    <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                      <KeyRound className="w-4 h-4 text-cyan-400" />
                      <span>Checkout Automático via Chave Secreta (STRIPE_SECRET_KEY):</span>
                    </div>

                    <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                      <li>
                        Acesse{' '}
                        <a
                          href="https://dashboard.stripe.com/apikeys"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-cyan-300 underline font-semibold inline-flex items-center gap-1"
                        >
                          dashboard.stripe.com/apikeys <ExternalLink className="w-3 h-3" />
                        </a>{' '}
                        e copie a <strong>Chave Secreta</strong> (<code className="text-emerald-300">sk_test_...</code> ou <code className="text-emerald-300">sk_live_...</code>).
                      </li>
                      <li>
                        Nos <strong>Secrets</strong> do projeto, adicione apenas a variável <code className="text-emerald-300">STRIPE_SECRET_KEY</code>.
                      </li>
                      <li>
                        O servidor cria as sessões de pagamento em Reais (<code className="text-emerald-300">BRL</code>) automaticamente com Cartão e Google Pay.
                      </li>
                    </ol>
                  </div>

                  {serverStatus.configured && onTestCheckout && (
                    <div className="p-4 rounded-2xl bg-slate-900/90 border border-emerald-500/40 flex flex-col sm:flex-row items-center justify-between gap-3">
                      <div>
                        <p className="text-xs font-bold text-white">
                          Chave Stripe ativa! Testar pagamento agora:
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Ao retornar da Stripe, seu plano no Firebase é atualizado sozinho.
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => onTestCheckout('pro')}
                          className="px-3.5 py-2 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Testar R$ 39
                        </button>
                        <button
                          type="button"
                          onClick={() => onTestCheckout('premium')}
                          className="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-bold cursor-pointer"
                        >
                          Testar R$ 97
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: OPTIONAL GOOGLE SHEETS SYNC (NO SECRET KEY NEEDED) */}
              {activeTab === 'sheets' && (
                <div className="space-y-4">
                  <div className="p-4 rounded-2xl bg-purple-950/30 border border-purple-500/30 space-y-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-purple-200 flex items-center gap-1.5">
                        <FileSpreadsheet className="w-4 h-4 text-emerald-400" />
                        <span>Sincronização Opcional com Planilha Google (Sem Chave)</span>
                      </span>
                      <button
                        type="button"
                        onClick={handleCopyAppsScript}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500 text-slate-950 text-[11px] font-bold hover:bg-emerald-400 cursor-pointer"
                      >
                        {copiedScript ? (
                          <>
                            <Check className="w-3.5 h-3.5" />
                            <span>Copiado!</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3.5 h-3.5" />
                            <span>Copiar Script</span>
                          </>
                        )}
                      </button>
                    </div>
                    <p className="text-xs text-slate-300 leading-relaxed">
                      <strong>Observação importante:</strong> O Google Workspace <strong>não possui chave secreta</strong> para configurar aqui — o login com Google e o Google Pay já funcionam sozinhos. Este campo é 100% opcional, apenas se você quiser gravar automaticamente cada venda em uma planilha do Google Drive via Apps Script.
                    </p>
                  </div>

                  <form onSubmit={handleSaveConfig} className="space-y-3">
                    <div>
                      <label className="block text-xs font-medium text-slate-300 mb-1.5">
                        URL do Web App do Google Sheets (Opcional):
                      </label>
                      <div className="flex flex-col sm:flex-row gap-2">
                        <input
                          type="url"
                          value={localConfig.workspaceSheetWebhookUrl}
                          onChange={(e) =>
                            setLocalConfig((c) => ({
                              ...c,
                              workspaceSheetWebhookUrl: e.target.value,
                            }))
                          }
                          placeholder="https://script.google.com/macros/s/.../exec"
                          className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-xs text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                        />
                        <button
                          type="button"
                          onClick={handleTestWebhook}
                          disabled={testingWebhook || !localConfig.workspaceSheetWebhookUrl}
                          className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-xs font-bold text-emerald-300 flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                        >
                          {testingWebhook ? (
                            <Spinner size="xs" />
                          ) : (
                            <Send className="w-3.5 h-3.5" />
                          )}
                          <span>Testar</span>
                        </button>
                      </div>
                    </div>

                    {webhookFeedback && (
                      <div
                        className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
                          webhookFeedback.ok
                            ? 'bg-emerald-950/60 border-emerald-500/50 text-emerald-200'
                            : 'bg-rose-950/60 border-rose-500/50 text-rose-200'
                        }`}
                      >
                        {webhookFeedback.ok ? (
                          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                        ) : (
                          <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                        )}
                        <span>{webhookFeedback.message}</span>
                      </div>
                    )}

                    <div className="flex items-center justify-between pt-2">
                      {savedBanner ? (
                        <span className="text-xs text-emerald-400 font-semibold flex items-center gap-1.5">
                          <CheckCircle2 className="w-4 h-4" />
                          Salvo com sucesso!
                        </span>
                      ) : (
                        <span className="text-[11px] text-slate-500">
                          Você também pode exportar seus contatos para CSV/Excel direto na aba Leads.
                        </span>
                      )}
                      <button
                        type="submit"
                        className="px-5 py-2 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 text-xs font-bold cursor-pointer"
                      >
                        Salvar
                      </button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};

interface StripeCheckoutReadyModalProps {
  checkoutData: {
    url: string;
    plan: 'pro' | 'premium';
  } | null;
  onClose: () => void;
}

export const StripeCheckoutReadyModal: React.FC<StripeCheckoutReadyModalProps> = ({
  checkoutData,
  onClose,
}) => {
  const [copied, setCopied] = useState(false);

  return (
    <AnimatePresence>
      {checkoutData && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          onClick={onClose}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-[#08120f] border border-emerald-500/45 shadow-2xl p-5 sm:p-6 space-y-4"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-xl bg-emerald-500/15 border border-emerald-500/30 flex items-center justify-center text-emerald-400 shrink-0">
                  <CreditCard className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <h3 className="text-base font-bold text-white">
                    Link de Pagamento Pronto
                  </h3>
                  <p className="text-xs text-slate-400">
                    {checkoutData.plan === 'pro'
                      ? 'Plano Profissional · R$ 39/mês'
                      : 'Plano Agência & Escala · R$ 97/mês'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-white border border-slate-800 cursor-pointer shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Por segurança, a Stripe bloqueia abertura dentro de janelas incorporadas (preview). Clique abaixo para abrir a página oficial de pagamento em uma nova aba:
            </p>

            <div className="space-y-2.5 pt-1">
              <a
                href={checkoutData.url}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => window.setTimeout(onClose, 300)}
                className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 transition-all shadow-[0_8px_24px_rgba(16,185,129,0.3)]"
              >
                <span>Abrir Checkout Seguro da Stripe</span>
                <ExternalLink className="w-4 h-4 shrink-0" />
              </a>

              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(checkoutData.url);
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 2000);
                }}
                className="w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-800 text-slate-200 text-xs font-semibold flex items-center justify-center gap-2 cursor-pointer"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Link Copiado!</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>Copiar Link de Pagamento</span>
                  </>
                )}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
