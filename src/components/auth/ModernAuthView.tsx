import React, { useState, useEffect } from 'react';
import { useAuth } from '../../hooks/useAuth';
import { toast } from '../Toast';
import { BrandMark } from '../ui/BrandMark';
import { safeStorage } from '../../utils/storage';
import { applyThemeColors, applyThemeMode, DEFAULT_BRAND_COLORS } from '../../utils/theme';
import {
  KeyRound,
  User,
  Mail,
  Building2,
  Sparkles,
  Lock,
  ArrowRight,
  Sun,
  Moon,
} from 'lucide-react';
import { PlanId } from '../../domain/types/auth';

interface ModernAuthViewProps {
  onSuccess?: () => void;
  initialMode?: 'login' | 'register' | 'recover' | 'reset';
  initialPlanId?: PlanId;
  onBackToLanding?: () => void;
}

interface StoredBrandPreview {
  companyName: string;
  tagline: string;
  logo: string;
  brandIcon: string;
  theme: 'light' | 'dark';
  primaryColor: string;
  secondaryColor: string;
  accentColor: string;
}

export const ModernAuthView: React.FC<ModernAuthViewProps> = ({
  onSuccess,
  initialMode = 'login',
  onBackToLanding,
}) => {
  const { login, loginWithGoogle, register, recoverPassword, resetPassword, loading } = useAuth();

  const [mode, setMode] = useState<'login' | 'register' | 'recover' | 'reset'>(initialMode);

  const [brand, setBrand] = useState<StoredBrandPreview>({
    companyName: 'Ateliê Sagrado',
    tagline: 'ERP Artesanal',
    logo: '',
    brandIcon: 'compass',
    theme: 'light',
    primaryColor: DEFAULT_BRAND_COLORS.primaryColor,
    secondaryColor: DEFAULT_BRAND_COLORS.secondaryColor,
    accentColor: DEFAULT_BRAND_COLORS.accentColor,
  });

  useEffect(() => {
    try {
      const raw = safeStorage.getItem('as_settings');
      if (raw) {
        const parsed = JSON.parse(raw);
        const resolvedTheme = parsed?.theme === 'dark' ? 'dark' : 'light';
        const nextBrand: StoredBrandPreview = {
          companyName: parsed?.nomeFantasia || parsed?.companyName || 'Ateliê Sagrado',
          tagline: parsed?.systemTagline || 'ERP Artesanal',
          logo: parsed?.logo || '',
          brandIcon: parsed?.brandIcon || 'compass',
          theme: resolvedTheme,
          primaryColor: parsed?.primaryColor || DEFAULT_BRAND_COLORS.primaryColor,
          secondaryColor: parsed?.secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor,
          accentColor: parsed?.accentColor || DEFAULT_BRAND_COLORS.accentColor,
        };
        setBrand(nextBrand);
        applyThemeMode(resolvedTheme);
        applyThemeColors({
          primaryColor: nextBrand.primaryColor,
          secondaryColor: nextBrand.secondaryColor,
          accentColor: nextBrand.accentColor,
        });
      }
    } catch {}
  }, []);

  const toggleLoginTheme = () => {
    const nextTheme = brand.theme === 'dark' ? 'light' : 'dark';
    setBrand((prev) => ({ ...prev, theme: nextTheme }));
    applyThemeMode(nextTheme);
    try {
      const raw = safeStorage.getItem('as_settings');
      const parsed = raw ? JSON.parse(raw) : {};
      safeStorage.setItem('as_settings', JSON.stringify({ ...parsed, theme: nextTheme }));
    } catch {}
  };

  // Form States
  const [emailOrUsername, setEmailOrUsername] = useState('');
  const [password, setPassword] = useState('');
  const [rememberMe, setRememberMe] = useState(true);

  // Register state
  const [regName, setRegName] = useState('');
  const [regEmail, setRegEmail] = useState('');
  const [regPassword, setRegPassword] = useState('');
  const [regCompany, setRegCompany] = useState('');
  const [regPhone] = useState('');
  const [regPlanId] = useState<PlanId>('basic');
  const [acceptTerms, setAcceptTerms] = useState(true);

  // Recover / Reset State
  const [recoverEmail, setRecoverEmail] = useState('');
  const [resetCode, setResetCode] = useState('');
  const [newPassword, setNewPassword] = useState('');

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!emailOrUsername) {
      toast.error('Erro', 'Por favor, informe o e-mail ou usuário.');
      return;
    }
    const res = await login({ emailOrUsername, password, rememberMe });
    if (res.success) {
      toast.success('Acesso Autorizado', `Bem-vindo de volta ao ${brand.companyName}!`);
      if (onSuccess) onSuccess();
    } else {
      toast.error('Falha de Autenticação', res.error || 'Credenciais inválidas.');
    }
  };

  const handleRegisterSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName || !regEmail || !regPassword) {
      toast.error('Erro', 'Preencha os campos obrigatórios (Nome, E-mail e Senha).');
      return;
    }
    if (!acceptTerms) {
      toast.error('Erro', 'Você precisa aceitar os termos para continuar.');
      return;
    }

    const res = await register({
      name: regName,
      email: regEmail,
      password: regPassword,
      companyName: regCompany,
      phone: regPhone,
      planId: regPlanId,
      acceptTerms: true,
    });

    if (res.success) {
      toast.success('Conta Criada!', 'Sua conta foi criada e o seu plano está ativado.');
      if (onSuccess) onSuccess();
    } else {
      toast.error('Erro no Cadastro', res.error || 'Não foi possível cadastrar.');
    }
  };

  const handleRecoverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!recoverEmail) {
      toast.error('Erro', 'Informe o seu e-mail cadastrado.');
      return;
    }
    const res = await recoverPassword(recoverEmail);
    if (res.success) {
      toast.success('Código Enviado', res.message);
      setMode('reset');
    } else {
      toast.error('Atenção', res.message);
    }
  };

  const handleResetSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetCode || !newPassword) {
      toast.error('Erro', 'Informe o código de redefinição e a nova senha.');
      return;
    }
    const res = await resetPassword(resetCode, newPassword);
    if (res.success) {
      toast.success('Senha Redefinida', res.message);
      setMode('login');
      setPassword(newPassword);
    } else {
      toast.error('Erro na Redefinição', res.message);
    }
  };

  const handleGoogleClick = async () => {
    const res = await loginWithGoogle();
    if (res.success) {
      toast.success('Login com Google', 'Acesso realizado com sucesso!');
      if (onSuccess) onSuccess();
    } else {
      toast.error('Erro', res.error || 'Falha ao conectar via Google');
    }
  };

  const authInputClass =
    'w-full px-4 py-3 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] text-sm transition-all';

  return (
    <div className="min-h-screen w-full flex items-center justify-center bg-[var(--bg-canvas)] bg-mesh-atelier text-[var(--fg)] p-4 sm:p-6 my-auto relative overflow-y-auto font-sans select-none py-8 sm:py-12 transition-colors">
      <div className="absolute top-[-10%] left-[-10%] w-[50vw] h-[50vw] bg-[var(--primary)]/[0.08] rounded-full blur-[140px] pointer-events-none" />
      <div className="absolute bottom-[-10%] right-[-10%] w-[50vw] h-[50vw] bg-[var(--accent)]/[0.06] rounded-full blur-[140px] pointer-events-none" />

      <div className="w-full max-w-xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-elevated)] rounded-3xl p-6 sm:p-10 relative z-10 transition-all">
        <div className="mb-4 flex items-center justify-between gap-2">
          {onBackToLanding ? (
            <button
              type="button"
              onClick={onBackToLanding}
              className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>← Ver Apresentação / Demonstração</span>
            </button>
          ) : (
            <a
              href="?page=landing"
              className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <span>← Ver Apresentação do Produto</span>
            </a>
          )}

          <button
            type="button"
            onClick={toggleLoginTheme}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[11px] font-semibold text-[var(--fg-secondary)] cursor-pointer transition-colors"
            title={brand.theme === 'dark' ? 'Alternar para tema claro' : 'Alternar para tema escuro'}
          >
            {brand.theme === 'dark' ? (
              <>
                <Sun size={13} className="text-[var(--primary)]" />
                <span>Claro</span>
              </>
            ) : (
              <>
                <Moon size={13} />
                <span>Escuro</span>
              </>
            )}
          </button>
        </div>

        {/* Dynamic Institutional Branding Header */}
        <div className="text-center mb-6">
          <div className="flex justify-center mb-3">
            <BrandMark
              logo={brand.logo}
              brandIcon={brand.brandIcon}
              name={brand.companyName}
              size="lg"
              variant="soft"
            />
          </div>
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-[var(--fg)]">
            {brand.companyName}
          </h1>
          <p className="text-xs uppercase tracking-widest text-[var(--primary)] font-bold mt-1 font-mono">
            {brand.tagline}
          </p>
          <div className="w-12 h-[2px] bg-[var(--primary)] mx-auto mt-3 rounded-full" />
        </div>

        {/* Auth Mode Tabs */}
        <div className="flex bg-[var(--surface-subtle)] border border-[var(--border)] p-1 rounded-xl mb-5 gap-1">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              mode === 'login'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Entrar no Sistema
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2.5 text-xs font-bold rounded-lg transition-all cursor-pointer ${
              mode === 'register'
                ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Criar Novo Ateliê
          </button>
        </div>

        {/* Fast 1-Click Demo Login */}
        {mode === 'login' && (
          <div className="mb-5 p-3.5 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="text-left w-full sm:w-auto">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold text-[var(--fg)]">
                <Sparkles size={14} className="text-[var(--primary)]" />
                Acesso Rápido ao Sistema
              </span>
              <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                Entrar com 1 clique como Administrador Titular
              </p>
            </div>
            <button
              type="button"
              disabled={loading}
              onClick={async () => {
                setEmailOrUsername('admin@atelie.com');
                setPassword('301310Lr');
                const res = await login({ emailOrUsername: 'admin@atelie.com', password: '301310Lr', rememberMe: true });
                if (res.success) {
                  toast.success('Acesso Concedido', `Bem-vindo ao ${brand.companyName}!`);
                  if (onSuccess) onSuccess();
                }
              }}
              className="w-full sm:w-auto whitespace-nowrap px-4 py-2 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold text-xs rounded-xl shadow-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 active:scale-95"
            >
              <span>Acessar com 1 Clique</span>
              <ArrowRight size={13} />
            </button>
          </div>
        )}

        {/* LOGIN FORM */}
        {mode === 'login' && (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1.5 flex items-center gap-1.5">
                <User size={14} className="text-[var(--primary)]" /> E-mail ou Usuário
              </label>
              <input
                type="text"
                value={emailOrUsername}
                onChange={(e) => setEmailOrUsername(e.target.value)}
                placeholder="Ex: admin@atelie.com ou Admin"
                required
                className={authInputClass}
              />
            </div>

            <div>
              <div className="flex justify-between items-center mb-1.5">
                <label className="text-xs font-bold text-[var(--fg-secondary)] flex items-center gap-1.5">
                  <KeyRound size={14} className="text-[var(--primary)]" /> Senha Secreta
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRecoverEmail(emailOrUsername);
                    setMode('recover');
                  }}
                  className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
                >
                  Esqueceu a senha?
                </button>
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                required
                className={authInputClass}
              />
            </div>

            <div className="flex items-center justify-between pt-1">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--fg-muted)] font-medium">
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                  className="rounded border-[var(--border)]"
                />
                Lembrar deste dispositivo
              </label>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[var(--secondary)] hover:bg-[var(--secondary-hover)] text-[var(--secondary-foreground)] font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer text-sm"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <>
                  <span>Entrar no Sistema</span>
                  <ArrowRight size={16} />
                </>
              )}
            </button>
          </form>
        )}

        {/* REGISTER FORM */}
        {mode === 'register' && (
          <form onSubmit={handleRegisterSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1 flex items-center gap-1">
                  <User size={13} className="text-[var(--primary)]" /> Nome Completo *
                </label>
                <input
                  type="text"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  placeholder="Seu nome completo"
                  required
                  className={authInputClass}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1 flex items-center gap-1">
                  <Mail size={13} className="text-[var(--primary)]" /> E-mail Profissional *
                </label>
                <input
                  type="email"
                  value={regEmail}
                  onChange={(e) => setRegEmail(e.target.value)}
                  placeholder="seu@atelie.com"
                  required
                  className={authInputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1 flex items-center gap-1">
                  <Lock size={13} className="text-[var(--primary)]" /> Senha Secreta *
                </label>
                <input
                  type="password"
                  value={regPassword}
                  onChange={(e) => setRegPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className={authInputClass}
                />
              </div>
              <div>
                <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1 flex items-center gap-1">
                  <Building2 size={13} className="text-[var(--primary)]" /> Nome do Ateliê / Empresa
                </label>
                <input
                  type="text"
                  value={regCompany}
                  onChange={(e) => setRegCompany(e.target.value)}
                  placeholder="Ex: Ateliê das Flores"
                  className={authInputClass}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-xs">
              <div className="flex items-center justify-between font-bold text-[var(--fg)]">
                <span className="flex items-center gap-1.5">
                  <Sparkles size={14} className="text-[var(--primary)]" />
                  Plano Completo Ilimitado
                </span>
                <span className="text-[var(--primary)] font-extrabold text-sm font-mono tabular-nums">
                  R$ 49,90 / mês
                </span>
              </div>
              <p className="text-[11px] text-[var(--fg-muted)] mt-1 leading-relaxed">
                Acesso integral e ilimitado a todos os módulos e recursos do sistema. Sem limites de produtos, insumos ou pedidos.
              </p>
            </div>

            <label className="flex items-center gap-2 cursor-pointer text-xs text-[var(--fg-muted)] pt-1">
              <input
                type="checkbox"
                checked={acceptTerms}
                onChange={(e) => setAcceptTerms(e.target.checked)}
                className="rounded border-[var(--border)]"
              />
              Concordo com os Termos de Uso e Política de Privacidade.
            </label>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 cursor-pointer text-sm mt-2"
            >
              {loading ? (
                <span className="w-5 h-5 border-2 border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                'Criar Minha Conta & Iniciar Acesso Ilimitado'
              )}
            </button>
          </form>
        )}

        {/* RECOVER FORM */}
        {mode === 'recover' && (
          <form onSubmit={handleRecoverSubmit} className="space-y-4">
            <div>
              <label className="text-xs font-bold text-[var(--fg-secondary)] mb-1 flex items-center gap-1.5">
                <Mail size={14} className="text-[var(--primary)]" /> E-mail Cadastrado
              </label>
              <input
                type="email"
                value={recoverEmail}
                onChange={(e) => setRecoverEmail(e.target.value)}
                placeholder="seu@atelie.com"
                required
                className={authInputClass}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[var(--secondary)] hover:bg-[var(--secondary-hover)] text-[var(--secondary-foreground)] font-bold rounded-xl shadow-xs transition-all cursor-pointer text-sm"
            >
              {loading ? 'Enviando...' : 'Enviar Código de Recuperação'}
            </button>

            <div className="text-center pt-2">
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs font-bold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer"
              >
                Voltar ao Login
              </button>
            </div>
          </form>
        )}

        {/* RESET PASSWORD FORM */}
        {mode === 'reset' && (
          <form onSubmit={handleResetSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                Código / Token de Redefinição
              </label>
              <input
                type="text"
                value={resetCode}
                onChange={(e) => setResetCode(e.target.value)}
                placeholder="Ex: RST_ABC123 ou 123456"
                required
                className={`${authInputClass} font-mono uppercase`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                Nova Senha Secreta
              </label>
              <input
                type="password"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                placeholder="••••••••"
                required
                className={authInputClass}
              />
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] font-bold rounded-xl shadow-xs transition-all cursor-pointer text-sm"
            >
              Redefinir Senha
            </button>
          </form>
        )}

        {/* GOOGLE DIRECT LOGIN BUTTON */}
        <div className="mt-6 pt-6 border-t border-[var(--border-subtle)] text-center">
          <p className="text-xs text-[var(--fg-muted)] mb-3 font-medium">Ou conecte-se rapidamente com</p>
          <button
            type="button"
            onClick={handleGoogleClick}
            className="w-full py-3 px-4 bg-[var(--surface-subtle)] border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[var(--fg)] font-bold rounded-xl shadow-2xs transition-all flex items-center justify-center gap-3 cursor-pointer text-xs"
          >
            <svg className="w-4 h-4" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Entrar com Google
          </button>
        </div>
      </div>
    </div>
  );
};
