import React, { useState, useMemo } from 'react';
import {
  Calendar,
  Plus,
  Clock,
  Activity,
  ArrowRight,
  User,
  Trash2,
  CheckCircle2,
  Circle,
  Package,
  ShoppingCart,
  Layers,
  FileText,
  ChevronLeft,
  ChevronRight,
  CalendarClock,
  Check,
} from 'lucide-react';
import { Order, FinancialTransaction, AgendaActivity } from '../../types/erp';
import { useDb } from '../../context/DbContext';
import { getTodayLocalIso, formatDateBR, toDateIsoPrefix } from '../../utils/date';
import { toast } from '../Toast';
import { Button, Card } from '../ui';

export interface AgendaItem {
  id: string;
  time: string;
  title: string;
  type: 'delivery' | 'meeting' | 'purchase' | 'production' | 'manual';
}

interface DashboardAgendaActivitiesProps {
  onViewChange: (view: string) => void;
  activeOrders?: Order[];
  transactions?: FinancialTransaction[];
  agendaItems?: AgendaItem[];
  setAgendaItems?: React.Dispatch<React.SetStateAction<AgendaItem[]>>;
}

export const DashboardAgendaActivities: React.FC<DashboardAgendaActivitiesProps> = ({
  onViewChange,
  activeOrders = [],
}) => {
  const {
    agendaActivities,
    auditLogs,
    addAgendaActivity,
    updateAgendaActivity,
    deleteAgendaActivity,
  } = useDb();

  const [newEventTitle, setNewEventTitle] = useState('');
  const [newEventTime, setNewEventTime] = useState('14:00');
  const [newEventType, setNewEventType] = useState<
    'delivery' | 'meeting' | 'purchase' | 'production' | 'manual'
  >('manual');
  const [newEventDate, setNewEventDate] = useState(getTodayLocalIso());
  const [showAddForm, setShowAddForm] = useState(false);

  const [panelTab, setPanelTab] = useState<'agenda' | 'audit'>('agenda');
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'completed'>('all');

  const [agendaPage, setAgendaPage] = useState(1);
  const [auditPage, setAuditPage] = useState(1);
  const agendaPerPage = 4;
  const auditPerPage = 5;

  const filteredActivities = useMemo(() => {
    let list = [...agendaActivities];
    if (statusFilter === 'pending') list = list.filter((a) => a.status === 'Pendente');
    else if (statusFilter === 'completed') list = list.filter((a) => a.status === 'Concluída');
    return list.sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) return dateCompare;
      return a.time.localeCompare(b.time);
    });
  }, [agendaActivities, statusFilter]);

  const nextPendingActivity = useMemo(() => {
    return [...agendaActivities]
      .filter((a) => a.status === 'Pendente')
      .sort((a, b) => {
        const d = a.date.localeCompare(b.date);
        return d !== 0 ? d : a.time.localeCompare(b.time);
      })[0];
  }, [agendaActivities]);

  const nextDueOrder = useMemo(() => {
    const today = getTodayLocalIso();
    return [...activeOrders]
      .filter((o) => !o.isCancelled && o.status !== 'completed' && o.dueDate && o.dueDate >= today)
      .sort((a, b) => a.dueDate.localeCompare(b.dueDate))[0];
  }, [activeOrders]);

  const totalPagesAgenda = Math.max(1, Math.ceil(filteredActivities.length / agendaPerPage));
  const paginatedActivities = useMemo(() => {
    const current = Math.min(agendaPage, totalPagesAgenda);
    return filteredActivities.slice((current - 1) * agendaPerPage, current * agendaPerPage);
  }, [filteredActivities, agendaPage, totalPagesAgenda]);

  const totalPagesAudit = Math.max(1, Math.ceil(auditLogs.length / auditPerPage));
  const paginatedAuditLogs = useMemo(() => {
    const current = Math.min(auditPage, totalPagesAudit);
    return auditLogs.slice((current - 1) * auditPerPage, current * auditPerPage);
  }, [auditLogs, auditPage, totalPagesAudit]);

  const counts = useMemo(
    () => ({
      all: agendaActivities.length,
      pending: agendaActivities.filter((a) => a.status === 'Pendente').length,
      completed: agendaActivities.filter((a) => a.status === 'Concluída').length,
    }),
    [agendaActivities]
  );

  const handleAddEvent = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEventTitle.trim()) {
      toast.error('Erro ao agendar', 'O título do compromisso não pode estar vazio.');
      return;
    }
    addAgendaActivity({
      time: newEventTime,
      date: newEventDate,
      title: newEventTitle.trim(),
      type: newEventType,
      status: 'Pendente',
    });
    setNewEventTitle('');
    setShowAddForm(false);
    toast.success('Atividade Agendada', 'Novo compromisso adicionado com sucesso.');
  };

  const handleToggleStatus = (activity: AgendaActivity) => {
    const newStatus = activity.status === 'Pendente' ? 'Concluída' : 'Pendente';
    updateAgendaActivity(activity.id, { status: newStatus });
    if (newStatus === 'Concluída') {
      toast.success('Atividade Concluída', `"${activity.title}" marcada como concluída.`);
    } else {
      toast.info('Atividade Reaberta', `"${activity.title}" marcada como pendente.`);
    }
  };

  const handleDeleteActivity = (id: string, title: string) => {
    deleteAgendaActivity(id);
    toast.success('Atividade Excluída', `Compromisso "${title}" removido.`);
  };

  const formatAuditTime = (isoString: string) => {
    try {
      const date = new Date(isoString);
      const today = new Date();
      const isToday = date.toDateString() === today.toDateString();
      const timeStr = date.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
      if (isToday) return `Hoje, ${timeStr}`;
      const dateStr = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
      return `${dateStr}, ${timeStr}`;
    } catch {
      return 'Recentemente';
    }
  };

  const getAuditIcon = (module: string) => {
    switch (module) {
      case 'clients':
        return <User size={12} className="text-sky-600 dark:text-sky-400" />;
      case 'orders':
        return <ShoppingCart size={12} className="text-emerald-600 dark:text-emerald-400" />;
      case 'quotes':
        return <FileText size={12} className="text-amber-600 dark:text-amber-400" />;
      case 'inventory':
        return <Package size={12} className="text-rose-600 dark:text-rose-400" />;
      case 'production':
        return <Layers size={12} className="text-[var(--primary)]" />;
      case 'agenda':
        return <Calendar size={12} className="text-amber-600 dark:text-amber-400" />;
      default:
        return <Activity size={12} className="text-[var(--fg-muted)]" />;
    }
  };

  const getModuleLabel = (module: string) => {
    switch (module) {
      case 'clients':
        return 'Clientes';
      case 'orders':
        return 'Pedidos';
      case 'quotes':
        return 'Orçamentos';
      case 'inventory':
        return 'Estoque';
      case 'production':
        return 'Produção';
      case 'agenda':
        return 'Agenda';
      default:
        return 'Sistema';
    }
  };

  const getTypeLabel = (type: string) => {
    switch (type) {
      case 'delivery':
        return 'Entrega';
      case 'meeting':
        return 'Reunião';
      case 'purchase':
        return 'Compra';
      case 'production':
        return 'Produção';
      default:
        return 'Geral';
    }
  };

  return (
    <Card
      padding="lg"
      hoverable
      className="space-y-5"
      id="dashboard_agenda_activities_section"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
          <button
            type="button"
            onClick={() => setPanelTab('agenda')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              panelTab === 'agenda'
                ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Agenda ({counts.pending})
          </button>
          <button
            type="button"
            onClick={() => setPanelTab('audit')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer whitespace-nowrap ${
              panelTab === 'audit'
                ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            Histórico ({auditLogs.length})
          </button>
        </div>

        {panelTab === 'agenda' && (
          <button
            type="button"
            onClick={() => setShowAddForm((prev) => !prev)}
            className="w-9 h-9 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-transparent text-[var(--fg-secondary)] flex items-center justify-center transition-colors cursor-pointer shrink-0"
            title="Agendar novo compromisso"
            aria-label="Agendar novo compromisso"
          >
            <Plus size={15} />
          </button>
        )}
      </div>

      {panelTab === 'agenda' ? (
        <div className="space-y-4" id="agenda_diaria_widget">
          {/* Unified Featured Commitment Card aligned to global theme */}
          <div className="relative overflow-hidden rounded-2xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--fg)] p-4 sm:p-5 space-y-3.5">
            {nextPendingActivity ? (
              <>
                <div className="flex items-start justify-between gap-2">
                  <div className="space-y-1 min-w-0">
                    <span className="text-[11px] font-semibold text-[var(--primary)] block">
                      Próximo Compromisso · {getTypeLabel(nextPendingActivity.type)}
                    </span>
                    <h4 className="font-bold text-sm sm:text-base text-[var(--fg)] leading-snug truncate">
                      {nextPendingActivity.title}
                    </h4>
                  </div>
                </div>

                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--fg-secondary)]">
                  <Clock size={13} className="text-[var(--primary)] shrink-0" />
                  <span>
                    {formatDateBR(nextPendingActivity.date)} · {nextPendingActivity.time}
                  </span>
                </div>

                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  leftIcon={<Check size={14} />}
                  onClick={() => handleToggleStatus(nextPendingActivity)}
                >
                  Concluir Compromisso
                </Button>
              </>
            ) : nextDueOrder ? (
              <>
                <div className="space-y-1 min-w-0">
                  <span className="text-[11px] font-semibold text-[var(--primary)] block">
                    Próxima Entrega Prevista
                  </span>
                  <h4 className="font-bold text-sm sm:text-base text-[var(--fg)] leading-snug truncate">
                    {nextDueOrder.orderNumber} · {nextDueOrder.clientName}
                  </h4>
                </div>
                <div className="flex items-center gap-2 text-xs font-mono tabular-nums text-[var(--fg-secondary)]">
                  <CalendarClock size={13} className="text-[var(--primary)] shrink-0" />
                  <span>Entrega em {formatDateBR(nextDueOrder.dueDate)}</span>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  rightIcon={<ArrowRight size={13} />}
                  onClick={() => onViewChange('orders')}
                >
                  Acompanhar Pedido
                </Button>
              </>
            ) : (
              <>
                <div className="space-y-1">
                  <span className="text-[11px] font-semibold text-[var(--primary)] block">
                    Agenda do Ateliê
                  </span>
                  <h4 className="font-bold text-sm text-[var(--fg)]">
                    Nenhum compromisso pendente
                  </h4>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Organize reuniões, prazos de entrega e compras de insumos.
                  </p>
                </div>
                <Button
                  variant="primary"
                  size="sm"
                  fullWidth
                  leftIcon={<Plus size={14} />}
                  onClick={() => setShowAddForm(true)}
                >
                  Agendar Compromisso
                </Button>
              </>
            )}
          </div>

          {showAddForm && (
            <form
              onSubmit={handleAddEvent}
              className="p-3.5 bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl space-y-2.5"
              id="agenda_quick_form"
            >
              <input
                type="text"
                placeholder="Descreva o compromisso..."
                value={newEventTitle}
                onChange={(e) => setNewEventTitle(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[var(--input-bg)] text-[var(--fg)] border border-[var(--input-border)] rounded-xl min-h-[38px] focus:outline-none focus:border-[var(--primary)]"
                autoFocus
              />
              <div className="grid grid-cols-1 min-[380px]:grid-cols-3 gap-2">
                <input
                  type="time"
                  value={newEventTime}
                  onChange={(e) => setNewEventTime(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--input-bg)] text-[var(--fg)] border border-[var(--input-border)] rounded-xl min-h-[38px] focus:outline-none focus:border-[var(--primary)]"
                />
                <input
                  type="date"
                  value={newEventDate}
                  onChange={(e) => setNewEventDate(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--input-bg)] text-[var(--fg)] border border-[var(--input-border)] rounded-xl min-h-[38px] focus:outline-none focus:border-[var(--primary)]"
                />
                <select
                  value={newEventType}
                  onChange={(e) => setNewEventType(e.target.value as any)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[var(--input-bg)] text-[var(--fg)] border border-[var(--input-border)] rounded-xl min-h-[38px] focus:outline-none focus:border-[var(--primary)]"
                >
                  <option value="manual">Geral</option>
                  <option value="meeting">Reunião</option>
                  <option value="delivery">Entrega</option>
                  <option value="production">Produção</option>
                  <option value="purchase">Compra</option>
                </select>
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="xs" onClick={() => setShowAddForm(false)}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" size="xs">
                  Salvar
                </Button>
              </div>
            </form>
          )}

          <div className="flex items-center justify-between text-xs border-b border-[var(--border-subtle)] pb-2">
            <span className="font-semibold text-[var(--fg)]">
              Compromissos
            </span>
            <div className="flex items-center gap-2 text-[11px]" id="agenda_tabs">
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('all');
                  setAgendaPage(1);
                }}
                className={`cursor-pointer font-medium transition-colors ${
                  statusFilter === 'all'
                    ? 'text-[var(--fg)] font-bold underline underline-offset-4'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                }`}
              >
                Todas ({counts.all})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('pending');
                  setAgendaPage(1);
                }}
                className={`cursor-pointer font-medium transition-colors ${
                  statusFilter === 'pending'
                    ? 'text-amber-700 dark:text-amber-400 font-bold underline underline-offset-4'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                }`}
              >
                Pendentes ({counts.pending})
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('completed');
                  setAgendaPage(1);
                }}
                className={`cursor-pointer font-medium transition-colors ${
                  statusFilter === 'completed'
                    ? 'text-emerald-700 dark:text-emerald-400 font-bold underline underline-offset-4'
                    : 'text-[var(--fg-subtle)] hover:text-[var(--fg)]'
                }`}
              >
                Concluídas ({counts.completed})
              </button>
            </div>
          </div>

          <div className="divide-y divide-[var(--border-subtle)]" id="agenda_activities_list">
            {paginatedActivities.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-2.5 py-2.5 group"
              >
                <button
                  type="button"
                  onClick={() => handleToggleStatus(item)}
                  className="mt-0.5 text-[var(--fg-subtle)] hover:text-emerald-600 dark:hover:text-emerald-400 transition-colors cursor-pointer shrink-0"
                  title={
                    item.status === 'Pendente' ? 'Marcar como Concluída' : 'Reabrir Atividade'
                  }
                >
                  {item.status === 'Concluída' ? (
                    <CheckCircle2 size={16} className="text-emerald-600 dark:text-emerald-400" />
                  ) : (
                    <Circle size={16} className="text-[var(--border-strong)]" />
                  )}
                </button>

                <div className="min-w-0 flex-1">
                  <p
                    className={`text-xs font-semibold leading-snug ${
                      item.status === 'Concluída'
                        ? 'text-[var(--fg-subtle)] line-through'
                        : 'text-[var(--fg)]'
                    }`}
                  >
                    {item.title}
                  </p>
                  <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)] mt-0.5 font-mono tabular-nums">
                    <span>{item.time}</span>
                    {toDateIsoPrefix(item.date) !== getTodayLocalIso() && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span>{formatDateBR(item.date).slice(0, 5)}</span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span className="font-sans">{getTypeLabel(item.type)}</span>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => handleDeleteActivity(item.id, item.title)}
                  className="text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 transition-colors p-1 shrink-0 cursor-pointer"
                  title="Excluir Atividade"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}

            {filteredActivities.length === 0 && (
              <div className="py-6 text-center text-xs text-[var(--fg-subtle)]">
                {statusFilter === 'all'
                  ? 'Nenhum compromisso agendado.'
                  : statusFilter === 'pending'
                  ? 'Nenhum compromisso pendente.'
                  : 'Nenhum compromisso concluído.'}
              </div>
            )}
          </div>

          {totalPagesAgenda > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[11px] font-mono tabular-nums text-[var(--fg-muted)]">
                {agendaPage} / {totalPagesAgenda}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={agendaPage <= 1}
                  onClick={() => setAgendaPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded-lg border border-[var(--border)] text-[var(--fg-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  disabled={agendaPage >= totalPagesAgenda}
                  onClick={() => setAgendaPage((p) => Math.min(totalPagesAgenda, p + 1))}
                  className="p-1 rounded-lg border border-[var(--border)] text-[var(--fg-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-4" id="historico_auditoria_widget">
          <div className="space-y-3" id="audit_timeline_list">
            {paginatedAuditLogs.map((log) => (
              <div
                key={log.id}
                className="flex items-start gap-2.5 pb-3 border-b border-[var(--border-subtle)] last:border-none"
              >
                <div className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] flex items-center justify-center shrink-0 mt-0.5">
                  {getAuditIcon(log.module)}
                </div>
                <div className="min-w-0 flex-1 space-y-0.5">
                  <p className="text-xs font-medium text-[var(--fg)] leading-snug">
                    {log.action}
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--fg-subtle)]">
                    <span className="font-mono tabular-nums">
                      {formatAuditTime(log.timestamp)}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{log.user}</span>
                    <span aria-hidden="true">·</span>
                    <span>{getModuleLabel(log.module)}</span>
                  </div>
                  {log.module !== 'system' && log.module !== 'agenda' && (
                    <button
                      type="button"
                      onClick={() =>
                        onViewChange(
                          log.module === 'quotes'
                            ? 'quotes'
                            : log.module === 'orders'
                            ? 'orders'
                            : log.module === 'inventory'
                            ? 'inventory'
                            : log.module === 'production'
                            ? 'production'
                            : 'clients'
                        )
                      }
                      className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] cursor-pointer pt-0.5 transition-colors"
                    >
                      <span>Abrir módulo</span>
                      <ArrowRight size={10} />
                    </button>
                  )}
                </div>
              </div>
            ))}

            {auditLogs.length === 0 && (
              <p className="text-center text-xs text-[var(--fg-subtle)] py-8">
                Sem atividades registradas no log.
              </p>
            )}
          </div>

          {totalPagesAudit > 1 && (
            <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)] text-xs">
              <span className="text-[11px] font-mono tabular-nums text-[var(--fg-muted)]">
                {auditPage} / {totalPagesAudit}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={auditPage <= 1}
                  onClick={() => setAuditPage((p) => Math.max(1, p - 1))}
                  className="p-1 rounded-lg border border-[var(--border)] text-[var(--fg-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  disabled={auditPage >= totalPagesAudit}
                  onClick={() => setAuditPage((p) => Math.min(totalPagesAudit, p + 1))}
                  className="p-1 rounded-lg border border-[var(--border)] text-[var(--fg-secondary)] disabled:opacity-30 cursor-pointer"
                >
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
};
