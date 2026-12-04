import React, { useState } from 'react';
import { useDb } from '../../context/DbContext';
import { AccountPayable } from '../../types/erp';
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

const inputClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

const selectClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const PayablesTab: React.FC = () => {
  const { payables, addPayable, deletePayable, settlePayable } = useDb();

  const [screen, setScreen] = useState<'list' | 'add' | 'settle'>('list');
  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'overdue' | 'paid'>('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [settleItem, setSettleItem] = useState<AccountPayable | null>(null);

  // Form State for New Payable
  const [description, setDescription] = useState('');
  const [supplierName, setSupplierName] = useState('');
  const [category, setCategory] = useState('Compra de Materiais');
  const [amount, setAmount] = useState('');
  const [issueDate, setIssueDate] = useState(() => getTodayLocalIso());
  const [dueDate, setDueDate] = useState('');
  const [totalInstallments, setTotalInstallments] = useState(1);
  const [barcode, setBarcode] = useState('');
  const [pixKey, setPixKey] = useState('');
  const [notes, setNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Settlement Form State
  const [settleAmount, setSettleAmount] = useState('');
  const [settleDate, setSettleDate] = useState(() => getTodayLocalIso());
  const [settleMethod, setSettleMethod] = useState<'pix' | 'bank_transfer' | 'bank_slip' | 'cash' | 'credit_card'>('pix');
  const [settleNotes, setSettleNotes] = useState('');
  const [isSettling, setIsSettling] = useState(false);
  const [deleteConfirmPayable, setDeleteConfirmPayable] = useState<{ id: string; description: string } | null>(null);

  const nowStr = getTodayLocalIso();

  const filteredPayables = payables.filter((p) => {
    if (p.isDeleted) return false;
    const isOverdue = p.status !== 'paid' && isDateOverdue(p.dueDate, nowStr);
    if (filterStatus !== 'all') {
      if (filterStatus === 'overdue' && !isOverdue) return false;
      if (filterStatus === 'pending' && (p.status === 'paid' || isOverdue)) return false;
      if (filterStatus === 'paid' && p.status !== 'paid') return false;
    }

    if (searchTerm) {
      const q = searchTerm.toLowerCase();
      const matchDesc = p.description.toLowerCase().includes(q);
      const matchSupp = (p.supplierName || '').toLowerCase().includes(q);
      const matchCat = (p.category || '').toLowerCase().includes(q);
      if (!matchDesc && !matchSupp && !matchCat) return false;
    }

    return true;
  });

  const [payablesPage, setPayablesPage] = useState(1);
  const [payablesPerPage, setPayablesPerPage] = useState(10);
  const paginatedPayables = filteredPayables.slice(
    (payablesPage - 1) * payablesPerPage,
    payablesPage * payablesPerPage
  );

  const activePayables = payables.filter((p) => !p.isDeleted);

  const totalPending = activePayables
    .filter((p) => p.status !== 'paid')
    .reduce((acc, p) => acc + (p.amount - (p.paidAmount || 0)), 0);

  const totalOverdue = activePayables
    .filter((p) => p.status !== 'paid' && isDateOverdue(p.dueDate, nowStr))
    .reduce((acc, p) => acc + (p.amount - (p.paidAmount || 0)), 0);

  const totalPaid = activePayables
    .filter((p) => p.status === 'paid')
    .reduce((acc, p) => acc + (p.paidAmount || p.amount), 0);

  const handleOpenAdd = () => {
    setDescription('');
    setSupplierName('');
    setCategory('Compra de Materiais');
    setAmount('');
    setDueDate('');
    setTotalInstallments(1);
    setBarcode('');
    setPixKey('');
    setNotes('');
    setScreen('add');
  };

  const handleCreatePayable = async (e: React.FormEvent) => {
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
      await addPayable({
        description: description.trim(),
        supplierName: supplierName.trim(),
        category,
        amount: numAmount,
        paidAmount: 0,
        installmentNumber: 1,
        status: 'pending',
        issueDate: issueDate || nowStr,
        dueDate,
        totalInstallments: Math.max(1, totalInstallments),
        barcode: barcode.trim(),
        pixKey: pixKey.trim(),
        notes: notes.trim(),
      });
      toast.success('Título a pagar cadastrado com sucesso!');
      setScreen('list');
    } catch {
      toast.error('Erro ao cadastrar título.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleOpenSettle = (p: AccountPayable) => {
    setSettleItem(p);
    setSettleAmount((p.amount - (p.paidAmount || 0)).toFixed(2));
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
      toast.error('Informe um valor válido de liquidação.');
      return;
    }

    setIsSettling(true);
    try {
      await settlePayable(settleItem.id, numAmount, settleDate, settleMethod, settleNotes.trim());
      toast.success('Baixa efetuada com sucesso! Lançamento registrado no caixa.');
      setSettleItem(null);
      setScreen('list');
    } catch {
      toast.error('Erro ao registrar liquidação.');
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
            Voltar para Contas a Pagar
          </Button>
          <span className="text-xs text-[var(--fg-muted)] font-medium">Novo Lançamento a Pagar</span>
        </div>

        <Card padding="lg" className="space-y-5 sm:space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h3 className="text-base sm:text-lg font-bold text-[var(--fg)]">Cadastrar Nova Conta a Pagar</h3>
            <p className="text-xs text-[var(--fg-muted)] mt-1">
              Registre títulos, faturas de fornecedores, insumos ou custos operacionais do ateliê.
            </p>
          </div>

          <form onSubmit={handleCreatePayable} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Descrição do Título *
                </label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Fornecedor de Crucifixos e Metais"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Fornecedor / Favorecido
                </label>
                <input
                  type="text"
                  placeholder="Ex: Metais Sacros Ltda"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Categoria</label>
                <select value={category} onChange={(e) => setCategory(e.target.value)} className={selectClass}>
                  <option value="Compra de Materiais">Compra de Materiais</option>
                  <option value="Embalagens">Embalagens</option>
                  <option value="Ferramentas">Ferramentas de Bancada</option>
                  <option value="Aluguel e Condomínio">Aluguel e Condomínio</option>
                  <option value="Energia e Água">Energia e Água</option>
                  <option value="Marketing & Vendas">Marketing & Vendas</option>
                  <option value="Serviços Terceirizados">Serviços Terceirizados</option>
                  <option value="Outros">Outras Despesas</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Valor Total (R$) *
                </label>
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

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Vencimento *</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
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
                  Total de Parcelas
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

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Chave PIX do Fornecedor
                </label>
                <input
                  type="text"
                  placeholder="CNPJ, e-mail ou celular"
                  value={pixKey}
                  onChange={(e) => setPixKey(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Linha Digitável / Código de Barras do Boleto
              </label>
              <input
                type="text"
                placeholder="Ex: 34191.79001 01043.510047..."
                value={barcode}
                onChange={(e) => setBarcode(e.target.value)}
                className={`${inputClass} font-mono`}
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Observações Adicionais
              </label>
              <textarea
                rows={3}
                placeholder="Detalhes ou condições da fatura..."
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
                Salvar Conta a Pagar
              </Button>
            </div>
          </form>
        </Card>
      </MotionReveal>
    );
  }

  if (screen === 'settle' && settleItem) {
    const remainingBalance = settleItem.amount - (settleItem.paidAmount || 0);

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
            Voltar para Contas a Pagar
          </Button>
          <span className="text-xs text-[var(--fg-muted)] font-medium">Liquidação de Título</span>
        </div>

        <Card padding="lg" className="space-y-5 sm:space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h3 className="text-base sm:text-lg font-bold text-[var(--fg)]">Liquidar Conta a Pagar</h3>
            <p className="text-xs text-[var(--fg-muted)] mt-1">
              Registrar pagamento e lançar automaticamente a saída no Fluxo de Caixa.
            </p>
          </div>

          <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-4 text-xs space-y-2">
            <div className="font-bold text-sm text-[var(--fg)]">{settleItem.description}</div>
            <div className="text-[var(--fg-muted)]">
              Fornecedor: <span className="font-semibold text-[var(--fg)]">{settleItem.supplierName || '—'}</span>
            </div>
            <div className="text-[var(--fg-muted)]">
              Vencimento: <span className="font-semibold text-[var(--fg)]">{formatDateBR(settleItem.dueDate)}</span>
            </div>
            <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between">
              <span className="text-[var(--fg-muted)] font-medium">Saldo Restante a Liquidar:</span>
              <span className="font-mono font-bold text-sm text-[var(--fg)] tabular-nums">
                R$ {remainingBalance.toFixed(2)}
              </span>
            </div>
          </div>

          <form onSubmit={handleConfirmSettle} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Valor Pago (R$) *</label>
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
                  Data do Pagamento *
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
                Forma de Pagamento *
              </label>
              <select
                value={settleMethod}
                onChange={(e) => setSettleMethod(e.target.value as typeof settleMethod)}
                className={selectClass}
              >
                <option value="pix">PIX</option>
                <option value="bank_transfer">Transferência Bancária (TED/DOC)</option>
                <option value="bank_slip">Boleto Bancário</option>
                <option value="credit_card">Cartão Corporativo</option>
                <option value="cash">Dinheiro em Espécie</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Observações da Baixa
              </label>
              <input
                type="text"
                placeholder="Ex: Comprovante arquivado, transação bancária #..."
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
                Confirmar Baixa e Lançar no Caixa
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
          title="Total Pendente"
          value={`R$ ${totalPending.toFixed(2)}`}
          subtitle="Compromissos a liquidar"
          variant="gold"
          icon={<Clock size={18} />}
        />
        <StatCard
          title="Títulos Vencidos"
          value={`R$ ${totalOverdue.toFixed(2)}`}
          subtitle="Atenção necessária"
          variant="rose"
          icon={<AlertCircle size={18} />}
        />
        <StatCard
          title="Total Já Quitado"
          value={`R$ ${totalPaid.toFixed(2)}`}
          subtitle="Pagamentos confirmados"
          variant="emerald"
          icon={<CheckCircle2 size={18} />}
        />
      </MotionReveal>

      <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
        <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
          <div className="relative flex-1 max-w-md">
            <input
              type="text"
              placeholder="Buscar título, fornecedor ou categoria..."
              value={searchTerm}
              onChange={(e) => {
                setSearchTerm(e.target.value);
                setPayablesPage(1);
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
                setPayablesPage(1);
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
                setPayablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'pending'
                  ? 'bg-[var(--surface)] text-amber-600 dark:text-amber-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              A Vencer
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('overdue');
                setPayablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'overdue'
                  ? 'bg-[var(--surface)] text-rose-600 dark:text-rose-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              Vencidos
            </button>
            <button
              type="button"
              onClick={() => {
                setFilterStatus('paid');
                setPayablesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                filterStatus === 'paid'
                  ? 'bg-[var(--surface)] text-emerald-600 dark:text-emerald-400 shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              Pagos
            </button>
          </div>
        </div>

        <Button
          variant="primary"
          onClick={handleOpenAdd}
          icon={<Plus size={15} />}
          className="w-full md:w-auto min-h-[40px]"
        >
          Nova Conta a Pagar
        </Button>
      </Card>

      <Card padding="none" className="overflow-hidden">
        <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
          {paginatedPayables.map((p) => {
            const isOverdue = p.status !== 'paid' && isDateOverdue(p.dueDate, nowStr);
            return (
              <div key={p.id} className="p-4 space-y-3 hover:bg-[var(--table-hover)] transition-colors">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-bold text-sm text-[var(--fg)] truncate">{p.description}</span>
                  <Badge
                    variant={p.status === 'paid' ? 'success' : isOverdue ? 'danger' : 'warning'}
                    size="xs"
                    className="shrink-0"
                  >
                    {p.status === 'paid' ? 'Pago' : isOverdue ? 'Vencido' : 'A Vencer'}
                  </Badge>
                </div>

                <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                  <span className="truncate">Fornecedor: {p.supplierName || '—'}</span>
                  <span className="font-mono tabular-nums shrink-0">{formatDateBR(p.dueDate)}</span>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[10px] text-[var(--fg-subtle)] block">Valor</span>
                    <span className="font-mono font-bold text-sm text-[var(--fg)] tabular-nums">
                      R$ {p.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {p.status !== 'paid' && (
                      <Button
                        size="xs"
                        variant="success"
                        onClick={() => handleOpenSettle(p)}
                        icon={<FileCheck2 size={13} />}
                        className="min-h-[36px] px-3"
                      >
                        Baixar
                      </Button>
                    )}
                    <button
                      type="button"
                      onClick={() => setDeleteConfirmPayable({ id: p.id, description: p.description })}
                      className="w-9 h-9 flex items-center justify-center text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                      title="Excluir título"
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
                <th className="py-3 px-4">Fornecedor</th>
                <th className="py-3 px-4">Categoria</th>
                <th className="py-3 px-4">Vencimento</th>
                <th className="py-3 px-4">Parcela</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--fg-secondary)]">
              {paginatedPayables.map((p) => {
                const isOverdue = p.status !== 'paid' && isDateOverdue(p.dueDate, nowStr);
                return (
                  <tr key={p.id} className="hover:bg-[var(--table-hover)] transition-colors">
                    <td className="py-3.5 px-4 font-medium text-[var(--fg)]">{p.description}</td>
                    <td className="py-3.5 px-4 text-[var(--fg-muted)]">{p.supplierName || '—'}</td>
                    <td className="py-3.5 px-4 text-[var(--fg-muted)]">{p.category}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">{formatDateBR(p.dueDate)}</td>
                    <td className="py-3.5 px-4 font-mono tabular-nums">
                      {p.installmentNumber || 1}/{p.totalInstallments || 1}
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono font-bold text-[var(--fg)] tabular-nums">
                      R$ {p.amount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-center">
                      <Badge variant={p.status === 'paid' ? 'success' : isOverdue ? 'danger' : 'warning'} size="xs">
                        {p.status === 'paid' ? 'Pago' : isOverdue ? 'Vencido' : 'A Vencer'}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {p.status !== 'paid' && (
                          <Button
                            size="xs"
                            variant="success"
                            onClick={() => handleOpenSettle(p)}
                            icon={<FileCheck2 size={13} />}
                          >
                            Baixar
                          </Button>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteConfirmPayable({ id: p.id, description: p.description })}
                          className="p-1.5 text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Excluir título"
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

        {filteredPayables.length === 0 && (
          <div className="p-8">
            <EmptyState
              icon={<CreditCard size={28} />}
              title="Nenhuma conta a pagar encontrada"
              description={
                searchTerm || filterStatus !== 'all'
                  ? 'Ajuste os filtros de status ou o termo de busca.'
                  : 'Cadastre sua primeira conta a pagar para controlar seus custos.'
              }
              actionLabel={!searchTerm ? 'Cadastrar Conta a Pagar' : undefined}
              onAction={!searchTerm ? handleOpenAdd : undefined}
            />
          </div>
        )}
      </Card>

      <Pagination
        currentPage={payablesPage}
        totalPages={Math.ceil(filteredPayables.length / payablesPerPage)}
        totalItems={filteredPayables.length}
        itemsPerPage={payablesPerPage}
        onPageChange={setPayablesPage}
        onItemsPerPageChange={(val) => {
          setPayablesPerPage(val);
          setPayablesPage(1);
        }}
        labelSingular="título a pagar"
        labelPlural="títulos a pagar"
      />

      <ConfirmDialog
        isOpen={Boolean(deleteConfirmPayable)}
        onClose={() => setDeleteConfirmPayable(null)}
        onConfirm={() => {
          if (!deleteConfirmPayable) return;
          deletePayable(deleteConfirmPayable.id);
          toast.success('Título removido.');
          setDeleteConfirmPayable(null);
        }}
        title="Excluir Conta a Pagar"
        description={
          <>
            Deseja realmente excluir o título{' '}
            <strong className="text-[var(--fg)]">&quot;{deleteConfirmPayable?.description}&quot;</strong>?
          </>
        }
        confirmText="Excluir Título"
        variant="danger"
      />
    </div>
  );
};
