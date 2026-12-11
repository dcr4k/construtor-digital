import React, { useState } from 'react';
import {
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signInWithPopup,
  sendPasswordResetEmail,
  sendEmailVerification,
  updateProfile,
} from 'firebase/auth';
import {
  Mail,
  Lock,
  User,
  ArrowRight,
  ArrowLeft,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';
import {
  Spinner,
  SectionTransition,
  InteractiveButton,
  BrandLogo,
  SkeletonBox,
} from './ui/MotionPrimitives';

type AuthMode = 'login' | 'register' | 'reset';

interface AuthScreenProps {
  initialMode?: 'login' | 'register';
  onBackToHome?: () => void;
}

export const AuthScreen: React.FC<AuthScreenProps> = ({
  initialMode = 'register',
  onBackToHome,
}) => {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [switchingMode, setSwitchingMode] = useState<AuthMode | null>(null);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loadingForm, setLoadingForm] = useState(false);
  const [loadingGoogle, setLoadingGoogle] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSwitchMode = (targetMode: AuthMode) => {
    if (targetMode === mode) return;
    setSwitchingMode(targetMode);
    setErrorMsg('');
    setSuccessMsg('');
    window.setTimeout(() => {
      setMode(targetMode);
      setSwitchingMode(null);
    }, 150);
  };

  const translateFirebaseAuthError = (err: unknown): string => {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes('auth/invalid-credential') || msg.includes('auth/wrong-password')) {
      return 'E-mail ou senha incorretos. Verifique seus dados e tente novamente.';
    }
    if (msg.includes('auth/user-not-found')) {
      return 'Nenhuma conta encontrada com este e-mail.';
    }
    if (msg.includes('auth/email-already-in-use')) {
      return 'Este endereço de e-mail já está cadastrado. Faça login ou recupere sua senha.';
    }
    if (msg.includes('auth/weak-password')) {
      return 'A senha deve ter pelo menos 6 caracteres.';
    }
    if (msg.includes('auth/operation-not-allowed')) {
      return 'O método E-mail/Senha ainda não foi ativado no console deste projeto Firebase. Use "Continuar com Google" ou ative o provedor Email/Password no Firebase Console > Authentication > Sign-in method.';
    }
    if (msg.includes('auth/popup-closed-by-user')) {
      return 'A janela de autenticação com o Google foi fechada antes da conclusão.';
    }
    if (msg.includes('auth/unauthorized-domain')) {
      return 'Domínio não autorizado no Firebase Authentication. Adicione a URL do aplicativo em Firebase Console > Authentication > Settings > Authorized domains.';
    }
    return 'Não foi possível concluir a autenticação. Verifique os dados informados.';
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    setLoadingForm(true);

    try {
      if (mode === 'login') {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      } else if (mode === 'register') {
        if (!name.trim()) {
          setErrorMsg('Informe seu nome ou nome da sua marca.');
          setLoadingForm(false);
          return;
        }
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(cred.user, { displayName: name.trim() });
        try {
          await sendEmailVerification(cred.user);
        } catch {
          // Non-blocking verification email
        }
      } else if (mode === 'reset') {
        if (!email.trim()) {
          setErrorMsg('Informe seu e-mail cadastrado para receber o link de redefinição.');
          setLoadingForm(false);
          return;
        }
        await sendPasswordResetEmail(auth, email.trim());
        setSuccessMsg(
          'Enviamos um link de recuperação de senha para o seu e-mail. Verifique sua caixa de entrada e spam.'
        );
      }
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoadingForm(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setErrorMsg('');
    setSuccessMsg('');
    setLoadingGoogle(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorMsg(translateFirebaseAuthError(err));
    } finally {
      setLoadingGoogle(false);
    }
  };

  const isBusy = loadingForm || loadingGoogle;

  return (
    <div className="min-h-screen w-full max-w-full overflow-x-clip bg-[#060b09] text-slate-100 flex flex-col">
      {/* Clean Header without standalone admin buttons */}
      <header className="w-full flex items-center justify-between gap-2 sm:gap-6 px-3.5 sm:px-10 py-3 sm:py-4 border-b border-emerald-950/70 bg-[#060b09]/90 backdrop-blur-md sticky top-0 z-30">
        <button
          type="button"
          onClick={onBackToHome}
          className="min-w-0 shrink flex items-center gap-2 cursor-pointer"
        >
          <BrandLogo size="sm" className="sm:hidden" />
          <BrandLogo size="md" className="hidden sm:inline-flex" />
        </button>

        <div className="flex items-center gap-1.5 sm:gap-3 shrink-0">
          {onBackToHome && (
            <button
              type="button"
              onClick={onBackToHome}
              className="px-2 sm:px-3 py-1.5 sm:py-2 text-[11px] sm:text-xs font-medium text-slate-300 hover:text-white transition-colors cursor-pointer whitespace-nowrap inline-flex items-center gap-1"
            >
              <ArrowLeft className="w-3.5 h-3.5 sm:hidden" />
              <span className="sm:hidden">Início</span>
              <span className="hidden sm:inline">Voltar ao Início</span>
            </button>
          )}
          <InteractiveButton
            type="button"
            onClick={() => handleSwitchMode(mode === 'login' ? 'register' : 'login')}
            className="px-3 sm:px-4 py-1.5 sm:py-2 text-[11px] sm:text-xs font-semibold text-slate-950 bg-emerald-400 rounded-lg hover:bg-emerald-300 whitespace-nowrap shrink-0"
          >
            <span className="sm:hidden">
              {mode === 'login' ? 'Criar Conta' : 'Entrar'}
            </span>
            <span className="hidden sm:inline">
              {mode === 'login' ? 'Criar Conta' : 'Entrar na Conta'}
            </span>
          </InteractiveButton>
        </div>
      </header>

      {/* Focused, fast & practical Auth Card */}
      <main className="flex-1 max-w-md w-full min-w-0 mx-auto px-3.5 sm:px-6 py-6 sm:py-10 flex flex-col justify-center">
        <div className="w-full min-w-0 p-4 sm:p-8 rounded-2xl sm:rounded-3xl bg-[#0b1411] border border-emerald-900/70 shadow-[0_20px_50px_rgba(0,0,0,0.65)] space-y-5 sm:space-y-6">
          {/* Top Mode Switcher */}
          <div className="flex items-center gap-1.5 p-1 bg-[#060b09] rounded-xl border border-slate-800/90">
            {(
              [
                { id: 'login', label: 'Entrar na Conta' },
                { id: 'register', label: 'Criar Conta' },
              ] as { id: 'login' | 'register'; label: string }[]
            ).map((tab) => {
              const isTabActive =
                mode === tab.id || (mode === 'reset' && tab.id === 'login');
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleSwitchMode(tab.id)}
                  className={`flex-1 py-2.5 px-3 text-xs font-semibold rounded-lg transition-all whitespace-nowrap flex items-center justify-center gap-1.5 cursor-pointer ${
                    isTabActive
                      ? 'bg-emerald-500 text-slate-950 shadow-sm font-bold'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {switchingMode === tab.id && <Spinner size="xs" />}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          {switchingMode ? (
            <div className="space-y-4 py-2" aria-busy="true">
              <SkeletonBox className="h-6 w-48 rounded-md" />
              <SkeletonBox className="h-4 w-72 rounded-md" />
              <SkeletonBox className="h-11 w-full rounded-xl" />
              <SkeletonBox className="h-11 w-full rounded-xl" />
              <SkeletonBox className="h-11 w-full rounded-xl" />
            </div>
          ) : (
            <SectionTransition transitionKey={mode} className="space-y-5">
              <div className="flex items-center gap-3">
                <BrandLogo size="sm" showText={false} />
                <div>
                  <h1 className="text-lg sm:text-xl font-bold text-white">
                    {mode === 'login'
                      ? 'Entrar na sua conta'
                      : mode === 'register'
                      ? 'Crie sua conta gratuita'
                      : 'Recuperar senha de acesso'}
                  </h1>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {mode === 'login'
                      ? 'Acesse seu painel com Google ou e-mail.'
                      : mode === 'register'
                      ? 'Em seguida você escolhe o plano e começa seu layout.'
                      : 'Informe seu e-mail para receber o link de redefinição.'}
                  </p>
                </div>
              </div>

              {mode === 'register' && (
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-500/25 flex items-center gap-2.5 text-xs text-emerald-200">
                  <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>
                    Após o cadastro, escolha seu plano e construa sua página em minutos.
                  </span>
                </div>
              )}

              {/* Google Sign-In Button */}
              {mode !== 'reset' && (
                <div className="space-y-4">
                  <button
                    type="button"
                    onClick={handleGoogleSignIn}
                    disabled={isBusy}
                    className="w-full py-3 px-4 rounded-xl bg-white text-slate-900 hover:bg-slate-100 font-semibold text-sm flex items-center justify-center gap-3 transition-all disabled:opacity-50 cursor-pointer shadow-sm"
                  >
                    {loadingGoogle ? (
                      <>
                        <Spinner size="sm" className="text-slate-900" />
                        <span>Autenticando com Google...</span>
                      </>
                    ) : (
                      <>
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24">
                          <path
                            fill="#4285F4"
                            d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
                          />
                          <path
                            fill="#34A853"
                            d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24z"
                          />
                          <path
                            fill="#FBBC05"
                            d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
                          />
                          <path
                            fill="#EA4335"
                            d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
                          />
                        </svg>
                        <span>Continuar com Google</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-3">
                    <div className="h-px bg-slate-800 flex-1" />
                    <span className="text-[11px] text-slate-500 uppercase tracking-wider">
                      ou com e-mail e senha
                    </span>
                    <div className="h-px bg-slate-800 flex-1" />
                  </div>
                </div>
              )}

              {/* Email/Password Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                {mode === 'register' && (
                  <div>
                    <label className="block text-xs font-medium text-slate-300 mb-1.5">
                      Seu Nome ou Nome do Negócio
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder="Ex: Studio Aurora ou Lucas Mendes"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-medium text-slate-300 mb-1.5">
                    E-mail Profissional ou Pessoal
                  </label>
                  <div className="relative">
                    <Mail className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                    <input
                      type="email"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="voce@empresa.com.br"
                      className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                    />
                  </div>
                </div>

                {mode !== 'reset' && (
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="block text-xs font-medium text-slate-300">
                        Senha de Acesso
                      </label>
                      {mode === 'login' && (
                        <button
                          type="button"
                          onClick={() => handleSwitchMode('reset')}
                          className="text-xs text-emerald-400 hover:text-emerald-300 hover:underline cursor-pointer"
                        >
                          Esqueceu a senha?
                        </button>
                      )}
                    </div>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-500 absolute left-3.5 top-3" />
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Mínimo de 6 caracteres"
                        className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#060b09] border border-slate-800 text-sm text-white placeholder:text-slate-600 focus:outline-none focus:border-emerald-500"
                      />
                    </div>
                  </div>
                )}

                {errorMsg && (
                  <div className="p-3.5 rounded-xl bg-rose-950/50 border border-rose-800/80 text-rose-200 text-xs flex items-start gap-2.5 leading-relaxed">
                    <AlertCircle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <span>{errorMsg}</span>
                  </div>
                )}

                {successMsg && (
                  <div className="p-3.5 rounded-xl bg-emerald-950/50 border border-emerald-800/80 text-emerald-200 text-xs flex items-start gap-2.5 leading-relaxed">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <span>{successMsg}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isBusy}
                  className="w-full py-3 px-4 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-all disabled:opacity-50 cursor-pointer shadow-[0_10px_25px_rgba(16,185,129,0.25)]"
                >
                  {loadingForm ? (
                    <>
                      <Spinner size="sm" className="text-slate-950" />
                      <span>
                        {mode === 'login'
                          ? 'Autenticando...'
                          : mode === 'register'
                          ? 'Criando sua conta...'
                          : 'Enviando link...'}
                      </span>
                    </>
                  ) : (
                    <>
                      <span>
                        {mode === 'login'
                          ? 'Entrar no Painel'
                          : mode === 'register'
                          ? 'Criar Conta e Escolher Plano'
                          : 'Enviar Link de Recuperação'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </>
                  )}
                </button>

                {mode === 'reset' && (
                  <div className="pt-1 text-center">
                    <button
                      type="button"
                      onClick={() => handleSwitchMode('login')}
                      className="inline-flex items-center gap-1.5 text-xs text-slate-400 hover:text-emerald-300 transition-colors cursor-pointer"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" />
                      <span>Voltar para Entrar na Conta</span>
                    </button>
                  </div>
                )}
              </form>
            </SectionTransition>
          )}

          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
            <span className="flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Autenticação Segura Firebase</span>
            </span>
            <span>Português (BR)</span>
          </div>
        </div>
      </main>
    </div>
  );
};
