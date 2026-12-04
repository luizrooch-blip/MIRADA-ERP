import React, { useState, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { TransactionType } from '../types/erp';
import {
  TrendingUp,
  TrendingDown,
  DollarSign,
  Plus,
  Search,
  Trash2,
  ArrowUpRight,
  ArrowDownRight,
  Wallet,
  Check,
  ArrowLeft,
  FileDown,
} from 'lucide-react';
import { toast } from './Toast';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import { Pagination } from './Pagination';
import { PayablesTab } from './financial/PayablesTab';
import { ReceivablesTab } from './financial/ReceivablesTab';
import {
  PageHeader,
  EmptyState,
  StatCard,
  Button,
  Badge,
  ConfirmDialog,
  Card,
} from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
import { getTodayLocalIso, formatDateBR, parseLocalDate, toDateIsoPrefix } from '../utils/date';
import { getChartPalette } from '../utils/theme';
import { jsPDF } from 'jspdf';
import {
  resolvePdfBranding,
  loadLogoWithDimensions,
  drawEditorialHeader,
  drawPartyInfoGrid,
  drawEditorialTable,
  drawFinancialSummaryBox,
  finalizeEditorialPdf,
  formatCurrencyBR,
} from '../utils/pdf';

type PaymentMethod = 'pix' | 'credit_card' | 'debit_card' | 'cash' | 'bank_slip' | 'bank_transfer';
type ActiveTab = 'dashboard' | 'payables' | 'receivables';

export interface FinancialViewProps {
  initialFilter?: {
    tab?: ActiveTab;
    type?: 'all' | 'income' | 'expense';
    search?: string;
  };
}

const inputClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

const selectClass =
  'w-full px-3.5 py-2.5 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const FinancialView: React.FC<FinancialViewProps> = ({ initialFilter }) => {
  const { transactions, addTransaction, deleteTransaction, settings } = useDb();

  const palette = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings?.primaryColor,
        secondaryColor: settings?.secondaryColor,
        accentColor: settings?.accentColor,
      }),
    [settings?.primaryColor, settings?.secondaryColor, settings?.accentColor]
  );

  // Tab state
  const [activeTab, setActiveTab] = useState<ActiveTab>(initialFilter?.tab || 'dashboard');

  // Screen state: 'list' | 'new_transaction'
  const [screen, setScreen] = useState<'list' | 'new_transaction'>('list');

  // Search and filter state for transactions
  const [search, setSearch] = useState(initialFilter?.search || '');
  const [selectedType, setSelectedType] = useState<'all' | 'income' | 'expense'>(initialFilter?.type || 'all');

  // Transaction Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  // New Transaction Form State
  const [txType, setTxType] = useState<TransactionType>('income');
  const [txCategory, setTxCategory] = useState('Venda de Terço');
  const [txContact, setTxContact] = useState('');
  const [txValue, setTxValue] = useState('');
  const [txDate, setTxDate] = useState(() => getTodayLocalIso());
  const [txPaymentMethod, setTxPaymentMethod] = useState<PaymentMethod>('pix');
  const [txNotes, setTxNotes] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deleteConfirmTx, setDeleteConfirmTx] = useState<{ id: string; desc: string } | null>(null);

  // Financial summary calculations
  const { totalIncome, totalExpense, currentBalance, netResult } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    transactions.forEach((t) => {
      if (t.isDeleted) return;
      if (t.type === 'income') {
        inc += Number(t.value) || 0;
      } else {
        exp += Number(t.value) || 0;
      }
    });
    return {
      totalIncome: inc,
      totalExpense: exp,
      currentBalance: inc - exp,
      netResult: inc - exp,
    };
  }, [transactions]);

  // Filtered transactions list
  const filteredTransactions = useMemo(() => {
    return transactions
      .filter((t) => {
        if (t.isDeleted) return false;
        if (selectedType !== 'all' && t.type !== selectedType) return false;

        if (search.trim()) {
          const q = search.toLowerCase();
          const matchCategory = (t.category || '').toLowerCase().includes(q);
          const matchContact = (t.contactName || '').toLowerCase().includes(q);
          const matchNotes = (t.notes || '').toLowerCase().includes(q);
          if (!matchCategory && !matchContact && !matchNotes) return false;
        }

        return true;
      })
      .sort((a, b) => (parseLocalDate(b.date)?.getTime() || 0) - (parseLocalDate(a.date)?.getTime() || 0));
  }, [transactions, selectedType, search]);

  const paginatedTransactions = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredTransactions.slice(start, start + itemsPerPage);
  }, [filteredTransactions, currentPage, itemsPerPage]);

  // Chart data: Monthly flow
  const chartData = useMemo(() => {
    const monthlyMap: Record<string, { month: string; income: number; expense: number }> = {};
    const sorted = [...transactions].filter((t) => !t.isDeleted).sort((a, b) => a.date.localeCompare(b.date));

    sorted.forEach((t) => {
      const monthKey = (toDateIsoPrefix(t.date) || getTodayLocalIso()).substring(0, 7);
      if (!monthlyMap[monthKey]) {
        const [year, m] = monthKey.split('-');
        const dateObj = new Date(parseInt(year, 10), parseInt(m, 10) - 1, 15, 12, 0, 0);
        const label = dateObj.toLocaleDateString('pt-BR', { month: 'short' });
        monthlyMap[monthKey] = { month: label, income: 0, expense: 0 };
      }
      if (t.type === 'income') {
        monthlyMap[monthKey].income += Number(t.value) || 0;
      } else {
        monthlyMap[monthKey].expense += Number(t.value) || 0;
      }
    });

    const entries = Object.values(monthlyMap);
    return entries.length > 0 ? entries.slice(-6) : [{ month: 'Atual', income: totalIncome, expense: totalExpense }];
  }, [transactions, totalIncome, totalExpense]);

  const handleOpenNewTransaction = (defaultType: TransactionType = 'income') => {
    setTxType(defaultType);
    setTxCategory(defaultType === 'income' ? 'Venda de Terço' : 'Compra de Materiais');
    setTxContact('');
    setTxValue('');
    setTxDate(getTodayLocalIso());
    setTxPaymentMethod('pix');
    setTxNotes('');
    setScreen('new_transaction');
  };

  const handleSaveTransaction = async (e: React.FormEvent) => {
    e.preventDefault();
    const numVal = parseFloat(txValue);
    if (isNaN(numVal) || numVal <= 0) {
      toast.error('Informe um valor válido.');
      return;
    }

    setIsSubmitting(true);
    try {
      await addTransaction({
        type: txType,
        category: txCategory,
        contactName: txContact.trim() || (txType === 'income' ? 'Cliente Avulso' : 'Fornecedor Avulso'),
        value: numVal,
        date: txDate,
        paymentMethod: txPaymentMethod,
        notes: txNotes.trim(),
      });
      toast.success(txType === 'income' ? 'Entrada registrada com sucesso!' : 'Saída registrada com sucesso!');
      setScreen('list');
    } catch {
      toast.error('Erro ao registrar transação.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteTx = (id: string, desc: string) => {
    setDeleteConfirmTx({ id, desc });
  };

  const handleConfirmDeleteTx = () => {
    if (!deleteConfirmTx) return;
    deleteTransaction(deleteConfirmTx.id);
    toast.success('Lançamento removido do fluxo de caixa.');
    setDeleteConfirmTx(null);
  };

  const handleExportFinancialPdf = async () => {
    toast.info('Processando Relatório', 'Gerando relatório financeiro em PDF...');
    try {
      const branding = resolvePdfBranding(settings);
      const logoAsset = await loadLogoWithDimensions(branding.logoUrl);
      const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

      const todayStr = getTodayLocalIso();
      const issueDate = formatDateBR(todayStr);
      const docCode = `FIN-${todayStr.replace(/-/g, '')}`;

      const filterIncome = filteredTransactions
        .filter((t) => t.type === 'income')
        .reduce((acc, t) => acc + (Number(t.value) || 0), 0);
      const filterExpense = filteredTransactions
        .filter((t) => t.type === 'expense')
        .reduce((acc, t) => acc + (Number(t.value) || 0), 0);
      const filterNet = filterIncome - filterExpense;

      const scopeLabel =
        selectedType === 'income'
          ? 'Somente Entradas (Receitas)'
          : selectedType === 'expense'
            ? 'Somente Saídas (Despesas)'
            : 'Fluxo Completo (Entradas e Saídas)';

      const headerMeta = {
        documentTypeLabel: 'Relatório Financeiro',
        documentCode: docCode,
        issueDate,
        secondaryDateLabel: 'Registros',
        secondaryDateValue: `${filteredTransactions.length} lançamentos`,
        statusLabel: filterNet >= 0 ? 'Superávit no Período' : 'Déficit no Período',
        statusTone: (filterNet >= 0 ? 'accent' : 'danger') as 'accent' | 'danger',
        subtitle: `Controladoria • ${scopeLabel}`,
      };

      const onNewPage = () => drawEditorialHeader(doc, branding, headerMeta, logoAsset, true);
      let currentY = drawEditorialHeader(doc, branding, headerMeta, logoAsset, false);

      currentY = drawPartyInfoGrid(
        doc,
        branding.theme,
        {
          kicker: 'Resumo Consolidado (Filtrado)',
          heading: scopeLabel,
          lines: [
            `Total de Entradas: ${formatCurrencyBR(filterIncome)}`,
            `Total de Saídas: ${formatCurrencyBR(filterExpense)}`,
            `Saldo Filtrado: ${formatCurrencyBR(filterNet)}`,
          ],
        },
        {
          kicker: 'Posição Global do Caixa',
          heading: formatCurrencyBR(currentBalance),
          lines: [
            `Entradas Acumuladas: ${formatCurrencyBR(totalIncome)}`,
            `Saídas Acumuladas: ${formatCurrencyBR(totalExpense)}`,
            `Lançamentos Analisados: ${filteredTransactions.length}`,
          ],
        },
        currentY
      );

      const methodLabels: Record<string, string> = {
        pix: 'PIX',
        credit_card: 'Cartão Crédito',
        debit_card: 'Cartão Débito',
        cash: 'Dinheiro',
        bank_slip: 'Boleto',
        bank_transfer: 'Transferência',
      };

      const columns = [
        { header: 'Data', width: 22, align: 'left' as const },
        { header: 'Categoria / Histórico', width: 58, align: 'left' as const, bold: true },
        { header: 'Contato', width: 42, align: 'left' as const },
        { header: 'Meio', width: 26, align: 'center' as const },
        { header: 'Valor (R$)', width: 32, align: 'right' as const, bold: true },
      ];

      const rows = filteredTransactions.map((tx) => {
        const sign = tx.type === 'income' ? '+' : '-';
        const desc = tx.notes ? `${tx.category} — ${tx.notes}` : tx.category;
        return [
          formatDateBR(tx.date),
          desc,
          tx.contactName || '-',
          methodLabels[tx.paymentMethod] || tx.paymentMethod || '-',
          `${sign} ${formatCurrencyBR(tx.value)}`,
        ];
      });

      if (rows.length > 0) {
        currentY = drawEditorialTable(doc, branding, columns, rows, currentY, onNewPage);
      }

      drawFinancialSummaryBox(
        doc,
        branding,
        [
          { label: 'Entradas no Filtro', value: `+ ${formatCurrencyBR(filterIncome)}`, tone: 'addition' },
          { label: 'Saídas no Filtro', value: `- ${formatCurrencyBR(filterExpense)}`, tone: 'discount' },
        ],
        'Resultado Líquido',
        formatCurrencyBR(filterNet),
        currentY,
        onNewPage,
        {
          title: 'Observação Contábil',
          text: `Demonstrativo gerado em ${issueDate} considerando os critérios ativos de busca e filtragem.`,
        }
      );

      finalizeEditorialPdf(doc, branding, docCode);
      doc.save(`Relatorio_Financeiro_${todayStr}.pdf`);
      toast.success('PDF Baixado!', `Arquivo Relatorio_Financeiro_${todayStr}.pdf salvo com sucesso.`);
    } catch (err) {
      console.error('Financial PDF error', err);
      toast.error('Erro', 'Não foi possível gerar o relatório financeiro em PDF.');
    }
  };

  // ----------------------------------------------------
  // SUB-VIEW: NOVA TRANSAÇÃO
  // ----------------------------------------------------
  if (screen === 'new_transaction') {
    return (
      <MotionReveal className="space-y-5 sm:space-y-6 max-w-3xl mx-auto">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-[var(--border)]">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={() => setScreen('list')}
            leftIcon={<ArrowLeft size={15} />}
          >
            Voltar para o Fluxo de Caixa
          </Button>
          <span className="text-xs text-[var(--fg-muted)] font-medium">Lançamento Financeiro</span>
        </div>

        <Card padding="lg" className="space-y-5 sm:space-y-6">
          <div className="border-b border-[var(--border-subtle)] pb-4">
            <h3 className="text-base sm:text-lg font-bold text-[var(--fg)]">Novo Lançamento no Fluxo de Caixa</h3>
            <p className="text-xs text-[var(--fg-muted)] mt-1">
              Registre entradas por vendas e encomendas ou despesas com matéria-prima e custos fixos.
            </p>
          </div>

          <form onSubmit={handleSaveTransaction} className="space-y-5">
            {/* Tipo Selector */}
            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-2">
                Tipo de Movimentação *
              </label>
              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-3 max-w-md">
                <button
                  type="button"
                  onClick={() => {
                    setTxType('income');
                    setTxCategory('Venda de Terço');
                  }}
                  className={`min-h-[42px] p-3 rounded-xl border flex items-center justify-center gap-2.5 text-xs font-bold transition-all cursor-pointer ${
                    txType === 'income'
                      ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shadow-2xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <ArrowUpRight
                    size={16}
                    className={txType === 'income' ? 'text-emerald-600 dark:text-emerald-400' : 'text-[var(--fg-subtle)]'}
                  />
                  <span>Entrada (Receita)</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setTxType('expense');
                    setTxCategory('Compra de Materiais');
                  }}
                  className={`min-h-[42px] p-3 rounded-xl border flex items-center justify-center gap-2.5 text-xs font-bold transition-all cursor-pointer ${
                    txType === 'expense'
                      ? 'bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300 shadow-2xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <ArrowDownRight
                    size={16}
                    className={txType === 'expense' ? 'text-rose-600 dark:text-rose-400' : 'text-[var(--fg-subtle)]'}
                  />
                  <span>Saída (Despesa)</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  {txType === 'income' ? 'Categoria da Receita *' : 'Categoria da Despesa *'}
                </label>
                <select value={txCategory} onChange={(e) => setTxCategory(e.target.value)} className={selectClass}>
                  {txType === 'income' ? (
                    <>
                      <option value="Venda de Terço">Venda de Terço</option>
                      <option value="Restauração Sacra">Restauração Sacra</option>
                      <option value="Artigos Religiosos">Artigos Religiosos</option>
                      <option value="Lembranças de Batizado">Lembranças de Batizado / Casamento</option>
                      <option value="Artigos Paroquiais">Artigos Paroquiais</option>
                      <option value="Outras Receitas">Outras Receitas</option>
                    </>
                  ) : (
                    <>
                      <option value="Compra de Materiais">Compra de Pérolas, Cruzes e Metais</option>
                      <option value="Embalagens">Embalagens e Caixas de Veludo</option>
                      <option value="Ferramentas">Ferramentas de Ourivesaria</option>
                      <option value="Aluguel e Condomínio">Aluguel e Espaço do Ateliê</option>
                      <option value="Energia e Água">Energia e Água</option>
                      <option value="Marketing & Vendas">Marketing e Anúncios</option>
                      <option value="Transporte & Correios">Frete e Correios</option>
                      <option value="Outras Despesas">Outras Despesas</option>
                    </>
                  )}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  {txType === 'income' ? 'Cliente / Pagador' : 'Fornecedor / Beneficiário'}
                </label>
                <input
                  type="text"
                  placeholder={txType === 'income' ? 'Ex: Paróquia Nossa Senhora da Paz' : 'Ex: Metais Sacros Ltda'}
                  value={txContact}
                  onChange={(e) => setTxContact(e.target.value)}
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">Valor (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0,00"
                  value={txValue}
                  onChange={(e) => setTxValue(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Data da Operação *
                </label>
                <input
                  type="date"
                  required
                  value={txDate}
                  onChange={(e) => setTxDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                  Meio de Pagamento *
                </label>
                <select
                  value={txPaymentMethod}
                  onChange={(e) => setTxPaymentMethod(e.target.value as PaymentMethod)}
                  className={selectClass}
                >
                  <option value="pix">PIX</option>
                  <option value="credit_card">Cartão de Crédito</option>
                  <option value="debit_card">Cartão de Débito</option>
                  <option value="bank_slip">Boleto Bancário</option>
                  <option value="bank_transfer">Transferência Bancária</option>
                  <option value="cash">Dinheiro em Espécie</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1.5">
                Observações ou Referência de Pedido
              </label>
              <textarea
                rows={3}
                placeholder="Detalhes adicionais, comprovante ou vínculo com pedido..."
                value={txNotes}
                onChange={(e) => setTxNotes(e.target.value)}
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
                variant={txType === 'income' ? 'success' : 'primary'}
                disabled={isSubmitting}
                isLoading={isSubmitting}
                icon={<Check size={15} />}
                className="w-full sm:w-auto min-h-[42px]"
              >
                Salvar Lançamento
              </Button>
            </div>
          </form>
        </Card>
      </MotionReveal>
    );
  }

  // ----------------------------------------------------
  // LIST SCREEN: 3 ABAS ESSENCIAIS DO NEGÓCIO
  // ----------------------------------------------------
  return (
    <div className="space-y-6 select-none font-sans">
      <PageHeader
        title="Núcleo Financeiro & Controladoria"
        description="Gestão de receitas, custos operacionais, fluxo de caixa e compromissos do ateliê"
        actions={
          <div className="w-full sm:w-auto flex items-center gap-1 bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)] overflow-x-auto no-scrollbar">
            <button
              type="button"
              onClick={() => setActiveTab('dashboard')}
              className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'dashboard'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Wallet size={14} />
              <span>Fluxo de Caixa</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('payables')}
              className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'payables'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <ArrowDownRight size={14} />
              <span>Contas a Pagar</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('receivables')}
              className={`shrink-0 whitespace-nowrap min-h-[36px] px-3.5 py-1.5 text-xs font-bold rounded-lg transition-all flex items-center gap-2 cursor-pointer ${
                activeTab === 'receivables'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <ArrowUpRight size={14} />
              <span>Contas a Receber</span>
            </button>
          </div>
        }
      />

      {/* ABA 1: FLUXO DE CAIXA */}
      {activeTab === 'dashboard' && (
        <div className="space-y-6">
          <MotionReveal delay={0.04} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Saldo Atual em Caixa"
              value={`R$ ${currentBalance.toFixed(2)}`}
              subtitle="Disponibilidade líquida"
              variant="gold"
              icon={<Wallet size={18} />}
            />
            <StatCard
              title="Entradas Acumuladas"
              value={`R$ ${totalIncome.toFixed(2)}`}
              subtitle="Receitas realizadas"
              variant="emerald"
              icon={<TrendingUp size={18} />}
            />
            <StatCard
              title="Saídas Acumuladas"
              value={`R$ ${totalExpense.toFixed(2)}`}
              subtitle="Custos e compras pagos"
              variant="rose"
              icon={<TrendingDown size={18} />}
            />
            <StatCard
              title="Resultado Operacional"
              value={`R$ ${netResult.toFixed(2)}`}
              subtitle={netResult >= 0 ? 'Superávit operacional' : 'Déficit temporário'}
              variant={netResult >= 0 ? 'emerald' : 'rose'}
              icon={<DollarSign size={18} />}
            />
          </MotionReveal>

          {/* Monthly Flow Chart */}
          <MotionReveal delay={0.08}>
            <Card padding="md">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 mb-4 border-b border-[var(--border-subtle)]">
                <div>
                  <h3 className="text-sm font-bold text-[var(--fg)]">
                    Evolução do Fluxo Financeiro (Últimos Meses)
                  </h3>
                  <p className="text-[11px] text-[var(--fg-muted)] mt-0.5">
                    Comparativo visual entre entradas e saídas
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-4 text-xs font-medium text-[var(--fg-secondary)]">
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm shrink-0" style={{ backgroundColor: palette.primary }} />
                    Entradas
                  </span>
                  <span className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-sm bg-rose-500 shrink-0" />
                    Saídas
                  </span>
                </div>
              </div>

              <div className="h-48 sm:h-52 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 10, right: 10, left: -16, bottom: 0 }}>
                    <defs>
                      <linearGradient id="flowIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={palette.primary} stopOpacity={0.28} />
                        <stop offset="95%" stopColor={palette.primary} stopOpacity={0.0} />
                      </linearGradient>
                      <linearGradient id="flowExpense" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor="#e11d48" stopOpacity={0.24} />
                        <stop offset="95%" stopColor="#e11d48" stopOpacity={0.0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                    <XAxis
                      dataKey="month"
                      tick={{ fontSize: 11, fill: 'var(--fg-subtle)' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 10, fill: 'var(--fg-subtle)' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(v) => `R$${v}`}
                    />
                    <Tooltip
                      formatter={(val: unknown) => [`R$ ${Number(val).toFixed(2)}`, '']}
                      contentStyle={{
                        borderRadius: '12px',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--popover)',
                        color: 'var(--popover-fg)',
                        boxShadow: 'var(--shadow-elevated)',
                        fontSize: '12px',
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="income"
                      name="Entradas"
                      stroke={palette.primary}
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#flowIncome)"
                      animationDuration={650}
                    />
                    <Area
                      type="monotone"
                      dataKey="expense"
                      name="Saídas"
                      stroke="#e11d48"
                      strokeWidth={2.2}
                      fillOpacity={1}
                      fill="url(#flowExpense)"
                      animationDuration={650}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </Card>
          </MotionReveal>

          {/* Filter Bar & Action Button */}
          <Card padding="sm" className="flex flex-col md:flex-row md:items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-1 flex-col sm:flex-row items-stretch sm:items-center gap-3 min-w-0">
              <div className="relative flex-1 max-w-md">
                <input
                  type="text"
                  placeholder="Buscar lançamento, categoria ou contato..."
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setCurrentPage(1);
                  }}
                  className="w-full min-h-[38px] pl-9 pr-4 py-2 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)]"
                />
                <Search size={14} className="absolute left-3 top-3 text-[var(--fg-subtle)]" />
              </div>

              <div className="flex items-center gap-1 bg-[var(--surface-subtle)] border border-[var(--border)] p-1 rounded-xl overflow-x-auto no-scrollbar shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('all');
                    setCurrentPage(1);
                  }}
                  className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    selectedType === 'all'
                      ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs border border-[var(--border)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  Todas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('income');
                    setCurrentPage(1);
                  }}
                  className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    selectedType === 'income'
                      ? 'bg-[var(--surface)] text-emerald-600 dark:text-emerald-400 shadow-xs border border-[var(--border)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  Entradas
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedType('expense');
                    setCurrentPage(1);
                  }}
                  className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 text-xs font-bold rounded-lg transition-all cursor-pointer ${
                    selectedType === 'expense'
                      ? 'bg-[var(--surface)] text-rose-600 dark:text-rose-400 shadow-xs border border-[var(--border)]'
                      : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                  }`}
                >
                  Saídas
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <Button
                variant="outline"
                onClick={handleExportFinancialPdf}
                icon={<FileDown size={15} />}
                className="w-full sm:w-auto min-h-[40px]"
              >
                Exportar PDF
              </Button>
              <Button
                variant="primary"
                onClick={() => handleOpenNewTransaction('income')}
                icon={<Plus size={15} />}
                className="w-full sm:w-auto min-h-[40px]"
              >
                Novo Lançamento
              </Button>
            </div>
          </Card>

          {/* Transactions List Container */}
          <Card padding="none" className="overflow-hidden">
            {/* Mobile View (< sm) */}
            <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
              {paginatedTransactions.map((tx) => (
                <div key={tx.id} className="p-4 space-y-2.5 hover:bg-[var(--table-hover)] transition-colors">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-sm text-[var(--fg)] truncate">{tx.category}</span>
                    <Badge variant={tx.type === 'income' ? 'success' : 'danger'} size="xs" className="shrink-0">
                      {tx.type === 'income' ? '+ Entrada' : '- Saída'}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs text-[var(--fg-muted)]">
                    <span className="truncate">{tx.contactName || '—'}</span>
                    <span className="font-mono tabular-nums shrink-0">{formatDateBR(tx.date)}</span>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-[var(--border-subtle)]">
                    <div>
                      <span className="text-[10px] text-[var(--fg-subtle)] block uppercase">Valor</span>
                      <span
                        className={`font-mono font-bold text-sm tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'} R$ {Number(tx.value).toFixed(2)}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-mono text-[var(--fg-muted)] uppercase bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-2 py-1 rounded-md">
                        {tx.paymentMethod}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleDeleteTx(tx.id, tx.category)}
                        className="w-9 h-9 flex items-center justify-center text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-colors cursor-pointer"
                        title="Excluir lançamento"
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Desktop Table View (>= sm) */}
            <div className="hidden sm:block overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[var(--border)] bg-[var(--table-header)] text-[11px] font-bold text-[var(--fg-muted)] uppercase tracking-wider">
                    <th className="py-3 px-4">Data</th>
                    <th className="py-3 px-4">Tipo</th>
                    <th className="py-3 px-4">Categoria</th>
                    <th className="py-3 px-4">Contato / Cliente</th>
                    <th className="py-3 px-4">Meio</th>
                    <th className="py-3 px-4 text-right">Valor</th>
                    <th className="py-3 px-4 text-right">Ações</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--fg-secondary)]">
                  {paginatedTransactions.map((tx) => (
                    <tr key={tx.id} className="hover:bg-[var(--table-hover)] transition-colors">
                      <td className="py-3.5 px-4 font-mono tabular-nums">{formatDateBR(tx.date)}</td>
                      <td className="py-3.5 px-4">
                        <Badge variant={tx.type === 'income' ? 'success' : 'danger'} size="xs">
                          {tx.type === 'income' ? 'Entrada' : 'Saída'}
                        </Badge>
                      </td>
                      <td className="py-3.5 px-4 font-medium text-[var(--fg)]">{tx.category}</td>
                      <td className="py-3.5 px-4 text-[var(--fg-muted)]">{tx.contactName || '—'}</td>
                      <td className="py-3.5 px-4 font-mono text-[var(--fg-muted)] uppercase text-[11px]">
                        {tx.paymentMethod}
                      </td>
                      <td
                        className={`py-3.5 px-4 text-right font-mono font-bold tabular-nums ${
                          tx.type === 'income'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {tx.type === 'income' ? '+' : '-'} R$ {Number(tx.value).toFixed(2)}
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <button
                          type="button"
                          onClick={() => handleDeleteTx(tx.id, tx.category)}
                          className="p-1.5 text-[var(--fg-subtle)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition-colors cursor-pointer"
                          title="Excluir lançamento"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {filteredTransactions.length === 0 && (
              <div className="p-8">
                <EmptyState
                  icon={<Wallet size={28} />}
                  title="Nenhum lançamento encontrado"
                  description={
                    search || selectedType !== 'all'
                      ? 'Ajuste os filtros de busca para encontrar transações.'
                      : 'Registre seu primeiro lançamento financeiro no caixa.'
                  }
                  actionLabel={!search ? 'Registrar Entrada ou Saída' : undefined}
                  onAction={!search ? () => handleOpenNewTransaction('income') : undefined}
                />
              </div>
            )}
          </Card>

          <Pagination
            currentPage={currentPage}
            totalPages={Math.ceil(filteredTransactions.length / itemsPerPage)}
            totalItems={filteredTransactions.length}
            itemsPerPage={itemsPerPage}
            onPageChange={setCurrentPage}
            onItemsPerPageChange={(val) => {
              setItemsPerPage(val);
              setCurrentPage(1);
            }}
            labelSingular="lançamento"
            labelPlural="lançamentos"
          />
        </div>
      )}

      {/* ABA 2: CONTAS A PAGAR */}
      {activeTab === 'payables' && (
        <div className="animate-slide-in-up">
          <PayablesTab />
        </div>
      )}

      {/* ABA 3: CONTAS A RECEBER */}
      {activeTab === 'receivables' && (
        <div className="animate-slide-in-up">
          <ReceivablesTab />
        </div>
      )}

      <ConfirmDialog
        isOpen={Boolean(deleteConfirmTx)}
        onClose={() => setDeleteConfirmTx(null)}
        onConfirm={handleConfirmDeleteTx}
        title="Excluir Lançamento"
        description={
          <>
            Deseja realmente excluir o lançamento{' '}
            <strong className="text-[var(--fg)]">&quot;{deleteConfirmTx?.desc}&quot;</strong>? Essa operação atualizará o
            saldo consolidado do fluxo de caixa.
          </>
        }
        confirmText="Excluir Lançamento"
        variant="danger"
      />
    </div>
  );
};
