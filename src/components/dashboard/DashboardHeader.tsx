import React, { useState, useEffect } from 'react';
import {
  Users,
  Sparkles,
  FileText,
  Edit2,
  Check,
  Plus,
  ArrowUpRight,
} from 'lucide-react';
import { useDb } from '../../context/DbContext';
import { Order, Quote } from '../../types/erp';
import { getTodayLocalIso, toDateIsoPrefix } from '../../utils/date';
import { BrandMark, Button } from '../ui';

interface DashboardHeaderProps {
  onQuickAction: (actionType: 'order' | 'client' | 'product' | 'quote') => void;
  activeOrders: Order[];
  quotes: Quote[];
  bannerConfig: BannerConfig;
  setBannerConfig: React.Dispatch<React.SetStateAction<BannerConfig>>;
}

export interface BannerConfig {
  title: string;
  description: string;
  highlightColor: string;
  bgImage: string;
  showBanner: boolean;
  showBtn1: boolean;
  btn1Text: string;
  btn1Icon: string;
  showBtn2: boolean;
  btn2Text: string;
  btn2Icon: string;
  showBtn3: boolean;
  btn3Text: string;
  btn3Icon: string;
  showBtn4: boolean;
  btn4Text: string;
  btn4Icon: string;
}

export const DEFAULT_BANNER: BannerConfig = {
  title: 'Painel Executivo do Ateliê',
  description:
    'Acompanhe sua produção artesanal, nível de insumos, cronograma de entregas e fluxo financeiro em tempo real.',
  highlightColor: '#B8862A',
  bgImage: '',
  showBanner: true,
  showBtn1: true,
  btn1Text: 'Novo Pedido',
  btn1Icon: 'ShoppingCart',
  showBtn2: true,
  btn2Text: 'Novo Cliente',
  btn2Icon: 'Users',
  showBtn3: true,
  btn3Text: 'Novo Produto',
  btn3Icon: 'Sparkles',
  showBtn4: true,
  btn4Text: 'Orçamento',
  btn4Icon: 'DollarSign',
};

export const DashboardHeader: React.FC<DashboardHeaderProps> = ({
  onQuickAction,
  activeOrders,
  quotes,
  bannerConfig,
}) => {
  const { settings, updateSettings, user } = useDb();
  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';
  const brandTagline = settings?.systemTagline || 'ERP ARTESANAL';
  const [isEditingName, setIsEditingName] = useState(false);
  const [companyNameInput, setCompanyNameInput] = useState(brandName);

  useEffect(() => {
    setCompanyNameInput(brandName);
  }, [brandName]);

  const getGreeting = () => {
    const hour = new Date().getHours();
    let periodGreeting = 'Bom dia';
    if (hour >= 12 && hour < 18) periodGreeting = 'Boa tarde';
    else if (hour >= 18 || hour < 5) periodGreeting = 'Boa noite';
    return `Salve Maria, ${periodGreeting}`;
  };

  const handleSaveCompanyName = () => {
    const trimmed = companyNameInput.trim();
    if (trimmed) {
      updateSettings({ companyName: trimmed, nomeFantasia: trimmed });
      setIsEditingName(false);
    }
  };

  const formattedDate = new Date().toLocaleDateString('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
  const capitalizedDate = formattedDate.charAt(0).toUpperCase() + formattedDate.slice(1);

  const todayStr = getTodayLocalIso();
  const nonCancelledOrders = activeOrders.filter((o) => !o.isCancelled && o.status !== 'cancelled');
  const inProductionCount = nonCancelledOrders.filter((o) =>
    ['production', 'finishing'].includes(o.status)
  ).length;
  const deliveriesTodayCount = nonCancelledOrders.filter(
    (o) => toDateIsoPrefix(o.dueDate) === todayStr
  ).length;
  const pendingQuotesCount = quotes.filter((q) => !q.isDeleted && q.status === 'pending').length;

  const firstName = (user?.name || settings?.userName || '').split(' ')[0];

  const handleAction = (btnIcon: string) => {
    if (btnIcon === 'ShoppingCart') onQuickAction('order');
    else if (btnIcon === 'Users') onQuickAction('client');
    else if (btnIcon === 'Sparkles') onQuickAction('product');
    else if (btnIcon === 'DollarSign') onQuickAction('quote');
  };

  const quickActions = [
    bannerConfig.showBtn1 && {
      key: 'btn1',
      iconKey: bannerConfig.btn1Icon,
      label: bannerConfig.btn1Text,
      icon: <Plus size={18} />,
      primary: true,
    },
    bannerConfig.showBtn2 && {
      key: 'btn2',
      iconKey: bannerConfig.btn2Icon,
      label: bannerConfig.btn2Text,
      icon: <Users size={16} />,
      primary: false,
    },
    bannerConfig.showBtn3 && {
      key: 'btn3',
      iconKey: bannerConfig.btn3Icon,
      label: bannerConfig.btn3Text,
      icon: <Sparkles size={16} />,
      primary: false,
    },
    bannerConfig.showBtn4 && {
      key: 'btn4',
      iconKey: bannerConfig.btn4Icon,
      label: bannerConfig.btn4Text,
      icon: <FileText size={16} />,
      primary: false,
    },
  ].filter(Boolean) as Array<{
    key: string;
    iconKey: string;
    label: string;
    icon: React.ReactNode;
    primary: boolean;
  }>;

  return (
    <div className="space-y-4 no-print">
      <div
        className="relative overflow-hidden rounded-2xl border border-[var(--border)] bg-[var(--surface)] px-4 py-4 sm:px-7 sm:py-6 transition-colors shadow-[var(--shadow-card)]"
        style={
          bannerConfig.showBanner && bannerConfig.bgImage
            ? {
                backgroundImage: `url(${bannerConfig.bgImage})`,
                backgroundSize: 'cover',
                backgroundPosition: 'center',
              }
            : undefined
        }
      >
        {bannerConfig.showBanner && bannerConfig.bgImage && (
          <div
            className="pointer-events-none absolute inset-0 bg-[var(--surface)]/92 backdrop-blur-[2px]"
            aria-hidden="true"
          />
        )}

        {!bannerConfig.bgImage && (
          <div
            className="pointer-events-none absolute -top-24 -right-20 w-64 h-64 rounded-full bg-[var(--primary-soft)] blur-3xl opacity-60"
            aria-hidden="true"
          />
        )}

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 sm:gap-5 relative z-10">
          <div className="space-y-2 min-w-0">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] sm:text-xs text-[var(--fg-muted)]">
              <span className="font-semibold text-[var(--primary)]">
                {getGreeting()}
              </span>
              <span aria-hidden="true">·</span>
              <span>{capitalizedDate}</span>
              <span className="hidden min-[420px]:inline" aria-hidden="true">·</span>
              <span className="tabular-nums font-mono text-[11px] text-[var(--fg-muted)]">
                {inProductionCount} em produção / {deliveriesTodayCount} para hoje
              </span>
            </div>

            <div className="flex items-center gap-3 flex-wrap">
              <BrandMark
                logo={settings?.logo || settings?.docLogo}
                brandIcon={settings?.brandIcon}
                name={brandName}
                size="md"
                variant="soft"
              />

              {isEditingName ? (
                <div className="flex items-center gap-1.5 flex-1 sm:flex-initial min-w-0">
                  <input
                    type="text"
                    value={companyNameInput}
                    onChange={(e) => setCompanyNameInput(e.target.value)}
                    className="flex-1 sm:flex-initial min-w-0 px-3 py-1.5 text-base sm:text-lg font-semibold border border-[var(--input-border)] rounded-xl text-[var(--fg)] bg-[var(--input-bg)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                    autoFocus
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') handleSaveCompanyName();
                      if (e.key === 'Escape') setIsEditingName(false);
                    }}
                  />
                  <button
                    type="button"
                    onClick={handleSaveCompanyName}
                    className="w-9 h-9 bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] rounded-xl hover:brightness-95 transition-all cursor-pointer flex items-center justify-center shrink-0"
                    title="Salvar nome do ateliê"
                  >
                    <Check size={15} />
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-2 min-w-0">
                  <div className="min-w-0">
                    <h1 className="text-xl sm:text-[26px] font-bold tracking-tight text-[var(--fg)] leading-tight truncate">
                      {firstName ? `Bem-vindo de volta, ${firstName}` : brandName}
                    </h1>
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-[var(--fg-subtle)] block">
                      {brandName} · {brandTagline}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setIsEditingName(true)}
                    className="w-8 h-8 flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] rounded-lg transition-colors cursor-pointer shrink-0"
                    title={`Editar nome (${brandName})`}
                    aria-label="Editar nome do ateliê"
                  >
                    <Edit2 size={14} />
                  </button>
                </div>
              )}
            </div>

            {bannerConfig.showBanner && (
              <p className="text-xs sm:text-[13px] text-[var(--fg-muted)] max-w-2xl leading-relaxed">
                <span className="font-semibold text-[var(--fg)]">{brandName}</span>{' '}
                — {bannerConfig.description}
                {pendingQuotesCount > 0 && (
                  <span className="ml-1.5 text-amber-700 dark:text-amber-300 font-medium">
                    ({pendingQuotesCount} orçamento{pendingQuotesCount > 1 ? 's' : ''} aguardando retorno)
                  </span>
                )}
              </p>
            )}
          </div>

          {bannerConfig.showBanner && (
            <>
              <div className="hidden sm:flex flex-wrap items-center gap-2 shrink-0">
                {bannerConfig.showBtn2 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAction(bannerConfig.btn2Icon)}
                    leftIcon={<Users size={13} />}
                  >
                    {bannerConfig.btn2Text}
                  </Button>
                )}

                {bannerConfig.showBtn3 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAction(bannerConfig.btn3Icon)}
                    leftIcon={<Sparkles size={13} />}
                  >
                    {bannerConfig.btn3Text}
                  </Button>
                )}

                {bannerConfig.showBtn4 && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => handleAction(bannerConfig.btn4Icon)}
                    leftIcon={<FileText size={13} />}
                  >
                    {bannerConfig.btn4Text}
                  </Button>
                )}

                {bannerConfig.showBtn1 && (
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => handleAction(bannerConfig.btn1Icon)}
                    leftIcon={<Plus size={14} />}
                    rightIcon={<ArrowUpRight size={13} className="opacity-75" />}
                  >
                    {bannerConfig.btn1Text}
                  </Button>
                )}
              </div>

              {quickActions.length > 0 && (
                <div className="grid grid-cols-4 gap-2 pt-2 border-t border-[var(--border-subtle)] sm:hidden">
                  {quickActions.map((act) => (
                    <button
                      key={act.key}
                      type="button"
                      onClick={() => handleAction(act.iconKey)}
                      className="flex flex-col items-center gap-1.5 py-1.5 rounded-xl active:scale-95 transition-transform cursor-pointer"
                    >
                      <span
                        className={`w-11 h-11 rounded-2xl flex items-center justify-center transition-all ${
                          act.primary
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                            : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] border border-[var(--border)]'
                        }`}
                      >
                        {act.icon}
                      </span>
                      <span className="text-[11px] font-semibold text-[var(--fg-secondary)] text-center leading-tight line-clamp-1">
                        {act.label.replace('Novo ', '')}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};
