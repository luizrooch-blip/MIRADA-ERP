import React, { useState, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { Quote, QuoteItem, QuoteStatus } from '../types/erp';
import {
  Plus, Edit3, Trash2, FileText, ShoppingBag,
  Copy, CheckSquare, Printer, Send, Calendar, ArrowRight, Sparkles, AlertTriangle,
  ArrowLeft, Check
} from 'lucide-react';
import { toast } from './Toast';
import { Pagination } from './Pagination';
import { ConfirmDialog, PageHeader, FilterBar, EmptyState, Button, Badge, Card, StatCard, Alert } from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
import { useSubscription } from '../hooks/useSubscription';
import { jsPDF } from 'jspdf';
import {
  resolvePdfBranding,
  loadLogoWithDimensions,
  drawEditorialHeader,
  drawPartyInfoGrid,
  drawEditorialTable,
  drawFinancialSummaryBox,
  drawEditorialNotesAndSignature,
  finalizeEditorialPdf,
  formatCurrencyBR,
  EditorialSummaryLine,
} from '../utils/pdf';
import { calculateOrderTotals, calculateItemTotal, roundCurrency } from '../utils/finance';
import { getTodayLocalIso, getCurrentMonthLocalIso, addDaysLocal, formatDateBR } from '../utils/date';

const inputClass =
  'w-full px-3.5 py-2.5 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors';

const iconBtnClass =
  'p-2 rounded-xl border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center';

export const QuotesView: React.FC = () => {
  const {
    quotes,
    clients,
    products,
    inventory,
    addQuote,
    updateQuote,
    deleteQuote,
    duplicateQuote,
    convertToOrder,
    settings
  } = useDb();

  const { isExpired, currentPlan } = useSubscription();

  const [activeScreen, setActiveScreen] = useState<'list' | 'add' | 'edit' | 'delete' | 'conversion-error'>('list');

  const [search, setSearch] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<string>('all');

  const [selectedQuote, setSelectedQuote] = useState<Quote | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; code: string } | null>(null);
  const [conversionError, setConversionError] = useState<{
    quoteCode: string;
    error: string;
    missingMaterials: { name: string; required: number; available: number; unit: string }[];
  } | null>(null);

  const [clientId, setClientId] = useState('');
  const [discount, setDiscount] = useState(0);
  const [shipping, setShipping] = useState(0);
  const [status, setStatus] = useState<QuoteStatus>('pending');
  const [items, setItems] = useState<QuoteItem[]>([]);

  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);

  const activeQuotes = useMemo(() => quotes.filter(q => !q.isDeleted), [quotes]);
  const activeClients = useMemo(() => clients.filter(c => !c.isDeleted), [clients]);
  const activeProducts = useMemo(() => products.filter(p => !p.isDeleted), [products]);

  const studioBrandName = settings.nomeFantasia || settings.companyName || 'Ateliê Sagrado';

  const quoteKpis = useMemo(() => {
    const waitingCount = activeQuotes.filter(q => q.status === 'pending' || q.status === 'analysis').length;
    const convertedOrApprovedCount = activeQuotes.filter(q => q.status === 'approved' || q.status === 'converted').length;
    const openProposalValue = activeQuotes
      .filter(q => q.status === 'pending' || q.status === 'analysis' || q.status === 'approved')
      .reduce((sum, q) => sum + (q.total || 0), 0);
    return {
      totalCount: activeQuotes.length,
      waitingCount,
      convertedOrApprovedCount,
      openProposalValue,
    };
  }, [activeQuotes]);

  const checkQuoteStock = (
    quoteItems: QuoteItem[],
    quoteId: string | null,
    targetStatus?: QuoteStatus
  ): {
    isValid: boolean;
    missingMaterials: { name: string; required: number; available: number; unit: string }[];
  } => {
    if (targetStatus && !(targetStatus === 'pending' || targetStatus === 'analysis' || targetStatus === 'approved')) {
      return { isValid: true, missingMaterials: [] };
    }

    const requiredMaterials: Record<string, number> = {};
    for (const item of quoteItems) {
      const prod = products.find(p => p.id === item.productId);
      if (prod && prod.composition) {
        for (const comp of prod.composition) {
          if (!requiredMaterials[comp.materialId]) {
            requiredMaterials[comp.materialId] = 0;
          }
          requiredMaterials[comp.materialId] += comp.quantity * item.quantity;
        }
      }
    }

    const missing: { name: string; required: number; available: number; unit: string }[] = [];

    for (const matId of Object.keys(requiredMaterials)) {
      const requiredQty = requiredMaterials[matId];
      const mat = inventory.find(m => m.id === matId);
      if (!mat) continue;

      let currentlyReservedByThisQuote = 0;
      if (quoteId) {
        const existingQuote = quotes.find(q => q.id === quoteId);
        if (
          existingQuote &&
          !existingQuote.isDeleted &&
          (existingQuote.status === 'pending' || existingQuote.status === 'analysis' || existingQuote.status === 'approved')
        ) {
          existingQuote.items.forEach(qi => {
            const prod = products.find(p => p.id === qi.productId);
            if (prod && prod.composition) {
              prod.composition.forEach(comp => {
                if (comp.materialId === matId) {
                  currentlyReservedByThisQuote += comp.quantity * qi.quantity;
                }
              });
            }
          });
        }
      }

      const availableForValidation = (mat.available ?? mat.quantity) + currentlyReservedByThisQuote;

      if (requiredQty > availableForValidation) {
        missing.push({
          name: mat.name,
          required: Number(requiredQty.toFixed(2)),
          available: Number(availableForValidation.toFixed(2)),
          unit: mat.unit
        });
      }
    }

    return {
      isValid: missing.length === 0,
      missingMaterials: missing
    };
  };

  const [quotesPage, setQuotesPage] = useState(1);
  const [quotesPerPage, setQuotesPerPage] = useState(10);

  const filteredQuotes = activeQuotes.filter(q => {
    const term = search.toLowerCase();
    const matchesSearch =
      q.clientName.toLowerCase().includes(term) ||
      (q.quoteNumber || '').toLowerCase().includes(term) ||
      q.id.toLowerCase().includes(term);
    const matchesStatus = selectedStatus === 'all' || q.status === selectedStatus;
    return matchesSearch && matchesStatus;
  });

  const paginatedQuotes = filteredQuotes.slice(
    (quotesPage - 1) * quotesPerPage,
    quotesPage * quotesPerPage
  );

  const totals = calculateOrderTotals({
    items,
    discount,
    shipping
  });
  const subtotal = totals.subtotal;
  const total = totals.total;

  const handleOpenAdd = () => {
    if (isExpired) {
      toast.error('Assinatura Expirada', 'A emissão de novos orçamentos requer regularização da assinatura. Seus dados e orçamentos continuam 100% preservados.');
      return;
    }
    const maxQuotes = currentPlan?.limits?.maxQuotesPerMonth ?? 999;
    const currentMonthQuotes = activeQuotes.filter(q => (q.date || '').startsWith(getCurrentMonthLocalIso())).length;
    if (maxQuotes > 0 && maxQuotes < 999 && currentMonthQuotes >= maxQuotes) {
      toast.error('Limite Mensal Atingido', `Seu plano permite até ${maxQuotes} orçamentos mensais. Faça upgrade para continuar emitindo.`);
      return;
    }

    setClientId(activeClients[0]?.id || '');
    setDiscount(0);
    setShipping(0);
    setStatus('pending');
    setItems([]);
    setSelectedProdId(activeProducts[0]?.id || '');
    setSelectedQty(1);
    setActiveScreen('add');
  };

  const handleOpenEdit = (q: Quote) => {
    setSelectedQuote(q);
    setClientId(q.clientId);
    setDiscount(roundCurrency(q.discount || 0));
    setShipping(roundCurrency(q.shipping || 0));
    setStatus(q.status);
    setItems(q.items || []);
    setSelectedProdId(activeProducts[0]?.id || '');
    setSelectedQty(1);
    setActiveScreen('edit');
  };

  const handleAddItem = () => {
    if (!selectedProdId) return;
    const prod = products.find(p => p.id === selectedProdId);
    if (!prod) return;

    const existing = items.find(item => item.productId === selectedProdId);
    if (existing) {
      toast.warning('Produto duplicado', 'O produto já consta na lista de itens do orçamento.');
      return;
    }

    const safeQty = Math.max(1, Math.floor(selectedQty || 1));
    const safeUnitPrice = roundCurrency(Math.max(0, prod.sellingPrice || 0));
    const itemTotal = calculateItemTotal(safeQty, safeUnitPrice);

    const newItem: QuoteItem = {
      productId: selectedProdId,
      productName: prod.name,
      quantity: safeQty,
      unitPrice: safeUnitPrice,
      total: itemTotal
    };

    setItems([...items, newItem]);
    toast.success('Item adicionado', `${prod.name} x ${safeQty}`);
  };

  const handleRemoveItem = (prodId: string) => {
    setItems(items.filter(item => item.productId !== prodId));
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      toast.error('Validação', 'Selecione um cliente para vincular ao orçamento.');
      return;
    }
    if (items.length === 0) {
      toast.error('Validação', 'O orçamento precisa de pelo menos 1 item.');
      return;
    }
    if (discount < 0) {
      toast.error('Validação', 'O valor do desconto não pode ser negativo.');
      return;
    }
    if (discount > subtotal) {
      toast.error('Validação', `O desconto (R$ ${discount.toFixed(2)}) não pode ser superior ao subtotal dos itens (R$ ${subtotal.toFixed(2)}).`);
      return;
    }
    if (shipping < 0) {
      toast.error('Validação', 'O valor do frete não pode ser negativo.');
      return;
    }

    const validation = checkQuoteStock(items, null, status);
    if (!validation.isValid) {
      toast.error(
        'Insumos Insuficientes',
        `Insumos insuficientes em estoque para os itens selecionados: ${validation.missingMaterials.map(m => m.name).join(', ')}`
      );
      return;
    }

    const client = clients.find(c => c.id === clientId);
    addQuote({
      clientId,
      clientName: client?.name || 'Cliente Desconhecido',
      items,
      subtotal,
      discount: roundCurrency(discount),
      shipping: roundCurrency(shipping),
      total,
      status,
      date: getTodayLocalIso()
    });

    toast.success('Orçamento gerado!', `Orçamento para ${client?.name} salvo com sucesso.`);
    setActiveScreen('list');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedQuote) return;

    if (items.length === 0) {
      toast.error('Validação', 'O orçamento precisa de pelo menos 1 item.');
      return;
    }
    if (discount < 0) {
      toast.error('Validação', 'O valor do desconto não pode ser negativo.');
      return;
    }
    if (discount > subtotal) {
      toast.error('Validação', `O desconto (R$ ${discount.toFixed(2)}) não pode ser superior ao subtotal dos itens (R$ ${subtotal.toFixed(2)}).`);
      return;
    }
    if (shipping < 0) {
      toast.error('Validação', 'O valor do frete não pode ser negativo.');
      return;
    }

    const validation = checkQuoteStock(items, selectedQuote.id, status);
    if (!validation.isValid) {
      toast.error(
        'Insumos Insuficientes',
        `Insumos insuficientes em estoque para as alterações: ${validation.missingMaterials.map(m => m.name).join(', ')}`
      );
      return;
    }

    const client = clients.find(c => c.id === clientId);
    updateQuote(selectedQuote.id, {
      clientId,
      clientName: client?.name || 'Cliente Desconhecido',
      items,
      subtotal,
      discount: roundCurrency(discount),
      shipping: roundCurrency(shipping),
      total,
      status
    });

    toast.success('Orçamento salvo!', 'As modificações foram gravadas com sucesso.');
    setActiveScreen('list');
  };

  const handleConvertToOrder = (q: Quote) => {
    if (q.status === 'converted') {
      toast.info('Aviso', 'Este orçamento já foi convertido em pedido anteriormente.');
      return;
    }
    const result = convertToOrder(q.id);
    if (!result.success) {
      setConversionError({
        quoteCode: q.id.substring(6, 11).toUpperCase(),
        error: result.error || 'Erro na conversão',
        missingMaterials: result.missingMaterials || []
      });
      setActiveScreen('conversion-error');
      return;
    }
    toast.success('Sucesso!', 'Orçamento convertido em Pedido! Produção iniciada.');
  };

  const handleStatusChange = (q: Quote, newStatus: QuoteStatus) => {
    updateQuote(q.id, { status: newStatus });
    if (newStatus === 'rejected') {
      toast.info(
        'Reservas Liberadas',
        `O orçamento ${q.quoteNumber || `Q-${q.id.substring(6, 11).toUpperCase()}`} foi rejeitado. As matérias-primas reservadas retornaram ao saldo disponível!`
      );
    } else {
      toast.success('Status Atualizado', `Orçamento atualizado para "${newStatus}".`);
    }
  };

  const handleDelete = (id: string, code: string) => {
    setDeleteConfirm({ id, code });
    setActiveScreen('delete');
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    deleteQuote(deleteConfirm.id);
    toast.warning('Orçamento removido', `Orçamento ${deleteConfirm.code} foi deletado do sistema.`);
    setDeleteConfirm(null);
    setActiveScreen('list');
  };

  // Automated editorial commercial PDF generation and instant download in A4 format
  const handleDownloadPdf = async (q: Quote) => {
    toast.info('Processando', 'Gerando arquivo PDF da proposta comercial...');
    try {
      const branding = resolvePdfBranding(settings, q.snapshot);
      const logoAsset = await loadLogoWithDimensions(branding.logoUrl);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const client = clients.find(c => c.id === q.clientId);
      const refCode = q.quoteNumber || `Q-${q.id.substring(6, 11).toUpperCase()}`;
      const issueDate = formatDateBR(q.date);
      const validUntilDate = q.validUntil
        ? formatDateBR(q.validUntil)
        : formatDateBR(addDaysLocal(q.date || getTodayLocalIso(), 10));

      const statusMap: Record<QuoteStatus, { label: string; tone: 'primary' | 'accent' | 'warning' | 'danger' | 'neutral' }> = {
        pending: { label: 'Aguardando Aprovação', tone: 'warning' },
        analysis: { label: 'Em Análise Técnica', tone: 'primary' },
        approved: { label: 'Aprovado', tone: 'accent' },
        converted: { label: 'Convertido em Pedido', tone: 'accent' },
        rejected: { label: 'Rejeitado', tone: 'danger' },
      };
      const statusMeta = statusMap[q.status] || { label: q.status, tone: 'neutral' as const };

      const headerMeta = {
        documentTypeLabel: 'Proposta Comercial',
        documentCode: refCode,
        issueDate,
        secondaryDateLabel: 'Validade',
        secondaryDateValue: validUntilDate,
        statusLabel: statusMeta.label,
        statusTone: statusMeta.tone,
        subtitle: `Proposta ${refCode} • ${q.clientName}`,
      };

      let currentY = drawEditorialHeader(doc, branding, headerMeta, logoAsset, false);

      const clientLines: string[] = [];
      if (client?.cpfCnpj) clientLines.push(`CPF/CNPJ: ${client.cpfCnpj}`);
      if (client?.whatsapp || client?.phone) clientLines.push(`Contato: ${client.whatsapp || client.phone}`);
      if (client?.email) clientLines.push(`E-mail: ${client.email}`);
      if (client?.address) clientLines.push(`Endereço: ${client.address}`);
      if (clientLines.length === 0) clientLines.push('Cadastro registrado no sistema do ateliê');

      const totalQty = (q.items || []).reduce((acc, item) => acc + (item.quantity || 0), 0);
      const proposalLines: string[] = [
        `Emitido em: ${issueDate}  •  Válido até: ${validUntilDate}`,
        `Volume da proposta: ${q.items?.length || 0} ${(q.items?.length || 0) === 1 ? 'item' : 'itens'} (${totalQty} un)`,
      ];
      if (q.source === 'studio') {
        proposalLines.push('Origem: Vitrine Digital / Criador Personalizado');
      }

      currentY = drawPartyInfoGrid(
        doc,
        branding.theme,
        {
          kicker: 'Destinatário / Cliente',
          heading: q.clientName,
          lines: clientLines,
        },
        {
          kicker: 'Identificação & Condições',
          heading: statusMeta.label,
          lines: proposalLines,
        },
        currentY
      );

      const columns = [
        { header: '#', width: 12, align: 'center' as const },
        { header: 'Item / Descrição do Produto', width: 88, align: 'left' as const, bold: true },
        { header: 'Qtd', width: 20, align: 'center' as const },
        { header: 'Preço Unit.', width: 30, align: 'right' as const },
        { header: 'Total', width: 30, align: 'right' as const, bold: true },
      ];

      const rows = (q.items || []).map((item, idx) => [
        String(idx + 1).padStart(2, '0'),
        item.productName,
        `${item.quantity} un`,
        formatCurrencyBR(item.unitPrice),
        formatCurrencyBR(item.total),
      ]);

      const onNewPage = () => drawEditorialHeader(doc, branding, headerMeta, logoAsset, true);

      currentY = drawEditorialTable(doc, branding, columns, rows, currentY, onNewPage);

      const summaryLines: EditorialSummaryLine[] = [
        { label: 'Subtotal dos Itens', value: formatCurrencyBR(q.subtotal), tone: 'default' },
      ];
      if (q.discount > 0) {
        summaryLines.push({
          label: 'Desconto Especial',
          value: `- ${formatCurrencyBR(q.discount)}`,
          tone: 'discount',
        });
      }
      if (q.shipping > 0) {
        summaryLines.push({
          label: 'Frete / Entrega',
          value: `+ ${formatCurrencyBR(q.shipping)}`,
          tone: 'addition',
        });
      }

      currentY = drawFinancialSummaryBox(
        doc,
        branding,
        summaryLines,
        'Total da Proposta',
        formatCurrencyBR(q.total),
        currentY,
        onNewPage,
        {
          title: 'Condições Comerciais',
          text: `Proposta válida até ${validUntilDate}. A produção artesanal inicia após aprovação formal e confirmação de pedido.`,
        }
      );

      drawEditorialNotesAndSignature(
        doc,
        branding,
        currentY,
        {
          extraNotes: q.notes,
          defaultFinalMessage: 'Proposta de orçamento válida por 10 dias úteis.',
          defaultSignatureLabel: `${branding.companyName} — Atendimento Comercial`,
        },
        onNewPage
      );

      finalizeEditorialPdf(doc, branding, refCode);

      doc.save(`Orcamento_${refCode}.pdf`);
      toast.success('PDF Baixado!', `Arquivo Orcamento_${refCode}.pdf salvo com sucesso!`);
    } catch (err) {
      console.error(err);
      toast.error('Erro', 'Ocorreu um problema ao gerar o PDF.');
    }
  };

  const getWhatsAppMessage = (q: Quote) => {
    const refCode = q.quoteNumber || `Q-${q.id.substring(6, 11).toUpperCase()}`;
    const brandName = q.snapshot?.companyName || studioBrandName;
    return `Olá *${q.clientName}*, aqui é do *${brandName}*! ✨\n\nGeramos a proposta oficial do seu orçamento *${refCode}* em arquivo PDF de alta definição, que foi baixado automaticamente para o seu dispositivo agora mesmo!\n\n*Resumo da Proposta:*\n` +
      `• *Total Geral:* R$ ${q.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}\n\n` +
      `Estou lhe enviando esta notificação para que você possa anexar e me retornar o arquivo PDF para aprovação ou tirar suas dúvidas! 🙌`;
  };

  const getWhatsAppUrl = (q: Quote) => {
    const client = clients.find(c => c.id === q.clientId);
    const phoneDigits = (client?.whatsapp || client?.phone || '').replace(/\D/g, '');
    return `https://api.whatsapp.com/send?phone=${phoneDigits}&text=${encodeURIComponent(getWhatsAppMessage(q))}`;
  };

  const handlePrepareShareWhatsApp = (q: Quote) => {
    handleDownloadPdf(q);
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(getWhatsAppMessage(q)).catch(() => {});
    }
    toast.success('Mensagem Copiada!', 'Texto para o WhatsApp copiado. Anexe o PDF que foi baixado.');
  };

  const getQuoteStatusSelectClass = (st: QuoteStatus) => {
    const base = 'px-2.5 py-1 text-[11px] font-bold rounded-lg border cursor-pointer focus:outline-none transition-colors';
    switch (st) {
      case 'converted':
        return `${base} bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 border-emerald-500/25`;
      case 'approved':
        return `${base} bg-sky-500/12 text-sky-700 dark:text-sky-300 border-sky-500/25`;
      case 'rejected':
        return `${base} bg-rose-500/12 text-rose-700 dark:text-rose-300 border-rose-500/25`;
      case 'analysis':
        return `${base} bg-indigo-500/12 text-indigo-700 dark:text-indigo-300 border-indigo-500/25`;
      default:
        return `${base} bg-amber-500/12 text-amber-800 dark:text-amber-300 border-amber-500/25`;
    }
  };

  return (
    <div className="space-y-6">

      {/* 1. LIST SCREEN */}
      {activeScreen === 'list' && (
        <div className="space-y-6 animate-slide-in-up">
          {isExpired && (
            <Alert variant="error" title="Modo Somente-Leitura (Assinatura Expirada)">
              Todos os seus orçamentos, clientes e cálculos continuam 100% preservados. A criação de novos orçamentos está pausada até a regularização do plano.
            </Alert>
          )}

          <PageHeader
            title="Orçamentos & Propostas"
            description="Simulador de precificação comercial, emissão de propostas em PDF e conversão direta em ordens de produção"
            actions={
              <Button
                variant="primary"
                onClick={handleOpenAdd}
                disabled={isExpired}
                icon={<Plus size={15} />}
                title={isExpired ? 'Assinatura expirada: regularize para criar novos orçamentos' : 'Novo Orçamento'}
              >
                Novo Orçamento
              </Button>
            }
          />

          <MotionReveal delay={0.04} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Total de Orçamentos"
              value={quoteKpis.totalCount}
              subtitle="Propostas registradas"
              icon={<FileText size={18} />}
            />
            <StatCard
              title="Em Negociação"
              value={quoteKpis.waitingCount}
              subtitle="Pendentes ou em análise"
              variant="gold"
              icon={<Calendar size={18} />}
            />
            <StatCard
              title="Aprovados / Pedidos"
              value={quoteKpis.convertedOrApprovedCount}
              subtitle="Propostas convertidas"
              variant="emerald"
              icon={<CheckSquare size={18} />}
            />
            <StatCard
              title="Pipeline Ativo"
              value={`R$ ${quoteKpis.openProposalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Volume em propostas abertas"
              variant="sky"
              icon={<Sparkles size={18} />}
            />
          </MotionReveal>

          <FilterBar
            searchQuery={search}
            onSearchChange={(q) => { setSearch(q); setQuotesPage(1); }}
            searchPlaceholder="Buscar por cliente ou código..."
            segmentedOptions={[
              { id: 'all', label: 'Todos' },
              { id: 'pending', label: 'Aguardando' },
              { id: 'analysis', label: 'Em Análise' },
              { id: 'approved', label: 'Aprovados' },
              { id: 'converted', label: 'Convertidos' },
              { id: 'rejected', label: 'Rejeitados' },
            ]}
            selectedSegment={selectedStatus}
            onSegmentChange={(id) => { setSelectedStatus(id); setQuotesPage(1); }}
            resultCount={filteredQuotes.length}
          />

          <MotionReveal delay={0.08}>
            <Card padding="none" className="overflow-hidden">
              {/* Mobile Cards View (< sm) */}
              <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
                {paginatedQuotes.map(q => {
                  const totalItemsQty = q.items?.reduce((acc, item) => acc + item.quantity, 0) || 0;
                  return (
                    <div key={q.id} className="p-4 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono font-bold text-xs text-[var(--fg-muted)]">
                          {q.quoteNumber || `Q-${q.id.substring(6, 11).toUpperCase()}`}
                        </span>
                        <select
                          value={q.status}
                          onChange={(e) => handleStatusChange(q, e.target.value as QuoteStatus)}
                          disabled={q.status === 'converted'}
                          className={getQuoteStatusSelectClass(q.status)}
                        >
                          <option value="pending">Pendente</option>
                          <option value="analysis">Em Análise</option>
                          <option value="approved">Aprovado</option>
                          <option value="rejected">Rejeitado (Libera)</option>
                          <option value="converted" disabled>Convertido</option>
                        </select>
                      </div>

                      <div>
                        <h4 className="font-bold text-sm text-[var(--fg)] leading-snug">{q.clientName}</h4>
                        <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                          Emissão: {formatDateBR(q.date)} • {totalItemsQty} {totalItemsQty === 1 ? 'item' : 'itens'}
                        </p>
                      </div>

                      <div className="flex items-baseline justify-between pt-1">
                        <span className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Total Proposta:</span>
                        <span className="font-mono tabular-nums font-bold text-base text-[var(--fg)]">
                          R$ {q.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                      </div>

                      <div className="flex items-center justify-between pt-2.5 border-t border-[var(--border-subtle)] gap-2 flex-wrap">
                        {q.status !== 'converted' && (
                          <Button
                            variant="success"
                            size="xs"
                            onClick={() => handleConvertToOrder(q)}
                            leftIcon={<ArrowRight size={13} />}
                            className="min-h-[36px]"
                          >
                            Converter
                          </Button>
                        )}
                        <div className="flex items-center gap-1.5 ml-auto flex-wrap">
                          <button
                            type="button"
                            onClick={() => handleDownloadPdf(q)}
                            title="Baixar PDF"
                            aria-label="Baixar PDF"
                            className={iconBtnClass}
                          >
                            <Printer size={14} />
                          </button>
                          <a
                            href={getWhatsAppUrl(q)}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => handlePrepareShareWhatsApp(q)}
                            title="Enviar por WhatsApp"
                            aria-label="Enviar por WhatsApp"
                            className={`${iconBtnClass} text-emerald-600 dark:text-emerald-400`}
                          >
                            <Send size={14} />
                          </a>
                          <button
                            type="button"
                            onClick={() => {
                              duplicateQuote(q.id);
                              toast.success('Duplicado!', "Orçamento duplicado com status 'Pendente'.");
                            }}
                            title="Duplicar"
                            aria-label="Duplicar orçamento"
                            className={iconBtnClass}
                          >
                            <Copy size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleOpenEdit(q)}
                            title="Editar"
                            aria-label="Editar orçamento"
                            className={iconBtnClass}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDelete(q.id, q.id.substring(6, 11).toUpperCase())}
                            title="Excluir"
                            aria-label="Excluir orçamento"
                            className={`${iconBtnClass} hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10`}
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
                {filteredQuotes.length === 0 && (
                  <div className="p-4">
                    <EmptyState
                      icon={<FileText size={28} />}
                      title="Nenhum orçamento encontrado"
                      description={search || selectedStatus !== 'all' ? 'Tente ajustar os filtros ou termo de busca.' : 'Gere propostas comerciais de alta precisão para seus clientes.'}
                      actionLabel={!isExpired && !search ? 'Novo Orçamento' : undefined}
                      onAction={!isExpired && !search ? handleOpenAdd : undefined}
                    />
                  </div>
                )}
              </div>

              {/* Desktop Table View (>= sm) */}
              <div className="hidden sm:block overflow-x-auto">
                <table className="w-full min-w-[800px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-[var(--border)] text-[var(--fg-muted)] font-bold uppercase tracking-wider bg-[var(--table-header)]">
                      <th className="p-4 font-bold text-[10px]">Cód Ref</th>
                      <th className="p-4 font-bold text-[10px]">Cliente</th>
                      <th className="p-4 font-bold text-[10px]">Data de Emissão</th>
                      <th className="p-4 font-bold text-[10px]">Qtd Itens</th>
                      <th className="p-4 font-bold text-[10px]">Total Geral</th>
                      <th className="p-4 font-bold text-[10px]">Status</th>
                      <th className="p-4 font-bold text-[10px] text-right">Ações</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[var(--border-subtle)]">
                    {paginatedQuotes.map(q => {
                      const totalItemsQty = q.items?.reduce((acc, item) => acc + item.quantity, 0) || 0;

                      return (
                        <tr key={q.id} className="hover:bg-[var(--table-hover)] transition-colors">
                          <td className="p-4 font-mono font-bold text-[var(--fg-muted)]">
                            {q.quoteNumber || `Q-${q.id.substring(6, 11).toUpperCase()}`}
                          </td>
                          <td className="p-4 font-bold text-[var(--fg)]">{q.clientName}</td>
                          <td className="p-4 font-medium text-[var(--fg-muted)] font-mono">{formatDateBR(q.date)}</td>
                          <td className="p-4 font-medium text-[var(--fg-secondary)] font-mono tabular-nums">{totalItemsQty} itens</td>
                          <td className="p-4 font-bold font-mono tabular-nums text-[var(--fg)]">
                            R$ {q.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                          </td>
                          <td className="p-4">
                            <select
                              value={q.status}
                              onChange={(e) => handleStatusChange(q, e.target.value as QuoteStatus)}
                              disabled={q.status === 'converted'}
                              title={q.status === 'converted' ? 'Orçamento já convertido em pedido de venda' : 'Alterar status (Rejeitado libera reservas)'}
                              className={getQuoteStatusSelectClass(q.status)}
                            >
                              <option value="pending">Pendente</option>
                              <option value="analysis">Em Análise</option>
                              <option value="approved">Aprovado</option>
                              <option value="rejected">Rejeitado (Libera)</option>
                              <option value="converted" disabled>Convertido</option>
                            </select>
                          </td>
                          <td className="p-4 text-right">
                            <div className="flex justify-end gap-1.5">
                              {q.status !== 'converted' && (
                                <button
                                  type="button"
                                  onClick={() => handleConvertToOrder(q)}
                                  title="Converter em Pedido"
                                  aria-label="Converter em Pedido"
                                  className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer transition-all active:scale-95"
                                >
                                  <ArrowRight size={13} />
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => handleDownloadPdf(q)}
                                title="Baixar Orçamento em PDF"
                                aria-label="Baixar Orçamento em PDF"
                                className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] cursor-pointer transition-all active:scale-95"
                              >
                                <Printer size={13} />
                              </button>
                              <a
                                href={getWhatsAppUrl(q)}
                                target="_blank"
                                rel="noopener noreferrer"
                                onClick={() => handlePrepareShareWhatsApp(q)}
                                title="Enviar por WhatsApp"
                                aria-label="Enviar por WhatsApp"
                                className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-emerald-500/10 hover:text-emerald-600 dark:hover:text-emerald-400 cursor-pointer transition-all active:scale-95 inline-flex items-center justify-center"
                              >
                                <Send size={13} />
                              </a>
                              <button
                                type="button"
                                onClick={() => {
                                  duplicateQuote(q.id);
                                  toast.success('Duplicado!', "Orçamento duplicado com status 'Pendente'.");
                                }}
                                title="Duplicar Orçamento"
                                aria-label="Duplicar Orçamento"
                                className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--primary-soft)] hover:text-[var(--primary)] cursor-pointer transition-all active:scale-95"
                              >
                                <Copy size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleOpenEdit(q)}
                                title="Editar"
                                aria-label="Editar orçamento"
                                className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer transition-all active:scale-95"
                              >
                                <Edit3 size={13} />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDelete(q.id, q.id.substring(6, 11).toUpperCase())}
                                title="Excluir"
                                aria-label="Excluir orçamento"
                                className="p-2 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-[var(--fg-secondary)] hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer transition-all active:scale-95"
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                    {filteredQuotes.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-8">
                          <EmptyState
                            icon={<FileText size={28} />}
                            title="Nenhum orçamento encontrado"
                            description={search || selectedStatus !== 'all' ? 'Tente ajustar os filtros ou termo de busca.' : 'Gere propostas comerciais de alta precisão para seus clientes.'}
                            actionLabel={!isExpired && !search ? 'Novo Orçamento' : undefined}
                            onAction={!isExpired && !search ? handleOpenAdd : undefined}
                          />
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </Card>
          </MotionReveal>

          <Pagination
            currentPage={quotesPage}
            totalPages={Math.ceil(filteredQuotes.length / quotesPerPage)}
            totalItems={filteredQuotes.length}
            itemsPerPage={quotesPerPage}
            onPageChange={setQuotesPage}
            onItemsPerPageChange={(val) => { setQuotesPerPage(val); setQuotesPage(1); }}
            labelSingular="orçamento"
            labelPlural="orçamentos"
          />
        </div>
      )}

      {/* 2. ADD & EDIT SCREENS */}
      {(activeScreen === 'add' || activeScreen === 'edit') && (
        <div className="max-w-4xl mx-auto space-y-6 animate-slide-in-up">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-[var(--border)] pb-4 gap-4">
            <div>
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="inline-flex items-center gap-1.5 text-[var(--fg-muted)] hover:text-[var(--fg)] text-xs font-bold transition-colors cursor-pointer mb-1.5"
              >
                <ArrowLeft size={14} /> Voltar para Orçamentos
              </button>
              <h2 className="font-bold text-lg text-[var(--fg)] tracking-tight">
                {activeScreen === 'add' ? 'Criar Proposta de Orçamento' : 'Editar Proposta de Orçamento'}
              </h2>
              <p className="text-xs text-[var(--fg-muted)] mt-1">
                Simule preços de venda com base nos custos de insumos e margens do seu ateliê.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:flex gap-2.5">
              <Button variant="outline" size="sm" onClick={() => setActiveScreen('list')}>
                Cancelar
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => {
                  const form = document.getElementById('quote-form') as HTMLFormElement;
                  if (form) form.requestSubmit();
                }}
              >
                {activeScreen === 'add' ? 'Salvar Orçamento' : 'Salvar Alterações'}
              </Button>
            </div>
          </div>

          <Card padding="lg">
            <form id="quote-form" onSubmit={activeScreen === 'add' ? handleSaveAdd : handleSaveEdit} className="space-y-6 text-xs">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Cliente Destinatário *</label>
                  <select
                    required
                    value={clientId}
                    onChange={(e) => setClientId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="" disabled>Selecione o Cliente</option>
                    {activeClients.map(c => (
                      <option key={c.id} value={c.id}>{c.name} {c.email ? `(${c.email})` : ''}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Status Proposta *</label>
                  <select
                    required
                    value={status}
                    onChange={(e) => setStatus(e.target.value as QuoteStatus)}
                    className={inputClass}
                  >
                    <option value="pending">Aguardando Aprovação (Pendente)</option>
                    <option value="analysis">Em Análise Técnica</option>
                    <option value="approved">Aprovado pelo Cliente</option>
                    <option value="rejected">Rejeitado</option>
                    <option value="converted" disabled>Convertido em Pedido (Produção)</option>
                  </select>
                </div>
              </div>

              <div className="bg-[var(--surface-subtle)] p-4 rounded-2xl border border-[var(--border)] space-y-4">
                <h3 className="font-bold tracking-tight text-xs text-[var(--fg)] flex items-center gap-1.5">
                  <ShoppingBag size={14} className="text-[var(--primary)]" /> Adicionar Peças ao Orçamento
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end">
                  <div className="sm:col-span-2">
                    <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Produto Artesanal</label>
                    <select
                      value={selectedProdId}
                      onChange={(e) => setSelectedProdId(e.target.value)}
                      className={inputClass}
                    >
                      <option value="" disabled>Escolha um produto cadastrado</option>
                      {activeProducts.map(p => (
                        <option key={p.id} value={p.id}>{p.name} — R$ {p.sellingPrice.toFixed(2)}</option>
                      ))}
                    </select>
                  </div>

                  <div className="flex gap-2 items-end">
                    <div className="w-20">
                      <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Qtd</label>
                      <input
                        type="number"
                        min="1"
                        value={selectedQty}
                        onChange={(e) => setSelectedQty(Math.max(1, parseInt(e.target.value) || 1))}
                        className={`${inputClass} text-center font-bold font-mono tabular-nums`}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      onClick={handleAddItem}
                      leftIcon={<Plus size={14} />}
                      className="flex-1"
                    >
                      Adicionar
                    </Button>
                  </div>
                </div>

                <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl divide-y divide-[var(--border-subtle)] overflow-hidden">
                  {items.map((item, idx) => (
                    <div key={idx} className="p-3.5 flex flex-col min-[440px]:flex-row min-[440px]:items-center justify-between gap-2.5 text-xs hover:bg-[var(--surface-hover)] transition-colors">
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-[var(--fg)] block truncate">{item.productName}</span>
                        <span className="text-[11px] text-[var(--fg-muted)] font-medium font-mono tabular-nums">
                          R$ {item.unitPrice.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} unit • {item.quantity} unidade(s)
                        </span>
                      </div>
                      <div className="flex items-center justify-between min-[440px]:justify-end gap-3 shrink-0">
                        <span className="font-bold font-mono tabular-nums text-[var(--fg)] text-right min-w-20">
                          R$ {item.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveItem(item.productId)}
                          className="w-9 h-9 inline-flex items-center justify-center text-[var(--fg-muted)] hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-500/10 rounded-xl transition-all cursor-pointer"
                          aria-label="Remover item"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </div>
                  ))}

                  {items.length === 0 && (
                    <p className="text-xs text-[var(--fg-muted)] italic py-4 text-center">
                      Nenhum item adicionado a esta proposta de orçamento ainda.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Desconto Especial (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={discount || ''}
                    onChange={(e) => setDiscount(Math.max(0, parseFloat(e.target.value) || 0))}
                    placeholder="0,00"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide mb-1.5">Frete / Custo Logístico (R$)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={shipping || ''}
                    onChange={(e) => setShipping(Math.max(0, parseFloat(e.target.value) || 0))}
                    placeholder="0,00"
                    className={`${inputClass} font-mono tabular-nums`}
                  />
                </div>
              </div>

              {/* Live Stock Validation Panel */}
              {items.length > 0 && (() => {
                const validation = checkQuoteStock(items, activeScreen === 'edit' ? selectedQuote?.id || null : null, status);
                if (!validation.isValid) {
                  return (
                    <div className="bg-rose-500/10 border border-rose-500/25 rounded-2xl p-4 space-y-3 animate-fade-in">
                      <div className="flex items-center gap-2 text-rose-700 dark:text-rose-300 font-bold">
                        <AlertTriangle size={16} />
                        <span>Insumos Insuficientes para Produção</span>
                      </div>
                      <p className="text-[11px] text-[var(--fg-secondary)] leading-relaxed">
                        Esta proposta de orçamento demanda mais matérias-primas do que o saldo disponível em estoque (considerando as reservas de outros orçamentos ativos). Ajuste as quantidades ou providencie a compra dos insumos abaixo antes de prosseguir.
                      </p>
                      <div className="divide-y divide-[var(--border-subtle)] bg-[var(--surface)] rounded-xl border border-rose-500/20 p-3 max-h-48 overflow-y-auto">
                        {validation.missingMaterials.map((mat, i) => {
                          const missingQty = Number((mat.required - mat.available).toFixed(2));
                          return (
                            <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs first:pt-0 last:pb-0">
                              <div className="min-w-0 flex-1">
                                <span className="font-bold text-[var(--fg)] block truncate">{mat.name}</span>
                                <span className="text-[10px] text-[var(--fg-muted)] font-mono">Unidade: {mat.unit}</span>
                              </div>
                              <div className="sm:text-right flex items-center justify-between sm:justify-end gap-3 sm:gap-4 flex-wrap">
                                <div className="text-[11px]">
                                  <span className="text-[var(--fg-muted)] block font-medium">Necessário</span>
                                  <span className="font-semibold text-[var(--fg)] font-mono tabular-nums">{mat.required}</span>
                                </div>
                                <div className="text-[11px]">
                                  <span className="text-[var(--fg-muted)] block font-medium">Disponível</span>
                                  <span className="font-semibold text-[var(--fg)] font-mono tabular-nums">{mat.available}</span>
                                </div>
                                <div className="text-[11px] bg-rose-500/12 px-2.5 py-1 rounded-md text-rose-700 dark:text-rose-300 font-bold border border-rose-500/25">
                                  <span className="text-[9px] block leading-none font-medium font-sans">Falta</span>
                                  <span className="leading-normal font-mono tabular-nums">{missingQty}</span>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  );
                } else {
                  return (
                    <div className="bg-emerald-500/10 border border-emerald-500/25 rounded-2xl p-3 flex items-center gap-2 text-emerald-700 dark:text-emerald-300 font-semibold text-xs animate-fade-in">
                      <Check size={14} className="shrink-0" />
                      <span>Todos os insumos estão disponíveis em estoque para esta proposta de orçamento (considerando as reservas).</span>
                    </div>
                  );
                }
              })()}

              <div className="p-4 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] flex flex-col sm:flex-row justify-between sm:items-center gap-3">
                <div className="space-y-0.5">
                  <span className="text-[10px] font-bold text-[var(--fg-muted)] block uppercase tracking-wider">Total Calculado</span>
                  <p className="text-xs text-[var(--fg-secondary)] font-medium font-mono tabular-nums">
                    Subtotal: R$ {subtotal.toFixed(2)} | Desconto: - R$ {discount.toFixed(2)} | Frete: + R$ {shipping.toFixed(2)}
                  </p>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <strong className="text-lg font-black text-[var(--primary)] font-mono tabular-nums">
                    R$ {total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </strong>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                <Button type="button" variant="outline" onClick={() => setActiveScreen('list')}>
                  Cancelar
                </Button>
                <Button type="submit" variant="primary" leftIcon={<Check size={14} />}>
                  {activeScreen === 'add' ? 'Adicionar Proposta' : 'Gravar Alterações'}
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      {/* 3. DELETE CONFIRMATION DIALOG */}
      <ConfirmDialog
        isOpen={Boolean(deleteConfirm)}
        onClose={() => {
          setDeleteConfirm(null);
          if (activeScreen === 'delete') setActiveScreen('list');
        }}
        onConfirm={handleConfirmDelete}
        title="Confirmar Exclusão"
        description={
          <>
            Deseja realmente excluir o orçamento <strong className="text-[var(--fg)]">"{deleteConfirm?.code}"</strong>? Esta ação removerá o registro do sistema de controle.
          </>
        }
        confirmText="Excluir Orçamento"
        variant="danger"
      />

      {/* 4. DEDICATED CONVERSION ERROR SCREEN */}
      {activeScreen === 'conversion-error' && conversionError && (
        <Card padding="none" className="max-w-2xl mx-auto overflow-hidden animate-slide-in-up flex flex-col text-xs">
          <div className="bg-amber-500/10 border-b border-[var(--border-subtle)] p-5 flex items-center gap-3">
            <div className="p-2.5 bg-amber-500/20 text-amber-700 dark:text-amber-300 rounded-xl">
              <AlertTriangle size={22} />
            </div>
            <div>
              <h3 className="font-bold tracking-tight text-base text-[var(--fg)] leading-tight">Insumos Insuficientes</h3>
              <span className="text-[10px] text-amber-700 dark:text-amber-300 font-semibold tracking-wider uppercase font-mono">
                Bloqueio de Segurança — Estoque Inteligente
              </span>
            </div>
          </div>

          <div className="p-6 space-y-4">
            <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
              O orçamento <strong className="text-[var(--fg)]">#{conversionError.quoteCode}</strong> não pôde ser convertido em pedido porque a composição de seus produtos demanda mais matérias-primas do que o saldo atual disponível em estoque.
            </p>

            <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-4 space-y-3">
              <span className="text-[10px] text-[var(--fg-muted)] font-bold uppercase tracking-wider block font-mono">
                Materiais Faltantes Calculados:
              </span>

              <div className="divide-y divide-[var(--border-subtle)] max-h-48 overflow-y-auto pr-1">
                {conversionError.missingMaterials.map((mat, i) => {
                  const missingQty = Number((mat.required - mat.available).toFixed(2));
                  return (
                    <div key={i} className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 text-xs first:pt-0 last:pb-0">
                      <div className="min-w-0 flex-1">
                        <span className="font-bold text-[var(--fg)] block truncate">{mat.name}</span>
                        <span className="text-[10px] text-[var(--fg-muted)] font-mono">Unidade: {mat.unit}</span>
                      </div>
                      <div className="sm:text-right flex items-center justify-between sm:justify-end gap-3 sm:gap-4 flex-wrap">
                        <div className="text-[11px]">
                          <span className="text-[var(--fg-muted)] block">Necessário</span>
                          <span className="font-semibold text-[var(--fg)] font-mono tabular-nums">{mat.required}</span>
                        </div>
                        <div className="text-[11px]">
                          <span className="text-[var(--fg-muted)] block">Disponível</span>
                          <span className="font-semibold text-[var(--fg)] font-mono tabular-nums">{mat.available}</span>
                        </div>
                        <div className="text-[11px] bg-amber-500/12 px-2.5 py-1 rounded-md text-amber-800 dark:text-amber-300 font-bold border border-amber-500/25">
                          <span className="text-[9px] block leading-none font-medium">Faltam</span>
                          <span className="leading-normal font-mono tabular-nums">{missingQty}</span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <Alert variant="info" compact>
              <strong>Dica do Sistema:</strong> Registre uma compra no painel de Estoque ou confira as necessidades totais no dashboard de <strong>"Compras Necessárias"</strong> para restabelecer os saldos antes de prosseguir com a produção.
            </Alert>
          </div>

          <div className="bg-[var(--surface-subtle)] border-t border-[var(--border-subtle)] px-6 py-4 flex justify-end gap-3">
            <Button
              variant="primary"
              onClick={() => {
                setConversionError(null);
                setActiveScreen('list');
              }}
            >
              Compreendido
            </Button>
          </div>
        </Card>
      )}

    </div>
  );
};
