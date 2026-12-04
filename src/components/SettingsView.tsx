import React, { useState, useEffect, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { useAuth } from '../hooks/useAuth';
import { usePermissions } from '../hooks/usePermissions';
import {
  applyThemeColors,
  applyThemeMode,
  BRAND_ICON_OPTIONS,
  BRAND_THEME_PRESETS,
  DEFAULT_BRAND_COLORS,
  getContrastTextColor,
  normalizeHex,
} from '../utils/theme';
import { formatDateBR } from '../utils/date';
import {
  Building,
  DollarSign,
  FileText,
  Sliders,
  User,
  Check,
  Eye,
  EyeOff,
  Sparkles,
  CreditCard,
  ShieldCheck,
  Camera,
  Laptop,
  Smartphone,
  Globe,
  Trash2,
  LogOut,
  KeyRound,
  CheckCircle2,
  Lock,
  Mail,
  Phone,
  Building2,
  Save,
  Sun,
  Moon,
  Palette,
  Upload,
  RotateCcw,
} from 'lucide-react';
import { toast } from './Toast';
import { PageHeader, ConfirmDialog, Button, BrandMark, renderBrandIcon } from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
import { SubscriptionBillingView } from './subscription/SubscriptionBillingView';

export type SettingsTabId =
  | 'atelier'
  | 'financial'
  | 'documents'
  | 'system'
  | 'profile'
  | 'security'
  | 'subscription';

interface SettingsViewProps {
  onViewChange?: (view: string, params?: Record<string, any>) => void;
  initialTab?: SettingsTabId;
}

const inputBaseClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] text-xs font-medium transition-colors focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]';

const labelBaseClass =
  'block text-[10px] uppercase tracking-wider font-bold text-[var(--fg-muted)] mb-1.5';

export const SettingsView: React.FC<SettingsViewProps> = ({
  onViewChange,
  initialTab,
}) => {
  const {
    settings,
    updateSettings,
    user: dbUser,
    updateUser,
    resetSystem,
    currentTenant,
  } = useDb();
  const {
    user: authUser,
    updateProfile,
    activeSessions,
    revokeSession,
    revokeAllOtherSessions,
    changePassword,
  } = useAuth();
  const { permissions, hasPermission } = usePermissions();

  const effectiveUser = authUser || dbUser;
  const hasAuthContextUser = Boolean(authUser);
  const canManageSettings =
    !hasAuthContextUser || Boolean(settings?.firstSetup) || hasPermission('settings:manage');
  const canManageSubscription =
    !hasAuthContextUser || hasPermission('subscription:manage');

  const isTabAllowed = (tab: SettingsTabId): boolean => {
    if (tab === 'profile' || tab === 'security') return true;
    if (tab === 'subscription') return canManageSubscription;
    return canManageSettings;
  };

  const resolveInitialTab = (requested?: SettingsTabId): SettingsTabId => {
    if (requested && isTabAllowed(requested)) return requested;
    if (canManageSettings) return 'atelier';
    return 'profile';
  };

  const [activeTab, setActiveTab] = useState<SettingsTabId>(() =>
    resolveInitialTab(initialTab)
  );

  useEffect(() => {
    if (initialTab && isTabAllowed(initialTab)) {
      setActiveTab(initialTab);
    }
  }, [initialTab, canManageSettings, canManageSubscription]);

  // --- 1. ATELIER & DESIGN SYSTEM STATE ---
  const [companyName, setCompanyName] = useState(
    settings.companyName || currentTenant?.name || ''
  );
  const [razaoSocial, setRazaoSocial] = useState(
    settings.razaoSocial || currentTenant?.razaoSocial || ''
  );
  const [cnpj, setCnpj] = useState(settings.cnpj || currentTenant?.document || '');
  const [inscricaoEstadual, setInscricaoEstadual] = useState(
    settings.inscricaoEstadual || ''
  );
  const [address, setAddress] = useState(
    settings.address || currentTenant?.address || ''
  );
  const [phone, setPhone] = useState(settings.phone || currentTenant?.phone || '');
  const [whatsapp, setWhatsapp] = useState(settings.whatsapp || '');
  const [email, setEmail] = useState(settings.email || currentTenant?.email || '');
  const [website, setWebsite] = useState(settings.website || '');
  const [socialMedia, setSocialMedia] = useState(settings.socialMedia || '');
  const [logo, setLogo] = useState(settings.logo || currentTenant?.logo || '');
  const [favicon, setFavicon] = useState(
    settings.favicon || currentTenant?.favicon || ''
  );
  const [brandIcon, setBrandIcon] = useState(
    settings.brandIcon || currentTenant?.brandIcon || 'compass'
  );
  const [systemTagline, setSystemTagline] = useState(
    settings.systemTagline || currentTenant?.systemTagline || 'ERP Artesanal'
  );
  const [slogan, setSlogan] = useState(settings.slogan || 'Artesanato com Amor');
  const [phrases, setPhrases] = useState(
    settings.phrases || 'Artesanato com Amor'
  );
  const [institutionalPhoto, setInstitutionalPhoto] = useState(
    settings.institutionalPhoto || ''
  );
  const [nomeFantasia, setNomeFantasia] = useState(
    settings.nomeFantasia ||
      currentTenant?.nomeFantasia ||
      currentTenant?.name ||
      ''
  );
  const [primaryColor, setPrimaryColor] = useState(
    settings.primaryColor || currentTenant?.primaryColor || DEFAULT_BRAND_COLORS.primaryColor
  );
  const [secondaryColor, setSecondaryColor] = useState(
    settings.secondaryColor || currentTenant?.secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor
  );
  const [accentColor, setAccentColor] = useState(
    settings.accentColor || currentTenant?.accentColor || DEFAULT_BRAND_COLORS.accentColor
  );
  const [themeMode, setThemeMode] = useState<'light' | 'dark'>(
    settings.theme === 'dark' ? 'dark' : 'light'
  );

  // --- 2. FINANCIAL MOTOR STATE ---
  const [laborHourlyRate, setLaborHourlyRate] = useState(
    settings.laborHourlyRate || 0
  );
  const [indirectCosts, setIndirectCosts] = useState(
    settings.indirectCosts || 0
  );
  const [defaultMarginPercent, setDefaultMarginPercent] = useState(
    settings.defaultMarginPercent || 0
  );
  const [minMarginPercent, setMinMarginPercent] = useState(
    settings.minMarginPercent || 0
  );
  const [idealMarginPercent, setIdealMarginPercent] = useState(
    settings.idealMarginPercent || 0
  );
  const [taxPercent, setTaxPercent] = useState(settings.taxPercent || 0);
  const [commissionPercent, setCommissionPercent] = useState(
    settings.commissionPercent || 0
  );
  const [defaultDiscountPercent, setDefaultDiscountPercent] = useState(
    settings.defaultDiscountPercent || 0
  );

  // --- 3. DOCUMENTS STATE ---
  const [docLogo, setDocLogo] = useState(settings.docLogo || '');
  const [docHeader, setDocHeader] = useState(settings.docHeader || '');
  const [docFooter, setDocFooter] = useState(settings.docFooter || '');
  const [docFinalMessage, setDocFinalMessage] = useState(
    settings.docFinalMessage || ''
  );
  const [docSignature, setDocSignature] = useState(settings.docSignature || '');
  const [docNotes, setDocNotes] = useState(settings.docNotes || '');

  // --- 4. SYSTEM & ACCOUNT PREFERENCES STATE ---
  const [language, setLanguage] = useState(settings.language || 'pt-BR');
  const [currencyFormat, setCurrencyFormat] = useState(
    settings.currencyFormat || 'BRL'
  );
  const [dateFormat, setDateFormat] = useState(
    settings.dateFormat || 'DD/MM/YYYY'
  );
  const [autoNumberingPattern, setAutoNumberingPattern] = useState(
    settings.autoNumberingPattern || 'PED-YYYY-XXXX'
  );
  const [backupFrequency, setBackupFrequency] = useState(
    settings.backupFrequency || 'weekly'
  );
  const [notificationsEnabled, setNotificationsEnabled] = useState(
    settings.notificationsEnabled !== false
  );
  const [showResetConfirm, setShowResetConfirm] = useState(false);

  // --- 5. PROFILE STATE ---
  const [profileName, setProfileName] = useState(effectiveUser?.name || '');
  const [profileEmail, setProfileEmail] = useState(effectiveUser?.email || '');
  const [profilePhone, setProfilePhone] = useState(effectiveUser?.phone || '');
  const [profileCompany, setProfileCompany] = useState(
    authUser?.companyName || settings.companyName || ''
  );
  const [profilePhoto, setProfilePhoto] = useState(
    effectiveUser?.photoUrl || ''
  );
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // --- 6. SECURITY & AUTHENTICATION STATE ---
  const [currentPass, setCurrentPass] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loadingPass, setLoadingPass] = useState(false);
  const [twoFactor, setTwoFactor] = useState(Boolean(authUser?.twoFactorEnabled));

  // Re-sync local state if global settings or tenant changes
  useEffect(() => {
    if (settings) {
      setCompanyName(settings.companyName || currentTenant?.name || '');
      setRazaoSocial(settings.razaoSocial || currentTenant?.razaoSocial || '');
      setNomeFantasia(
        settings.nomeFantasia ||
          currentTenant?.nomeFantasia ||
          currentTenant?.name ||
          ''
      );
      setCnpj(settings.cnpj || currentTenant?.document || '');
      setInscricaoEstadual(settings.inscricaoEstadual || '');
      setAddress(settings.address || currentTenant?.address || '');
      setPhone(settings.phone || currentTenant?.phone || '');
      setWhatsapp(settings.whatsapp || '');
      setEmail(settings.email || currentTenant?.email || '');
      setWebsite(settings.website || '');
      setSocialMedia(settings.socialMedia || '');
      setLogo(settings.logo || currentTenant?.logo || '');
      setFavicon(settings.favicon || currentTenant?.favicon || '');
      setBrandIcon(settings.brandIcon || currentTenant?.brandIcon || 'compass');
      setSystemTagline(
        settings.systemTagline || currentTenant?.systemTagline || 'ERP Artesanal'
      );
      setSlogan(settings.slogan || 'Artesanato com Amor');
      setPhrases(settings.phrases || 'Artesanato com Amor');
      setInstitutionalPhoto(settings.institutionalPhoto || '');
      setPrimaryColor(
        settings.primaryColor || currentTenant?.primaryColor || DEFAULT_BRAND_COLORS.primaryColor
      );
      setSecondaryColor(
        settings.secondaryColor || currentTenant?.secondaryColor || DEFAULT_BRAND_COLORS.secondaryColor
      );
      setAccentColor(
        settings.accentColor || currentTenant?.accentColor || DEFAULT_BRAND_COLORS.accentColor
      );
      setThemeMode(settings.theme === 'dark' ? 'dark' : 'light');

      setLaborHourlyRate(settings.laborHourlyRate || 0);
      setIndirectCosts(settings.indirectCosts || 0);
      setDefaultMarginPercent(settings.defaultMarginPercent || 0);
      setMinMarginPercent(settings.minMarginPercent || 0);
      setIdealMarginPercent(settings.idealMarginPercent || 0);
      setTaxPercent(settings.taxPercent || 0);
      setCommissionPercent(settings.commissionPercent || 0);
      setDefaultDiscountPercent(settings.defaultDiscountPercent || 0);

      setDocLogo(settings.docLogo || '');
      setDocHeader(settings.docHeader || '');
      setDocFooter(settings.docFooter || '');
      setDocFinalMessage(settings.docFinalMessage || '');
      setDocSignature(settings.docSignature || '');
      setDocNotes(settings.docNotes || '');

      setLanguage(settings.language || 'pt-BR');
      setCurrencyFormat(settings.currencyFormat || 'BRL');
      setDateFormat(settings.dateFormat || 'DD/MM/YYYY');
      setAutoNumberingPattern(
        settings.autoNumberingPattern || 'PED-YYYY-XXXX'
      );
      setBackupFrequency(settings.backupFrequency || 'weekly');
      setNotificationsEnabled(settings.notificationsEnabled !== false);
    }
  }, [settings, currentTenant]);

  useEffect(() => {
    const targetUser = authUser || dbUser;
    if (targetUser) {
      setProfileName(targetUser.name || '');
      setProfileEmail(targetUser.email || '');
      setProfilePhone(targetUser.phone || '');
      setProfilePhoto(targetUser.photoUrl || '');
    }
    if (authUser) {
      setProfileCompany(authUser.companyName || settings.companyName || '');
      setTwoFactor(Boolean(authUser.twoFactorEnabled));
    }
  }, [authUser, dbUser, settings.companyName]);

  const applyLivePalette = (nextPrimary: string, nextSecondary: string, nextAccent: string) => {
    applyThemeColors({
      primaryColor: nextPrimary,
      secondaryColor: nextSecondary,
      accentColor: nextAccent,
    });
  };

  const handleToggleGlobalTheme = (nextTheme: 'light' | 'dark') => {
    setThemeMode(nextTheme);
    applyThemeMode(nextTheme);
    updateSettings({ theme: nextTheme });
    toast.success(
      nextTheme === 'dark' ? 'Tema Escuro Ativado' : 'Tema Claro Ativado',
      'A aparência global do sistema foi atualizada.'
    );
  };

  const handleLogoFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 1.5 * 1024 * 1024) {
      toast.error('Arquivo muito grande', 'Escolha uma imagem de até 1,5 MB para o logotipo.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setLogo(reader.result);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleSaveAtelier = (e: React.FormEvent) => {
    e.preventDefault();
    if (!companyName.trim() && !nomeFantasia.trim()) {
      toast.error(
        'Configuração Obrigatória',
        'Por favor, preencha o Nome da Empresa ou o Nome de Exibição do Ateliê.'
      );
      return;
    }

    const finalCompanyName = companyName.trim() || nomeFantasia.trim();
    const finalNomeFantasia = nomeFantasia.trim() || companyName.trim();
    const finalTagline = systemTagline.trim() || 'ERP Artesanal';
    const finalLogo = logo.trim();
    const finalFavicon = favicon.trim() || finalLogo;
    const normPrimary = normalizeHex(primaryColor, DEFAULT_BRAND_COLORS.primaryColor);
    const normSecondary = normalizeHex(secondaryColor, DEFAULT_BRAND_COLORS.secondaryColor);
    const normAccent = normalizeHex(accentColor, DEFAULT_BRAND_COLORS.accentColor);

    applyLivePalette(normPrimary, normSecondary, normAccent);
    applyThemeMode(themeMode);

    updateSettings({
      companyName: finalCompanyName,
      nomeFantasia: finalNomeFantasia,
      razaoSocial: razaoSocial.trim() || finalCompanyName,
      cnpj: cnpj.trim(),
      inscricaoEstadual: inscricaoEstadual.trim(),
      address: address.trim(),
      phone: phone.trim(),
      whatsapp: whatsapp.trim(),
      email: email.trim(),
      website: website.trim(),
      socialMedia: socialMedia.trim(),
      logo: finalLogo,
      favicon: finalFavicon,
      brandIcon,
      systemTagline: finalTagline,
      institutionalPhoto: institutionalPhoto.trim(),
      slogan: slogan.trim(),
      phrases: phrases.trim(),
      primaryColor: normPrimary,
      secondaryColor: normSecondary,
      accentColor: normAccent,
      theme: themeMode,
      firstSetup: false,
    });
    toast.success(
      'Identidade & Design System Sincronizados!',
      'Todas as telas, menus, gráficos e PDFs agora refletem a nova identidade.'
    );
  };

  const handleResetBrandPalette = () => {
    setPrimaryColor(DEFAULT_BRAND_COLORS.primaryColor);
    setSecondaryColor(DEFAULT_BRAND_COLORS.secondaryColor);
    setAccentColor(DEFAULT_BRAND_COLORS.accentColor);
    applyLivePalette(
      DEFAULT_BRAND_COLORS.primaryColor,
      DEFAULT_BRAND_COLORS.secondaryColor,
      DEFAULT_BRAND_COLORS.accentColor
    );
  };

  const handleSaveFinancial = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      laborHourlyRate,
      indirectCosts,
      defaultMarginPercent,
      minMarginPercent,
      idealMarginPercent,
      taxPercent,
      commissionPercent,
      defaultDiscountPercent,
    });
    toast.success(
      'Parâmetros Salvos!',
      'As regras do motor financeiro foram consolidadas com sucesso.'
    );
  };

  const handleSaveDocuments = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      docLogo,
      docHeader,
      docFooter,
      docFinalMessage,
      docSignature,
      docNotes,
    });
    toast.success(
      'Cabeçalhos Configurados!',
      'As variáveis dos documentos comerciais e recibos foram salvas.'
    );
  };

  const handleSaveSystem = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      language,
      currencyFormat,
      dateFormat,
      autoNumberingPattern,
      backupFrequency,
      notificationsEnabled,
      theme: themeMode,
    });
    toast.success(
      'Preferências Gravadas!',
      'Configurações de conta, tema, idioma, numeração e backup persistidas.'
    );
  };

  const handleAvatarSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setProfilePhoto(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingProfile(true);
    try {
      if (authUser) {
        await updateProfile({
          name: profileName,
          email: profileEmail,
          phone: profilePhone,
          companyName: profileCompany,
          photoUrl: profilePhoto,
        });
      }
      if (dbUser) {
        updateUser(dbUser.id, {
          name: profileName,
          email: profileEmail,
          phone: profilePhone,
          photoUrl: profilePhoto,
        });
      }
      toast.success(
        'Perfil Atualizado!',
        'Seus dados pessoais e preferências do operador foram salvos.'
      );
    } catch {
      toast.error(
        'Erro',
        'Não foi possível salvar as alterações do perfil.'
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNew = newPassword.trim();
    if (trimmedNew.length < 6) {
      toast.error(
        'Senha Inválida',
        'A nova senha deve ter pelo menos 6 caracteres.'
      );
      return;
    }
    if (trimmedNew !== confirmNewPassword.trim()) {
      toast.error(
        'Senhas Divergentes',
        'A confirmação da nova senha não coincide.'
      );
      return;
    }

    setLoadingPass(true);
    try {
      if (authUser) {
        const res = await changePassword(currentPass, trimmedNew);
        if (!res.success) {
          toast.error('Erro', res.message);
          return;
        }
        toast.success('Senha Alterada', res.message);
      } else if (dbUser) {
        updateUser(dbUser.id, { password: trimmedNew });
        toast.success('Senha Alterada', 'Sua senha de acesso foi atualizada.');
      }
      setCurrentPass('');
      setNewPassword('');
      setConfirmNewPassword('');
    } catch {
      toast.error('Erro', 'Ocorreu uma falha ao alterar a senha.');
    } finally {
      setLoadingPass(false);
    }
  };

  const handleRevokeSession = async (sessionId: string) => {
    await revokeSession(sessionId);
    toast.success(
      'Sessão Encerrada',
      'O acesso naquele dispositivo foi revogado.'
    );
  };

  const handleRevokeAllOthers = async () => {
    await revokeAllOtherSessions();
    toast.success(
      'Dispositivos Desconectados',
      'Todas as outras sessões foram encerradas com sucesso.'
    );
  };

  const tabGroups = useMemo(() => {
    const groups: Array<{
      id: string;
      title: string;
      items: Array<{ id: SettingsTabId; label: string; icon: React.ComponentType<{ size?: number; className?: string }> }>;
    }> = [];

    const accountItems: Array<{
      id: SettingsTabId;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
    }> = [
      { id: 'profile', label: 'Meu Perfil', icon: User },
      { id: 'security', label: 'Segurança & Sessões', icon: ShieldCheck },
    ];
    if (canManageSubscription) {
      accountItems.push({
        id: 'subscription',
        label: 'Assinatura & Plano',
        icon: CreditCard,
      });
    }

    const atelierItems: Array<{
      id: SettingsTabId;
      label: string;
      icon: React.ComponentType<{ size?: number; className?: string }>;
    }> = canManageSettings
      ? [
          { id: 'atelier', label: 'Identidade & Tema', icon: Building },
          { id: 'financial', label: 'Motor Financeiro', icon: DollarSign },
          { id: 'documents', label: 'Documentos Emitidos', icon: FileText },
          { id: 'system', label: 'Preferências da Conta', icon: Sliders },
        ]
      : [];

    if (atelierItems.length > 0) {
      groups.push({
        id: 'atelier-group',
        title: 'Ateliê & Design System',
        items: atelierItems,
      });
    }
    groups.push({
      id: 'account-group',
      title: 'Conta, Plano & Segurança',
      items: accountItems,
    });

    return groups;
  }, [canManageSettings, canManageSubscription]);

  const roleBadgeLabel =
    authUser?.roleLabel || dbUser?.role || 'Operador';

  const previewPrimary = normalizeHex(primaryColor, DEFAULT_BRAND_COLORS.primaryColor);
  const previewSecondary = normalizeHex(secondaryColor, DEFAULT_BRAND_COLORS.secondaryColor);
  const previewAccent = normalizeHex(accentColor, DEFAULT_BRAND_COLORS.accentColor);
  const previewPrimaryFg = getContrastTextColor(previewPrimary);
  const previewSecondaryFg = getContrastTextColor(previewSecondary);
  const previewBrandName = nomeFantasia.trim() || companyName.trim() || 'Ateliê Sagrado';
  const previewTagline = systemTagline.trim() || 'ERP Artesanal';

  return (
    <div className="space-y-6 select-none font-sans max-w-6xl mx-auto animate-slide-in-up">
      <PageHeader
        title="Configurações do Ateliê & Conta"
        description="Gerencie identidade institucional, tema claro/escuro, paleta de cores global, perfil pessoal, segurança e assinatura."
      />

      <MotionReveal delay={0.04} className="flex flex-col md:flex-row gap-5 sm:gap-6">
        {/* Internal Settings Navigation */}
        <aside className="w-full md:w-64 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-1.5 md:p-4 flex flex-row md:flex-col overflow-x-auto md:overflow-visible no-scrollbar gap-1 md:space-y-4 shadow-[var(--shadow-xs)] shrink-0 h-fit">
          {tabGroups.map((group) => (
            <div
              key={group.id}
              className="flex flex-row md:flex-col gap-1 shrink-0"
            >
              <span className="hidden md:block px-3 text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] mb-0.5">
                {group.title}
              </span>
              {group.items.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`whitespace-nowrap shrink-0 md:shrink md:w-full min-h-[38px] flex items-center gap-2 md:gap-3 px-3.5 py-2 md:py-2.5 rounded-xl text-xs font-bold transition-all text-left cursor-pointer border ${
                      active
                        ? 'bg-[var(--primary-soft)] text-[var(--fg)] border-[var(--primary-soft-border)] shadow-2xs'
                        : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] border-transparent'
                    }`}
                  >
                    <Icon
                      size={16}
                      className={`shrink-0 ${
                        active ? 'text-[var(--primary)]' : 'text-[var(--fg-subtle)]'
                      }`}
                    />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>
          ))}
        </aside>

        {/* Settings Tab Work Area Content */}
        <div className="flex-1 bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-4 sm:p-6 shadow-[var(--shadow-xs)] min-w-0">
          {/* TAB 1: IDENTIDADE INSTITUCIONAL & DESIGN SYSTEM */}
          {activeTab === 'atelier' && canManageSettings && (
            <div className="space-y-6">
              <div className="border-b border-[var(--border)] pb-4 flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                    Identidade Institucional & Design System
                  </h3>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Configure nome, frase institucional, ícone, logotipo, tema e paleta de cores aplicados em todo o ERP e nos PDFs.
                  </p>
                </div>
                <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-xs font-semibold text-[var(--fg)] max-w-full">
                  <BrandMark
                    logo={logo}
                    brandIcon={brandIcon}
                    name={previewBrandName}
                    size="sm"
                    variant="solid"
                  />
                  <div className="min-w-0">
                    <div className="font-bold text-[var(--fg)] truncate max-w-[180px]">
                      {previewBrandName}
                    </div>
                    <div className="text-[10px] text-[var(--fg-muted)] truncate max-w-[180px]">
                      {previewTagline}
                    </div>
                  </div>
                </div>
              </div>

              <form onSubmit={handleSaveAtelier} className="space-y-6 text-xs font-semibold">
                {/* SECTION A: BRANDING & TOPBAR IDENTIFICATION */}
                <div className="p-4 sm:p-5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <h4 className="text-xs font-bold text-[var(--fg)]">
                        Identificação no Topo, Sidebar, Login e PDFs
                      </h4>
                      <p className="text-[11px] text-[var(--fg-muted)] font-normal mt-0.5">
                        Personalize o título exibido no sistema, a frase institucional (atualmente &ldquo;{previewTagline}&rdquo;), o ícone e o logotipo.
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelBaseClass}>
                        Nome de Exibição do ERP / Nome Fantasia *
                      </label>
                      <input
                        type="text"
                        required
                        value={nomeFantasia}
                        onChange={(e) => setNomeFantasia(e.target.value)}
                        className={inputBaseClass}
                        placeholder="Ex: Ateliê Sagrado"
                      />
                    </div>

                    <div>
                      <label className={labelBaseClass}>
                        Frase Institucional (Subtítulo do Topo / Sidebar)
                      </label>
                      <input
                        type="text"
                        value={systemTagline}
                        onChange={(e) => setSystemTagline(e.target.value)}
                        className={inputBaseClass}
                        placeholder="Ex: ERP Artesanal"
                      />
                    </div>

                    <div className="sm:col-span-2">
                      <label className={labelBaseClass}>
                        Ícone Institucional do Sistema
                      </label>
                      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
                        {BRAND_ICON_OPTIONS.map((opt) => {
                          const selected = brandIcon === opt.id;
                          return (
                            <button
                              key={opt.id}
                              type="button"
                              onClick={() => setBrandIcon(opt.id)}
                              className={`flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-semibold transition-all cursor-pointer ${
                                selected
                                  ? 'bg-[var(--primary-soft)] border-[var(--primary)] text-[var(--fg)] shadow-2xs'
                                  : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                              }`}
                            >
                              <span
                                className={`w-6 h-6 rounded-lg flex items-center justify-center shrink-0 ${
                                  selected
                                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)]'
                                    : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)]'
                                }`}
                              >
                                {renderBrandIcon(opt.id, 14)}
                              </span>
                              <span className="truncate">{opt.label}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className={labelBaseClass}>
                        Logotipo (Emoji, URL ou Envio de Imagem)
                      </label>
                      <div className="flex items-center gap-2">
                        <BrandMark
                          logo={logo}
                          brandIcon={brandIcon}
                          name={previewBrandName}
                          size="md"
                          variant="soft"
                        />
                        <input
                          type="text"
                          value={logo}
                          onChange={(e) => setLogo(e.target.value)}
                          className={inputBaseClass}
                          placeholder="URL da imagem, emoji ou vazio para usar o ícone"
                        />
                        <label
                          className="shrink-0 h-10 px-3 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg)] inline-flex items-center gap-1.5 text-[11px] font-bold cursor-pointer transition-colors"
                          title="Enviar arquivo de logotipo"
                        >
                          <Upload size={14} className="text-[var(--primary)]" />
                          <span className="hidden sm:inline">Upload</span>
                          <input
                            type="file"
                            accept="image/*"
                            className="hidden"
                            onChange={handleLogoFileSelect}
                          />
                        </label>
                        {logo && (
                          <button
                            type="button"
                            onClick={() => setLogo('')}
                            className="shrink-0 h-10 px-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:bg-rose-500/10 text-[var(--fg-muted)] hover:text-rose-500 text-[11px] font-bold cursor-pointer transition-colors"
                            title="Usar apenas o ícone do sistema"
                          >
                            Limpar
                          </button>
                        )}
                      </div>
                    </div>

                    <div>
                      <label className={labelBaseClass}>
                        Favicon (Emoji ou Link URL do Favicon)
                      </label>
                      <input
                        type="text"
                        value={favicon}
                        onChange={(e) => setFavicon(e.target.value)}
                        className={inputBaseClass}
                        placeholder="Ex: 📿 ou URL do ícone"
                      />
                    </div>
                  </div>
                </div>

                {/* SECTION B: THEME MODE & 3-COLOR DESIGN SYSTEM CONFIGURATOR */}
                <div className="p-4 sm:p-5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] space-y-5">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h4 className="text-xs font-bold text-[var(--fg)] flex items-center gap-1.5">
                        <Palette size={15} className="text-[var(--primary)]" />
                        Tema Global & Paleta do Design System
                      </h4>
                      <p className="text-[11px] text-[var(--fg-muted)] font-normal mt-0.5">
                        As cores primária, secundária e de destaque controlam botões, estados ativos, badges, gráficos e documentos PDF em todo o sistema.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={handleResetBrandPalette}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer transition-colors"
                    >
                      <RotateCcw size={12} />
                      Restaurar Padrão
                    </button>
                  </div>

                  {/* Global Light / Dark Theme Switcher */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-xl bg-[var(--surface)] border border-[var(--border)]">
                    <div>
                      <div className="text-xs font-bold text-[var(--fg)]">
                        Modo de Aparência Global
                      </div>
                      <p className="text-[11px] text-[var(--fg-muted)] font-normal">
                        Alterna entre superfícies claras e escuras com contraste calibrado em todas as abas.
                      </p>
                    </div>
                    <div className="inline-flex p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleGlobalTheme('light')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          themeMode === 'light'
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                            : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        <Sun size={14} />
                        Tema Claro
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleGlobalTheme('dark')}
                        className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                          themeMode === 'dark'
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                            : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                        }`}
                      >
                        <Moon size={14} />
                        Tema Escuro
                      </button>
                    </div>
                  </div>

                  {/* Curated 3-Color Palettes */}
                  <div className="space-y-2">
                    <span className={labelBaseClass}>
                      Paletas Curadas Recomendadas
                    </span>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                      {BRAND_THEME_PRESETS.map((preset) => {
                        const isSelected =
                          previewPrimary === normalizeHex(preset.primaryColor) &&
                          previewSecondary === normalizeHex(preset.secondaryColor) &&
                          previewAccent === normalizeHex(preset.accentColor);
                        return (
                          <button
                            key={preset.id}
                            type="button"
                            onClick={() => {
                              setPrimaryColor(preset.primaryColor);
                              setSecondaryColor(preset.secondaryColor);
                              setAccentColor(preset.accentColor);
                              applyLivePalette(
                                preset.primaryColor,
                                preset.secondaryColor,
                                preset.accentColor
                              );
                            }}
                            className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer flex items-center gap-3 ${
                              isSelected
                                ? 'bg-[var(--primary-soft)] border-[var(--primary)] shadow-2xs'
                                : 'bg-[var(--surface)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                            }`}
                          >
                            <div className="flex items-center -space-x-1 shrink-0">
                              <span
                                className="w-5 h-5 rounded-full ring-2 ring-[var(--surface)]"
                                style={{ backgroundColor: preset.primaryColor }}
                              />
                              <span
                                className="w-5 h-5 rounded-full ring-2 ring-[var(--surface)]"
                                style={{ backgroundColor: preset.secondaryColor }}
                              />
                              <span
                                className="w-5 h-5 rounded-full ring-2 ring-[var(--surface)]"
                                style={{ backgroundColor: preset.accentColor }}
                              />
                            </div>
                            <div className="min-w-0 flex-1">
                              <div className="text-[11px] font-bold text-[var(--fg)] truncate flex items-center gap-1">
                                <span>{preset.name}</span>
                                {isSelected && (
                                  <Check size={12} className="text-[var(--primary)] shrink-0" />
                                )}
                              </div>
                              <div className="text-[10px] text-[var(--fg-muted)] font-normal truncate">
                                {preset.description}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Individual 3-Color Pickers */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                      <label className={labelBaseClass}>
                        Cor Principal (Ações & Foco)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={previewPrimary}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPrimaryColor(val);
                            applyLivePalette(val, previewSecondary, previewAccent);
                          }}
                          className="w-10 h-10 p-0.5 rounded-xl border border-[var(--border)] bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={primaryColor}
                          onChange={(e) => {
                            const val = e.target.value;
                            setPrimaryColor(val);
                            if (/^#([0-9A-F]{3}){1,2}$/i.test(val.trim())) {
                              applyLivePalette(val, previewSecondary, previewAccent);
                            }
                          }}
                          className={`${inputBaseClass} font-mono text-center uppercase`}
                          placeholder="#B8862A"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                      <label className={labelBaseClass}>
                        Cor Secundária (Estrutura & PDF)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={previewSecondary}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSecondaryColor(val);
                            applyLivePalette(previewPrimary, val, previewAccent);
                          }}
                          className="w-10 h-10 p-0.5 rounded-xl border border-[var(--border)] bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={secondaryColor}
                          onChange={(e) => {
                            const val = e.target.value;
                            setSecondaryColor(val);
                            if (/^#([0-9A-F]{3}){1,2}$/i.test(val.trim())) {
                              applyLivePalette(previewPrimary, val, previewAccent);
                            }
                          }}
                          className={`${inputBaseClass} font-mono text-center uppercase`}
                          placeholder="#1E293B"
                        />
                      </div>
                    </div>

                    <div className="p-3 rounded-xl bg-[var(--surface)] border border-[var(--border)] space-y-2">
                      <label className={labelBaseClass}>
                        Cor de Destaque (Indicadores & Gráficos)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={previewAccent}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAccentColor(val);
                            applyLivePalette(previewPrimary, previewSecondary, val);
                          }}
                          className="w-10 h-10 p-0.5 rounded-xl border border-[var(--border)] bg-transparent cursor-pointer shrink-0"
                        />
                        <input
                          type="text"
                          value={accentColor}
                          onChange={(e) => {
                            const val = e.target.value;
                            setAccentColor(val);
                            if (/^#([0-9A-F]{3}){1,2}$/i.test(val.trim())) {
                              applyLivePalette(previewPrimary, previewSecondary, val);
                            }
                          }}
                          className={`${inputBaseClass} font-mono text-center uppercase`}
                          placeholder="#059669"
                        />
                      </div>
                    </div>
                  </div>

                  {/* Live Visual & PDF Design System Preview Box */}
                  <div className="p-4 bg-[var(--surface)] border border-[var(--border)] rounded-xl space-y-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[var(--fg)] flex items-center gap-1.5">
                        <Sparkles size={14} className="text-[var(--primary)]" />
                        Pré-visualização em Tempo Real (Interface, Gráficos & Documentos)
                      </span>
                      <span className="text-[10px] text-[var(--fg-muted)] font-mono">
                        {previewPrimary} · {previewSecondary} · {previewAccent}
                      </span>
                    </div>

                    {/* Mini App Header Bar Preview */}
                    <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
                      <div className="flex items-center gap-2.5">
                        <BrandMark
                          logo={logo}
                          brandIcon={brandIcon}
                          name={previewBrandName}
                          size="sm"
                          variant="solid"
                        />
                        <div>
                          <div className="text-xs font-bold text-[var(--fg)] leading-tight">
                            {previewBrandName}
                          </div>
                          <div className="text-[10px] text-[var(--fg-muted)] font-semibold uppercase tracking-wider">
                            {previewTagline}
                          </div>
                        </div>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs"
                          style={{
                            backgroundColor: previewPrimary,
                            color: previewPrimaryFg,
                          }}
                        >
                          Botão Primário
                        </button>
                        <button
                          type="button"
                          className="px-3 py-1.5 rounded-lg text-[11px] font-bold shadow-xs"
                          style={{
                            backgroundColor: previewSecondary,
                            color: previewSecondaryFg,
                          }}
                        >
                          Secundário
                        </button>
                        <span
                          className="px-2.5 py-1 rounded-lg text-[10px] font-bold"
                          style={{
                            backgroundColor: `${previewAccent}1F`,
                            color: previewAccent,
                            border: `1px solid ${previewAccent}40`,
                          }}
                        >
                          Indicador Ativo
                        </span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                      <div className="p-3 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] space-y-2">
                        <span className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">
                          Hierarquia de Gráfico
                        </span>
                        <div className="flex items-end gap-1.5 h-9 pt-1">
                          <div className="flex-1 rounded-t" style={{ height: '65%', backgroundColor: previewPrimary }} />
                          <div className="flex-1 rounded-t" style={{ height: '90%', backgroundColor: previewAccent }} />
                          <div className="flex-1 rounded-t" style={{ height: '50%', backgroundColor: previewSecondary }} />
                          <div className="flex-1 rounded-t" style={{ height: '80%', backgroundColor: previewPrimary, opacity: 0.7 }} />
                          <div className="flex-1 rounded-t" style={{ height: '60%', backgroundColor: previewAccent, opacity: 0.7 }} />
                        </div>
                      </div>

                      <div className="p-3 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] space-y-2">
                        <span className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">
                          Seleção & Foco
                        </span>
                        <div
                          className="px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--surface)] text-[var(--fg)]"
                          style={{
                            border: `1.5px solid ${previewPrimary}`,
                            boxShadow: `0 0 0 3px ${previewPrimary}25`,
                          }}
                        >
                          Campo com foco ativo
                        </div>
                      </div>

                      <div className="p-3 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] space-y-2">
                        <span className="text-[9px] font-bold text-[var(--fg-subtle)] uppercase tracking-wider">
                          Cabeçalho Editorial PDF
                        </span>
                        <div className="rounded-lg overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
                          <div className="h-1.5 w-full" style={{ backgroundColor: previewPrimary }} />
                          <div className="px-2.5 py-1.5 flex items-center justify-between text-[10px] font-bold text-[var(--fg)]">
                            <span className="truncate">{previewBrandName}</span>
                            <span
                              className="px-1.5 py-0.5 rounded text-[9px]"
                              style={{
                                backgroundColor: previewSecondary,
                                color: previewSecondaryFg,
                              }}
                            >
                              PDF
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* SECTION C: COMPANY & CONTACT DETAILS */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelBaseClass}>
                      Nome da Empresa (Razão Social) *
                    </label>
                    <input
                      type="text"
                      required
                      value={companyName}
                      onChange={(e) => setCompanyName(e.target.value)}
                      className={inputBaseClass}
                      placeholder="Ex: Ateliê Sagrado Ltda"
                    />
                  </div>
                  <div>
                    <label className={labelBaseClass}>
                      CNPJ do Ateliê
                    </label>
                    <input
                      type="text"
                      value={cnpj}
                      onChange={(e) => setCnpj(e.target.value)}
                      className={inputBaseClass}
                      placeholder="Ex: 00.000.000/0001-00"
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Inscrição Estadual (IE)
                    </label>
                    <input
                      type="text"
                      value={inscricaoEstadual}
                      onChange={(e) => setInscricaoEstadual(e.target.value)}
                      className={inputBaseClass}
                      placeholder="Isento"
                    />
                  </div>
                  <div>
                    <label className={labelBaseClass}>
                      Website do Ateliê
                    </label>
                    <input
                      type="text"
                      value={website}
                      onChange={(e) => setWebsite(e.target.value)}
                      className={inputBaseClass}
                      placeholder="https://www.ateliersagrado.com"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelBaseClass}>
                      Endereço Comercial *
                    </label>
                    <input
                      type="text"
                      required
                      value={address}
                      onChange={(e) => setAddress(e.target.value)}
                      className={inputBaseClass}
                      placeholder="Rua, número, bairro, cidade - UF"
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Telefone Principal *
                    </label>
                    <input
                      type="text"
                      required
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className={inputBaseClass}
                      placeholder="(00) 00000-0000"
                    />
                  </div>
                  <div>
                    <label className={labelBaseClass}>
                      WhatsApp Comercial
                    </label>
                    <input
                      type="text"
                      value={whatsapp}
                      onChange={(e) => setWhatsapp(e.target.value)}
                      className={inputBaseClass}
                      placeholder="(00) 00000-0000"
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      E-mail para Orçamentos
                    </label>
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      className={inputBaseClass}
                      placeholder="contato@empresa.com.br"
                    />
                  </div>
                  <div>
                    <label className={labelBaseClass}>
                      Rede Social / Instagram
                    </label>
                    <input
                      type="text"
                      value={socialMedia}
                      onChange={(e) => setSocialMedia(e.target.value)}
                      className={inputBaseClass}
                      placeholder="@seuatelie"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelBaseClass}>
                      Foto Institucional (Link URL da Imagem)
                    </label>
                    <input
                      type="text"
                      value={institutionalPhoto}
                      onChange={(e) => setInstitutionalPhoto(e.target.value)}
                      className={inputBaseClass}
                      placeholder="https://... (URL da imagem institucional)"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelBaseClass}>
                      Slogan / Assinatura Comercial (Ex: Artesanato com Amor)
                    </label>
                    <input
                      type="text"
                      value={slogan}
                      onChange={(e) => setSlogan(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelBaseClass}>
                      Frase de Rodapé para Impressões e PDFs
                    </label>
                    <input
                      type="text"
                      value={phrases}
                      onChange={(e) => setPhrases(e.target.value)}
                      className={`${inputBaseClass} italic`}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex justify-end">
                  <Button type="submit" variant="primary" size="md" leftIcon={<Save size={15} />}>
                    Salvar Identidade & Tema
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 2: PARÂMETROS DO MOTOR FINANCEIRO */}
          {activeTab === 'financial' && canManageSettings && (
            <div className="space-y-5">
              <div className="border-b border-[var(--border)] pb-3">
                <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                  Motor de Precificação & Finanças
                </h3>
                <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  Parâmetros centrais para cálculo de custos operacionais, impostos e rentabilidade ideal.
                </p>
              </div>

              <form
                onSubmit={handleSaveFinancial}
                className="space-y-4 text-xs font-semibold"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelBaseClass}>
                      Valor da Hora do Artesão (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={laborHourlyRate}
                      onChange={(e) => setLaborHourlyRate(Number(e.target.value))}
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                    <span className="text-[10px] text-[var(--fg-subtle)] font-normal mt-1 block">
                      Base para o cálculo de mão de obra direta.
                    </span>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Custos Indiretos Fixos Padrão (R$)
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      value={indirectCosts}
                      onChange={(e) => setIndirectCosts(Number(e.target.value))}
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                    <span className="text-[10px] text-[var(--fg-subtle)] font-normal mt-1 block">
                      Apoio a despesas com energia, cola e embalagens secundárias.
                    </span>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Margem de Lucro Padrão (%)
                    </label>
                    <input
                      type="number"
                      value={defaultMarginPercent}
                      onChange={(e) =>
                        setDefaultMarginPercent(Number(e.target.value))
                      }
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Margem Mínima Aceitável (%)
                    </label>
                    <input
                      type="number"
                      value={minMarginPercent}
                      onChange={(e) =>
                        setMinMarginPercent(Number(e.target.value))
                      }
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Margem Ideal Almejada (%)
                    </label>
                    <input
                      type="number"
                      value={idealMarginPercent}
                      onChange={(e) =>
                        setIdealMarginPercent(Number(e.target.value))
                      }
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Percentual de Impostos Médio (%)
                    </label>
                    <input
                      type="number"
                      value={taxPercent}
                      onChange={(e) => setTaxPercent(Number(e.target.value))}
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Comissão Comercial de Vendedores (%)
                    </label>
                    <input
                      type="number"
                      value={commissionPercent}
                      onChange={(e) =>
                        setCommissionPercent(Number(e.target.value))
                      }
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Desconto Padrão Autorizado (%)
                    </label>
                    <input
                      type="number"
                      value={defaultDiscountPercent}
                      onChange={(e) =>
                        setDefaultDiscountPercent(Number(e.target.value))
                      }
                      className={`${inputBaseClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex justify-end">
                  <Button type="submit" variant="primary" size="md" leftIcon={<Save size={15} />}>
                    Salvar Margens e Custos
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 3: DOCUMENTOS EMITIDOS */}
          {activeTab === 'documents' && canManageSettings && (
            <div className="space-y-5">
              <div className="border-b border-[var(--border)] pb-3">
                <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                  Customização de Documentos & Recibos
                </h3>
                <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  Configure cabeçalho, termos comerciais e rodapé exibidos em orçamentos, pedidos e relatórios PDF.
                </p>
              </div>

              <form
                onSubmit={handleSaveDocuments}
                className="space-y-4 text-xs font-semibold"
              >
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <label className={labelBaseClass}>
                      Logotipo Opcional do Documento (Emoji ou URL)
                    </label>
                    <input
                      type="text"
                      value={docLogo}
                      onChange={(e) => setDocLogo(e.target.value)}
                      className={inputBaseClass}
                      placeholder="Se vazio, usa automaticamente o logotipo principal"
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Título / Subtítulo do Cabeçalho Comercial
                    </label>
                    <input
                      type="text"
                      value={docHeader}
                      onChange={(e) => setDocHeader(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Mensagem Final de Encerramento
                    </label>
                    <input
                      type="text"
                      value={docFinalMessage}
                      onChange={(e) => setDocFinalMessage(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Assinatura Padrão de Encerramento
                    </label>
                    <input
                      type="text"
                      value={docSignature}
                      onChange={(e) => setDocSignature(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Garantia / Notas e Termos Comerciais
                    </label>
                    <textarea
                      rows={3}
                      value={docNotes}
                      onChange={(e) => setDocNotes(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Rodapé Padrão de Agradecimento
                    </label>
                    <input
                      type="text"
                      value={docFooter}
                      onChange={(e) => setDocFooter(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex justify-end">
                  <Button type="submit" variant="primary" size="md" leftIcon={<Save size={15} />}>
                    Gravar Textos e Cláusulas
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 4: PREFERÊNCIAS DA CONTA & SISTEMA */}
          {activeTab === 'system' && canManageSettings && (
            <div className="space-y-5">
              <div className="border-b border-[var(--border)] pb-3">
                <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                  Preferências & Configurações da Conta e Sistema
                </h3>
                <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  Controles de moeda, formato de data, alertas automáticos, idioma e rotinas de backups.
                </p>
              </div>

              <form
                onSubmit={handleSaveSystem}
                className="space-y-4 text-xs font-semibold"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={labelBaseClass}>
                      Padrão Monetário / Moeda
                    </label>
                    <select
                      value={currencyFormat}
                      onChange={(e) => setCurrencyFormat(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="BRL">Real Brasileiro (R$)</option>
                      <option value="USD">Dólar Americano (US$)</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Formatos de Data
                    </label>
                    <select
                      value={dateFormat}
                      onChange={(e) => setDateFormat(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                      <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Modelo de Numeração de Pedidos
                    </label>
                    <input
                      type="text"
                      value={autoNumberingPattern}
                      onChange={(e) => setAutoNumberingPattern(e.target.value)}
                      className={`${inputBaseClass} font-mono`}
                    />
                    <span className="text-[10px] text-[var(--fg-subtle)] font-normal mt-1 block">
                      Sequencial ex: PED-2026-0001
                    </span>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Rotinas de Segurança (Backup)
                    </label>
                    <select
                      value={backupFrequency}
                      onChange={(e) =>
                        setBackupFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')
                      }
                      className={inputBaseClass}
                    >
                      <option value="daily">Backup Diário Automático</option>
                      <option value="weekly">
                        Backup Semanal (Recomendado)
                      </option>
                      <option value="monthly">Backup Mensal</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Idioma Padrão
                    </label>
                    <select
                      value={language}
                      onChange={(e) => setLanguage(e.target.value)}
                      className={inputBaseClass}
                    >
                      <option value="pt-BR">Português (Brasil)</option>
                      <option value="en-US">English (US)</option>
                    </select>
                  </div>

                  <div>
                    <label className={labelBaseClass}>
                      Alertas de Sistema
                    </label>
                    <select
                      value={notificationsEnabled ? 'yes' : 'no'}
                      onChange={(e) =>
                        setNotificationsEnabled(e.target.value === 'yes')
                      }
                      className={inputBaseClass}
                    >
                      <option value="yes">
                        Habilitar Sons e Notificações Flutuantes
                      </option>
                      <option value="no">
                        Silenciar Todas as Notificações
                      </option>
                    </select>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row justify-between items-stretch sm:items-center gap-3">
                  <Button
                    type="button"
                    variant="danger"
                    size="md"
                    onClick={() => setShowResetConfirm(true)}
                  >
                    Resetar Todo o Sistema
                  </Button>
                  <Button type="submit" variant="primary" size="md" leftIcon={<Save size={15} />}>
                    Gravar Definições
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 5: MEU PERFIL (DADOS & PERSONALIZAÇÃO) */}
          {activeTab === 'profile' && (
            <div className="space-y-6">
              <div className="border-b border-[var(--border)] pb-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                    Dados & Personalização do Perfil
                  </h3>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Suas informações de operador, foto de identificação e rastreabilidade no sistema.
                  </p>
                </div>
                {authUser?.createdAt && (
                  <span className="text-[11px] text-[var(--fg-subtle)] font-mono">
                    Membro desde {formatDateBR(authUser.createdAt, 'Hoje')}
                  </span>
                )}
              </div>

              <form
                onSubmit={handleSaveProfile}
                className="space-y-5 text-xs font-semibold"
              >
                {/* Avatar & Identity Header */}
                <div className="flex flex-col sm:flex-row items-center gap-4 bg-[var(--surface-subtle)] p-4 rounded-2xl border border-[var(--border)]">
                  <div className="relative group shrink-0">
                    <div className="w-20 h-20 rounded-2xl overflow-hidden border-2 border-[var(--primary-soft-border)] bg-[var(--primary-soft)] text-[var(--primary)] font-bold text-2xl flex items-center justify-center shadow-xs">
                      {profilePhoto ? (
                        <img
                          src={profilePhoto}
                          alt={profileName || 'Avatar'}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span>
                          {(profileName || 'A').charAt(0).toUpperCase()}
                        </span>
                      )}
                    </div>
                    <label
                      className="absolute -bottom-1.5 -right-1.5 p-2 bg-[var(--primary)] text-[var(--primary-foreground)] rounded-xl cursor-pointer shadow-md hover:opacity-90 transition-all"
                      title="Enviar foto do dispositivo"
                    >
                      <Camera size={14} />
                      <input
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={handleAvatarSelect}
                      />
                    </label>
                  </div>

                  <div className="flex-1 min-w-0 space-y-1 text-center sm:text-left">
                    <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] truncate">
                      {profileName || 'Nome Completo'}
                    </h4>
                    <p className="text-[11px] text-[var(--fg-muted)] font-normal truncate">
                      {profileEmail}
                    </p>
                    <div className="pt-1 flex flex-wrap items-center justify-center sm:justify-start gap-2 text-[11px] text-[var(--primary)]">
                      <span className="font-bold">{roleBadgeLabel}</span>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className={`${labelBaseClass} flex items-center gap-1`}>
                      <User size={12} className="text-[var(--primary)]" /> Nome Completo *
                    </label>
                    <input
                      type="text"
                      required
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={`${labelBaseClass} flex items-center gap-1`}>
                      <Mail size={12} className="text-[var(--primary)]" /> E-mail de Trabalho *
                    </label>
                    <input
                      type="email"
                      required
                      value={profileEmail}
                      onChange={(e) => setProfileEmail(e.target.value)}
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={`${labelBaseClass} flex items-center gap-1`}>
                      <Phone size={12} className="text-[var(--primary)]" /> Telefone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={profilePhone}
                      onChange={(e) => setProfilePhone(e.target.value)}
                      placeholder="(11) 99999-8888"
                      className={inputBaseClass}
                    />
                  </div>

                  <div>
                    <label className={`${labelBaseClass} flex items-center gap-1`}>
                      <Building2 size={12} className="text-[var(--primary)]" /> Empresa / Ateliê Vinculado
                    </label>
                    <input
                      type="text"
                      value={profileCompany}
                      onChange={(e) => setProfileCompany(e.target.value)}
                      placeholder="Ex: Ateliê Sagrado"
                      className={inputBaseClass}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className={labelBaseClass}>
                      URL da Imagem de Perfil (Opcional)
                    </label>
                    <input
                      type="text"
                      value={profilePhoto}
                      onChange={(e) => setProfilePhoto(e.target.value)}
                      placeholder="https://... ou use o ícone de câmera acima"
                      className={inputBaseClass}
                    />
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border)] flex justify-end">
                  <Button
                    type="submit"
                    variant="primary"
                    size="md"
                    isLoading={isSavingProfile}
                    leftIcon={<Save size={15} />}
                  >
                    Salvar Dados do Perfil
                  </Button>
                </div>
              </form>
            </div>
          )}

          {/* TAB 6: SEGURANÇA, SESSÕES, 2FA & PERMISSÕES */}
          {activeTab === 'security' && (
            <div className="space-y-6">
              <div className="border-b border-[var(--border)] pb-3.5">
                <h3 className="font-bold tracking-tight text-base text-[var(--fg)]">
                  Segurança, Autenticação & Permissões
                </h3>
                <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                  Altere sua senha de acesso, gerencie proteção em duas etapas (2FA), sessões conectadas e permissões do perfil.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
                {/* Change Password Box */}
                <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] space-y-4">
                  <h4 className="text-sm font-bold text-[var(--fg)] flex items-center gap-2 pb-2.5 border-b border-[var(--border)]">
                    <KeyRound size={16} className="text-[var(--primary)]" />
                    Alterar Senha de Acesso
                  </h4>

                  <form onSubmit={handlePasswordSubmit} className="space-y-3 text-xs">
                    {authUser && (
                      <div>
                        <label className={labelBaseClass}>
                          Senha Atual
                        </label>
                        <input
                          type={showPass ? 'text' : 'password'}
                          value={currentPass}
                          onChange={(e) => setCurrentPass(e.target.value)}
                          placeholder="Sua senha atual"
                          required
                          className={inputBaseClass}
                        />
                      </div>
                    )}

                    <div>
                      <label className={labelBaseClass}>
                        Nova Senha Secreta
                      </label>
                      <div className="relative">
                        <input
                          type={showPass ? 'text' : 'password'}
                          value={newPassword}
                          onChange={(e) => setNewPassword(e.target.value)}
                          placeholder="Mínimo 6 caracteres"
                          required
                          className={`${inputBaseClass} pr-10 font-mono`}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPass(!showPass)}
                          className="absolute right-3 top-2.5 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-pointer"
                          aria-label={showPass ? 'Ocultar senhas' : 'Mostrar senhas'}
                        >
                          {showPass ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className={labelBaseClass}>
                        Confirmar Nova Senha
                      </label>
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={confirmNewPassword}
                        onChange={(e) => setConfirmNewPassword(e.target.value)}
                        placeholder="Repita a nova senha"
                        required
                        className={`${inputBaseClass} font-mono`}
                      />
                    </div>

                    <Button
                      type="submit"
                      variant="primary"
                      size="md"
                      isLoading={loadingPass}
                      fullWidth
                    >
                      Atualizar Senha de Acesso
                    </Button>
                  </form>

                  {/* 2FA Toggle Card */}
                  <div className="pt-3 border-t border-[var(--border)] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div>
                      <h5 className="text-xs font-bold text-[var(--fg)] flex items-center gap-1.5">
                        <ShieldCheck size={15} className="text-[var(--primary)]" />
                        Autenticação em Duas Etapas (2FA)
                      </h5>
                      <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                        Exija confirmação adicional ao acessar o sistema.
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant={twoFactor ? 'success' : 'secondary'}
                      size="sm"
                      onClick={() => {
                        setTwoFactor((prev) => {
                          const next = !prev;
                          toast.success(
                            'Configuração 2FA',
                            next
                              ? '2FA Ativado com Sucesso!'
                              : '2FA Desativado.'
                          );
                          return next;
                        });
                      }}
                    >
                      {twoFactor ? 'Ativado' : 'Ativar 2FA'}
                    </Button>
                  </div>
                </div>

                {/* Active Sessions Box */}
                <div className="p-4 sm:p-5 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] flex flex-col justify-between gap-4">
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-2.5 border-b border-[var(--border)]">
                      <div>
                        <h4 className="text-sm font-bold text-[var(--fg)] flex items-center gap-2">
                          <Laptop size={16} className="text-[var(--primary)] shrink-0" />
                          Sessões & Dispositivos Conectados
                        </h4>
                        <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                          Aparelhos com sessão ativa no ERP.
                        </p>
                      </div>

                      {activeSessions.length > 1 && (
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={handleRevokeAllOthers}
                          leftIcon={<LogOut size={13} />}
                        >
                          Desconectar Outros
                        </Button>
                      )}
                    </div>

                    <div className="space-y-2.5">
                      {activeSessions.length === 0 ? (
                        <p className="text-xs text-[var(--fg-muted)] py-4 text-center">
                          Apenas a sessão atual deste navegador está conectada.
                        </p>
                      ) : (
                        activeSessions.map((sess) => (
                          <div
                            key={sess.id}
                            className={`p-3 rounded-xl border transition-all flex items-start justify-between gap-3 text-xs erp-card-hover ${
                              sess.isCurrent
                                ? 'bg-[var(--primary-soft)] border-[var(--primary-soft-border)]'
                                : 'bg-[var(--surface)] border-[var(--border)]'
                            }`}
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <div className="w-8 h-8 rounded-lg bg-[var(--surface)] border border-[var(--border)] flex items-center justify-center shrink-0 mt-0.5 text-[var(--fg-secondary)]">
                                {sess.device.includes('Smartphone') ? (
                                  <Smartphone size={16} />
                                ) : (
                                  <Laptop size={16} />
                                )}
                              </div>
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className="font-bold text-[var(--fg)] truncate">
                                    {sess.device}
                                  </span>
                                  {sess.isCurrent && (
                                    <span className="text-[10px] font-bold text-[var(--primary)] shrink-0">
                                      · Este Dispositivo
                                    </span>
                                  )}
                                </div>
                                <p className="text-[var(--fg-muted)] text-[11px] mt-0.5 flex items-center gap-1">
                                  <Globe
                                    size={11}
                                    className="text-[var(--fg-subtle)] shrink-0"
                                  />{' '}
                                  {sess.ipAddress}
                                </p>
                                <p className="text-[var(--fg-subtle)] text-[10px] mt-0.5 font-mono tabular-nums">
                                  Último acesso:{' '}
                                  {new Date(sess.updatedAt).toLocaleString(
                                    'pt-BR'
                                  )}
                                </p>
                              </div>
                            </div>

                            {!sess.isCurrent && (
                              <button
                                type="button"
                                onClick={() => handleRevokeSession(sess.id)}
                                title="Encerrar esta sessão"
                                className="w-9 h-9 flex items-center justify-center hover:bg-rose-500/15 rounded-xl text-rose-500 transition-all cursor-pointer shrink-0"
                              >
                                <Trash2 size={15} />
                              </button>
                            )}
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--fg-subtle)] leading-relaxed">
                    Se não reconhecer alguma conexão recente, encerre a sessão imediatamente e altere sua senha.
                  </p>
                </div>
              </div>

              {/* RBAC Permissions Matrix */}
              {Object.keys(permissions).length > 0 && (
                <div className="pt-4 border-t border-[var(--border)] space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <h4 className="text-xs font-bold text-[var(--fg)] flex items-center gap-2">
                      <Lock size={14} className="text-[var(--primary)]" />
                      Permissões de Acesso por Módulo (RBAC)
                    </h4>
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      Perfil: <strong className="text-[var(--fg)]">{roleBadgeLabel}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2.5">
                    {Object.entries(permissions).map(([key, enabled]) => (
                      <div
                        key={key}
                        className={`px-3 py-2.5 rounded-xl border text-xs flex items-center justify-between ${
                          enabled
                            ? 'bg-emerald-500/10 border-emerald-500/25 text-[var(--fg)] font-medium'
                            : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-subtle)] opacity-70'
                        }`}
                      >
                        <span className="font-mono text-[11px] font-bold truncate mr-2">
                          {key}
                        </span>
                        {enabled ? (
                          <CheckCircle2
                            size={15}
                            className="text-emerald-500 shrink-0"
                          />
                        ) : (
                          <span className="text-[10px] font-bold text-[var(--fg-subtle)] shrink-0">
                            Restrito
                          </span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: ASSINATURA & PLANO */}
          {activeTab === 'subscription' && canManageSubscription && (
            <SubscriptionBillingView onNavigate={onViewChange} />
          )}
        </div>
      </MotionReveal>

      <ConfirmDialog
        isOpen={showResetConfirm}
        onClose={() => setShowResetConfirm(false)}
        onConfirm={() => {
          setShowResetConfirm(false);
          resetSystem();
        }}
        title="Resetar Todo o Sistema?"
        description="Atenção: isso irá apagar todos os registros de clientes, vendas, estoque, transações financeiras e redefinir o sistema ao estado inicial de primeiro acesso. Deseja continuar?"
        confirmText="Sim, Resetar Sistema"
        cancelText="Cancelar"
        variant="danger"
      />
    </div>
  );
};
