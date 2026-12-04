import React, { useState } from 'react';
import { useDb } from '../../context/DbContext';
import { AccountReceivable } from '../../types/erp';
import {
  Plus,
  Search,
  AlertCircle,
  CheckCircle2,
  Clock,
  CreditCard,
  Trash2,
  FileCheck2,
  Check,
  ArrowLeft,
} from 'lucide-react';
import { toast } from '../Toast';
import { Pagination } from '../Pagination';
import { Button, Badge, EmptyState, StatCard, ConfirmDialog, Card } from '../ui';
import { MotionReveal } from '../ui/MotionPrimitives';
import { getTodayLocalIso, formatDateBR, isDateOverdue } from '../../utils/date';

interface ReceivablesTabProps {
  onOpenCheckout?: (rec: AccountReceivable) => void;
}

const inputClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

const selectClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const ReceivablesTab: React.FC<ReceivablesTabProps> = () => {
  const { receivables, addReceivable, deleteReceivable, settleReceivable, clients } = useDb();

  const [screen, setScreen] = useState<'list' | 'add' | 'settle'>('list');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'overdue' | 'received'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [settleItem, setSettleItem] = useState<AccountReceivable | null>(null);

  // Form State for New Receivable
  const [description, setDescription] = useState('');
  const [clientName, setClientName] = useState('');
  const [clientId, setClientId] = useState('');
  const [category, setCategory] = useState('Venda de Terço');
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(() => getTodayLocalIso());
  const [dueDate, setDueDate] = useState('');
  const [totalInstallments, setTotalInstallments] = useState(1);
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Settlement Form State
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getTodayLocalIso());
  const [settleMethod, setSettleMethod] = useState<'pix' | 'credit_card' | 'debit_card' | 'bank_slip' | 'cash'>('pix');
  const [settleNotes, setSettleNotes] = useState('');
  const [isSettling, setIsSettling] = useState(false);
  const [deleteConfirmReceivable, setDeleteConfirmReceivable] = useState<{
    id: string;
    description: string;
  } | null>(null);

  const nowStr = getTodayLocalIso();

  const filteredReceivables = receivables.filter((r) => {
    if (r.isDeleted) return false;
    const isOverdue = r.status !== 'received' && isDateOverdue(r.dueDate, nowStr);
    if (filterStatus !== 'all') {
      if (filterStatus === 'overdue' && !isOverdue) return false;
      if (filterStatus === 'pending' && (r.status === 'received' || isOverdue)) return false;
      if (filterStatus === 'received' && r.status !== 'received') return false;
    }

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchDesc = r.description.toLowerCase().includes(q);
      const matchCli = (r.clientName || '').toLowerCase().includes(q);
      const matchCat = (r.category || '').toLowerCase().includes(q);
      if (!matchDesc && !matchCli && !matchCat) return false;
    }

    return true;
  });

  const [receivablesPage, setReceivablesPage] = useState(1);
  const [receivablesPerPage, setReceivablesPerPage] = useState(10);
  const paginatedReceivables = filteredReceivables.slice(
    (receivablesPage - 1) * receivablesPerPage,
    receivablesPage * receivablesPerPage
  );

  const activeReceivables = receivables.filter((r) => !r.isDeleted);

  const totalPending = activeReceivables
    .filter((r) => r.status !== 'received')
    .reduce((acc, r) => acc + (r.amount - (r.receivedAmount || 0)), 0);

  const totalOverdue = activeReceivables
    .filter((r) => r.status !== 'received' && isDateOverdue(r.dueDate, nowStr))
    .reduce((acc, r) => acc + (r.amount - (r.receivedAmount || 0)), 0);

  const totalReceived = activeReceivables
    .filter((r) => r.status === 'received')
    .reduce((acc, r) => acc + (r.receivedAmount || r.amount), 0);

  const handleOpenAdd = () => {
    setDescription('');
    setClientName('');
    setClientId('');
    setCategory('Venda de Terço');
    setAmount('');
    setDueDate('');
    setTotalInstallments(1);
    setNotes('');
    setScreen('add');
  };

  const handleSelectClient = (cId: string) => {
    setClientId(cId);
    const cli = clients.find((c) => c.id === cId);
    if (cli) {
      setClientName(cli.name);
    }
  };

  const handleCreateReceivable = async (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error('Informe um valor válido.');
      return;
    }
    if (!description.trim()) {
      toast.error('Informe uma descrição.');
      return;
    }
    if (!dueDate) {
      toast.error('Informe a data de vencimento.');
      return;
    }

    setIsSubmitting(true);
    try {
      await addReceivable({
        description: description.trim(),
        clientName: clientName.trim() || 'Cliente Geral',
        clientId: clientId || undefined,
        category,
        amount: numAmount,
        receivedAmount: 0,
        installmentNumber: 1,
        status: 'pending',
        issueDate: issueDate || nowStr,
        dueDate,
        totalInstallments: Math.max(1, totalInstallments),
        notes: notes.trim(),
      });
      toast.success('Conta a receber cadastrada com sucesso!');
      setScreen('list');
    } catch {
      toast.error('Erro ao cadastrar conta a receber.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenSettle = (r: AccountReceivable) => {
    setSettleItem(r);
    setSettleAmount((r.amount - (r.receivedAmount || 0)).toFixed(2));
    setSettleDate(nowStr);
    setSettleMethod('pix');
    setSettleNotes('');
    setScreen('settle');
  };

  const handleConfirmSettle = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settleItem) return;
    const numAmount = parseFloat(settleAmount);
    if (isNaN(numAmount) || numAmount <= 0) {
      toast.error('Informe um valor válido de recebimento.');
      return;
    }

    setIsSettling(true);
    try {
      await settleReceivable(settleItem.id, numAmount, settleDate, settleMethod, settleNotes.trim());
      toast.success('Recebimento confirmado! Entrada registrada no caixa.');
      setSettleItem(null);
      setScreen('list');
    } catch {
      toast.error('Erro ao registrar recebimento.');
    } finally {
      setIsSettling(false);
    }
  };

  if (screen === 'add') {
    return (
      <MotionReveal className="space-y-5 sm:space-y-6 max-w-4xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScreen('list')}
            leftIcon={<ArrowLeft size={15} />}
          >
            Voltar para Contas a Receber
          </Button>
          <span className="text-xs text-[var(--fg-muted)] font-medium">Novo Recebível</span>
        </div>

        <Card padding="lg" className="space-y-5 sm:space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h3 className="text-base sm:text-lg font-bold text-[var(--fg)]">Cadastrar Nova Conta a Receber</h3>
            <p className="text-xs text-[var(--fg-muted)] mt-1">
              Registre pagamentos a prazo, encomendas, paróquias ou vendas diretas.
            </p>
          </div>

          <form onSubmit={handleCreateReceivable} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Descrição da Cobrança *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Parcela 1/2 Terço Noiva Imperial"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Vincular a um Cliente Existente
                </label>
                <select
                  value={clientId}
                  onChange={(e) => handleSelectClient(e.target.value)}
                  className={selectClass}
                >
                  <option value="">(Digitar cliente avulso abaixo)</option>
                  {clients
                    .filter((c) => !c.isDeleted)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Nome do Cliente / Paróquia *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Paróquia São José"
                  value={clientName}
                  onChange={(e) => setClientName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Categoria</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass}>
                  <option value="Venda de Terço">Venda de Terço</option>
                  <option value="Restauração Sacra">Restauração Sacra</option>
                  <option value="Imagens Religiosas">Imagens Religiosas</option>
                  <option value="Lembranças de Batizado">Lembranças de Batizado / Casamento</option>
                  <option value="Artigos Paroquiais">Artigos Paroquiais</option>
                  <option value="Outros">Outras Receitas</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Valor (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0,00"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Vencimento da Cobrança *
                </label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Data de Emissão</label>
                <input
                  type="date"
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Número de Parcelas
                </label>
                <input
                  type="number"
                  min="1"
                  max="48"
                  value={totalInstallments}
                  onChange={(e) => setTotalInstallments(parseInt(e.target.value, 10) || 1)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Observações Adicionais
              </label>
              <textarea
                rows={3}
                placeholder="Condições combinadas, número de pedido..."
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                className={`${inputClass} resize-none`}
              />
            </div>

            <div className="pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => setScreen('list')}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                isLoading={isSubmitting}
                icon={<Check size={15} />}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Salvar Conta a Receber
              </Button>
            </div>
          </form>
        </Card>
      </MotionReveal>
    );
  }

  if (screen === 'settle' && settleItem) {
    const remainingBalance = settleItem.amount - (settleItem.receivedAmount || 0);

    return (
      <MotionReveal className="space-y-5 sm:space-y-6 max-w-2xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => {
              setSettleItem(null);
              setScreen('list');
            }}
            leftIcon={<ArrowLeft size={15} />}
          >
            Voltar para Contas a Receber
          </Button>
          <span className="text-xs text-[var(--fg-muted)] font-medium">Baixa de Recebimento</span>
        </div>

        <Card padding="lg" className="space-y-5 sm:space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h3 className="text-base sm:text-lg font-bold text-[var(--fg)]">Registrar Recebimento</h3>
            <p className="text-xs text-[var(--fg-muted)] mt-1">
              Confirmar entrada financeira e creditar automaticamente no Fluxo de Caixa.
            </p>
          </div>

          <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-4 text-xs space-y-2">
            <div className="font-bold text-sm text-[var(--fg)]">{settleItem.description}</div>
            <div className="text-[var(--fg-muted)]">
              Cliente / Pagador: <span className="font-semibold text-[var(--fg)]">{settleItem.clientName}</span>
            </div>
            <div className="text-[var(--fg-muted)]">
              Vencimento Original:{' '}
              <span className="font-semibold text-[var(--fg)]">{formatDateBR(settleItem.dueDate)}</span>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-[var(--fg-muted)] font-medium">Saldo Restante a Receber:</span>
              <span className="font-mono font-bold text-sm text-[var(--fg)] tabular-nums">
                R$ {remainingBalance.toFixed(2)}
              </span>
            </div>
          </div>

          <form onSubmit={handleConfirmSettle} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Valor Recebido (R$) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={settleAmount}
                  onChange={(e) => setSettleAmount(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Data do Recebimento *
                </label>
                <input
                  type="date"
                  required
                  value={settleDate}
                  onChange={(e) => setSettleDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Forma de Pagamento Utilizada *
              </label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value as typeof settleMethod)}
                className={selectClass}
              >
                <option value="pix">PIX (Chave Instantânea)</option>
                <option value="credit_card">Cartão de Crédito</option>
                <option value="debit_card">Cartão de Débito</option>
                <option value="bank_slip">Boleto Bancário</option>
                <option value="cash">Dinheiro em Espécie</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Anotações da Liquidação
              </label>
              <input
                type="text"
                placeholder="Ex: Comprovante enviado via WhatsApp"
                value={settleNotes}
                onChange={(e) => setSettleNotes(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="pt-4 border-t border-[var(--border)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-3">
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  setSettleItem(null);
                  setScreen('list');
                }}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="success"
                disabled={isSettling}
                isLoading={isSettling}
                icon={<Check size={15} />}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Confirmar Recebimento e Creditar no Caixa
              </Button>
            </div>
          </form>
        </Card>
      </MotionReveal>
    );
  }

  return (
    <div className="space-y-6 select-none font-sans">
      <MotionReveal delay={0.04} className="grid grid-cols-1 sm:grid-cols-3 gap-3 sm:gap-4">
        <StatCard
          title="Total a Receber"
          value={`R$ ${totalPending.toFixed(2)}`}
          subtitle="Cobranças em aberto"
          variant="gold"
          icon={<Clock size={18} />}
        />
        <StatCard
          title="Recebíveis em Atraso"
          value={`R$ ${totalOverdue.toFixed(2)}`}
          subtitle="Aguardando liquidação"
          variant="rose"
          icon={<AlertCircle size={18} />}
        />
        <StatCard
          title="Total Já Recebido"
          value={`R$ ${totalReceived.toFixed(2)}`}
          subtitle="Entradas liquidadas"
          variant="emerald"
          icon={<CheckCircle2 size={18} />}
        />
      </MotionReveal>

      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Buscar por descrição, cliente ou categoria..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setReceivablesPage(1);
              }}
              className="w-full min-h-[38px] pl-9 pr-4 py-2 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)]"
            />
            <Search size={14} className="absolute left-3 top-3 text-[var(--fg-subtle)]" />
          </div>

          <div className="flex items-center gap-1 bg-[var(--surface-subtle)] border border-[var(--border)] p-1 rounded-xl overflow-x-auto no-scrollbar shrink-0">
            <button
              type="button"
              onClick={() => {
                setFilterStatus('all');
                setReceivablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'all'
                  ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              Todos
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('pending');
                setReceivablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'pending'
                  ? 'bg-[var(--surface)] text-amber-600 dark:text-amber-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              A Receber
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('overdue');
                setReceivablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'overdue'
                  ? 'bg-[var(--surface)] text-rose-600 dark:text-rose-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              Em Atraso
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('received');
                setReceivablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'received'
                  ? 'bg-[var(--surface)] text-emerald-600 dark:text-emerald-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              Recebidos
            </button>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenAdd}
          icon={<Plus size={15} />}
          className="w-full md:w-auto min-h-[40px]"
        >
          Nova Conta a Receber
        </Button>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
          {paginatedReceivables.map((r) => {
            const isOverdue = r.status !== 'received' && isDateOverdue(r.dueDate, nowStr);
            return (
              <div key={r.id} className="p-4 space-y-3 hover:bg-[var(--table-hover)] transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--fg)] truncate">{r.description}</span>
                  <Badge
                    variant={r.status === 'received' ? 'success' : isOverdue ? 'danger' : 'warning'}
                    size="xs"
                    className="shrink-0"
                  >
                    {r.status === 'received' ? 'Recebido' : isOverdue ? 'Em Atraso' : 'A Vencer'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                  <span className="truncate">Cliente: {r.clientName}</span>
                  <span className="font-mono tabular-nums shrink-0">{formatDateBR(r.dueDate)}</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[10px] text-[var(--fg-subtle)] block">Valor</span>
                    <span className="font-mono font-bold text-sm text-[var(--fg)] tabular-nums">
                      R$ {r.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {r.status !== 'received' && (
                      <Button
                        size="xs"
                        variant="success"
                        onClick={() => handleOpenSettle(r)}
                        icon={<FileCheck2 size={13} />}
                        className="min-h-[36px] px-3"
                      >
                        Baixar
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmReceivable({ id: r.id, description: r.description })}
                      className="w-9 h-9 flex items-center justify-center text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                      title="Excluir cobrança"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        <div className="hidden sm:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--table-header)] text-[11px] font-bold text-[var(--fg-muted)] uppercase tracking-wider">
                <th className="py-3 px-4">Descrição</th>
                <th className="py-3 px-4">Cliente</th>
                <th className="py-3 px-4">Categoria</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4">Parcela</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--fg-secondary)]">
              {paginatedReceivables.map((r) => {
                const isOverdue = r.status !== 'received' && isDateOverdue(r.dueDate, nowStr);
                return (
                  <tr key={r.id} className="hover:bg-[var(--table-hover)] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[var(--fg)]">{r.description}</td>
                    <td className="py-3.5 px-4 text-[var(--fg-muted)]">{r.clientName}</td>
                    <td className="py-3.5 px-4 text-[var(--fg-muted)]">{r.category}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">{formatDateBR(r.dueDate)}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      {r.installmentNumber || 1}/{r.totalInstallments || 1}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[var(--fg)] tabular-nums">
                      R$ {r.amount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge variant={r.status === 'received' ? 'success' : isOverdue ? 'danger' : 'warning'} size="xs">
                        {r.status === 'received' ? 'Recebido' : isOverdue ? 'Em Atraso' : 'A Vencer'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {r.status !== 'received' && (
                          <Button
                            size="xs"
                            variant="success"
                            onClick={() => handleOpenSettle(r)}
                            icon={<FileCheck2 size={13} />}
                          >
                            Baixar
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmReceivable({ id: r.id, description: r.description })}
                          className="p-1.5 text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Excluir cobrança"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {filteredReceivables.length === 0 && (
          <div className="p-8">
            <EmptyState
              icon={<CreditCard size={28} />}
              title="Nenhuma conta a receber encontrada"
              description={
                searchTerm || filterStatus !== 'all'
                  ? 'Ajuste os filtros de status ou o termo de busca.'
                  : 'Cadastre sua primeira conta a receber para gerenciar suas entradas.'
              }
              actionLabel={!searchTerm ? 'Cadastrar Conta a Receber' : undefined}
              onAction={!searchTerm ? handleOpenAdd : undefined}
            />
          </div>
        )}
      </Card>

      <Pagination
        currentPage={receivablesPage}
        totalPages={Math.ceil(filteredReceivables.length / receivablesPerPage)}
        totalItems={filteredReceivables.length}
        itemsPerPage={receivablesPerPage}
        onPageChange={setReceivablesPage}
        onItemsPerPageChange={(val) => {
          setReceivablesPerPage(val);
          setReceivablesPage(1);
        }}
        labelSingular="conta a receber"
        labelPlural="contas a receber"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteConfirmReceivable)}
        onClose={() => setDeleteConfirmReceivable(null)}
        onConfirm={() => {
          if (!deleteConfirmReceivable) return;
          deleteReceivable(deleteConfirmReceivable.id);
          toast.success('Cobrança removida.');
          setDeleteConfirmReceivable(null);
        }}
        title="Excluir Conta a Receber"
        description={
          <>
            Deseja realmente excluir a conta a receber{' '}
            <strong className="text-[var(--fg)]">&quot;{deleteConfirmReceivable?.description}&quot;</strong>?
          </>
        }
        confirmText="Excluir Cobrança"
        variant="danger"
      />
    </div>
  );
};
