import React, { useState, useMemo } from 'react';
import {
  Hammer,
  Clock,
  Play,
  Pause,
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  ArrowRight,
  RotateCcw,
  Sparkles,
  Layers,
  CheckCircle2,
  Calendar,
} from 'lucide-react';
import { Order, OrderStatus, ProductionTask } from '../../types/erp';
import { useDb } from '../../context/DbContext';
import { formatDateBR, getTodayLocalIso, addDaysLocal, toDateIsoPrefix } from '../../utils/date';
import { toast } from '../Toast';
import { AnimatedMetric, Button, Card } from '../ui';

interface DashboardProductionProps {
  onViewChange: (view: string) => void;
  productionTasks?: ProductionTask[];
  pausedTaskIds: string[];
  setPausedTaskIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export const PRODUCTION_STAGES: {
  status: OrderStatus;
  label: string;
  shortLabel: string;
  color: string;
  bg: string;
  text: string;
  badgeBg: string;
  stepNumber: number;
}[] = [
  {
    status: 'received',
    label: 'Pedido Recebido',
    shortLabel: 'Recebido',
    color: 'border-[var(--border)]',
    bg: 'bg-[var(--surface-subtle)]',
    text: 'text-[var(--fg-secondary)]',
    badgeBg: 'bg-[var(--surface-subtle)]',
    stepNumber: 1,
  },
  {
    status: 'approved',
    label: 'Separação de Materiais',
    shortLabel: 'Separação',
    color: 'border-sky-500/30',
    bg: 'bg-sky-500/10',
    text: 'text-sky-700 dark:text-sky-300',
    badgeBg: 'bg-sky-500/15',
    stepNumber: 2,
  },
  {
    status: 'production',
    label: 'Produção & Montagem',
    shortLabel: 'Montagem',
    color: 'border-amber-500/30',
    bg: 'bg-amber-500/10',
    text: 'text-amber-800 dark:text-amber-300',
    badgeBg: 'bg-amber-500/15',
    stepNumber: 3,
  },
  {
    status: 'finishing',
    label: 'Acabamento & Polimento',
    shortLabel: 'Acabamento',
    color: 'border-purple-500/30',
    bg: 'bg-purple-500/10',
    text: 'text-purple-800 dark:text-purple-300',
    badgeBg: 'bg-purple-500/15',
    stepNumber: 4,
  },
  {
    status: 'packing',
    label: 'Embalagem Especial',
    shortLabel: 'Embalagem',
    color: 'border-pink-500/30',
    bg: 'bg-pink-500/10',
    text: 'text-pink-800 dark:text-pink-300',
    badgeBg: 'bg-pink-500/15',
    stepNumber: 5,
  },
  {
    status: 'ready',
    label: 'Pronto para Entrega',
    shortLabel: 'Pronto',
    color: 'border-emerald-500/30',
    bg: 'bg-emerald-500/10',
    text: 'text-emerald-700 dark:text-emerald-300',
    badgeBg: 'bg-emerald-500/15',
    stepNumber: 6,
  },
  {
    status: 'completed',
    label: 'Concluído',
    shortLabel: 'Concluído',
    color: 'border-[var(--border-strong)]',
    bg: 'bg-[var(--surface-subtle)]',
    text: 'text-[var(--fg)]',
    badgeBg: 'bg-[var(--surface-subtle)]',
    stepNumber: 7,
  },
];

export const DashboardProduction: React.FC<DashboardProductionProps> = ({
  onViewChange,
  pausedTaskIds,
  setPausedTaskIds,
}) => {
  const { orders, updateOrder } = useDb();

  const activeOrders = useMemo(
    () =>
      (orders || []).filter(
        (o) => !o.isDeleted && !o.isCancelled && o.status !== 'cancelled' && !o.isArchived
      ),
    [orders]
  );

  const [selectedFilter, setSelectedFilter] = useState<'all_active' | OrderStatus>('all_active');
  const [subView, setSubView] = useState<'list' | 'timeline'>('list');
  const [page, setPage] = useState(1);
  const itemsPerPage = 5;

  const getNextStage = (current: OrderStatus): OrderStatus | null => {
    switch (current) {
      case 'received':
        return 'approved';
      case 'approved':
        return 'production';
      case 'production':
        return 'finishing';
      case 'finishing':
        return 'packing';
      case 'packing':
        return 'ready';
      case 'ready':
        return 'completed';
      default:
        return null;
    }
  };

  const getPrevStage = (current: OrderStatus): OrderStatus | null => {
    switch (current) {
      case 'completed':
        return 'ready';
      case 'ready':
        return 'packing';
      case 'packing':
        return 'finishing';
      case 'finishing':
        return 'production';
      case 'production':
        return 'approved';
      case 'approved':
        return 'received';
      default:
        return null;
    }
  };

  const handleNextStage = (order: Order) => {
    const next = getNextStage(order.status);
    if (!next) return;
    const stageIndex = PRODUCTION_STAGES.findIndex((s) => s.status === next);
    const progress = Math.min(
      100,
      Math.round(((stageIndex + 1) / PRODUCTION_STAGES.length) * 100)
    );
    updateOrder(order.id, { status: next, productionProgress: progress });
    const nextLabel = PRODUCTION_STAGES.find((s) => s.status === next)?.label || next;
    toast.success('Avanço de Etapa', `Pedido ${order.orderNumber} movido para "${nextLabel}".`);
  };

  const handlePrevStage = (order: Order) => {
    const prev = getPrevStage(order.status);
    if (!prev) return;
    const stageIndex = PRODUCTION_STAGES.findIndex((s) => s.status === prev);
    const progress = Math.max(
      0,
      Math.round(((stageIndex + 1) / PRODUCTION_STAGES.length) * 100)
    );
    updateOrder(order.id, { status: prev, productionProgress: progress });
    const prevLabel = PRODUCTION_STAGES.find((s) => s.status === prev)?.label || prev;
    toast.info('Retorno de Etapa', `Pedido ${order.orderNumber} retornou para "${prevLabel}".`);
  };

  const handleTogglePause = (orderId: string, orderNumber: string) => {
    const isPaused = pausedTaskIds.includes(orderId);
    if (isPaused) {
      setPausedTaskIds((prev) => prev.filter((pId) => pId !== orderId));
      toast.info('Produção Retomada', `O pedido ${orderNumber} foi retomado na bancada.`);
    } else {
      setPausedTaskIds((prev) => [...prev, orderId]);
      toast.warning('Produção Pausada', `O pedido ${orderNumber} foi pausado temporariamente.`);
    }
  };

  const countByStatus = useMemo(() => {
    const counts: Record<string, number> = {};
    PRODUCTION_STAGES.forEach((s) => {
      counts[s.status] = activeOrders.filter((o) => o.status === s.status).length;
    });
    return counts;
  }, [activeOrders]);

  const totalOrdersCount = activeOrders.length;
  const completedCount = (countByStatus.completed || 0) + (countByStatus.ready || 0);
  const inProductionCount =
    (countByStatus.production || 0) +
    (countByStatus.finishing || 0) +
    (countByStatus.packing || 0);
  const queuedCount = (countByStatus.received || 0) + (countByStatus.approved || 0);
  const inProgressTotal = activeOrders.filter((o) => o.status !== 'completed').length;

  const donePct = totalOrdersCount > 0 ? Math.round((completedCount / totalOrdersCount) * 100) : 0;
  const prodPct = totalOrdersCount > 0 ? Math.round((inProductionCount / totalOrdersCount) * 100) : 0;

  const totalTicks = 32;
  const doneTicks =
    totalOrdersCount > 0 ? Math.round((completedCount / totalOrdersCount) * totalTicks) : 0;
  const prodTicks =
    totalOrdersCount > 0 ? Math.round((inProductionCount / totalOrdersCount) * totalTicks) : 0;

  const filteredOrders = useMemo(
    () =>
      activeOrders.filter((o) => {
        if (selectedFilter === 'all_active') return o.status !== 'completed';
        return o.status === selectedFilter;
      }),
    [activeOrders, selectedFilter]
  );

  const totalPages = Math.max(1, Math.ceil(filteredOrders.length / itemsPerPage));
  const currentPage = Math.min(page, totalPages);
  const paginatedOrders = filteredOrders.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const todayStr = getTodayLocalIso();
  const timelineDays = useMemo(() => {
    return Array.from({ length: 7 }).map((_, i) => {
      const iso = addDaysLocal(todayStr, i);
      const [, m, d] = iso.split('-');
      return { iso, label: i === 0 ? 'Hoje' : `${d}/${m}` };
    });
  }, [todayStr]);

  const timelineOrders = useMemo(() => {
    return activeOrders
      .filter((o) => o.status !== 'completed')
      .sort((a, b) => (a.dueDate || '9999').localeCompare(b.dueDate || '9999'))
      .slice(0, 4);
  }, [activeOrders]);

  return (
    <div className="space-y-5 sm:space-y-6 select-none">
      <Card padding="lg" hoverable className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-bold text-base text-[var(--fg)]">
              Estatísticas de Produção
            </h3>
            <p className="text-xs text-[var(--fg-muted)]">
              Progresso consolidado das 7 etapas do chão de fábrica
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-0.5 bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)]">
              <button
                type="button"
                onClick={() => setSubView('list')}
                className={`px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  subView === 'list'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                Lista Ativa
              </button>
              <button
                type="button"
                onClick={() => setSubView('timeline')}
                className={`px-2.5 py-1.5 sm:py-1 text-[11px] font-semibold rounded-lg transition-all cursor-pointer whitespace-nowrap ${
                  subView === 'timeline'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                Cronograma
              </button>
            </div>

            <Button
              variant="primary"
              size="sm"
              leftIcon={<Layers size={13} />}
              rightIcon={<ArrowRight size={13} />}
              onClick={() => onViewChange('production')}
            >
              Chão Completo
            </Button>
          </div>
        </div>

        <div className="space-y-3">
          <div className="flex flex-wrap items-end justify-between gap-3 sm:gap-4">
            <div className="flex items-baseline gap-2.5">
              <AnimatedMetric
                value={totalOrdersCount}
                className="text-2xl sm:text-3xl font-bold font-mono tabular-nums text-[var(--fg)]"
              />
              <span className="text-xs font-medium text-[var(--fg-muted)]">
                pedidos no fluxo ({inProgressTotal} ativos)
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-[var(--fg-secondary)]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-500" />
                Concluídos ({completedCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--primary)]" />
                Em Produção ({inProductionCount})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[var(--border-strong)]" />
                Fila Inicial ({queuedCount})
              </span>
            </div>
          </div>

          <div
            className="grid gap-[2px] sm:gap-1 h-6 sm:h-7 items-stretch pt-1"
            style={{ gridTemplateColumns: 'repeat(32, minmax(0, 1fr))' }}
            aria-hidden="true"
          >
            {Array.from({ length: totalTicks }).map((_, idx) => {
              let barClass = 'bg-[var(--border-subtle)]';
              if (idx < doneTicks) barClass = 'bg-emerald-500';
              else if (idx < doneTicks + prodTicks) barClass = 'bg-[var(--primary)]';
              return <div key={idx} className={`rounded-[2px] sm:rounded-sm transition-colors ${barClass}`} />;
            })}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 sm:gap-4 pt-2">
            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--fg-secondary)] flex items-center gap-1.5">
                  <Hammer size={13} className="text-[var(--primary)]" />
                  Em Montagem & Acabamento
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                  {prodPct}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-[var(--primary)] rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${prodPct}%` }}
                />
              </div>
            </div>

            <div className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-[var(--fg-secondary)] flex items-center gap-1.5">
                  <CheckCircle2 size={13} className="text-emerald-600 dark:text-emerald-400" />
                  Prontos & Entregues
                </span>
                <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                  {donePct}%
                </span>
              </div>
              <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                <div
                  className="h-full bg-emerald-500 rounded-full transition-all duration-500 ease-out"
                  style={{ width: `${donePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </Card>

      <Card padding="lg" hoverable className="space-y-4">
        {subView === 'timeline' ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="font-bold text-sm text-[var(--fg)] flex items-center gap-1.5">
                  <Calendar size={15} className="text-[var(--primary)]" />
                  Cronograma de Produção (Próximos 7 dias)
                </h4>
                <p className="text-xs text-[var(--fg-muted)]">
                  Acompanhamento visual de prazos e etapas das ordens ativas
                </p>
              </div>
            </div>

            {timelineOrders.length === 0 ? (
              <div className="py-10 text-center text-xs text-[var(--fg-subtle)] border border-dashed border-[var(--border)] rounded-xl">
                Nenhum pedido ativo agendado no cronograma.
              </div>
            ) : (
              <>
                <div className="space-y-2.5 md:hidden">
                  {timelineOrders.map((order) => {
                    const stageObj =
                      PRODUCTION_STAGES.find((s) => s.status === order.status) ||
                      PRODUCTION_STAGES[0];
                    const progressPct =
                      order.productionProgress ??
                      Math.round((stageObj.stepNumber / PRODUCTION_STAGES.length) * 100);
                    const firstItemName = order.items?.[0]?.productName || 'Artigo Religioso';

                    return (
                      <div
                        key={order.id}
                        onClick={() => onViewChange('production')}
                        className="p-3.5 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] active:scale-[0.99] transition-all cursor-pointer space-y-2.5"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)]">
                              <span className="font-mono text-[11px] text-[var(--fg-muted)] shrink-0">
                                {order.orderNumber}
                              </span>
                              <span className="truncate">{firstItemName}</span>
                            </div>
                            <div className="text-[11px] text-[var(--fg-muted)] flex items-center gap-1.5 mt-0.5">
                              <span className={stageObj.text}>{stageObj.shortLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>
                                {order.dueDate
                                  ? `Entrega ${formatDateBR(order.dueDate, 'A definir')}`
                                  : 'Sem prazo'}
                              </span>
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <div className="w-7 h-7 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] text-[10px] font-bold flex items-center justify-center">
                              {(order.responsible || order.clientName || 'AT')
                                .substring(0, 2)
                                .toUpperCase()}
                            </div>
                            <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)]">
                              {progressPct}%
                            </span>
                          </div>
                        </div>

                        <div className="w-full h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                            style={{ width: `${progressPct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block relative overflow-x-auto pb-2">
                  <div className="min-w-[600px] space-y-3">
                    <div className="grid grid-cols-7 gap-2 border-b border-[var(--border-subtle)] pb-2 text-[11px] font-mono tabular-nums text-[var(--fg-subtle)]">
                      {timelineDays.map((d) => (
                        <div key={d.iso} className="text-center font-medium">
                          {d.label}
                        </div>
                      ))}
                    </div>

                    <div className="space-y-3 pt-1">
                      {timelineOrders.map((order, idx) => {
                        const stageObj =
                          PRODUCTION_STAGES.find((s) => s.status === order.status) ||
                          PRODUCTION_STAGES[0];
                        const progressPct =
                          order.productionProgress ??
                          Math.round((stageObj.stepNumber / PRODUCTION_STAGES.length) * 100);
                        const firstItemName = order.items?.[0]?.productName || 'Artigo Religioso';

                        const dueIso = toDateIsoPrefix(order.dueDate);
                        let colStart = 1;
                        if (dueIso) {
                          const dayIndex = timelineDays.findIndex((d) => d.iso >= dueIso);
                          if (dayIndex > 0) colStart = Math.min(4, Math.max(1, dayIndex));
                        } else {
                          colStart = (idx % 3) + 1;
                        }

                        return (
                          <div key={order.id} className="grid grid-cols-7 gap-2 items-center">
                            <div
                              style={{ gridColumn: `${colStart} / span 4` }}
                              onClick={() => onViewChange('production')}
                              className="p-3 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] hover:border-[var(--primary)] transition-all cursor-pointer flex items-center justify-between gap-3"
                            >
                              <div className="min-w-0">
                                <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg)] truncate">
                                  <span className="font-mono text-[11px] text-[var(--fg-muted)]">
                                    {order.orderNumber}
                                  </span>
                                  <span className="truncate">{firstItemName}</span>
                                </div>
                                <div className="text-[11px] text-[var(--fg-muted)] flex items-center gap-1.5 mt-0.5">
                                  <span>{stageObj.shortLabel}</span>
                                  <span aria-hidden="true">·</span>
                                  <span>
                                    {order.dueDate
                                      ? `Entrega ${formatDateBR(order.dueDate, 'A definir')}`
                                      : 'Sem prazo'}
                                  </span>
                                </div>
                              </div>

                              <div className="flex items-center gap-2 shrink-0">
                                <div className="w-8 h-8 rounded-full bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] text-[10px] font-bold flex items-center justify-center">
                                  {(order.responsible || order.clientName || 'AT')
                                    .substring(0, 2)
                                    .toUpperCase()}
                                </div>
                                <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)]">
                                  {progressPct}%
                                </span>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 sm:gap-3">
              <h4 className="font-bold text-sm text-[var(--fg)]">
                Lista de Pedidos no Chão de Fábrica
              </h4>
              <span className="text-xs text-[var(--fg-muted)] font-mono tabular-nums">
                {filteredOrders.length} registro(s)
              </span>
            </div>

            <div className="overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
              <div className="flex items-center gap-1.5 w-max">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedFilter('all_active');
                    setPage(1);
                  }}
                  className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 border whitespace-nowrap ${
                    selectedFilter === 'all_active'
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent'
                      : 'bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] border-[var(--border)]'
                  }`}
                >
                  <span>Todos Ativos</span>
                  <span className="font-mono tabular-nums text-[11px] opacity-80">
                    {inProgressTotal}
                  </span>
                </button>

                {PRODUCTION_STAGES.map((stage) => {
                  const count = countByStatus[stage.status] || 0;
                  const isSelected = selectedFilter === stage.status;
                  return (
                    <button
                      key={stage.status}
                      type="button"
                      onClick={() => {
                        setSelectedFilter(stage.status);
                        setPage(1);
                      }}
                      className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 border whitespace-nowrap ${
                        isSelected
                          ? `${stage.bg} ${stage.text} ${stage.color}`
                          : 'bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] border-[var(--border)]'
                      }`}
                    >
                      <span>
                        {stage.stepNumber}. {stage.shortLabel}
                      </span>
                      <span className="font-mono tabular-nums text-[11px] opacity-75">
                        {count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {paginatedOrders.length === 0 ? (
              <div className="p-8 text-center bg-[var(--surface-subtle)] rounded-xl border border-dashed border-[var(--border)] text-[var(--fg-muted)] space-y-2">
                <Sparkles size={22} className="mx-auto text-[var(--primary)] opacity-80" />
                <p className="text-xs font-semibold text-[var(--fg)]">
                  Nenhum pedido nesta etapa do chão de fábrica.
                </p>
                <p className="text-[11px] text-[var(--fg-subtle)]">
                  Avance pedidos das etapas anteriores ou cadastre novos pedidos de venda.
                </p>
              </div>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {paginatedOrders.map((order) => {
                    const isPaused = pausedTaskIds.includes(order.id);
                    const currentStageObj =
                      PRODUCTION_STAGES.find((s) => s.status === order.status) ||
                      PRODUCTION_STAGES[0];
                    const nextStage = getNextStage(order.status);
                    const nextStageObj = nextStage
                      ? PRODUCTION_STAGES.find((s) => s.status === nextStage)
                      : null;
                    const prevStage = getPrevStage(order.status);
                    const firstItemName = order.items?.[0]?.productName || 'Artigo Religioso';
                    const progressPct =
                      order.productionProgress ??
                      Math.round((currentStageObj.stepNumber / PRODUCTION_STAGES.length) * 100);

                    return (
                      <div
                        key={order.id}
                        className={`p-3.5 rounded-xl border transition-colors space-y-3 ${
                          isPaused
                            ? 'bg-rose-500/8 border-rose-500/30'
                            : 'bg-[var(--surface-subtle)] border-[var(--border)]'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div className="w-9 h-9 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-secondary)] font-bold text-xs flex items-center justify-center shrink-0">
                              {(order.clientName || 'AT').substring(0, 2).toUpperCase()}
                            </div>
                            <div className="min-w-0">
                              <div className="font-semibold text-xs text-[var(--fg)] truncate">
                                {firstItemName}
                                {order.items && order.items.length > 1 && (
                                  <span className="text-[11px] text-[var(--fg-subtle)] font-normal ml-1">
                                    (+{order.items.length - 1})
                                  </span>
                                )}
                              </div>
                              <div className="text-[11px] text-[var(--fg-muted)] flex items-center gap-1.5 mt-0.5 truncate">
                                <span className="font-mono shrink-0">{order.orderNumber}</span>
                                <span aria-hidden="true">·</span>
                                <span className="truncate">{order.clientName}</span>
                              </div>
                            </div>
                          </div>

                          {isPaused ? (
                            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400 shrink-0">
                              <AlertTriangle size={12} /> Pausado
                            </span>
                          ) : (
                            <span className={`text-[11px] font-semibold shrink-0 ${currentStageObj.text}`}>
                              {currentStageObj.shortLabel}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2 text-[11px] text-[var(--fg-muted)]">
                          <Clock size={12} className="shrink-0" />
                          <span className="font-mono tabular-nums shrink-0">
                            {order.dueDate ? formatDateBR(order.dueDate, 'A definir') : 'A definir'}
                          </span>
                          <div className="flex-1 h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden ml-1">
                            <div
                              className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                              style={{ width: `${progressPct}%` }}
                            />
                          </div>
                          <span className="font-mono tabular-nums font-bold text-[var(--fg)] shrink-0">
                            {progressPct}%
                          </span>
                        </div>

                        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => handleTogglePause(order.id, order.orderNumber)}
                              className={`w-9 h-9 rounded-lg border flex items-center justify-center cursor-pointer transition-colors ${
                                isPaused
                                  ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                  : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                              }`}
                              title={isPaused ? 'Retomar Produção' : 'Pausar Produção'}
                            >
                              {isPaused ? <Play size={13} /> : <Pause size={13} />}
                            </button>

                            {prevStage && (
                              <button
                                type="button"
                                onClick={() => handlePrevStage(order)}
                                className="w-9 h-9 rounded-lg border bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)] flex items-center justify-center cursor-pointer transition-colors"
                                title="Retornar etapa"
                              >
                                <RotateCcw size={13} />
                              </button>
                            )}
                          </div>

                          {nextStageObj ? (
                            <Button
                              variant="primary"
                              size="sm"
                              disabled={isPaused}
                              onClick={() => handleNextStage(order)}
                              rightIcon={<ArrowRight size={12} />}
                            >
                              {nextStageObj.shortLabel}
                            </Button>
                          ) : (
                            <span className="px-2.5 py-1 text-emerald-700 dark:text-emerald-400 font-semibold text-xs inline-flex items-center gap-1">
                              <CheckCircle2 size={13} /> Concluído
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="hidden md:block overflow-x-auto">
                  <table className="w-full text-left border-collapse min-w-[640px]">
                    <thead>
                      <tr className="border-b border-[var(--border-subtle)] text-[11px] font-semibold text-[var(--fg-subtle)]">
                        <th className="py-2.5 pr-3">Pedido / Peça</th>
                        <th className="py-2.5 px-3">Cliente</th>
                        <th className="py-2.5 px-3">Prazo</th>
                        <th className="py-2.5 px-3">Etapa</th>
                        <th className="py-2.5 px-3">Progresso</th>
                        <th className="py-2.5 pl-3 text-right">Ações</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)] text-xs">
                      {paginatedOrders.map((order) => {
                        const isPaused = pausedTaskIds.includes(order.id);
                        const currentStageObj =
                          PRODUCTION_STAGES.find((s) => s.status === order.status) ||
                          PRODUCTION_STAGES[0];
                        const nextStage = getNextStage(order.status);
                        const nextStageObj = nextStage
                          ? PRODUCTION_STAGES.find((s) => s.status === nextStage)
                          : null;
                        const prevStage = getPrevStage(order.status);
                        const firstItemName = order.items?.[0]?.productName || 'Artigo Religioso';
                        const progressPct =
                          order.productionProgress ??
                          Math.round(
                            (currentStageObj.stepNumber / PRODUCTION_STAGES.length) * 100
                          );

                        return (
                          <tr
                            key={order.id}
                            className={`group transition-colors ${
                              isPaused
                                ? 'bg-rose-500/8'
                                : 'hover:bg-[var(--table-hover)]'
                            }`}
                          >
                            <td className="py-3 pr-3">
                              <div className="flex items-center gap-2.5">
                                <div className="w-8 h-8 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[var(--fg-secondary)] font-bold text-[11px] flex items-center justify-center shrink-0">
                                  {(order.clientName || 'AT').substring(0, 2).toUpperCase()}
                                </div>
                                <div className="min-w-0">
                                  <div className="font-semibold text-[var(--fg)] truncate max-w-[180px]">
                                    {firstItemName}
                                    {order.items && order.items.length > 1 && (
                                      <span className="text-[11px] text-[var(--fg-subtle)] font-normal ml-1">
                                        (+{order.items.length - 1})
                                      </span>
                                    )}
                                  </div>
                                  <div className="text-[11px] font-mono text-[var(--fg-muted)]">
                                    {order.orderNumber}
                                  </div>
                                </div>
                              </div>
                            </td>

                            <td className="py-3 px-3 text-[var(--fg-secondary)] truncate max-w-[140px]">
                              {order.clientName}
                            </td>

                            <td className="py-3 px-3 font-mono tabular-nums text-[11px] text-[var(--fg-secondary)] whitespace-nowrap">
                              {order.dueDate ? formatDateBR(order.dueDate, 'A definir') : 'A definir'}
                            </td>

                            <td className="py-3 px-3 whitespace-nowrap">
                              {isPaused ? (
                                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-rose-600 dark:text-rose-400">
                                  <AlertTriangle size={12} /> Pausado
                                </span>
                              ) : (
                                <span className={`text-[11px] font-semibold ${currentStageObj.text}`}>
                                  {currentStageObj.shortLabel}
                                </span>
                              )}
                            </td>

                            <td className="py-3 px-3">
                              <div className="flex items-center gap-2 min-w-[90px]">
                                <div className="flex-1 h-1.5 bg-[var(--border-subtle)] rounded-full overflow-hidden">
                                  <div
                                    className="h-full bg-[var(--primary)] rounded-full transition-all duration-300"
                                    style={{ width: `${progressPct}%` }}
                                  />
                                </div>
                                <span className="font-mono tabular-nums text-[11px] text-[var(--fg-secondary)] w-8 text-right">
                                  {progressPct}%
                                </span>
                              </div>
                            </td>

                            <td className="py-3 pl-3">
                              <div className="flex items-center justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleTogglePause(order.id, order.orderNumber)}
                                  className={`p-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                    isPaused
                                      ? 'bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25'
                                      : 'bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)]'
                                  }`}
                                  title={isPaused ? 'Retomar Produção' : 'Pausar Produção'}
                                >
                                  {isPaused ? <Play size={12} /> : <Pause size={12} />}
                                </button>

                                {prevStage && (
                                  <button
                                    type="button"
                                    onClick={() => handlePrevStage(order)}
                                    className="p-1.5 rounded-lg border bg-[var(--surface)] text-[var(--fg-muted)] border-[var(--border)] hover:text-[var(--fg)] cursor-pointer transition-colors"
                                    title="Retornar etapa"
                                  >
                                    <RotateCcw size={12} />
                                  </button>
                                )}

                                {nextStageObj ? (
                                  <Button
                                    variant="primary"
                                    size="xs"
                                    disabled={isPaused}
                                    onClick={() => handleNextStage(order)}
                                    rightIcon={<ArrowRight size={11} />}
                                    title={`Avançar para ${nextStageObj.label}`}
                                  >
                                    {nextStageObj.shortLabel}
                                  </Button>
                                ) : (
                                  <span className="px-2.5 py-1 text-emerald-700 dark:text-emerald-400 font-semibold text-[11px] inline-flex items-center gap-1">
                                    <CheckCircle2 size={12} /> Concluído
                                  </span>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {totalPages > 1 && (
              <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)] text-xs">
                <span className="text-[11px] text-[var(--fg-muted)]">
                  Exibindo {paginatedOrders.length} de {filteredOrders.length} pedidos
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    disabled={currentPage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 cursor-pointer text-xs flex items-center gap-1"
                  >
                    <ChevronLeft size={13} /> Anterior
                  </button>
                  <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)] px-2">
                    {currentPage} / {totalPages}
                  </span>
                  <button
                    type="button"
                    disabled={currentPage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                    className="px-2.5 py-1.5 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] disabled:opacity-30 cursor-pointer text-xs flex items-center gap-1"
                  >
                    Próximo <ChevronRight size={13} />
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </div>
  );
};
