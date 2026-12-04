import React, { useState, useMemo } from 'react';
import { useSubscription } from '../../hooks/useSubscription';
import { useDb } from '../../context/DbContext';
import { toast } from '../Toast';
import { Pagination } from '../Pagination';
import { formatDateBR as formatSafeDateBR } from '../../utils/date';
import {
  Sparkles,
  CheckCircle,
  ShieldCheck,
  Check,
  Printer,
  Package,
  ShoppingCart,
  FileText,
  Users,
  Hammer,
  RotateCw,
  AlertTriangle,
  Clock,
  Calendar,
  Zap,
  Info,
  BadgePercent,
  ArrowUpRight,
} from 'lucide-react';
import { BillingInvoice, BillingCycle } from '../../domain/types/auth';
import { MotionReveal, AnimatedMetric } from '../ui/MotionPrimitives';
import { Card, Button, Badge, Modal, BrandMark } from '../ui';

interface CycleOption {
  cycle: BillingCycle;
  name: string;
  durationLabel: string;
  durationDays: number;
  totalPrice: number;
  monthlyEquivalent: number;
  discountPercent: number;
  discountSavings: number;
  badge?: string;
  popular?: boolean;
}

const CYCLE_OPTIONS: CycleOption[] = [
  {
    cycle: 'monthly',
    name: 'Mensal',
    durationLabel: '30 dias de acesso',
    durationDays: 30,
    totalPrice: 49.9,
    monthlyEquivalent: 49.9,
    discountPercent: 0,
    discountSavings: 0,
    badge: 'Ciclo Padrão',
  },
  {
    cycle: 'quarterly',
    name: 'Trimestral',
    durationLabel: '90 dias (3 meses)',
    durationDays: 90,
    totalPrice: 134.7,
    monthlyEquivalent: 44.9,
    discountPercent: 10,
    discountSavings: 15.0,
    badge: '10% de Desconto',
  },
  {
    cycle: 'semiannual',
    name: 'Semestral',
    durationLabel: '180 dias (6 meses)',
    durationDays: 180,
    totalPrice: 239.5,
    monthlyEquivalent: 39.9,
    discountPercent: 20,
    discountSavings: 59.9,
    badge: '20% OFF · Mais Popular',
    popular: true,
  },
  {
    cycle: 'annual',
    name: 'Anual',
    durationLabel: '365 dias (12 meses)',
    durationDays: 365,
    totalPrice: 419.0,
    monthlyEquivalent: 34.9,
    discountPercent: 30,
    discountSavings: 179.8,
    badge: '30% OFF · Maior Economia',
  },
];

interface SubscriptionBillingViewProps {
  onNavigate?: (view: string) => void;
}

export const SubscriptionBillingView: React.FC<SubscriptionBillingViewProps> = ({ onNavigate }) => {
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices'>('overview');
  const [selectedCycle, setSelectedCycle] = useState<BillingCycle>('monthly');
  const [isRenewing, setIsRenewing] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);

  const {
    subscription,
    invoices,
    daysUntilRenewal,
    isExpired,
    renewSubscription,
    simulateStatus,
  } = useSubscription();

  const { products, orders, quotes, inventory, clients, settings } = useDb();

  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';

  const [selectedInvoice, setSelectedInvoice] = useState<BillingInvoice | null>(null);
  const [invoiceFilterYear, setInvoiceFilterYear] = useState<string>('all');

  const activeProducts = useMemo(() => (products || []).filter((p) => !p.isDeleted), [products]);
  const activeOrders = useMemo(() => (orders || []).filter((o) => !o.isDeleted), [orders]);
  const activeQuotes = useMemo(() => (quotes || []).filter((q) => !q.isDeleted), [quotes]);
  const activeClients = useMemo(() => (clients || []).filter((c) => !c.isDeleted), [clients]);
  const activeInventory = useMemo(() => (inventory || []).filter((i) => !i.isDeleted), [inventory]);

  const activeCycleOption = CYCLE_OPTIONS.find((c) => c.cycle === selectedCycle) || CYCLE_OPTIONS[0];

  const currentDaysLeft = isExpired ? 0 : Math.max(0, daysUntilRenewal);
  const totalDaysInCurrentCycle =
    subscription?.billingCycle === 'annual'
      ? 365
      : subscription?.billingCycle === 'semiannual'
        ? 180
        : subscription?.billingCycle === 'quarterly'
          ? 90
          : 30;

  const progressPercent = Math.min(100, Math.max(5, Math.round((currentDaysLeft / totalDaysInCurrentCycle) * 100)));

  const formatDateBR = (iso?: string) => formatSafeDateBR(iso, '--/--/----');

  const handleExecuteRenewal = async () => {
    setIsRenewing(true);
    try {
      const checkoutRes = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'subscription',
          billingCycle: selectedCycle,
          tenantId: subscription?.organizationId || 'tenant_atelie_sagrado',
        }),
      });

      if (checkoutRes.ok) {
        const checkoutData = await checkoutRes.json();
        if (checkoutData?.provider === 'stripe' && checkoutData?.url) {
          window.location.assign(checkoutData.url);
          return;
        }
      }

      await renewSubscription(selectedCycle);
      toast.success(
        'Assinatura Renovada com Sucesso!',
        `Seu plano foi renovado no ciclo ${activeCycleOption.name} (+${activeCycleOption.durationDays} dias). Acesso integral garantido!`
      );
      setShowConfirmModal(false);
    } catch {
      toast.error('Erro ao Renovar', 'Não foi possível renovar a assinatura no momento.');
    } finally {
      setIsRenewing(false);
    }
  };

  const handleSimulateExpired = async () => {
    try {
      await simulateStatus('expired');
      toast.warning(
        'Modo Limitado Ativado (Simulação)',
        'A assinatura foi marcada como expirada para testar o comportamento do Modo Limitado.'
      );
    } catch {
      toast.error('Erro', 'Não foi possível alterar o status.');
    }
  };

  const handleRestoreActive = async () => {
    try {
      await simulateStatus('active');
      toast.success(
        'Assinatura Reativada!',
        'Sua assinatura de 30 dias está ativa novamente com acesso completo a todos os recursos.'
      );
    } catch {
      toast.error('Erro', 'Não foi possível reativar.');
    }
  };

  const invoiceYears = useMemo(() => {
    const currentYear = String(new Date().getFullYear());
    const years = new Set<string>([currentYear]);
    (invoices || []).forEach((inv) => {
      const yr = (inv.date || '').slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [invoices]);

  const filteredInvoices = (invoices || []).filter((inv) => {
    if (invoiceFilterYear === 'all') return true;
    return (inv.date || '').startsWith(invoiceFilterYear);
  });

  const [invoicesPage, setInvoicesPage] = useState(1);
  const [invoicesPerPage, setInvoicesPerPage] = useState(5);
  const paginatedInvoices = filteredInvoices.slice(
    (invoicesPage - 1) * invoicesPerPage,
    invoicesPage * invoicesPerPage
  );

  return (
    <div className="space-y-6 pb-12 font-sans select-none">
      {/* Top Header & Tab Navigation Bar */}
      <MotionReveal>
        <Card padding="md" className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--fg)] tracking-tight">Assinatura</h2>
              <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                Gestão de validade da assinatura de 30 dias, ciclos de renovação com desconto e controle de acesso integral.
              </p>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto shrink-0">
              {isExpired ? (
                <Badge variant="warning" size="md" icon={<AlertTriangle size={14} />}>
                  Vencida · Modo Limitado
                </Badge>
              ) : (
                <Badge variant="success" size="md" icon={<ShieldCheck size={14} />}>
                  Assinatura Válida · Acesso Integral
                </Badge>
              )}
            </div>
          </div>

          <div className="flex items-center gap-1.5 pt-3 border-t border-[var(--border-subtle)] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('overview')}
              className={`shrink-0 whitespace-nowrap min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'overview'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)]'
              }`}
            >
              <Sparkles size={15} />
              Visão Geral & Renovação
            </button>

            <button
              type="button"
              onClick={() => setActiveTab('invoices')}
              className={`shrink-0 whitespace-nowrap min-h-[36px] px-4 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                activeTab === 'invoices'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] border border-[var(--border)]'
              }`}
            >
              <FileText size={15} />
              Faturas & Recibos
            </button>
          </div>
        </Card>
      </MotionReveal>

      {/* EXPIRED BANNER */}
      {isExpired && (
        <div className="bg-amber-500/12 border border-amber-500/35 rounded-2xl p-5 shadow-xs space-y-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-2xl bg-amber-500/20 text-amber-700 dark:text-amber-300 flex items-center justify-center shrink-0">
              <AlertTriangle size={22} />
            </div>
            <div className="space-y-1">
              <h3 className="font-bold text-[var(--fg)] text-base">
                Sua Assinatura Expirou — Conta Operando no Modo Limitado
              </h3>
              <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
                Todos os seus dados históricos (produtos, insumos, clientes, pedidos e finanças) continuam{' '}
                <strong>100% seguros e preservados</strong>. No Modo Limitado, novas inserções de produtos, orçamentos e pedidos de venda estão temporariamente pausadas até a renovação.
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-amber-500/25">
            <Button
              type="button"
              variant="primary"
              size="sm"
              onClick={() => {
                const el = document.getElementById('renewal-plans-section');
                if (el) el.scrollIntoView({ behavior: 'smooth' });
              }}
              leftIcon={<Zap size={14} />}
            >
              Escolher Período e Renovar Agora
            </Button>
            <Button type="button" variant="outline" size="sm" onClick={handleRestoreActive}>
              Restaurar Validade de 30 Dias
            </Button>
          </div>
        </div>
      )}

      {/* TAB 1: VISÃO GERAL & RENOVAÇÃO */}
      {activeTab === 'overview' && (
        <div className="space-y-6">
          <MotionReveal delay={0.04}>
            <Card padding="lg" className="space-y-5">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-1">
                  <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--fg-muted)]">
                    <Clock size={12} />
                    <span>Status da Validade</span>
                  </div>
                  <h3 className="text-lg sm:text-xl font-bold tracking-tight text-[var(--fg)]">
                    {isExpired
                      ? 'Assinatura Vencida (0 dias restantes)'
                      : `Assinatura Válida · ${currentDaysLeft} dias restantes`}
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Período atual:{' '}
                    <strong className="font-mono text-[var(--fg)]">
                      {formatDateBR(subscription?.currentPeriodStart)}
                    </strong>{' '}
                    até{' '}
                    <strong className="font-mono text-[var(--fg)]">
                      {formatDateBR(subscription?.currentPeriodEnd)}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 w-full md:w-auto">
                  {isExpired ? (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => setShowConfirmModal(true)}
                      leftIcon={<RotateCw size={15} />}
                      className="w-full md:w-auto"
                    >
                      Renovar Assinatura Agora
                    </Button>
                  ) : (
                    <Button
                      type="button"
                      variant="primary"
                      onClick={() => setShowConfirmModal(true)}
                      leftIcon={<Zap size={15} />}
                      className="w-full md:w-auto"
                    >
                      Estender / Renovar Assinatura
                    </Button>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex justify-between text-xs font-medium">
                  <span className="text-[var(--fg-muted)]">Tempo restante no ciclo</span>
                  <span
                    className={`font-mono tabular-nums font-bold ${
                      isExpired ? 'text-amber-600 dark:text-amber-400' : 'text-[var(--fg)]'
                    }`}
                  >
                    {isExpired ? 'Expirado' : `${currentDaysLeft} de ${totalDaysInCurrentCycle} dias`}
                  </span>
                </div>
                <div className="w-full h-3 bg-[var(--surface-subtle)] rounded-full overflow-hidden p-0.5 border border-[var(--border)]">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      isExpired
                        ? 'bg-amber-500 w-full'
                        : currentDaysLeft <= 5
                          ? 'bg-amber-500'
                          : 'bg-[var(--primary)]'
                    }`}
                    style={{ width: isExpired ? '100%' : `${progressPercent}%` }}
                  />
                </div>
              </div>

              <div className="flex items-start gap-2.5 p-3.5 bg-[var(--surface-subtle)] border border-[var(--border)] rounded-2xl text-xs text-[var(--fg-muted)]">
                <Info size={16} className="text-[var(--fg-subtle)] shrink-0 mt-0.5" />
                <p>
                  A assinatura padrão é válida por <strong className="text-[var(--fg)]">30 dias</strong>. Você pode renovar a qualquer momento para estender o acesso integral. Abaixo, escolha o ciclo desejado — planos mais longos contam com descontos especiais de até <strong className="text-[var(--fg)]">30%</strong>.
                </p>
              </div>
            </Card>
          </MotionReveal>

          {/* RENEWAL PLANS & DISCOUNT SELECTOR */}
          <Card id="renewal-plans-section" padding="lg" className="space-y-6">
            <div className="space-y-1">
              <div className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--primary)]">
                <BadgePercent size={14} />
                <span>Opções de Renovação com Desconto</span>
              </div>
              <h3 className="text-lg font-bold tracking-tight text-[var(--fg)]">
                Selecione o Ciclo para Renovação
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Garanta acesso ininterrupto para o seu ateliê. Escolha o período que melhor atende à sua produção.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {CYCLE_OPTIONS.map((opt) => {
                const isSelected = selectedCycle === opt.cycle;
                return (
                  <div
                    key={opt.cycle}
                    onClick={() => setSelectedCycle(opt.cycle)}
                    className={`relative rounded-2xl p-4 sm:p-5 border-2 transition-all cursor-pointer flex flex-col justify-between space-y-4 erp-card-hover ${
                      isSelected
                        ? 'border-[var(--primary)] bg-[var(--primary-soft)] shadow-sm'
                        : 'border-[var(--border)] hover:border-[var(--border-strong)] bg-[var(--surface-subtle)]'
                    }`}
                  >
                    <div className="space-y-2">
                      {opt.badge && (
                        <Badge
                          variant={opt.popular ? 'primary' : opt.discountPercent > 0 ? 'success' : 'neutral'}
                          size="xs"
                        >
                          {opt.badge}
                        </Badge>
                      )}

                      <div className="flex items-center justify-between pt-1">
                        <h4 className="font-bold tracking-tight text-base text-[var(--fg)]">{opt.name}</h4>
                        <div
                          className={`w-5 h-5 rounded-full border-2 flex items-center justify-center ${
                            isSelected
                              ? 'border-[var(--primary)] bg-[var(--primary)] text-[var(--primary-foreground)]'
                              : 'border-[var(--border-strong)]'
                          }`}
                        >
                          {isSelected && <Check size={12} strokeWidth={3} />}
                        </div>
                      </div>

                      <p className="text-xs text-[var(--fg-muted)]">{opt.durationLabel}</p>

                      <div className="pt-2">
                        <div className="flex items-baseline gap-1">
                          <span className="text-xs text-[var(--fg-subtle)] font-medium">R$</span>
                          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--fg)]">
                            {opt.monthlyEquivalent.toFixed(2).replace('.', ',')}
                          </span>
                          <span className="text-xs text-[var(--fg-muted)] font-medium">/mês</span>
                        </div>
                        {opt.discountPercent > 0 ? (
                          <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium mt-1 font-mono tabular-nums">
                            Total: R$ {opt.totalPrice.toFixed(2).replace('.', ',')} (economize R${' '}
                            {opt.discountSavings.toFixed(2).replace('.', ',')})
                          </p>
                        ) : (
                          <p className="text-[11px] text-[var(--fg-muted)] font-medium mt-1 font-mono tabular-nums">
                            Total: R$ {opt.totalPrice.toFixed(2).replace('.', ',')} por ciclo
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="pt-2 border-t border-[var(--border-subtle)] text-[11px] text-[var(--fg-muted)] space-y-1">
                      <div className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                        <CheckCircle size={13} className="shrink-0" />
                        <span>Acesso 100% irrestrito</span>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <Calendar size={13} className="shrink-0" />
                        <span>+{opt.durationDays} dias no vencimento</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Action Bar for selected cycle */}
            <div className="p-4 rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex flex-col sm:flex-row items-center justify-between gap-4">
              <div className="space-y-0.5 text-center sm:text-left">
                <p className="text-xs text-[var(--primary)] font-bold">
                  Plano Selecionado:{' '}
                  <strong>
                    {activeCycleOption.name} ({activeCycleOption.durationLabel})
                  </strong>
                </p>
                <p className="text-sm font-medium text-[var(--fg-secondary)] flex flex-wrap items-center justify-center sm:justify-start gap-2">
                  <span>
                    Total da renovação:{' '}
                    <span className="text-[var(--fg)] font-bold font-mono tabular-nums text-base">
                      R$ {activeCycleOption.totalPrice.toFixed(2).replace('.', ',')}
                    </span>
                  </span>
                  {activeCycleOption.discountPercent > 0 && (
                    <Badge variant="success" size="xs">
                      Economia de R$ {activeCycleOption.discountSavings.toFixed(2).replace('.', ',')}
                    </Badge>
                  )}
                </p>
              </div>

              <Button
                type="button"
                variant="primary"
                onClick={() => setShowConfirmModal(true)}
                leftIcon={<Zap size={15} />}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Confirmar Renovação ({activeCycleOption.name})
              </Button>
            </div>

            {/* Payment Method Notice */}
            <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-2xl p-4 text-xs text-[var(--fg-secondary)] flex items-start gap-3">
              <Info size={18} className="text-[var(--primary)] shrink-0 mt-0.5" />
              <div className="space-y-1">
                <p className="font-bold text-[var(--fg)]">Checkout Stripe + Webhooks Configurado</p>
                <p className="text-[var(--fg-muted)] leading-relaxed">
                  Quando as variáveis{' '}
                  <code className="font-mono bg-[var(--surface)] border border-[var(--border)] px-1 rounded">
                    STRIPE_SECRET_KEY
                  </code>{' '}
                  e{' '}
                  <code className="font-mono bg-[var(--surface)] border border-[var(--border)] px-1 rounded">
                    STRIPE_WEBHOOK_SECRET
                  </code>{' '}
                  estiverem preenchidas, a renovação redireciona para o Stripe Checkout e reconcilia automaticamente via webhook (com confirmação por e-mail via Resend). Sem chaves configuradas, a renovação opera em modo sandbox local.
                </p>
              </div>
            </div>
          </Card>

          {/* Assertive Studio Resources & Registrations Grid */}
          <MotionReveal delay={0.06}>
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
                <div className="space-y-0.5">
                  <h3 className="text-base font-bold tracking-tight text-[var(--fg)] flex items-center gap-2">
                    <ShieldCheck size={18} className="text-emerald-600 dark:text-emerald-400" />
                    Recursos & Cadastros Sincronizados
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Valores assertivos e consolidados em tempo real com cada módulo do sistema.
                  </p>
                </div>
                <Badge variant="success" size="sm" icon={<Check size={12} />}>
                  Acesso Ilimitado Garantido
                </Badge>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 pt-1">
                {[
                  {
                    key: 'products',
                    count: activeProducts.length,
                    title: 'Produtos (Composição)',
                    sub: 'Itens ativos no catálogo',
                    action: 'Ver Catálogo',
                    icon: Package,
                    iconBg: 'bg-[var(--primary-soft)] text-[var(--primary)]',
                  },
                  {
                    key: 'orders',
                    count: activeOrders.length,
                    title: 'Pedidos de Venda',
                    sub: 'Pedidos registrados',
                    action: 'Ver Pedidos',
                    icon: ShoppingCart,
                    iconBg: 'bg-sky-500/12 text-sky-600 dark:text-sky-400',
                  },
                  {
                    key: 'quotes',
                    count: activeQuotes.length,
                    title: 'Orçamentos',
                    sub: 'Orçamentos gerados',
                    action: 'Ver Orçamentos',
                    icon: FileText,
                    iconBg: 'bg-purple-500/12 text-purple-600 dark:text-purple-400',
                  },
                  {
                    key: 'clients',
                    count: activeClients.length,
                    title: 'Clientes',
                    sub: 'Clientes cadastrados',
                    action: 'Ver Clientes',
                    icon: Users,
                    iconBg: 'bg-emerald-500/12 text-emerald-600 dark:text-emerald-400',
                  },
                  {
                    key: 'inventory',
                    count: activeInventory.length,
                    title: 'Estoque de Insumos',
                    sub: 'Matérias cadastradas',
                    action: 'Ver Estoque',
                    icon: Hammer,
                    iconBg: 'bg-amber-500/12 text-amber-600 dark:text-amber-400',
                    spanFullMobile: true,
                  },
                ].map((item) => {
                  const Icon = item.icon;
                  return (
                    <div
                      key={item.key}
                      onClick={() => onNavigate?.(item.key)}
                      className={`${
                        item.spanFullMobile ? 'col-span-2 sm:col-span-1' : ''
                      } p-3.5 sm:p-4 rounded-2xl border border-[var(--border)] bg-[var(--surface-subtle)] transition-all text-center flex flex-col justify-between space-y-2 ${
                        onNavigate
                          ? 'cursor-pointer hover:border-[var(--primary-soft-border)] hover:bg-[var(--surface)] erp-card-hover'
                          : ''
                      }`}
                    >
                      <div className="space-y-1">
                        <div className={`w-8 h-8 rounded-xl ${item.iconBg} flex items-center justify-center mx-auto`}>
                          <Icon size={17} />
                        </div>
                        <span className="text-2xl font-bold font-mono tabular-nums text-[var(--fg)] block">
                          <AnimatedMetric value={item.count} />
                        </span>
                        <span className="text-xs font-bold text-[var(--fg)] block">{item.title}</span>
                        <span className="text-[11px] text-[var(--fg-muted)] block">{item.sub}</span>
                      </div>
                      <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-center gap-1 text-[11px] font-semibold text-[var(--primary)]">
                        <span>{item.action}</span>
                        <ArrowUpRight size={12} />
                      </div>
                    </div>
                  );
                })}
              </div>
            </Card>
          </MotionReveal>

          {/* Test & Simulation Tools */}
          <Card padding="md" className="bg-[var(--surface-subtle)] space-y-3">
            <div className="space-y-0.5">
              <h4 className="text-xs font-bold uppercase tracking-wider text-[var(--fg-secondary)]">
                Ferramentas de Simulação (Para Testes do Ateliê)
              </h4>
              <p className="text-[11px] text-[var(--fg-muted)]">
                Teste na prática a transição entre o status de Assinatura Válida e o Modo Limitado.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <Button type="button" variant="outline" size="xs" onClick={handleSimulateExpired}>
                Simular Vencimento (Testar Modo Limitado)
              </Button>
              <Button type="button" variant="outline" size="xs" onClick={handleRestoreActive}>
                Restaurar Assinatura Válida (30 dias)
              </Button>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 2: FATURAS & RECIBOS */}
      {activeTab === 'invoices' && (
        <MotionReveal className="space-y-6">
          <Card padding="lg" className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h3 className="text-lg font-bold tracking-tight text-[var(--fg)]">
                  Histórico de Faturas & Recibos
                </h3>
                <p className="text-xs text-[var(--fg-muted)]">
                  Comprovantes e registros de renovação da assinatura de {brandName}.
                </p>
              </div>

              <div className="flex items-center gap-2">
                <label className="text-xs font-medium text-[var(--fg-muted)]">Ano:</label>
                <select
                  value={invoiceFilterYear}
                  onChange={(e) => {
                    setInvoiceFilterYear(e.target.value);
                    setInvoicesPage(1);
                  }}
                  className="min-h-[36px] px-3 py-1.5 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-xl text-xs font-bold text-[var(--fg)] outline-none focus:ring-2 focus:ring-[var(--focus-ring)]"
                >
                  <option value="all">Todos os anos</option>
                  {invoiceYears.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* Invoices Mobile Cards */}
            <div className="block md:hidden divide-y divide-[var(--border-subtle)] rounded-2xl border border-[var(--border)] overflow-hidden">
              {paginatedInvoices.length === 0 ? (
                <div className="py-8 px-4 text-center text-xs text-[var(--fg-subtle)]">
                  Nenhuma fatura encontrada para este período.
                </div>
              ) : (
                paginatedInvoices.map((inv) => (
                  <div key={inv.id} className="p-4 space-y-2.5 hover:bg-[var(--table-hover)] transition-colors">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[var(--fg)]">{inv.number}</span>
                      <Badge variant="success" size="xs" icon={<CheckCircle size={11} />}>
                        Pago
                      </Badge>
                    </div>
                    <div className="text-xs text-[var(--fg-muted)] font-medium">
                      {inv.planName} ·{' '}
                      {inv.billingCycle === 'annual'
                        ? 'Anual'
                        : inv.billingCycle === 'semiannual'
                          ? 'Semestral'
                          : inv.billingCycle === 'quarterly'
                            ? 'Trimestral'
                            : 'Mensal'}
                    </div>
                    <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                      <div>
                        <span className="text-[10px] text-[var(--fg-subtle)] block font-mono">
                          {formatDateBR(inv.date)}
                        </span>
                        <span className="font-mono font-bold text-sm text-[var(--fg)] tabular-nums">
                          R$ {inv.amount.toFixed(2).replace('.', ',')}
                        </span>
                      </div>
                      <Button type="button" variant="outline" size="xs" onClick={() => setSelectedInvoice(inv)}>
                        Visualizar
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </div>

            {/* Invoices Desktop Table */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-[var(--border)]">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[var(--table-header)] border-b border-[var(--border)] text-[var(--fg-muted)] font-bold uppercase tracking-wider text-[10px]">
                    <th className="py-3 px-4">Fatura / Recibo</th>
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4">Plano & Ciclo</th>
                    <th className="py-3 px-4">Valor</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4 text-right">Comprovante</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {paginatedInvoices.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 text-center text-[var(--fg-subtle)]">
                        Nenhuma fatura encontrada para este período.
                      </td>
                    </tr>
                  ) : (
                    paginatedInvoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-[var(--table-hover)] transition-colors">
                        <td className="py-3.5 px-4 font-mono font-bold text-[var(--fg)]">{inv.number}</td>
                        <td className="py-3.5 px-4 font-mono tabular-nums text-[var(--fg-muted)]">
                          {formatDateBR(inv.date)}
                        </td>
                        <td className="py-3.5 px-4 text-[var(--fg-secondary)] font-medium">
                          {inv.planName} ·{' '}
                          {inv.billingCycle === 'annual'
                            ? 'Anual'
                            : inv.billingCycle === 'semiannual'
                              ? 'Semestral'
                              : inv.billingCycle === 'quarterly'
                                ? 'Trimestral'
                                : 'Mensal'}
                        </td>
                        <td className="py-3.5 px-4 font-mono font-bold text-[var(--fg)] tabular-nums">
                          R$ {inv.amount.toFixed(2).replace('.', ',')}
                        </td>
                        <td className="py-3.5 px-4">
                          <Badge variant="success" size="xs" icon={<CheckCircle size={11} />}>
                            Pago
                          </Badge>
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button type="button" variant="outline" size="xs" onClick={() => setSelectedInvoice(inv)}>
                            Visualizar
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            <Pagination
              totalItems={filteredInvoices.length}
              totalPages={Math.ceil(filteredInvoices.length / invoicesPerPage)}
              itemsPerPage={invoicesPerPage}
              currentPage={invoicesPage}
              onPageChange={setInvoicesPage}
              onItemsPerPageChange={(val) => {
                setInvoicesPerPage(val);
                setInvoicesPage(1);
              }}
              labelSingular="fatura"
              labelPlural="faturas"
            />
          </Card>
        </MotionReveal>
      )}

      {/* RENEWAL CONFIRMATION MODAL */}
      <Modal
        isOpen={showConfirmModal}
        onClose={() => setShowConfirmModal(false)}
        size="sm"
        title={
          <span className="flex items-center gap-2">
            <Zap size={18} className="text-[var(--primary)]" />
            Confirmar Renovação
          </span>
        }
        subtitle={`Ciclo ${activeCycleOption.name} (+${activeCycleOption.durationDays} dias de acesso)`}
      >
        <div className="space-y-5">
          <div className="bg-[var(--surface-subtle)] rounded-2xl p-4 space-y-2 border border-[var(--border)] text-xs">
            <div className="flex justify-between items-center text-[var(--fg-muted)]">
              <span>Plano:</span>
              <span className="font-bold text-[var(--fg)]">{brandName} Completo</span>
            </div>
            <div className="flex justify-between items-center text-[var(--fg-muted)]">
              <span>Ciclo Escolhido:</span>
              <span className="font-bold text-[var(--fg)]">
                {activeCycleOption.name} ({activeCycleOption.durationLabel})
              </span>
            </div>
            <div className="flex justify-between items-center text-[var(--fg-muted)]">
              <span>Equivalência Mensal:</span>
              <span className="font-mono tabular-nums text-[var(--fg)]">
                R$ {activeCycleOption.monthlyEquivalent.toFixed(2).replace('.', ',')}/mês
              </span>
            </div>
            {activeCycleOption.discountPercent > 0 && (
              <div className="flex justify-between items-center text-emerald-700 dark:text-emerald-400 font-medium">
                <span>Desconto Aplicado:</span>
                <span className="font-bold font-mono tabular-nums">
                  {activeCycleOption.discountPercent}% OFF (-R${' '}
                  {activeCycleOption.discountSavings.toFixed(2).replace('.', ',')})
                </span>
              </div>
            )}
            <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center text-sm font-bold text-[var(--fg)]">
              <span>Valor Total:</span>
              <span className="text-base text-[var(--primary)] font-mono tabular-nums">
                R$ {activeCycleOption.totalPrice.toFixed(2).replace('.', ',')}
              </span>
            </div>
          </div>

          <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
            Ao confirmar, a validade da sua assinatura será imediatamente estendida por{' '}
            <strong className="text-[var(--fg)]">{activeCycleOption.durationDays} dias</strong>, assegurando que todas as operações e acessos permaneçam desbloqueados e ativos.
          </p>

          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-2 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfirmModal(false)}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              variant="primary"
              disabled={isRenewing}
              isLoading={isRenewing}
              onClick={handleExecuteRenewal}
              leftIcon={<Check size={14} />}
              className="w-full sm:w-auto"
            >
              Confirmar e Ativar Acesso
            </Button>
          </div>
        </div>
      </Modal>

      {/* INVOICE MODAL */}
      <Modal
        isOpen={Boolean(selectedInvoice)}
        onClose={() => setSelectedInvoice(null)}
        size="md"
        title={
          <div className="flex items-center gap-3">
            <BrandMark
              logo={settings?.logo}
              brandIcon={settings?.brandIcon}
              name={brandName}
              size="md"
              variant="soft"
            />
            <div>
              <div className="text-base font-bold text-[var(--fg)]">Recibo Oficial de Assinatura</div>
              <div className="text-[11px] text-[var(--fg-muted)] font-normal">
                {brandName} · Comprovante de pagamento e renovação
              </div>
            </div>
          </div>
        }
      >
        {selectedInvoice && (
          <div className="space-y-5">
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)]">
                <div>
                  <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold">Número da Fatura:</span>
                  <p className="font-mono font-bold text-[var(--fg)] mt-0.5">{selectedInvoice.number}</p>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold">Data de Emissão:</span>
                  <p className="font-mono font-medium text-[var(--fg-secondary)] mt-0.5">
                    {formatDateBR(selectedInvoice.date)}
                  </p>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold">
                    Status do Pagamento:
                  </span>
                  <p className="text-emerald-600 dark:text-emerald-400 font-bold mt-0.5">Confirmado / Pago</p>
                </div>
                <div>
                  <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold">Valor Total:</span>
                  <p className="font-mono font-bold text-[var(--fg)] text-sm tabular-nums mt-0.5">
                    R$ {selectedInvoice.amount.toFixed(2).replace('.', ',')}
                  </p>
                </div>
              </div>

              <div className="p-3.5 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] space-y-1">
                <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold">
                  Discriminação do Serviço:
                </span>
                <p className="text-[var(--fg)] font-medium">
                  {selectedInvoice.planName} — Assinatura de Sistema de Gestão ({brandName})
                </p>
                <p className="text-[var(--fg-muted)] text-[11px]">
                  Acesso integral e ilimitado aos módulos de estoque, compras, catálogo, orçamentos, pedidos, chão de fábrica e fluxo financeiro.
                </p>
              </div>
            </div>

            <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 pt-3 border-t border-[var(--border-subtle)]">
              <Button
                type="button"
                variant="outline"
                onClick={() => setSelectedInvoice(null)}
                className="w-full sm:w-auto"
              >
                Fechar
              </Button>
              <Button
                type="button"
                variant="primary"
                onClick={() => window.print()}
                leftIcon={<Printer size={14} />}
                className="w-full sm:w-auto"
              >
                Imprimir Recibo
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
};
