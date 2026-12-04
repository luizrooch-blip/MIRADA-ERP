import React, { useState } from 'react';
import { useDb } from '../context/DbContext';
import { Order, OrderStatus } from '../types/erp';
import {
  Play, Check, Calendar, Users, AlertTriangle, ArrowRight, Archive,
  Layers, Search, Clock, CheckCircle2, RotateCcw, GripVertical
} from 'lucide-react';
import { toast } from './Toast';
import { Pagination } from './Pagination';
import { PageHeader, StatCard, Badge, Button, Card, ConfirmDialog, Tabs } from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
import { motion, AnimatePresence } from 'motion/react';
import { formatDateBR, toDateIsoPrefix, getTodayLocalIso, addDaysLocal, isDateOverdue } from '../utils/date';
import {
  DndContext,
  DragOverlay,
  PointerSensor,
  TouchSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  useDraggable,
  useDroppable,
  closestCorners,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core';

interface DroppableStageColumnProps {
  status: OrderStatus;
  className: string;
  children: React.ReactNode;
}

const DroppableStageColumn: React.FC<DroppableStageColumnProps> = ({ status, className, children }) => {
  const { setNodeRef, isOver } = useDroppable({ id: status });
  return (
    <div
      ref={setNodeRef}
      className={`${className} transition-all ${
        isOver ? 'ring-2 ring-[var(--primary)] bg-[var(--primary-soft)] scale-[1.005]' : ''
      }`}
    >
      {children}
    </div>
  );
};

interface DraggableOrderCardProps {
  orderId: string;
  children: (dragHandleProps: {
    attributes: Record<string, any>;
    listeners: Record<string, any> | undefined;
    isDragging: boolean;
  }) => React.ReactNode;
}

const DraggableOrderCard: React.FC<DraggableOrderCardProps> = ({ orderId, children }) => {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: orderId,
  });

  const style = transform
    ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` }
    : undefined;

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={isDragging ? 'opacity-40 z-30' : ''}
    >
      {children({ attributes, listeners, isDragging })}
    </div>
  );
};

export const ProductionView: React.FC = () => {
  const { orders, updateOrder, products, inventory, cancelOrder } = useDb();
  const [activeTab, setActiveTab] = useState<'kanban' | 'archived'>('kanban');
  const [mobileStageFilter, setMobileStageFilter] = useState<OrderStatus | 'all'>('all');
  const [activeDragOrderId, setActiveDragOrderId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 5 } }),
    useSensor(KeyboardSensor)
  );

  const [editingOrderId, setEditingOrderId] = useState<string | null>(null);
  const [artisanName, setArtisanName] = useState('');
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);

  const [archiveSearch, setArchiveSearch] = useState('');
  const [archiveFilter, setArchiveFilter] = useState<'monthly' | 'quarterly' | 'semiannual' | 'annual' | 'custom' | 'year'>('monthly');
  const [customStart, setCustomStart] = useState('');
  const [customEnd, setCustomEnd] = useState('');
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear().toString());

  const activeOrders = orders.filter(o => !o.isDeleted);

  const getOrderMaterials = (order: Order) => {
    const requirements: Record<string, { name: string; quantity: number; unit: string }> = {};
    order.items.forEach(item => {
      const prod = products.find(p => p.id === item.productId);
      if (prod && prod.composition) {
        prod.composition.forEach(comp => {
          const mat = inventory.find(m => m.id === comp.materialId);
          if (mat) {
            if (!requirements[comp.materialId]) {
              requirements[comp.materialId] = {
                name: mat.name,
                quantity: 0,
                unit: mat.unit
              };
            }
            requirements[comp.materialId].quantity += comp.quantity * item.quantity;
          }
        });
      }
    });
    return Object.values(requirements);
  };

  const isOrderArchived = (order: Order): boolean => {
    if (order.isArchived) return true;
    if (order.isCancelled || order.status === 'cancelled') return true;
    if (order.status !== 'completed' || !order.archivedAt) return false;
    const archivedIso = toDateIsoPrefix(order.archivedAt);
    if (!archivedIso) return false;
    return addDaysLocal(archivedIso, 30) < getTodayLocalIso();
  };

  const kanbanOrders = activeOrders.filter(o => !isOrderArchived(o));
  const archivedOrdersList = activeOrders.filter(o => isOrderArchived(o));

  const stages: { status: OrderStatus; label: string; dotColor: string; surfaceTint: string; borderColor: string }[] = [
    {
      status: 'received',
      label: 'Pedido Recebido',
      dotColor: 'bg-[var(--fg-muted)]',
      surfaceTint: 'bg-[var(--surface-subtle)]',
      borderColor: 'border-[var(--border)]',
    },
    {
      status: 'approved',
      label: 'Separação de Materiais',
      dotColor: 'bg-sky-500',
      surfaceTint: 'bg-sky-500/5',
      borderColor: 'border-sky-500/20',
    },
    {
      status: 'production',
      label: 'Produção',
      dotColor: 'bg-[var(--primary)]',
      surfaceTint: 'bg-[var(--primary-soft)]',
      borderColor: 'border-[var(--primary-soft-border)]',
    },
    {
      status: 'finishing',
      label: 'Acabamento',
      dotColor: 'bg-purple-500',
      surfaceTint: 'bg-purple-500/5',
      borderColor: 'border-purple-500/20',
    },
    {
      status: 'packing',
      label: 'Embalagem',
      dotColor: 'bg-pink-500',
      surfaceTint: 'bg-pink-500/5',
      borderColor: 'border-pink-500/20',
    },
    {
      status: 'ready',
      label: 'Pronto para Entrega',
      dotColor: 'bg-emerald-500',
      surfaceTint: 'bg-emerald-500/5',
      borderColor: 'border-emerald-500/20',
    },
    {
      status: 'completed',
      label: 'Concluído',
      dotColor: 'bg-[var(--accent)]',
      surfaceTint: 'bg-[var(--surface-subtle)]',
      borderColor: 'border-[var(--border-strong)]',
    },
  ];

  const getNextStage = (current: OrderStatus): OrderStatus | null => {
    switch (current) {
      case 'received': return 'approved';
      case 'approved': return 'production';
      case 'production': return 'finishing';
      case 'finishing': return 'packing';
      case 'packing': return 'ready';
      case 'ready': return 'completed';
      default: return null;
    }
  };

  const handleNextStage = (order: Order) => {
    const next = getNextStage(order.status);
    if (next) {
      updateOrder(order.id, { status: next });
      toast.success('Avanço de Etapa', `Pedido ${order.orderNumber} movido para "${stages.find(s => s.status === next)?.label}".`);
    }
  };

  const handleDragStart = (event: DragStartEvent) => {
    setActiveDragOrderId(String(event.active.id));
  };

  const handleDragEnd = (event: DragEndEvent) => {
    setActiveDragOrderId(null);
    const { active, over } = event;
    if (!over) return;

    const orderId = String(active.id);
    const targetStatus = String(over.id) as OrderStatus;
    const targetStage = stages.find(s => s.status === targetStatus);
    if (!targetStage) return;

    const draggedOrder = kanbanOrders.find(o => o.id === orderId);
    if (!draggedOrder || draggedOrder.status === targetStatus) return;

    updateOrder(draggedOrder.id, { status: targetStatus });
    toast.success(
      'Etapa Atualizada via Drag & Drop',
      `Pedido #${draggedOrder.orderNumber} movido para "${targetStage.label}".`
    );
  };

  const activeDragOrder = activeDragOrderId
    ? kanbanOrders.find(o => o.id === activeDragOrderId) || null
    : null;

  const handleSetResponsible = (orderId: string) => {
    if (!artisanName.trim()) {
      toast.warning('Aviso', 'Por favor, digite o nome do artesão.');
      return;
    }
    updateOrder(orderId, { responsible: artisanName });
    toast.success('Sucesso', 'Artesão responsável vinculado com sucesso!');
    setEditingOrderId(null);
    setArtisanName('');
  };

  const handleSimulateArchive = (orderId: string) => {
    const pastDate = new Date();
    pastDate.setDate(pastDate.getDate() - 31);
    updateOrder(orderId, { archivedAt: pastDate.toISOString(), status: 'completed' });
    toast.success('Simulação de Arquivamento', 'Pedido retroagido em 31 dias e arquivado automaticamente.');
  };

  const handleRestoreFromArchive = (orderId: string) => {
    const target = orders.find(o => o.id === orderId);
    if (target?.isCancelled || target?.status === 'cancelled') {
      toast.warning('Ação Bloqueada', 'Pedidos cancelados não podem ser restaurados para a produção.');
      return;
    }
    updateOrder(orderId, { archivedAt: new Date().toISOString(), isArchived: false });
    toast.success('Pedido Restaurado', 'O pedido retornou para o fluxo ativo.');
  };

  const handleManualArchive = (orderId: string) => {
    updateOrder(orderId, { isArchived: true });
    toast.success('Pedido Arquivado', 'Pedido movido para o histórico de arquivados.');
  };

  const archiveYears = React.useMemo(() => {
    const currentYear = String(new Date().getFullYear());
    const years = new Set<string>([currentYear, '2025', '2024']);
    archivedOrdersList.forEach(o => {
      const yr = toDateIsoPrefix(o.archivedAt).slice(0, 4);
      if (/^\d{4}$/.test(yr)) years.add(yr);
    });
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [archivedOrdersList]);

  const getFilteredArchivedOrders = () => {
    const todayIso = getTodayLocalIso();
    const currentMonth = todayIso.slice(0, 7);

    return archivedOrdersList.filter(o => {
      const matchesSearch =
        o.clientName.toLowerCase().includes(archiveSearch.toLowerCase()) ||
        o.orderNumber.includes(archiveSearch) ||
        o.items.some(item => item.productName.toLowerCase().includes(archiveSearch.toLowerCase()));

      if (!matchesSearch) return false;

      const archivedIso = toDateIsoPrefix(o.archivedAt || o.date);
      if (!archivedIso) return true;

      switch (archiveFilter) {
        case 'monthly':
          return archivedIso.startsWith(currentMonth);
        case 'quarterly':
          return archivedIso >= addDaysLocal(todayIso, -90);
        case 'semiannual':
          return archivedIso >= addDaysLocal(todayIso, -180);
        case 'annual':
          return archivedIso >= addDaysLocal(todayIso, -365);
        case 'year':
          return archivedIso.startsWith(selectedYear);
        case 'custom': {
          if (!customStart) return true;
          const endIso = customEnd || todayIso;
          return archivedIso >= customStart && archivedIso <= endIso;
        }
        default:
          return true;
      }
    });
  };

  const filteredArchived = getFilteredArchivedOrders();

  const [archivePage, setArchivePage] = useState(1);
  const [archivePerPage, setArchivePerPage] = useState(8);

  const paginatedArchived = filteredArchived.slice(
    (archivePage - 1) * archivePerPage,
    archivePage * archivePerPage
  );

  const activeCount = kanbanOrders.length;
  const inProductionCount = kanbanOrders.filter(o => o.status === 'production').length;
  const waitingDelivery = kanbanOrders.filter(o => o.status === 'ready').length;
  const completedActive = kanbanOrders.filter(o => o.status === 'completed').length;

  return (
    <div className="space-y-6 select-none font-sans pb-10">

      <PageHeader
        title={activeTab === 'kanban' ? 'Chão de Fábrica & Produção' : 'Histórico de Arquivados'}
        description={
          activeTab === 'kanban'
            ? 'Acompanhamento em tempo real e evolução das etapas de produção e montagem artesanal.'
            : 'Pedidos concluídos ou arquivados manualmente, preservando o histórico de auditoria.'
        }
        actions={
          <Tabs
            activeTab={activeTab}
            onChange={(id) => setActiveTab(id as 'kanban' | 'archived')}
            size="sm"
            tabs={[
              { id: 'kanban', label: 'Quadro Kanban', icon: <Layers size={14} /> },
              { id: 'archived', label: 'Arquivados', icon: <Archive size={14} />, badge: archivedOrdersList.length },
            ]}
          />
        }
      />

      {activeTab === 'kanban' && (
        <MotionReveal delay={0.04} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          <StatCard
            title="Ativos no Fluxo"
            value={activeCount}
            subtitle="Ordens em andamento"
            icon={<Layers size={18} />}
          />
          <StatCard
            title="Em Produção"
            value={inProductionCount}
            subtitle="Na bancada artesanal"
            variant="gold"
            icon={<Play size={18} />}
          />
          <StatCard
            title="Prontos"
            value={waitingDelivery}
            subtitle="Aguardando entrega"
            variant="emerald"
            icon={<CheckCircle2 size={18} />}
          />
          <StatCard
            title="Concluídos"
            value={completedActive}
            subtitle="Finalizados recentemente"
            icon={<Check size={18} />}
          />
        </MotionReveal>
      )}

      <AnimatePresence mode="wait">
        {activeTab === 'kanban' ? (
          <motion.div
            key="kanban-tab"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="space-y-6"
          >
            {/* Mobile Quick Stage Filter Ribbon (< lg) */}
            <div className="lg:hidden flex items-center gap-2 overflow-x-auto no-scrollbar pb-1 -mx-1 px-1">
              <button
                type="button"
                onClick={() => setMobileStageFilter('all')}
                className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                  mobileStageFilter === 'all'
                    ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent shadow-xs'
                    : 'bg-[var(--surface)] text-[var(--fg-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                }`}
              >
                Todas ({kanbanOrders.length})
              </button>
              {stages.map(s => {
                const count = kanbanOrders.filter(o => o.status === s.status).length;
                const active = mobileStageFilter === s.status;
                return (
                  <button
                    key={s.status}
                    type="button"
                    onClick={() => setMobileStageFilter(s.status)}
                    className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      active
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] border-transparent shadow-xs'
                        : 'bg-[var(--surface)] text-[var(--fg-secondary)] border-[var(--border)] hover:bg-[var(--surface-hover)]'
                    }`}
                  >
                    <span>{s.label}</span>
                    <span className={`px-1.5 py-0.5 rounded-md text-[10px] font-mono tabular-nums ${
                      active ? 'bg-black/15 text-current' : 'bg-[var(--surface-subtle)] text-[var(--fg-muted)]'
                    }`}>
                      {count}
                    </span>
                  </button>
                );
              })}
            </div>

            {/* Vertical Kanban Board */}
            <DndContext
              sensors={sensors}
              collisionDetection={closestCorners}
              onDragStart={handleDragStart}
              onDragEnd={handleDragEnd}
              onDragCancel={() => setActiveDragOrderId(null)}
            >
              <div className="pb-4">
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6">
                  {stages.map(stage => {
                    const stageOrders = kanbanOrders.filter(o => o.status === stage.status);
                    const hiddenOnMobile = mobileStageFilter !== 'all' && mobileStageFilter !== stage.status;

                    const priorityWeight = {
                      'Urgente': 4,
                      'Alta': 3,
                      'Média': 2,
                      'Baixa': 1
                    };
                    const sortedStageOrders = [...stageOrders].sort((a, b) => {
                      const weightA = priorityWeight[a.priority || 'Média'] || 2;
                      const weightB = priorityWeight[b.priority || 'Média'] || 2;
                      return weightB - weightA;
                    });

                    return (
                      <DroppableStageColumn
                        key={stage.status}
                        status={stage.status}
                        className={`${hiddenOnMobile ? 'hidden lg:flex' : 'flex'} rounded-2xl border ${stage.borderColor} ${stage.surfaceTint} p-4 sm:p-5 flex-col min-h-[260px] sm:min-h-[300px] shadow-2xs`}
                      >
                        <div className="flex justify-between items-center pb-3.5 border-b border-[var(--border-subtle)]">
                          <div className="flex items-center gap-2">
                            <span className={`w-2.5 h-2.5 rounded-full ${stage.dotColor}`} />
                            <h3 className="font-bold text-xs sm:text-sm text-[var(--fg)] uppercase tracking-wide">{stage.label}</h3>
                          </div>
                          <span className="text-xs font-bold font-mono tabular-nums px-2.5 py-0.5 rounded-md bg-[var(--surface)] border border-[var(--border)] text-[var(--fg-secondary)]">
                            {stageOrders.length}
                          </span>
                        </div>

                        <div className="flex-1 mt-4 space-y-4 pr-1">
                          {sortedStageOrders.map(order => (
                            <DraggableOrderCard key={order.id} orderId={order.id}>
                              {({ attributes, listeners }) => (
                                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3.5 sm:p-4 shadow-[var(--shadow-card)] erp-card-hover transition-all space-y-3 relative group">
                                  {/* Order metadata & Priority dropdown */}
                                  <div className="flex justify-between items-center gap-2 flex-wrap bg-[var(--surface-subtle)] p-2 sm:p-2.5 rounded-xl border border-[var(--border-subtle)]">
                                    <div className="flex items-center gap-1.5">
                                      <button
                                        type="button"
                                        {...attributes}
                                        {...listeners}
                                        className="w-8 h-8 flex items-center justify-center text-[var(--fg-subtle)] hover:text-[var(--primary)] cursor-grab active:cursor-grabbing rounded-lg touch-none"
                                        title="Arrastar pedido para outra etapa"
                                        aria-label="Arrastar pedido"
                                      >
                                        <GripVertical size={15} />
                                      </button>
                                      <span className="text-[11px] font-bold font-mono text-[var(--fg)] bg-[var(--surface)] px-2 py-0.5 rounded border border-[var(--border)]">
                                        #{order.orderNumber}
                                      </span>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                      <span className="text-[9px] uppercase font-bold text-[var(--fg-subtle)] tracking-wider hidden min-[380px]:inline">Prioridade:</span>
                                      <select
                                        value={order.priority || 'Média'}
                                        onChange={(e) => {
                                          const newPriority = e.target.value as 'Baixa' | 'Média' | 'Alta' | 'Urgente';
                                          updateOrder(order.id, { priority: newPriority });
                                          toast.success('Prioridade Atualizada', `O pedido ${order.orderNumber} agora é prioridade ${newPriority}.`);
                                        }}
                                        className={`min-h-[30px] px-2.5 py-0.5 rounded-lg text-[10px] font-bold uppercase font-mono border cursor-pointer focus:outline-none focus:ring-2 focus:ring-[var(--focus-ring)] ${
                                          order.priority === 'Urgente'
                                            ? 'bg-rose-500/12 border-rose-500/30 text-rose-700 dark:text-rose-300 font-extrabold'
                                            : order.priority === 'Alta'
                                              ? 'bg-amber-500/12 border-amber-500/30 text-amber-800 dark:text-amber-300 font-bold'
                                              : order.priority === 'Baixa'
                                                ? 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-muted)]'
                                                : 'bg-sky-500/12 border-sky-500/30 text-sky-700 dark:text-sky-300 font-semibold'
                                        }`}
                                      >
                                        <option value="Baixa">Baixa</option>
                                        <option value="Média">Média</option>
                                        <option value="Alta">Alta</option>
                                        <option value="Urgente">Urgente</option>
                                      </select>
                                    </div>
                                  </div>

                                  {/* Products List */}
                                  <div className="space-y-1.5 bg-[var(--surface-subtle)] p-2.5 rounded-lg border border-[var(--border-subtle)]">
                                    {order.items.map((item, idx) => (
                                      <div key={idx} className="flex justify-between items-center gap-2 text-xs font-semibold text-[var(--fg)]">
                                        <span className="truncate flex-1 min-w-0">{item.productName}</span>
                                        <span className="text-[var(--fg-muted)] shrink-0 font-mono tabular-nums">x{item.quantity}</span>
                                      </div>
                                    ))}
                                  </div>

                                  {/* Reserved Materials */}
                                  {getOrderMaterials(order).length > 0 && (
                                    <div className="bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] p-2.5 rounded-xl space-y-1">
                                      <span className="text-[9px] uppercase font-bold text-[var(--primary)] block tracking-wide">
                                        Insumos Reservados:
                                      </span>
                                      <div className="grid grid-cols-1 gap-0.5 text-[11px]">
                                        {getOrderMaterials(order).map((mat, idx) => (
                                          <div key={idx} className="flex justify-between items-center gap-2 text-[var(--fg-secondary)] font-medium">
                                            <span className="truncate flex-1 min-w-0">✓ {mat.name}</span>
                                            <span className="font-mono tabular-nums text-[var(--fg)] font-semibold shrink-0">
                                              {mat.quantity.toFixed(1)} {mat.unit}
                                            </span>
                                          </div>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  {/* Client and Metadata */}
                                  <div className="text-[11px] space-y-2 text-[var(--fg-muted)] border-t border-[var(--border-subtle)] pt-2.5">
                                    <p className="font-medium text-[var(--fg)] truncate">
                                      <strong>Cliente:</strong> {order.clientName}
                                    </p>
                                    <div className="flex flex-wrap gap-x-4 gap-y-1">
                                      <p className="flex items-center gap-1 font-mono text-[10.5px]">
                                        <Calendar size={11} className="text-[var(--fg-subtle)] shrink-0" />
                                        <span className={isDateOverdue(order.dueDate) && order.status !== 'completed' ? 'text-rose-600 dark:text-rose-400 font-bold' : 'text-[var(--fg-muted)]'}>
                                          Prazo: {formatDateBR(order.dueDate, 'S/D')}
                                        </span>
                                      </p>
                                      <p className="flex items-center gap-1">
                                        <Users size={11} className="text-[var(--fg-subtle)] shrink-0" />
                                        <span className="truncate">
                                          Artesão: <strong className="text-[var(--fg)]">{order.responsible || 'Não Atribuído'}</strong>
                                        </span>
                                      </p>
                                    </div>
                                  </div>

                                  {/* Primary advancement or status actions */}
                                  <div className="pt-2">
                                    {order.status === 'production' && (
                                      editingOrderId === order.id ? (
                                        <div className="p-2.5 bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] rounded-xl space-y-1.5 mb-2 animate-slide-in-up">
                                          <label className="block text-[9px] font-bold uppercase tracking-wider text-[var(--fg)]">
                                            Nome do Artesão Responsável:
                                          </label>
                                          <div className="flex gap-1.5">
                                            <input
                                              type="text"
                                              autoFocus
                                              value={artisanName}
                                              onChange={(e) => setArtisanName(e.target.value)}
                                              placeholder="Ex: Rosana Santos"
                                              className="flex-1 px-2.5 py-1 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] font-medium focus:outline-none focus:border-[var(--primary)]"
                                            />
                                            <Button type="button" variant="primary" size="xs" onClick={() => handleSetResponsible(order.id)}>
                                              Salvar
                                            </Button>
                                            <Button type="button" variant="outline" size="xs" onClick={() => setEditingOrderId(null)}>
                                              ✕
                                            </Button>
                                          </div>
                                        </div>
                                      ) : (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingOrderId(order.id);
                                            setArtisanName(order.responsible || '');
                                          }}
                                          className="w-full min-h-[36px] text-center py-1.5 border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] hover:brightness-95 text-[var(--fg)] rounded-xl text-[11px] font-bold cursor-pointer transition-all mb-2"
                                        >
                                          {order.responsible ? `Artesão: ${order.responsible} (Alterar)` : 'Definir Artesão Responsável'}
                                        </button>
                                      )
                                    )}

                                    {getNextStage(order.status) ? (
                                      <Button
                                        variant="primary"
                                        size="sm"
                                        fullWidth
                                        onClick={() => handleNextStage(order)}
                                        rightIcon={<ArrowRight size={13} />}
                                        className="min-h-[38px]"
                                      >
                                        Avançar Etapa
                                      </Button>
                                    ) : (
                                      <div className="flex flex-col gap-1.5">
                                        <div className="text-[11px] font-bold text-emerald-700 dark:text-emerald-300 flex items-center gap-1 justify-center py-2 bg-emerald-500/12 border border-emerald-500/25 rounded-xl">
                                          <CheckCircle2 size={13} /> Concluído
                                        </div>

                                        <Button
                                          variant="success"
                                          size="sm"
                                          fullWidth
                                          onClick={() => handleManualArchive(order.id)}
                                          leftIcon={<Archive size={13} />}
                                          className="min-h-[38px]"
                                          title="Arquivar pedido concluído manualmente"
                                        >
                                          Arquivar Pedido
                                        </Button>

                                        <button
                                          type="button"
                                          onClick={() => handleSimulateArchive(order.id)}
                                          className="text-[10px] font-mono text-[var(--fg-muted)] hover:text-[var(--primary)] underline cursor-pointer text-center py-1"
                                          title="Simular passagem de 30 dias para forçar arquivamento automático"
                                        >
                                          Simular +30 dias (Arquivar)
                                        </button>
                                      </div>
                                    )}
                                  </div>

                                  <div className="grid grid-cols-2 gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                                    <Button
                                      variant="outline"
                                      size="xs"
                                      onClick={() => handleManualArchive(order.id)}
                                      leftIcon={<Archive size={12} />}
                                      className="min-h-[34px]"
                                      title="Arquivar pedido preservando histórico"
                                    >
                                      Arquivar
                                    </Button>

                                    <Button
                                      variant="danger"
                                      size="xs"
                                      onClick={() => setCancelConfirmId(order.id)}
                                      leftIcon={<AlertTriangle size={12} />}
                                      className="min-h-[34px]"
                                      title="Cancelar pedido com estorno de estoque e financeiro"
                                    >
                                      Cancelar
                                    </Button>
                                  </div>
                                </div>
                              )}
                            </DraggableOrderCard>
                          ))}

                          {stageOrders.length === 0 && (
                            <div className="flex flex-col items-center justify-center py-8 text-center border-2 border-dashed border-[var(--border)] rounded-xl bg-[var(--surface)]/50">
                              <Clock size={20} className="text-[var(--fg-subtle)]" />
                              <p className="text-[11px] text-[var(--fg-muted)] italic mt-1.5">Sem pedidos nesta fase</p>
                            </div>
                          )}
                        </div>
                      </DroppableStageColumn>
                    );
                  })}
                </div>
              </div>

              <DragOverlay>
                {activeDragOrder ? (
                  <div className="bg-[var(--surface)] border-2 border-[var(--primary)] rounded-xl p-4 shadow-xl w-72 space-y-2 rotate-1">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold font-mono text-[var(--primary)]">#{activeDragOrder.orderNumber}</span>
                      <Badge variant="gold" size="xs">
                        {activeDragOrder.priority || 'Média'}
                      </Badge>
                    </div>
                    <p className="text-xs font-bold text-[var(--fg)] truncate">{activeDragOrder.clientName}</p>
                    <p className="text-[11px] text-[var(--fg-muted)] truncate">
                      {activeDragOrder.items.map(i => `${i.productName} (x${i.quantity})`).join(', ')}
                    </p>
                  </div>
                ) : null}
              </DragOverlay>
            </DndContext>
          </motion.div>
        ) : (
          <motion.div
            key="archived-tab"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="space-y-6"
          >
            <Card className="space-y-4">
              <div className="flex flex-col md:flex-row gap-3.5 items-center justify-between">
                <div className="relative w-full md:w-80">
                  <Search size={15} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-[var(--fg-subtle)]" />
                  <input
                    type="text"
                    value={archiveSearch}
                    onChange={(e) => { setArchiveSearch(e.target.value); setArchivePage(1); }}
                    placeholder="Buscar por cliente, pedido ou item..."
                    className="w-full pl-9 pr-4 py-2 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div className="flex items-center gap-1.5 w-full md:w-auto overflow-x-auto no-scrollbar pb-1">
                  {(['monthly', 'quarterly', 'semiannual', 'annual', 'year', 'custom'] as const).map(f => {
                    const labels = {
                      monthly: 'Mensal',
                      quarterly: 'Trimestral',
                      semiannual: 'Semestral',
                      annual: 'Anual',
                      year: 'Ano Específico',
                      custom: 'Personalizado'
                    };
                    return (
                      <button
                        key={f}
                        type="button"
                        onClick={() => { setArchiveFilter(f); setArchivePage(1); }}
                        className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                          archiveFilter === f
                            ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                            : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border)]'
                        }`}
                      >
                        {labels[f]}
                      </button>
                    );
                  })}
                </div>
              </div>

              {archiveFilter === 'year' && (
                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center gap-2">
                  <span className="text-xs font-semibold text-[var(--fg-muted)]">Selecione o Ano:</span>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    className="px-3 py-1.5 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] font-bold"
                  >
                    {archiveYears.map(yr => (
                      <option key={yr} value={yr}>{yr}</option>
                    ))}
                  </select>
                </div>
              )}

              {archiveFilter === 'custom' && (
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center gap-3">
                  <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)] font-semibold">
                    <span>De:</span>
                    <input
                      type="date"
                      value={customStart}
                      onChange={(e) => setCustomStart(e.target.value)}
                      className="px-2.5 py-1 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] rounded-lg"
                    />
                  </div>
                  <div className="flex items-center gap-2 text-xs text-[var(--fg-secondary)] font-semibold">
                    <span>Até:</span>
                    <input
                      type="date"
                      value={customEnd}
                      onChange={(e) => setCustomEnd(e.target.value)}
                      className="px-2.5 py-1 border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] rounded-lg"
                    />
                  </div>
                </div>
              )}
            </Card>

            <Card padding="none" className="overflow-hidden">
              <div className="px-5 py-4 border-b border-[var(--border-subtle)] bg-[var(--table-header)] flex items-center justify-between gap-2 flex-wrap">
                <span className="text-xs font-bold text-[var(--fg)] uppercase font-mono tracking-wider">
                  Pedidos Arquivados Encontrados ({filteredArchived.length})
                </span>
                <span className="text-[11px] text-[var(--fg-muted)] font-medium">
                  Apenas para consultas e relatórios gerenciais
                </span>
              </div>

              <div className="divide-y divide-[var(--border-subtle)]">
                {paginatedArchived.map(order => (
                  <div
                    key={order.id}
                    className="p-5 flex flex-col md:flex-row md:items-center justify-between gap-4 hover:bg-[var(--table-hover)] transition-colors"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center gap-2.5 flex-wrap">
                        <Badge variant="neutral" size="sm" className="font-mono font-bold">
                          PEDIDO #{order.orderNumber}
                        </Badge>
                        <span className="text-xs text-[var(--fg)] font-bold">
                          {order.clientName}
                        </span>
                        <Badge variant="gold" size="sm" className="font-mono tabular-nums">
                          Total: R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </Badge>
                        {order.isCancelled && (
                          <Badge variant="danger" size="xs">
                            Cancelado
                          </Badge>
                        )}
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {order.items.map((it, i) => (
                          <span key={i} className="text-[11px] text-[var(--fg-secondary)] font-medium bg-[var(--surface-subtle)] px-2 py-0.5 rounded border border-[var(--border)]">
                            {it.productName} (x{it.quantity})
                          </span>
                        ))}
                      </div>

                      <div className="text-[11px] text-[var(--fg-muted)] flex flex-wrap gap-x-3 gap-y-1">
                        <span>Responsável: <strong className="text-[var(--fg-secondary)]">{order.responsible || 'Não atribuído'}</strong></span>
                        <span className="hidden sm:inline">•</span>
                        <span>Prazo original: <strong className="text-[var(--fg-secondary)]">{formatDateBR(order.dueDate, 'Sem data')}</strong></span>
                        <span className="hidden sm:inline">•</span>
                        <span>Arquivado em: <strong className="text-[var(--fg-secondary)]">{formatDateBR(order.archivedAt, 'Sem data')}</strong></span>
                      </div>
                    </div>

                    {!(order.isCancelled || order.status === 'cancelled') && (
                      <div className="flex items-center gap-2 w-full md:w-auto">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleRestoreFromArchive(order.id)}
                          leftIcon={<RotateCcw size={13} />}
                          className="w-full md:w-auto"
                        >
                          Restaurar Ativo
                        </Button>
                      </div>
                    )}
                  </div>
                ))}

                {filteredArchived.length === 0 && (
                  <div className="p-10 text-center flex flex-col items-center justify-center">
                    <Archive size={32} className="text-[var(--fg-subtle)] mb-2" />
                    <p className="text-xs text-[var(--fg-muted)] font-medium italic">
                      Nenhum pedido arquivado encontrado para os filtros selecionados.
                    </p>
                  </div>
                )}
              </div>
            </Card>

            <Pagination
              currentPage={archivePage}
              totalPages={Math.ceil(filteredArchived.length / archivePerPage)}
              totalItems={filteredArchived.length}
              itemsPerPage={archivePerPage}
              onPageChange={setArchivePage}
              onItemsPerPageChange={(val) => { setArchivePerPage(val); setArchivePage(1); }}
              labelSingular="pedido arquivado"
              labelPlural="pedidos arquivados"
            />
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmDialog
        isOpen={Boolean(cancelConfirmId)}
        onClose={() => setCancelConfirmId(null)}
        onConfirm={() => {
          if (!cancelConfirmId) return;
          const orderToCancel = orders.find(o => o.id === cancelConfirmId);
          cancelOrder(cancelConfirmId);
          setCancelConfirmId(null);
          toast.success('Pedido Cancelado', `Pedido ${orderToCancel?.orderNumber || ''} cancelado com estorno de estoque.`);
        }}
        title="Confirmar Cancelamento de Pedido"
        description="Deseja realmente cancelar este pedido? Todos os insumos reservados serão estornados ao estoque e os lançamentos no fluxo financeiro serão revertidos."
        confirmText="Sim, Cancelar Pedido"
        variant="danger"
      />

    </div>
  );
};
