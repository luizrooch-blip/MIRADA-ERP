import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useDb } from '../context/DbContext';
import {
  Settings2,
  RotateCcw,
  Clock,
  Eye,
  EyeOff,
  ChevronUp,
  ChevronDown,
  Sparkles,
  LayoutGrid,
  Package,
  ShoppingBag,
  Users,
  FileText,
  ArrowRight,
  GripVertical,
  RefreshCw,
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { toast } from './Toast';
import { Tabs, Button, Skeleton, MotionReveal, Card } from './ui';
import { safeStorage } from '../utils/storage';
import { getTodayLocalIso, toDateIsoPrefix } from '../utils/date';
import {
  DndContext,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  closestCenter,
  type DragEndEvent,
} from '@dnd-kit/core';
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  arrayMove,
  sortableKeyboardCoordinates,
} from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';

import { DashboardHeader, BannerConfig, DEFAULT_BANNER } from './dashboard/DashboardHeader';
import { DashboardAlerts } from './dashboard/DashboardAlerts';
import { DashboardKpis, DashboardPeriod } from './dashboard/DashboardKpis';
import { DashboardProduction } from './dashboard/DashboardProduction';
import { DashboardFinanceSales } from './dashboard/DashboardFinanceSales';
import { DashboardProductsPlatform } from './dashboard/DashboardProductsPlatform';
import { DashboardStockGoals } from './dashboard/DashboardStockGoals';
import { DashboardAgendaActivities, AgendaItem } from './dashboard/DashboardAgendaActivities';

interface DashboardViewProps {
  onViewChange: (view: string, params?: Record<string, any>) => void;
  onQuickAction: (actionType: 'order' | 'client' | 'product' | 'quote') => void;
}

export type WidgetWidth = 'full' | 'wide' | 'half' | 'rail';

export interface WidgetItem {
  id: string;
  label: string;
  visible: boolean;
  width: WidgetWidth;
  pinned?: boolean;
}

const DEFAULT_WIDGETS: WidgetItem[] = [
  { id: 'kpis', label: 'Indicadores Executivos (KPIs)', visible: true, width: 'full', pinned: true },
  { id: 'finance_sales', label: 'Visão Geral Financeira & Vendas', visible: true, width: 'wide' },
  { id: 'agenda_activities', label: 'Agenda Diária & Histórico', visible: true, width: 'rail' },
  { id: 'production', label: 'Estatísticas & Chão de Fábrica', visible: true, width: 'wide' },
  { id: 'stock_goals', label: 'Saúde do Estoque & Metas', visible: true, width: 'rail' },
  { id: 'products_platform', label: 'Produtos em Destaque & Distribuição', visible: true, width: 'full' },
  { id: 'alerts', label: 'Resumo Operacional & Alertas', visible: true, width: 'full' },
];

interface SortableWidgetRowProps {
  widget: WidgetItem;
  idx: number;
  total: number;
  onTogglePin: (id: string) => void;
  onWidthChange: (id: string, width: WidgetWidth) => void;
  onToggleVisible: (id: string) => void;
  onMove: (idx: number, dir: 'up' | 'down') => void;
}

const SortableWidgetRow: React.FC<SortableWidgetRowProps> = ({
  widget,
  idx,
  total,
  onTogglePin,
  onWidthChange,
  onToggleVisible,
  onMove,
}) => {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } = useSortable({
    id: widget.id,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex flex-wrap items-center justify-between gap-2 p-3 rounded-xl border bg-[var(--surface)] ${
        widget.pinned
          ? 'border-[var(--primary-soft-border)]'
          : 'border-[var(--border)]'
      } ${isDragging ? 'opacity-75 shadow-md ring-2 ring-[var(--focus-ring)] z-20 relative' : ''}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <button
          type="button"
          {...attributes}
          {...listeners}
          className="p-1 text-[var(--fg-subtle)] hover:text-[var(--fg)] cursor-grab active:cursor-grabbing rounded"
          title="Arrastar para reordenar"
        >
          <GripVertical size={13} />
        </button>
        <button
          type="button"
          onClick={() => onTogglePin(widget.id)}
          className={`p-1 rounded cursor-pointer transition-colors ${
            widget.pinned
              ? 'text-[var(--primary)] bg-[var(--primary-soft)]'
              : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
          }`}
          title={widget.pinned ? 'Desafixar do topo' : 'Fixar no topo'}
        >
          <Sparkles size={13} />
        </button>
        <span className="font-semibold text-xs text-[var(--fg)] truncate">
          {widget.label}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <select
          value={widget.width}
          onChange={(e) => onWidthChange(widget.id, e.target.value as WidgetWidth)}
          className="text-[11px] bg-[var(--input-bg)] text-[var(--fg)] border border-[var(--input-border)] rounded-lg px-2 py-1 focus:outline-none focus:border-[var(--primary)]"
        >
          <option value="full">100% Largura</option>
          <option value="wide">Principal (66%)</option>
          <option value="half">Metade (50%)</option>
          <option value="rail">Lateral (33%)</option>
        </select>

        <button
          type="button"
          onClick={() => onToggleVisible(widget.id)}
          className={`p-1.5 rounded-lg cursor-pointer transition-colors ${
            widget.visible
              ? 'text-[var(--fg)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)]'
              : 'text-[var(--fg-subtle)]'
          }`}
          title={widget.visible ? 'Ocultar widget' : 'Exibir widget'}
        >
          {widget.visible ? <Eye size={13} /> : <EyeOff size={13} />}
        </button>

        <div className="flex items-center gap-0.5 border-l border-[var(--border-subtle)] pl-2">
          <button
            type="button"
            disabled={idx === 0}
            onClick={() => onMove(idx, 'up')}
            className="p-1 text-[var(--fg-subtle)] hover:text-[var(--fg)] disabled:opacity-30 cursor-pointer"
            title="Mover para cima"
          >
            <ChevronUp size={13} />
          </button>
          <button
            type="button"
            disabled={idx === total - 1}
            onClick={() => onMove(idx, 'down')}
            className="p-1 text-[var(--fg-subtle)] hover:text-[var(--fg)] disabled:opacity-30 cursor-pointer"
            title="Mover para baixo"
          >
            <ChevronDown size={13} />
          </button>
        </div>
      </div>
    </div>
  );
};

export const DashboardView: React.FC<DashboardViewProps> = ({ onViewChange, onQuickAction }) => {
  const {
    clients,
    inventory,
    products,
    orders,
    quotes,
    transactions,
    productionTasks,
    settings,
    syncAllData,
  } = useDb();

  const brandName = settings?.nomeFantasia || settings?.companyName || 'Ateliê Sagrado';

  const dndSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  const [widgets, setWidgets] = useState<WidgetItem[]>(DEFAULT_WIDGETS);
  const [bannerConfig, setBannerConfig] = useState<BannerConfig>(DEFAULT_BANNER);
  const [goals, setGoals] = useState({ faturamento: 3000, lucro: 1500, vendas: 10, producao: 12 });
  const [agendaItems, setAgendaItems] = useState<AgendaItem[]>([]);
  const [pausedTaskIds, setPausedTaskIds] = useState<string[]>([]);
  const [selectedPeriod, setSelectedPeriod] = useState<DashboardPeriod>('mes');

  const [showCustomizePanel, setShowCustomizePanel] = useState(false);
  const [activeTab, setActiveTab] = useState<'widgets' | 'banner' | 'goals'>('widgets');
  const [isSyncing, setIsSyncing] = useState(false);
  const [lastSyncTime, setLastSyncTime] = useState('');
  const [loadingSkeleton, setLoadingSkeleton] = useState(true);
  const agendaLoadedRef = useRef(false);

  const activeOrders = useMemo(() => orders.filter((o) => !o.isDeleted), [orders]);
  const activeTransactions = useMemo(
    () => transactions.filter((t) => !t.isDeleted),
    [transactions]
  );
  const activeInventory = useMemo(() => inventory.filter((i) => !i.isDeleted), [inventory]);
  const activeClients = useMemo(() => clients.filter((c) => !c.isDeleted), [clients]);
  const activeProducts = useMemo(() => products.filter((p) => !p.isDeleted), [products]);

  useEffect(() => {
    const savedWidgets = safeStorage.getItem('as_dashboard_widgets_v3');
    if (savedWidgets) {
      try {
        const parsed = JSON.parse(savedWidgets) as WidgetItem[];
        const validated = DEFAULT_WIDGETS.map((def) => {
          const match = parsed.find((p) => p.id === def.id);
          return match
            ? { ...def, visible: match.visible, width: match.width, pinned: match.pinned }
            : def;
        });
        const ordered = [...validated].sort((a, b) => {
          if (a.pinned && !b.pinned) return -1;
          if (!a.pinned && b.pinned) return 1;
          const idxA = parsed.findIndex((p) => p.id === a.id);
          const idxB = parsed.findIndex((p) => p.id === b.id);
          if (idxA === -1) return 1;
          if (idxB === -1) return -1;
          return idxA - idxB;
        });
        setWidgets(ordered);
      } catch {
        setWidgets(DEFAULT_WIDGETS);
      }
    }

    const savedBanner = safeStorage.getItem('as_dashboard_banner_config');
    if (savedBanner) {
      try {
        setBannerConfig(JSON.parse(savedBanner));
      } catch {}
    }

    const savedGoals = safeStorage.getItem('as_dashboard_goals');
    if (savedGoals) {
      try {
        setGoals(JSON.parse(savedGoals));
      } catch {}
    }

    const savedAgenda = safeStorage.getItem('as_dashboard_agenda_items');
    if (savedAgenda) {
      try {
        setAgendaItems(JSON.parse(savedAgenda));
      } catch {}
    }
    agendaLoadedRef.current = true;

    const savedPaused = safeStorage.getItem('as_paused_production_tasks');
    if (savedPaused) {
      try {
        setPausedTaskIds(JSON.parse(savedPaused));
      } catch {}
    }

    setLastSyncTime(new Date().toLocaleTimeString('pt-BR'));

    const timer = setTimeout(() => {
      setLoadingSkeleton(false);
    }, 350);
    return () => clearTimeout(timer);
  }, []);

  const saveWidgetsToLocal = (updated: WidgetItem[]) => {
    setWidgets(updated);
    safeStorage.setItem('as_dashboard_widgets_v3', JSON.stringify(updated));
  };

  const saveBannerToLocal = (updated: BannerConfig) => {
    setBannerConfig(updated);
    safeStorage.setItem('as_dashboard_banner_config', JSON.stringify(updated));
  };

  const saveGoalsToLocal = (updated: typeof goals) => {
    setGoals(updated);
    safeStorage.setItem('as_dashboard_goals', JSON.stringify(updated));
  };

  useEffect(() => {
    if (agendaLoadedRef.current) {
      safeStorage.setItem('as_dashboard_agenda_items', JSON.stringify(agendaItems));
    }
  }, [agendaItems]);

  useEffect(() => {
    safeStorage.setItem('as_paused_production_tasks', JSON.stringify(pausedTaskIds));
  }, [pausedTaskIds]);

  useEffect(() => {
    const interval = setInterval(() => {
      setLastSyncTime(new Date().toLocaleTimeString('pt-BR'));
    }, 45000);
    return () => clearInterval(interval);
  }, []);

  const handleManualSync = () => {
    setIsSyncing(true);
    toast.info('Sincronizando...', 'Buscando atualizações de vendas e estoque.');
    setTimeout(() => {
      syncAllData();
      setLastSyncTime(new Date().toLocaleTimeString('pt-BR'));
      setIsSyncing(false);
      toast.success('Dados Sincronizados', 'Painel atualizado em tempo real.');
    }, 500);
  };

  const handleMoveWidget = (index: number, direction: 'up' | 'down') => {
    const targetIdx = direction === 'up' ? index - 1 : index + 1;
    if (targetIdx < 0 || targetIdx >= widgets.length) return;
    const updated = [...widgets];
    const [moved] = updated.splice(index, 1);
    updated.splice(targetIdx, 0, moved);
    saveWidgetsToLocal(updated);
  };

  const handleTogglePin = (id: string) => {
    const updated = widgets.map((w) => {
      if (w.id === id) {
        const nextPinned = !w.pinned;
        if (nextPinned) {
          toast.success('Widget Fixado', 'Este painel será exibido na parte superior.');
        }
        return { ...w, pinned: nextPinned };
      }
      return w;
    });
    updated.sort((a, b) => {
      if (a.pinned && !b.pinned) return -1;
      if (!a.pinned && b.pinned) return 1;
      return 0;
    });
    saveWidgetsToLocal(updated);
  };

  const handleResetLayout = () => {
    saveWidgetsToLocal(DEFAULT_WIDGETS);
    saveBannerToLocal(DEFAULT_BANNER);
    saveGoalsToLocal({ faturamento: 3000, lucro: 1500, vendas: 10, producao: 12 });
    toast.success('Restaurado', 'O layout do painel foi redefinido para o padrão.');
  };

  const todayStr = getTodayLocalIso();
  const currentMonthStr = todayStr.substring(0, 7);

  const currentMonthTransactions = useMemo(
    () => activeTransactions.filter((t) => toDateIsoPrefix(t.date).startsWith(currentMonthStr)),
    [activeTransactions, currentMonthStr]
  );

  const currentMonthFaturamento = useMemo(
    () =>
      currentMonthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.value, 0),
    [currentMonthTransactions]
  );

  const currentMonthDespesas = useMemo(
    () =>
      currentMonthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.value, 0),
    [currentMonthTransactions]
  );

  const currentMonthLucro = currentMonthFaturamento - currentMonthDespesas;

  const currentMonthOrdersCount = useMemo(
    () =>
      activeOrders.filter(
        (o) =>
          !o.isCancelled &&
          o.status !== 'cancelled' &&
          toDateIsoPrefix(o.date).startsWith(currentMonthStr)
      ).length,
    [activeOrders, currentMonthStr]
  );

  const currentMonthProducaoCount = useMemo(
    () =>
      productionTasks.filter(
        (t) => t.status === 'done' && toDateIsoPrefix(t.endDate).startsWith(currentMonthStr)
      ).length,
    [productionTasks, currentMonthStr]
  );

  if (loadingSkeleton) {
    return (
      <div className="space-y-6">
        <div className="bg-[var(--surface)] border border-[var(--border)] rounded-2xl p-6 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div className="space-y-2.5 w-full sm:w-1/3">
            <Skeleton width="45%" height={14} />
            <Skeleton width="80%" height={28} />
          </div>
          <div className="w-full sm:w-1/4">
            <Skeleton width="100%" height={40} variant="rectangular" />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="p-5 bg-[var(--surface)] border border-[var(--border)] rounded-2xl space-y-3 h-[146px]"
            >
              <Skeleton width="55%" height={14} />
              <Skeleton width="75%" height={26} />
              <Skeleton width="40%" height={12} />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const getColSpanClass = (width: WidgetWidth) => {
    switch (width) {
      case 'wide':
        return 'col-span-12 xl:col-span-8';
      case 'rail':
        return 'col-span-12 xl:col-span-4';
      case 'half':
        return 'col-span-12 lg:col-span-6';
      case 'full':
      default:
        return 'col-span-12';
    }
  };

  return (
    <div className="space-y-5 sm:space-y-6">
      {/* Top Utility Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 no-print">
        <div className="flex items-center gap-1 bg-[var(--surface)] p-1 rounded-xl border border-[var(--border)] overflow-x-auto no-scrollbar max-w-full shadow-2xs">
          {(['hoje', '7d', 'mes', 'ano', 'todos'] as DashboardPeriod[]).map((p) => {
            const labels: Record<DashboardPeriod, string> = {
              hoje: 'Hoje',
              '7d': '7 Dias',
              mes: 'Este Mês',
              ano: 'Ano Atual',
              todos: 'Histórico',
            };
            const isSelected = selectedPeriod === p;
            return (
              <button
                key={p}
                type="button"
                onClick={() => setSelectedPeriod(p)}
                className={`px-3 py-1.5 min-h-[34px] rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap shrink-0 ${
                  isSelected
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-2xs'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                {labels[p]}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="hidden sm:flex items-center gap-1.5 text-xs text-[var(--fg-muted)] font-mono tabular-nums bg-[var(--surface)] border border-[var(--border)] px-3 py-1.5 rounded-xl">
            <Clock size={12} className="text-[var(--fg-subtle)]" />
            <span>{lastSyncTime}</span>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={handleManualSync}
            leftIcon={<RefreshCw size={12} className={isSyncing ? 'animate-spin' : ''} />}
          >
            Sincronizar
          </Button>

          <Button
            variant={showCustomizePanel ? 'primary' : 'secondary'}
            size="sm"
            onClick={() => setShowCustomizePanel((prev) => !prev)}
            leftIcon={<Settings2 size={13} />}
            title="Ajustar layout e metas do painel"
          >
            {showCustomizePanel ? 'Fechar Ajustes' : 'Personalizar'}
          </Button>
        </div>
      </div>

      {/* Inline Customization Panel */}
      <AnimatePresence>
        {showCustomizePanel && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            className="overflow-hidden"
            id="painel-personalizacao-inline"
          >
            <Card padding="lg" className="space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] flex items-center justify-center shrink-0">
                    <LayoutGrid size={16} />
                  </div>
                  <div>
                    <h3 className="font-bold text-base text-[var(--fg)]">
                      Personalizar Painel Executivo
                    </h3>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Reorganize módulos, ajuste larguras e defina metas mensais.
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-2 self-end sm:self-auto">
                  <Button
                    variant="ghost"
                    size="sm"
                    leftIcon={<RotateCcw size={13} />}
                    onClick={handleResetLayout}
                  >
                    Restaurar Padrões
                  </Button>
                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setShowCustomizePanel(false)}
                  >
                    Concluir
                  </Button>
                </div>
              </div>

              <Tabs
                variant="pills"
                size="sm"
                tabs={[
                  { id: 'widgets', label: 'Organização (Widgets)' },
                  { id: 'banner', label: 'Cabeçalho' },
                  { id: 'goals', label: 'Metas do Mês' },
                ]}
                activeTab={activeTab}
                onChange={(id) => setActiveTab(id as any)}
              />

              <div className="space-y-4 text-xs pt-1">
                {activeTab === 'widgets' && (
                  <div className="space-y-3">
                    <DndContext
                      sensors={dndSensors}
                      collisionDetection={closestCenter}
                      onDragEnd={(event: DragEndEvent) => {
                        const { active, over } = event;
                        if (!over || active.id === over.id) return;
                        const oldIndex = widgets.findIndex((w) => w.id === active.id);
                        const newIndex = widgets.findIndex((w) => w.id === over.id);
                        if (oldIndex !== -1 && newIndex !== -1) {
                          saveWidgetsToLocal(arrayMove(widgets, oldIndex, newIndex));
                        }
                      }}
                    >
                      <SortableContext
                        items={widgets.map((w) => w.id)}
                        strategy={verticalListSortingStrategy}
                      >
                        <div className="space-y-2 border border-[var(--border)] rounded-xl p-2.5 bg-[var(--surface-subtle)]">
                          {widgets.map((widget, idx) => (
                            <SortableWidgetRow
                              key={widget.id}
                              widget={widget}
                              idx={idx}
                              total={widgets.length}
                              onTogglePin={handleTogglePin}
                              onWidthChange={(id, width) => {
                                const updated = widgets.map((w) =>
                                  w.id === id ? { ...w, width } : w
                                );
                                saveWidgetsToLocal(updated);
                              }}
                              onToggleVisible={(id) => {
                                const updated = widgets.map((w) =>
                                  w.id === id ? { ...w, visible: !w.visible } : w
                                );
                                saveWidgetsToLocal(updated);
                              }}
                              onMove={handleMoveWidget}
                            />
                          ))}
                        </div>
                      </SortableContext>
                    </DndContext>
                  </div>
                )}

                {activeTab === 'banner' && (
                  <div className="space-y-4">
                    <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                      <span className="font-semibold text-[var(--fg)]">
                        Exibir descrição e ações rápidas no topo
                      </span>
                      <label className="relative inline-flex items-center cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={bannerConfig.showBanner}
                          onChange={(e) =>
                            saveBannerToLocal({ ...bannerConfig, showBanner: e.target.checked })
                          }
                          className="sr-only peer"
                        />
                        <div className="w-8 h-4 bg-[var(--border-strong)] rounded-full peer peer-checked:after:translate-x-full after:content-[''] after:absolute after:top-0.5 after:left-[2px] after:bg-white after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-[var(--primary)]" />
                      </label>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="font-semibold text-[var(--fg-secondary)]">
                          Título
                        </label>
                        <input
                          type="text"
                          value={bannerConfig.title}
                          onChange={(e) =>
                            saveBannerToLocal({ ...bannerConfig, title: e.target.value })
                          }
                          className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                        />
                      </div>

                      <div className="space-y-1.5 md:col-span-2">
                        <label className="font-semibold text-[var(--fg-secondary)]">
                          Descrição do Ateliê
                        </label>
                        <textarea
                          value={bannerConfig.description}
                          onChange={(e) =>
                            saveBannerToLocal({ ...bannerConfig, description: e.target.value })
                          }
                          className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)] h-16"
                        />
                      </div>
                    </div>
                  </div>
                )}

                {activeTab === 'goals' && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5">
                      <label className="font-semibold text-[var(--fg-secondary)]">
                        Meta de Faturamento (R$)
                      </label>
                      <input
                        type="number"
                        value={goals.faturamento}
                        onChange={(e) =>
                          saveGoalsToLocal({ ...goals, faturamento: Number(e.target.value) })
                        }
                        className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-[var(--fg-secondary)]">
                        Meta de Lucro Líquido (R$)
                      </label>
                      <input
                        type="number"
                        value={goals.lucro}
                        onChange={(e) =>
                          saveGoalsToLocal({ ...goals, lucro: Number(e.target.value) })
                        }
                        className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-[var(--fg-secondary)]">
                        Meta de Pedidos Vendidos
                      </label>
                      <input
                        type="number"
                        value={goals.vendas}
                        onChange={(e) =>
                          saveGoalsToLocal({ ...goals, vendas: Number(e.target.value) })
                        }
                        className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>

                    <div className="space-y-1.5">
                      <label className="font-semibold text-[var(--fg-secondary)]">
                        Meta de Peças Concluídas
                      </label>
                      <input
                        type="number"
                        value={goals.producao}
                        onChange={(e) =>
                          saveGoalsToLocal({ ...goals, producao: Number(e.target.value) })
                        }
                        className="w-full text-xs rounded-xl px-3 py-2 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                      />
                    </div>
                  </div>
                )}
              </div>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Executive Welcome Hero */}
      <MotionReveal delay={0.02}>
        <DashboardHeader
          onQuickAction={onQuickAction}
          activeOrders={activeOrders}
          quotes={quotes}
          bannerConfig={bannerConfig}
          setBannerConfig={setBannerConfig}
        />
      </MotionReveal>

      {/* Onboarding Guidance for Clean Accounts */}
      {activeClients.length === 0 &&
        activeInventory.length === 0 &&
        activeProducts.length === 0 &&
        activeOrders.length === 0 && (
          <MotionReveal delay={0.06}>
            <Card padding="lg" className="space-y-4">
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <span className="text-xs font-semibold text-[var(--primary)]">
                  Configuração Inicial do Ateliê
                </span>
                <h2 className="text-xl font-bold text-[var(--fg)] mt-1">
                  Boas-vindas ao {brandName}
                </h2>
                <p className="text-xs text-[var(--fg-muted)] mt-1">
                  Siga os 4 passos abaixo para iniciar sua operação sem dados de demonstração:
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {[
                  {
                    step: '01',
                    title: 'Cadastrar Insumos',
                    desc: 'Pérolas, fios, metais, cruzes e materiais base para estoque.',
                    cta: 'Ir para Estoque',
                    view: 'inventory',
                    icon: <Package size={17} />,
                  },
                  {
                    step: '02',
                    title: 'Cadastrar Produtos',
                    desc: 'Defina composição de insumos, mão de obra e preço de venda.',
                    cta: 'Ir para Produtos',
                    view: 'products',
                    icon: <ShoppingBag size={17} />,
                  },
                  {
                    step: '03',
                    title: 'Cadastrar Clientes',
                    desc: 'Pessoas Físicas, noivas, paróquias ou lojistas parceiros.',
                    cta: 'Ir para Clientes',
                    view: 'clients',
                    icon: <Users size={17} />,
                  },
                  {
                    step: '04',
                    title: 'Emitir Orçamento',
                    desc: 'Crie propostas comerciais e converta em ordens de produção.',
                    cta: 'Ir para Orçamentos',
                    view: 'quotes',
                    icon: <FileText size={17} />,
                  },
                ].map((item) => (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => onViewChange(item.view)}
                    className="p-4 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] hover:border-[var(--primary)] transition-all text-left flex flex-col justify-between group cursor-pointer erp-card-hover"
                  >
                    <div>
                      <div className="flex items-center justify-between mb-3">
                        <div className="w-8 h-8 rounded-lg bg-[var(--surface)] text-[var(--fg-secondary)] flex items-center justify-center border border-[var(--border)]">
                          {item.icon}
                        </div>
                        <span className="font-mono text-xs font-bold text-[var(--fg-subtle)]">
                          {item.step}
                        </span>
                      </div>
                      <h3 className="font-bold text-sm text-[var(--fg)]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[var(--fg-muted)] mt-1">
                        {item.desc}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center gap-1 text-xs font-semibold text-[var(--primary)]">
                      <span>{item.cta}</span> <ArrowRight size={13} />
                    </div>
                  </button>
                ))}
              </div>
            </Card>
          </MotionReveal>
        )}

      {/* Bento Grid */}
      <div className="grid grid-cols-12 gap-4 sm:gap-5 lg:gap-6 items-start">
        {widgets
          .filter((w) => w.visible)
          .map((widget, idx) => {
            const colSpan = getColSpanClass(widget.width);

            return (
              <div key={widget.id} className={colSpan}>
                <MotionReveal delay={Math.min(idx * 0.04, 0.2)} inView={idx > 0}>
                  {widget.id === 'kpis' && (
                    <DashboardKpis
                      onViewChange={onViewChange}
                      activeOrders={activeOrders}
                      inventory={activeInventory}
                      quotes={quotes}
                      transactions={activeTransactions}
                      productionTasks={productionTasks}
                      period={selectedPeriod}
                    />
                  )}

                  {widget.id === 'finance_sales' && (
                    <DashboardFinanceSales
                      transactions={activeTransactions}
                      activeOrders={activeOrders}
                      quotes={quotes}
                    />
                  )}

                  {widget.id === 'production' && (
                    <DashboardProduction
                      onViewChange={onViewChange}
                      productionTasks={productionTasks}
                      pausedTaskIds={pausedTaskIds}
                      setPausedTaskIds={setPausedTaskIds}
                    />
                  )}

                  {widget.id === 'products_platform' && (
                    <DashboardProductsPlatform
                      activeOrders={activeOrders}
                      products={products}
                      inventory={activeInventory}
                      transactions={activeTransactions}
                      onViewChange={onViewChange}
                    />
                  )}

                  {widget.id === 'stock_goals' && (
                    <DashboardStockGoals
                      inventory={activeInventory}
                      activeOrders={activeOrders}
                      goals={goals}
                      currentMonthFaturamento={currentMonthFaturamento}
                      currentMonthLucro={currentMonthLucro}
                      currentMonthOrdersCount={currentMonthOrdersCount}
                      currentMonthProducaoCount={currentMonthProducaoCount}
                      onViewChange={onViewChange}
                    />
                  )}

                  {widget.id === 'agenda_activities' && (
                    <DashboardAgendaActivities
                      onViewChange={onViewChange}
                      activeOrders={activeOrders}
                      transactions={activeTransactions}
                      agendaItems={agendaItems}
                      setAgendaItems={setAgendaItems}
                    />
                  )}

                  {widget.id === 'alerts' && (
                    <DashboardAlerts
                      onViewChange={onViewChange}
                      activeOrders={activeOrders}
                      inventory={activeInventory}
                      quotes={quotes}
                      productionTasks={productionTasks}
                      pausedTaskIds={pausedTaskIds}
                    />
                  )}
                </MotionReveal>
              </div>
            );
          })}
      </div>
    </div>
  );
};
