import React, { useState, useEffect, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { Order, OrderStatus, OrderItem } from '../types/erp';
import {
  Plus, Edit3, Trash2, ShoppingBag, Eye, Calendar, Clock,
  ArrowLeft, Printer, Share2, Check, Copy, MessageSquare, AlertTriangle, Ban
} from 'lucide-react';
import { toast } from './Toast';
import { useSubscription } from '../hooks/useSubscription';
import { Pagination } from './Pagination';
import { PageHeader, FilterBar, EmptyState, Button, Badge, Card, StatCard, Alert, ConfirmDialog } from './ui';
import { MotionReveal } from './ui/MotionPrimitives';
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
  getBrandInitials,
  EditorialSummaryLine,
} from '../utils/pdf';
import { calculateOrderTotals, calculateItemTotal, roundCurrency } from '../utils/finance';
import { getTodayLocalIso, getCurrentMonthLocalIso, addDaysLocal, formatDateBR, isDateOverdue } from '../utils/date';

export interface OrdersViewProps {
  initialFilter?: {
    status?: string;
    search?: string;
  };
}

const inputClass =
  'w-full px-3.5 py-2.5 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors';

const compactSelectClass =
  'px-2.5 py-1.5 text-[11px] font-semibold rounded-lg border border-[var(--border)] bg-[var(--surface-subtle)] text-[var(--fg)] cursor-pointer focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-colors';

const iconActionClass =
  'w-9 h-9 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] hover:text-[var(--fg)] rounded-xl cursor-pointer transition-colors active:scale-95';

export const OrdersView: React.FC<OrdersViewProps> = ({ initialFilter }) => {
  const { orders, clients, products, addOrder, updateOrder, deleteOrder, cancelOrder, settings } = useDb();
  const { isExpired, currentPlan } = useSubscription();

  const [activeScreen, setActiveScreen] = useState<'list' | 'add' | 'edit' | 'detail' | 'print' | 'share'>('list');

  const [search, setSearch] = useState(initialFilter?.search || '');
  const [selectedStatus, setSelectedStatus] = useState<string>(initialFilter?.status || 'all');

  useEffect(() => {
    if (initialFilter?.status) {
      setSelectedStatus(initialFilter.status);
    }
    if (initialFilter?.search !== undefined) {
      setSearch(initialFilter.search);
    }
  }, [initialFilter]);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [cancelConfirmId, setCancelConfirmId] = useState<string | null>(null);

  const [clientId, setClientId] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [status, setStatus] = useState<OrderStatus>('received');
  const [items, setItems] = useState<OrderItem[]>([]);

  const [selectedProdId, setSelectedProdId] = useState('');
  const [selectedQty, setSelectedQty] = useState(1);

  const activeOrders = useMemo(() => orders.filter(o => !o.isDeleted), [orders]);
  const activeClients = useMemo(() => clients.filter(c => !c.isDeleted), [clients]);
  const activeProducts = useMemo(() => products.filter(p => !p.isDeleted), [products]);

  const studioBrandName = settings.nomeFantasia || settings.companyName || 'Ateliê Sagrado';

  const getStatusLabel = (s: OrderStatus): string => {
    const labels: Record<OrderStatus, string> = {
      received: 'Recebido',
      approved: 'Aprovado / Separação',
      production: 'Em Produção',
      finishing: 'Em Acabamento',
      packing: 'Embalagem',
      ready: 'Pronto p/ Entrega',
      completed: 'Concluído',
      cancelled: 'Cancelado'
    };
    return labels[s] || s;
  };

  // Automated editorial commercial PDF generation and instant download for Orders
  const handleDownloadPdf = async (o: Order) => {
    toast.info('Processando', 'Gerando arquivo PDF do recibo do pedido...');
    try {
      const branding = resolvePdfBranding(settings, o.snapshot);
      const logoAsset = await loadLogoWithDimensions(branding.logoUrl);

      const doc = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const client = clients.find(c => c.id === o.clientId);
      const issueDate = formatDateBR(o.date);
      const deliveryDate = formatDateBR(o.dueDate);
      const statusLabel = getStatusLabel(o.status);

      const statusTone: 'primary' | 'accent' | 'warning' | 'danger' | 'neutral' =
        o.status === 'cancelled'
          ? 'danger'
          : o.status === 'completed' || o.status === 'ready'
            ? 'accent'
            : o.status === 'received'
              ? 'warning'
              : 'primary';

      const headerMeta = {
        documentTypeLabel: 'Recibo de Pedido',
        documentCode: o.orderNumber,
        issueDate,
        secondaryDateLabel: 'Entrega Prevista',
        secondaryDateValue: deliveryDate,
        statusLabel,
        statusTone,
        subtitle: `Pedido ${o.orderNumber} • ${o.clientName}`,
      };

      let currentY = drawEditorialHeader(doc, branding, headerMeta, logoAsset, false);

      const clientLines: string[] = [];
      if (client?.cpfCnpj) clientLines.push(`CPF/CNPJ: ${client.cpfCnpj}`);
      if (client?.whatsapp || client?.phone) clientLines.push(`Contato: ${client.whatsapp || client.phone}`);
      if (client?.email) clientLines.push(`E-mail: ${client.email}`);
      if (client?.address) clientLines.push(`Endereço: ${client.address}`);
      if (clientLines.length === 0) clientLines.push('Cliente cadastrado no sistema');

      const totalQty = (o.items || []).reduce((acc, item) => acc + (item.quantity || 0), 0);
      const orderMetaLines: string[] = [
        `Previsão de entrega: ${deliveryDate}`,
        `Total de peças: ${(o.items || []).length} ${(o.items || []).length === 1 ? 'item' : 'itens'} (${totalQty} un)  •  Progresso: ${o.productionProgress ?? 0}%`,
      ];
      if (o.originQuoteCode) {
        orderMetaLines.push(`Orçamento de Origem: ${o.originQuoteCode}`);
      }
      if (o.responsible) {
        orderMetaLines.push(`Responsável Técnico: ${o.responsible}`);
      }

      currentY = drawPartyInfoGrid(
        doc,
        branding.theme,
        {
          kicker: 'Cliente / Sacado',
          heading: o.clientName,
          lines: clientLines,
        },
        {
          kicker: 'Dados Operacionais do Pedido',
          heading: statusLabel,
          lines: orderMetaLines,
        },
        currentY
      );

      const columns = [
        { header: '#', width: 12, align: 'center' as const },
        { header: 'Artigo / Descrição do Produto', width: 88, align: 'left' as const, bold: true },
        { header: 'Qtd', width: 20, align: 'center' as const },
        { header: 'Preço Unit.', width: 30, align: 'right' as const },
        { header: 'Total Item', width: 30, align: 'right' as const, bold: true },
      ];

      const rows = (o.items || []).map((item, idx) => [
        String(idx + 1).padStart(2, '0'),
        item.productName,
        `${item.quantity} un`,
        formatCurrencyBR(item.price),
        formatCurrencyBR(item.total),
      ]);

      const onNewPage = () => drawEditorialHeader(doc, branding, headerMeta, logoAsset, true);

      currentY = drawEditorialTable(doc, branding, columns, rows, currentY, onNewPage);

      const itemsSubtotal = roundCurrency(
        (o.items || []).reduce((acc, item) => acc + (item.total || 0), 0)
      );
      const summaryLines: EditorialSummaryLine[] = [
        {
          label: 'Subtotal dos Produtos',
          value: formatCurrencyBR(itemsSubtotal > 0 ? itemsSubtotal : o.totalValue),
          tone: 'default',
        },
      ];
      const delta = roundCurrency(o.totalValue - itemsSubtotal);
      if (itemsSubtotal > 0 && delta > 0.01) {
        summaryLines.push({
          label: 'Frete / Acréscimos',
          value: `+ ${formatCurrencyBR(delta)}`,
          tone: 'addition',
        });
      } else if (itemsSubtotal > 0 && delta < -0.01) {
        summaryLines.push({
          label: 'Desconto Aplicado',
          value: `- ${formatCurrencyBR(Math.abs(delta))}`,
          tone: 'discount',
        });
      }

      currentY = drawFinancialSummaryBox(
        doc,
        branding,
        summaryLines,
        o.status === 'completed' ? 'Total Quitando Pedido' : 'Valor Líquido do Pedido',
        formatCurrencyBR(o.totalValue),
        currentY,
        onNewPage,
        {
          title: 'Confirmação Comercial',
          text: `Pedido ${o.orderNumber} emitido em ${issueDate} com entrega prevista para ${deliveryDate}.`,
        }
      );

      drawEditorialNotesAndSignature(
        doc,
        branding,
        currentY,
        {
          defaultSignatureLabel: 'Assinatura de Recebimento / Ateliê',
        },
        onNewPage
      );

      finalizeEditorialPdf(doc, branding, o.orderNumber);

      doc.save(`Recibo_Pedido_${o.orderNumber}.pdf`);
      toast.success('PDF Baixado!', `Arquivo Recibo_Pedido_${o.orderNumber}.pdf salvo com sucesso!`);
    } catch (err) {
      console.error(err);
      toast.error('Erro', 'Ocorreu um problema ao gerar o PDF do recibo.');
    }
  };

  const [ordersPage, setOrdersPage] = useState(1);
  const [ordersPerPage, setOrdersPerPage] = useState(6);

  const todayDateStr = getTodayLocalIso();

  const kpiStats = useMemo(() => {
    const valid = activeOrders.filter(o => !o.isCancelled && o.status !== 'cancelled');
    const openCount = valid.filter(o => o.status !== 'completed').length;
    const delayedCount = valid.filter(o => o.status !== 'completed' && isDateOverdue(o.dueDate, todayDateStr)).length;
    const totalRevenue = valid.reduce((sum, o) => sum + (o.totalValue || 0), 0);
    return {
      totalCount: activeOrders.length,
      openCount,
      delayedCount,
      totalRevenue
    };
  }, [activeOrders, todayDateStr]);

  const filteredOrders = useMemo(() => {
    const s = (search || '').toLowerCase().trim();
    return activeOrders.filter(o => {
      const clientStr = (o.clientName || '').toLowerCase();
      const orderNumStr = (o.orderNumber || '').toLowerCase();
      const quoteCodeStr = (o.originQuoteCode || o.originQuoteId || '').toLowerCase();
      const matchesSearch = !s || clientStr.includes(s) || orderNumStr.includes(s) || quoteCodeStr.includes(s);

      const isOrderDelayed = !['completed', 'shipped', 'delivered', 'cancelled'].includes(o.status) && isDateOverdue(o.dueDate, todayDateStr);
      const matchesStatus =
        selectedStatus === 'all' ? true :
        selectedStatus === 'delayed' ? isOrderDelayed :
        o.status === selectedStatus;

      return matchesSearch && matchesStatus;
    });
  }, [activeOrders, search, selectedStatus, todayDateStr]);

  const paginatedOrders = filteredOrders.slice(
    (ordersPage - 1) * ordersPerPage,
    ordersPage * ordersPerPage
  );

  const subtotalValue = calculateOrderTotals({ items }).total;

  const handleOpenAdd = () => {
    if (isExpired) {
      toast.error('Assinatura Expirada', 'A criação de novos pedidos requer regularização da assinatura. Seus dados continuam 100% preservados.');
      return;
    }
    const maxOrders = currentPlan?.limits?.maxOrdersPerMonth ?? 999;
    const currentMonthOrders = activeOrders.filter(o => (o.date || '').startsWith(getCurrentMonthLocalIso())).length;
    if (maxOrders > 0 && maxOrders < 999 && currentMonthOrders >= maxOrders) {
      toast.error('Limite Mensal Atingido', `Seu plano permite até ${maxOrders} pedidos por mês. Faça upgrade para continuar.`);
      return;
    }

    setClientId(activeClients[0]?.id || '');
    setDueDate(addDaysLocal(getTodayLocalIso(), 10));
    setStatus('received');
    setItems([]);
    setSelectedProdId(activeProducts[0]?.id || '');
    setSelectedQty(1);
    setActiveScreen('add');
  };

  const handleOpenEdit = (o: Order) => {
    setSelectedOrder(o);
    setClientId(o.clientId);
    setDueDate(o.dueDate);
    setStatus(o.status);
    setItems(o.items || []);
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
      toast.warning('Item Duplicado', 'O produto já consta listado no pedido.');
      return;
    }

    const safeQty = Math.max(1, Math.floor(selectedQty || 1));
    const safePrice = roundCurrency(Math.max(0, prod.sellingPrice || 0));
    const itemTotal = calculateItemTotal(safeQty, safePrice);

    const newItem: OrderItem = {
      productId: selectedProdId,
      productName: prod.name,
      quantity: safeQty,
      price: safePrice,
      total: itemTotal
    };

    setItems([...items, newItem]);
    toast.success('Item Vinculado', `${prod.name} x ${safeQty}`);
  };

  const handleRemoveItem = (prodId: string) => {
    setItems(items.filter(item => item.productId !== prodId));
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      toast.error('Validação', 'Selecione um cliente.');
      return;
    }
    if (items.length === 0) {
      toast.error('Validação', 'O pedido precisa de pelo menos 1 item.');
      return;
    }
    if (subtotalValue <= 0) {
      toast.error('Validação', 'O valor total do pedido deve ser maior que zero.');
      return;
    }

    const client = clients.find(c => c.id === clientId);
    const result = addOrder({
      clientId,
      clientName: client?.name || 'Cliente',
      items,
      totalValue: subtotalValue,
      date: getTodayLocalIso(),
      dueDate,
      status,
      productionProgress: 0
    });

    if (!result.success) {
      if (result.missingMaterials && result.missingMaterials.length > 0) {
        const missingDetails = result.missingMaterials
          .map(m => `• ${m.name} (Necessário: ${m.required} ${m.unit} | Disponível: ${m.available} ${m.unit})`)
          .join('\n');
        toast.error(
          'Estoque Insuficiente',
          `Não foi possível concluir o pedido. Materiais insuficientes:\n${missingDetails}`
        );
      } else {
        toast.error('Erro ao registrar', result.error || 'Erro desconhecido.');
      }
      return;
    }

    toast.success('Pedido Registrado!', 'Venda confirmada e matérias-primas baixadas automaticamente.');
    setActiveScreen('list');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedOrder) return;
    if (items.length === 0) {
      toast.error('Validação', 'O pedido precisa de pelo menos 1 item.');
      return;
    }
    if (subtotalValue <= 0) {
      toast.error('Validação', 'O valor total do pedido deve ser maior que zero.');
      return;
    }

    const client = clients.find(c => c.id === clientId);
    updateOrder(selectedOrder.id, {
      clientId,
      clientName: client?.name || 'Cliente',
      items,
      totalValue: subtotalValue,
      dueDate,
      status
    });

    toast.success('Pedido Atualizado!', 'Modificações salvas com absoluto sucesso.');
    setActiveScreen('list');
  };

  const handleStatusChange = (id: string, newStatus: OrderStatus) => {
    updateOrder(id, { status: newStatus });
    toast.success('Status Atualizado', `Pedido movido para "${getStatusLabel(newStatus)}".`);
  };

  const handleConfirmDelete = (id: string) => {
    deleteOrder(id);
    toast.warning('Pedido Arquivado', 'O pedido de venda foi movido para os arquivos inativos.');
    setDeleteConfirmId(null);
  };

  const getShareText = (order: Order) => {
    const lines = [
      `*${order.snapshot?.companyName || studioBrandName}*`,
      `*DETALHES DO SEU PEDIDO: ${order.orderNumber}*`,
      `-----------------------------------------`,
      `Cliente: ${order.clientName}`,
      `Data de Emissão: ${formatDateBR(order.date)}`,
      `Prazo Previsto: ${formatDateBR(order.dueDate)}`,
      `Status Operacional: ${getStatusLabel(order.status)}`,
      `-----------------------------------------`,
      `*ITENS:*`
    ];

    order.items.forEach(it => {
      lines.push(`• ${it.productName} (x${it.quantity}) — R$ ${it.price.toFixed(2)}`);
    });

    lines.push(`-----------------------------------------`);
    lines.push(`*VALOR TOTAL: R$ ${order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}*`);
    if (settings.slogan) {
      lines.push(`\n_${settings.slogan}_`);
    }

    return lines.join('\n');
  };

  const handleCopyShare = (order: Order) => {
    if (navigator.clipboard?.writeText) {
      navigator.clipboard.writeText(getShareText(order)).catch(() => {});
    }
    toast.success('Copiado!', 'Detalhamento formatado copiado para a área de transferência.');
  };

  const getWhatsAppShareUrl = (order: Order) => {
    const client = clients.find(c => c.id === order.clientId);
    const phoneDigits = (client?.whatsapp || client?.phone || '').replace(/\D/g, '');
    const text = encodeURIComponent(getShareText(order));
    return `https://api.whatsapp.com/send?phone=${phoneDigits}&text=${text}`;
  };

  return (
    <div className="space-y-6 select-none font-sans">

      {/* 1. LIST SCREEN */}
      {activeScreen === 'list' && (
        <div className="space-y-6">
          {isExpired && (
            <Alert variant="error" title="Modo Somente-Leitura (Assinatura Expirada)">
              Todos os seus pedidos, clientes e histórico continuam 100% preservados. A criação de novos pedidos está pausada até a regularização do plano.
            </Alert>
          )}

          <PageHeader
            title="Pedidos de Venda & Encomendas"
            description="Acompanhamento de pedidos, etapas de produção artesanal, prazos e faturamento"
            actions={
              <Button
                variant="primary"
                onClick={handleOpenAdd}
                disabled={isExpired}
                icon={<Plus size={15} />}
                title={isExpired ? 'Assinatura expirada: regularize para criar novos pedidos' : 'Novo Pedido'}
              >
                Novo Pedido
              </Button>
            }
          />

          <MotionReveal delay={0.04} className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
            <StatCard
              title="Total de Pedidos"
              value={kpiStats.totalCount}
              subtitle="Ordens registradas"
              icon={<ShoppingBag size={18} />}
            />
            <StatCard
              title="Em Andamento"
              value={kpiStats.openCount}
              subtitle="Aguardando entrega"
              variant="gold"
              icon={<Clock size={18} />}
            />
            <StatCard
              title="Atrasados"
              value={kpiStats.delayedCount}
              subtitle="Prazo vencido"
              variant={kpiStats.delayedCount > 0 ? 'rose' : 'default'}
              icon={<AlertTriangle size={18} />}
            />
            <StatCard
              title="Volume Faturado"
              value={`R$ ${kpiStats.totalRevenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`}
              subtitle="Pedidos ativos válidos"
              variant="emerald"
              icon={<Check size={18} />}
            />
          </MotionReveal>

          <FilterBar
            searchQuery={search}
            onSearchChange={(q) => { setSearch(q); setOrdersPage(1); }}
            searchPlaceholder="Buscar por cliente ou código..."
            segmentedOptions={[
              { id: 'all', label: 'Todos' },
              { id: 'delayed', label: 'Atrasados', count: kpiStats.delayedCount },
              { id: 'received', label: 'Recebido' },
              { id: 'production', label: 'Produção' },
              { id: 'finishing', label: 'Acabamento' },
              { id: 'ready', label: 'Pronto' },
              { id: 'completed', label: 'Concluído' },
            ]}
            selectedSegment={selectedStatus}
            onSegmentChange={(id) => { setSelectedStatus(id); setOrdersPage(1); }}
            resultCount={filteredOrders.length}
          />

          <MotionReveal delay={0.08}>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
              {paginatedOrders.map(order => {
                const isDelayed = !['completed', 'cancelled'].includes(order.status) && isDateOverdue(order.dueDate, todayDateStr);

                return (
                  <Card
                    key={order.id}
                    hoverable
                    className="flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-3">
                      <div className="flex justify-between items-start gap-2 flex-wrap">
                        <div className="min-w-0">
                          <h3 className="font-bold text-sm text-[var(--fg)] font-mono flex items-center gap-2 flex-wrap">
                            <span>{order.orderNumber}</span>
                            {(order.originQuoteCode || order.originQuoteId) && (
                              <Badge variant="info" size="xs">
                                Origem: {order.originQuoteCode || `Q-${order.originQuoteId?.substring(6, 10)}`}
                              </Badge>
                            )}
                            {isDelayed && (
                              <Badge variant="danger" size="xs">
                                Atrasado
                              </Badge>
                            )}
                          </h3>
                          <p className="text-[11px] text-[var(--fg-muted)] mt-1">
                            Emissão: {formatDateBR(order.date)}
                          </p>
                        </div>

                        <select
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                          className={compactSelectClass}
                        >
                          <option value="received">Recebido</option>
                          <option value="approved">Aprovado</option>
                          <option value="production">Em Produção</option>
                          <option value="finishing">Em Acabamento</option>
                          <option value="packing">Embalagem</option>
                          <option value="ready">Pronto para Entrega</option>
                          <option value="completed">Concluído</option>
                        </select>
                      </div>

                      <div className="pt-3 border-t border-[var(--border-subtle)]">
                        <p className="text-[10px] text-[var(--fg-subtle)] uppercase tracking-wider font-bold">Cliente</p>
                        <p className="font-bold text-xs sm:text-sm text-[var(--fg)] mt-0.5 truncate">{order.clientName}</p>

                        <div className="flex items-center gap-1.5 text-[11px] text-[var(--fg-muted)] mt-2 font-medium">
                          <Calendar size={12} className="text-[var(--fg-subtle)] shrink-0" />
                          <span>Prazo:</span>
                          <span className={isDelayed ? 'text-rose-600 dark:text-rose-400 font-bold font-mono' : 'text-[var(--fg-secondary)] font-mono'}>
                            {formatDateBR(order.dueDate)}
                          </span>
                        </div>
                      </div>

                      <div>
                        <div className="flex justify-between items-center text-[10px] font-bold text-[var(--fg-muted)] uppercase mb-1.5">
                          <span>Estágio de Produção</span>
                          <span className="text-[var(--fg)] font-mono tabular-nums">{order.productionProgress}% Concluído</span>
                        </div>
                        <div className="w-full bg-[var(--surface-subtle)] h-2 rounded-full overflow-hidden border border-[var(--border-subtle)]">
                          <div
                            className={`h-full transition-all duration-300 ${
                              order.productionProgress === 100
                                ? 'bg-emerald-500'
                                : order.productionProgress > 50
                                  ? 'bg-[var(--primary)]'
                                  : 'bg-[var(--accent)]'
                            }`}
                            style={{ width: `${order.productionProgress}%` }}
                          />
                        </div>
                      </div>

                      <div className="pt-3 border-t border-[var(--border-subtle)]">
                        <p className="text-[10px] text-[var(--fg-subtle)] uppercase tracking-wider font-bold mb-1.5">Produtos</p>
                        <div className="space-y-1">
                          {order.items?.map((item, idx) => (
                            <p key={idx} className="text-xs text-[var(--fg-secondary)] font-medium truncate">
                              • {item.productName}{' '}
                              <span className="text-[var(--fg-muted)] text-[11px] font-mono">(x{item.quantity})</span>
                            </p>
                          ))}
                        </div>
                      </div>
                    </div>

                    <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2.5">
                      <span className="text-sm sm:text-base font-bold text-[var(--fg)] font-mono tabular-nums">
                        R$ {order.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>

                      <div className="flex items-center gap-1.5 flex-wrap">
                        <Button
                          variant="outline"
                          size="xs"
                          onClick={() => { setSelectedOrder(order); setActiveScreen('detail'); }}
                          leftIcon={<Eye size={13} />}
                          className="min-h-[36px]"
                          title="Timeline & Detalhes"
                        >
                          Timeline
                        </Button>

                        <button
                          type="button"
                          onClick={() => { setSelectedOrder(order); setActiveScreen('print'); handleDownloadPdf(order); }}
                          className={iconActionClass}
                          title="Imprimir Recibo"
                          aria-label="Imprimir recibo"
                        >
                          <Printer size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => { setSelectedOrder(order); setActiveScreen('share'); }}
                          className={iconActionClass}
                          title="Compartilhar Pedido"
                          aria-label="Compartilhar pedido"
                        >
                          <Share2 size={14} />
                        </button>

                        <button
                          type="button"
                          onClick={() => handleOpenEdit(order)}
                          className={`${iconActionClass} hover:text-[var(--primary)]`}
                          title="Editar Pedido"
                          aria-label="Editar pedido"
                        >
                          <Edit3 size={14} />
                        </button>

                        {order.status !== 'cancelled' && order.status !== 'completed' && (
                          cancelConfirmId === order.id ? (
                            <div className="flex items-center gap-1 bg-amber-500/10 border border-amber-500/25 rounded-xl p-1" title="Confirmar Cancelamento (Estorno completo)">
                              <button
                                type="button"
                                onClick={() => {
                                  cancelOrder(order.id);
                                  setCancelConfirmId(null);
                                  toast.success('Pedido Cancelado', `Pedido ${order.orderNumber} cancelado com estorno completo.`);
                                }}
                                className="min-h-[28px] px-2.5 py-0.5 bg-amber-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                              >
                                Sim
                              </button>
                              <button
                                type="button"
                                onClick={() => setCancelConfirmId(null)}
                                className="min-h-[28px] px-2.5 py-0.5 bg-[var(--surface-subtle)] text-[var(--fg-secondary)] rounded-lg text-[10px] font-bold cursor-pointer"
                              >
                                Não
                              </button>
                            </div>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setCancelConfirmId(order.id)}
                              className={`${iconActionClass} hover:bg-amber-500/10 hover:text-amber-600 dark:hover:text-amber-400`}
                              title="Cancelar Pedido (Estornar Insumos e Financeiro)"
                              aria-label="Cancelar pedido"
                            >
                              <Ban size={14} />
                            </button>
                          )
                        )}

                        {deleteConfirmId === order.id ? (
                          <div className="flex items-center gap-1 bg-rose-500/10 border border-rose-500/25 rounded-xl p-1">
                            <button
                              type="button"
                              onClick={() => handleConfirmDelete(order.id)}
                              className="min-h-[28px] px-2.5 py-0.5 bg-rose-600 text-white rounded-lg text-[10px] font-bold cursor-pointer"
                            >
                              Sim
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteConfirmId(null)}
                              className="min-h-[28px] px-2.5 py-0.5 bg-[var(--surface-subtle)] text-[var(--fg-secondary)] rounded-lg text-[10px] font-bold cursor-pointer"
                            >
                              Não
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setDeleteConfirmId(order.id)}
                            className={`${iconActionClass} hover:bg-rose-500/10 hover:text-rose-600 dark:hover:text-rose-400`}
                            title="Excluir Pedido"
                            aria-label="Excluir pedido"
                          >
                            <Trash2 size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                  </Card>
                );
              })}

              {filteredOrders.length === 0 && (
                <div className="col-span-1 md:col-span-2">
                  <EmptyState
                    icon={<ShoppingBag size={28} />}
                    title="Nenhum pedido encontrado"
                    description={search || selectedStatus !== 'all' ? 'Tente ajustar os filtros ou termo de busca.' : 'Inicie sua produção registrando um novo pedido artesanal.'}
                    actionLabel={!isExpired && !search ? 'Novo Pedido' : undefined}
                    onAction={!isExpired && !search ? handleOpenAdd : undefined}
                  />
                </div>
              )}
            </div>
          </MotionReveal>

          <Pagination
            currentPage={ordersPage}
            totalPages={Math.ceil(filteredOrders.length / ordersPerPage)}
            totalItems={filteredOrders.length}
            itemsPerPage={ordersPerPage}
            onPageChange={setOrdersPage}
            onItemsPerPageChange={(val) => { setOrdersPerPage(val); setOrdersPage(1); }}
            labelSingular="pedido"
            labelPlural="pedidos"
          />
        </div>
      )}

      {/* 2. ADD SCREEN */}
      {activeScreen === 'add' && (
        <Card padding="lg" className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer transition-all active:scale-95 shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] truncate">Registrar Novo Pedido de Venda</h3>
                <p className="text-xs text-[var(--fg-muted)]">Mapeamento de insumos, faturamento e logística</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar para a Lista
            </Button>
          </div>

          <form onSubmit={handleSaveAdd} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Cliente Comprador *</label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  required
                  className={inputClass}
                >
                  <option value="" disabled>Selecione o cliente...</option>
                  {activeClients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Data Prevista de Entrega *</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Status Inicial</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className={inputClass}
                >
                  <option value="received">Recebido</option>
                  <option value="approved">Aprovado</option>
                  <option value="production">Em Produção</option>
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <h4 className="font-bold text-xs text-[var(--fg)] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <ShoppingBag size={14} className="text-[var(--primary)]" /> Produtos e Peças do Pedido
              </h4>

              <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl flex flex-col sm:flex-row items-stretch sm:items-end gap-3 mb-4">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wider mb-1.5">Selecionar Produto</label>
                  <select
                    value={selectedProdId}
                    onChange={(e) => setSelectedProdId(e.target.value)}
                    className={inputClass}
                  >
                    <option value="" disabled>Escolha um produto...</option>
                    {activeProducts.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (R$ {p.sellingPrice.toFixed(2)})</option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-24">
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wider mb-1.5">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={selectedQty}
                    onChange={(e) => setSelectedQty(Number(e.target.value))}
                    className={`${inputClass} text-center font-mono tabular-nums`}
                  />
                </div>
                <Button type="button" variant="primary" size="md" onClick={handleAddItem}>
                  Vincular Item
                </Button>
              </div>

              <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] bg-[var(--surface)]">
                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col min-[440px]:flex-row justify-between min-[440px]:items-center gap-2 px-4 py-3 text-xs font-semibold">
                    <div className="min-w-0 flex-1">
                      <p className="text-[var(--fg)] truncate">{item.productName}</p>
                      <p className="text-[11px] text-[var(--fg-muted)] mt-0.5 font-mono tabular-nums">
                        Preço Unitário: R$ {item.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="flex items-center justify-between min-[440px]:justify-end gap-4 shrink-0">
                      <p className="text-[var(--fg-secondary)] font-bold font-mono tabular-nums">{item.quantity} un</p>
                      <span className="font-mono tabular-nums text-[var(--fg)] sm:w-24 text-right">
                        R$ {item.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.productId)}
                        className="w-9 h-9 inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl font-bold text-lg cursor-pointer"
                        aria-label="Remover item"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
                {items.length === 0 && (
                  <p className="p-5 text-center text-[var(--fg-muted)] text-xs italic">Nenhum item adicionado ao pedido ainda.</p>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex justify-between items-center font-bold text-xs">
                <span className="text-[var(--fg-muted)] uppercase tracking-wider">Faturamento do Pedido</span>
                <span className="font-mono tabular-nums text-[var(--primary)] text-base">
                  R$ {subtotalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={() => setActiveScreen('list')}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Adicionar Pedido
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* 3. EDIT SCREEN */}
      {activeScreen === 'edit' && selectedOrder && (
        <Card padding="lg" className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer transition-all active:scale-95 shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] truncate">Editar Pedido {selectedOrder.orderNumber}</h3>
                <p className="text-xs text-[var(--fg-muted)] font-mono truncate">ID: {selectedOrder.id}</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar para a Lista
            </Button>
          </div>

          <form onSubmit={handleSaveEdit} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Cliente Comprador *</label>
                <select
                  value={clientId}
                  onChange={(e) => setClientId(e.target.value)}
                  required
                  className={inputClass}
                >
                  {activeClients.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Prazo de Entrega *</label>
                <input
                  type="date"
                  required
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] mb-2">Status do Pedido</label>
                <select
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrderStatus)}
                  className={inputClass}
                >
                  <option value="received">Recebido</option>
                  <option value="approved">Aprovado</option>
                  <option value="production">Em Produção</option>
                  <option value="finishing">Em Acabamento</option>
                  <option value="packing">Embalagem</option>
                  <option value="ready">Pronto para Entrega</option>
                  <option value="completed">Concluído</option>
                </select>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)]">
              <h4 className="font-bold text-xs text-[var(--fg)] uppercase tracking-wider mb-3 flex items-center gap-1.5">
                <ShoppingBag size={14} className="text-[var(--primary)]" /> Produtos e Peças do Pedido
              </h4>

              <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl flex flex-col sm:flex-row items-stretch sm:items-end gap-3 mb-4">
                <div className="flex-1">
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wider mb-1.5">Adicionar Novo Produto</label>
                  <select
                    value={selectedProdId}
                    onChange={(e) => setSelectedProdId(e.target.value)}
                    className={inputClass}
                  >
                    {activeProducts.map(p => (
                      <option key={p.id} value={p.id}>{p.name} (R$ {p.sellingPrice.toFixed(2)})</option>
                    ))}
                  </select>
                </div>
                <div className="w-full sm:w-24">
                  <label className="block text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wider mb-1.5">Quantidade</label>
                  <input
                    type="number"
                    min="1"
                    value={selectedQty}
                    onChange={(e) => setSelectedQty(Number(e.target.value))}
                    className={`${inputClass} text-center font-mono tabular-nums`}
                  />
                </div>
                <Button type="button" variant="primary" size="md" onClick={handleAddItem}>
                  Adicionar
                </Button>
              </div>

              <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] bg-[var(--surface)]">
                {items.map((item, idx) => (
                  <div key={idx} className="flex flex-col min-[440px]:flex-row justify-between min-[440px]:items-center gap-2 px-4 py-3 text-xs font-semibold">
                    <div className="min-w-0 flex-1">
                      <p className="text-[var(--fg)] truncate">{item.productName}</p>
                      <p className="text-[11px] text-[var(--fg-muted)] mt-0.5 font-mono tabular-nums">
                        Preço Unitário: R$ {item.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </p>
                    </div>
                    <div className="flex items-center justify-between min-[440px]:justify-end gap-4 shrink-0">
                      <p className="text-[var(--fg-secondary)] font-bold font-mono tabular-nums">{item.quantity} un</p>
                      <span className="font-mono tabular-nums text-[var(--fg)] sm:w-24 text-right">
                        R$ {item.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveItem(item.productId)}
                        className="w-9 h-9 inline-flex items-center justify-center text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 rounded-xl font-bold text-lg cursor-pointer"
                        aria-label="Remover item"
                      >
                        ×
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              <div className="mt-4 pt-3 border-t border-[var(--border-subtle)] flex justify-between items-center font-bold text-xs">
                <span className="text-[var(--fg-muted)] uppercase tracking-wider">Faturamento do Pedido</span>
                <span className="font-mono tabular-nums text-[var(--primary)] text-base">
                  R$ {subtotalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                </span>
              </div>
            </div>

            <div className="pt-4 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <Button type="button" variant="outline" onClick={() => setActiveScreen('list')}>
                Cancelar
              </Button>
              <Button type="submit" variant="primary">
                Salvar Alterações
              </Button>
            </div>
          </form>
        </Card>
      )}

      {/* 4. DETAIL/TIMELINE SCREEN */}
      {activeScreen === 'detail' && selectedOrder && (
        <Card padding="lg" className="max-w-3xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] flex-wrap">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer transition-all active:scale-95 shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] truncate">Histórico & Rastreabilidade de Pedido</h3>
                <p className="text-xs text-[var(--fg-muted)]">Fluxo cronológico operacional detalhado</p>
              </div>
            </div>
            <Button variant="outline" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar ao Fluxo
            </Button>
          </div>

          <div className="p-4 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] grid grid-cols-2 md:grid-cols-4 gap-4 text-xs font-medium">
            <div>
              <p className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Código</p>
              <p className="font-extrabold text-[var(--fg)] mt-1 font-mono">{selectedOrder.orderNumber}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Faturamento Total</p>
              <p className="font-extrabold text-[var(--primary)] mt-1 font-mono tabular-nums">
                R$ {selectedOrder.totalValue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
              </p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Cliente</p>
              <p className="font-bold text-[var(--fg)] mt-1 truncate">{selectedOrder.clientName}</p>
            </div>
            <div>
              <p className="text-[10px] uppercase font-bold text-[var(--fg-subtle)]">Entrega Prevista</p>
              <p className="font-bold text-[var(--fg-secondary)] mt-1 font-mono">{formatDateBR(selectedOrder.dueDate)}</p>
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="font-bold text-xs uppercase tracking-wider text-[var(--fg-secondary)]">Artigos Adquiridos</h4>
            <div className="bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)] divide-y divide-[var(--border-subtle)] p-1">
              {selectedOrder.items?.map((item, idx) => (
                <div key={idx} className="flex justify-between items-center p-3 text-xs font-semibold">
                  <div>
                    <p className="text-[var(--fg)]">{item.productName}</p>
                    <p className="text-[11px] text-[var(--fg-muted)] font-medium font-mono tabular-nums">
                      Preço Unitário: R$ {item.price.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[var(--fg-secondary)] font-bold font-mono tabular-nums">{item.quantity} un</p>
                    <p className="text-xs font-bold font-mono tabular-nums text-[var(--fg)]">
                      R$ {item.total.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-4">
            <h4 className="font-bold text-xs text-[var(--fg)] uppercase tracking-wider flex items-center gap-1.5 border-b border-[var(--border-subtle)] pb-2">
              <Clock size={14} className="text-[var(--primary)]" /> Histórico de Movimentações
            </h4>

            <div className="relative pl-6 border-l-2 border-[var(--border)] space-y-6 ml-3">
              {selectedOrder.timeline?.map((evt, idx) => (
                <div key={evt.id || idx} className="relative">
                  <span className="absolute -left-[33px] top-1 w-4 h-4 rounded-full bg-[var(--primary)] border-2 border-[var(--surface)] shadow-sm flex items-center justify-center" />

                  <div className="text-xs">
                    <span className="font-bold font-mono text-[10px] text-[var(--fg-muted)] bg-[var(--surface-subtle)] px-2 py-0.5 rounded border border-[var(--border)]">
                      {new Date(evt.date).toLocaleString('pt-BR')}
                    </span>
                    <p className="text-[var(--fg)] mt-2 font-bold">{evt.description}</p>
                    <p className="text-[11px] text-[var(--fg-muted)] mt-1">Operador / Responsável: {evt.user || 'Administrador ERP'}</p>
                  </div>
                </div>
              ))}
              {(!selectedOrder.timeline || selectedOrder.timeline.length === 0) && (
                <p className="text-xs text-[var(--fg-muted)] italic py-4 text-center">Nenhum log operacional registrado nesta timeline.</p>
              )}
            </div>
          </div>

          <div className="pt-4 border-t border-[var(--border-subtle)] flex justify-end">
            <Button variant="primary" onClick={() => setActiveScreen('list')}>
              Concluir Consulta
            </Button>
          </div>
        </Card>
      )}

      {/* 5. PRINT RECEIPT SCREEN */}
      {activeScreen === 'print' && selectedOrder && (
        <Card padding="lg" className="max-w-3xl mx-auto space-y-6 print:border-0 print:shadow-none print:p-0 print:max-w-none">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)] print:hidden">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] truncate">Visualização de Recibo do Pedido</h3>
                <p className="text-xs text-[var(--fg-muted)]">Layout preparado e otimizado para impressão</p>
              </div>
            </div>
            <div className="flex items-center gap-2 w-full sm:w-auto">
              <Button
                variant="primary"
                size="sm"
                leftIcon={<Printer size={14} />}
                onClick={() => handleDownloadPdf(selectedOrder)}
                className="flex-1 sm:flex-none"
              >
                Gerar PDF / Baixar
              </Button>
              <Button variant="outline" size="sm" onClick={() => setActiveScreen('list')}>
                Voltar
              </Button>
            </div>
          </div>

          {/* Paper Document Preview */}
          {(() => {
            const previewBranding = resolvePdfBranding(settings, selectedOrder.snapshot);
            const hasImageLogo = previewBranding.logoUrl && previewBranding.logoUrl !== '📿';
            const printClient = clients.find(c => c.id === selectedOrder.clientId);
            return (
              <div id="invoice-sheet" className="p-5 sm:p-8 border border-[var(--border)] rounded-2xl bg-white text-slate-900 space-y-6 max-w-2xl mx-auto print:border-0 print:p-0 font-sans shadow-xs overflow-hidden">
                <div className="space-y-0.5">
                  <div className="h-1.5 w-full rounded-full" style={{ backgroundColor: previewBranding.theme.hex }} />
                  <div className="h-0.5 w-full opacity-75" style={{ backgroundColor: previewBranding.theme.secondaryHex }} />
                </div>

                <div className="flex flex-col sm:flex-row justify-between items-start gap-4 border-b border-slate-200 pb-5">
                  <div className="flex items-start gap-3.5 min-w-0">
                    {hasImageLogo ? (
                      <img
                        src={previewBranding.logoUrl}
                        alt={previewBranding.companyName}
                        className="h-14 w-auto max-w-[110px] object-contain rounded-lg shrink-0"
                        referrerPolicy="no-referrer"
                        onError={(e) => {
                          (e.target as HTMLElement).style.display = 'none';
                        }}
                      />
                    ) : (
                      <div
                        className="w-12 h-12 rounded-xl flex items-center justify-center text-white font-black text-base shrink-0"
                        style={{ backgroundColor: previewBranding.theme.hex }}
                      >
                        {getBrandInitials(previewBranding.companyName)}
                      </div>
                    )}

                    <div className="space-y-1 min-w-0">
                      <h4 className="text-lg sm:text-xl font-extrabold text-slate-900 tracking-tight leading-tight">
                        {previewBranding.companyName}
                      </h4>
                      <p
                        className="text-[11px] font-bold uppercase tracking-wider"
                        style={{ color: previewBranding.theme.hex }}
                      >
                        {previewBranding.docHeader || previewBranding.tagline}
                      </p>
                      <div className="text-[11px] text-slate-500 space-y-0.5 pt-0.5">
                        {previewBranding.cnpj && <p className="font-mono">CNPJ: {previewBranding.cnpj}</p>}
                        {previewBranding.address && <p>{previewBranding.address}</p>}
                        <p>
                          {[previewBranding.phone, previewBranding.email, previewBranding.website]
                            .filter(Boolean)
                            .join(' • ')}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div
                    className="sm:text-right shrink-0 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3 border-l-4"
                    style={{ borderLeftColor: previewBranding.theme.hex }}
                  >
                    <span
                      className="block text-[10px] font-extrabold uppercase tracking-wider"
                      style={{ color: previewBranding.theme.hex }}
                    >
                      Recibo de Pedido
                    </span>
                    <span className="block text-base font-mono font-black text-slate-900 mt-0.5">
                      {selectedOrder.orderNumber}
                    </span>
                    <p className="text-[10px] text-slate-500 mt-1 font-mono">
                      Emissão: {formatDateBR(selectedOrder.date)}
                    </p>
                    <p className="text-[10px] text-slate-500 font-mono">
                      Entrega: {formatDateBR(selectedOrder.dueDate)}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs">
                  <div>
                    <p className="text-[9px] uppercase font-bold tracking-wider" style={{ color: previewBranding.theme.hex }}>
                      Cliente / Sacado
                    </p>
                    <p className="font-extrabold text-slate-900 text-sm mt-1">{selectedOrder.clientName}</p>
                    {(printClient?.whatsapp || printClient?.phone) && (
                      <p className="text-slate-600 mt-0.5">Contato: {printClient.whatsapp || printClient.phone}</p>
                    )}
                    {printClient?.email && <p className="text-slate-600">{printClient.email}</p>}
                  </div>
                  <div className="sm:text-right">
                    <p className="text-[9px] uppercase font-bold tracking-wider" style={{ color: previewBranding.theme.hex }}>
                      Situação Operacional
                    </p>
                    <span className="inline-block mt-1 text-[10px] font-black text-slate-800 bg-white px-2.5 py-0.5 rounded border border-slate-200">
                      {getStatusLabel(selectedOrder.status).toUpperCase()}
                    </span>
                    <p className="text-slate-500 mt-1 font-mono">
                      Progresso: {selectedOrder.productionProgress ?? 0}%
                      {selectedOrder.originQuoteCode ? ` • Ref: ${selectedOrder.originQuoteCode}` : ''}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 overflow-x-auto">
                  <p className="text-[9px] uppercase font-bold text-slate-400 tracking-wider">Itens Faturados</p>
                  <table className="w-full min-w-[440px] text-xs text-left border-collapse">
                    <thead>
                      <tr className="text-white font-bold" style={{ backgroundColor: previewBranding.theme.secondaryHex }}>
                        <th className="py-2.5 px-3 rounded-tl-lg">Artigo / Produto</th>
                        <th className="py-2.5 px-3 text-center">Qtd</th>
                        <th className="py-2.5 px-3 text-right">Unitário</th>
                        <th className="py-2.5 px-3 text-right rounded-tr-lg">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-semibold text-slate-800">
                      {selectedOrder.items?.map((item, i) => (
                        <tr key={i} className={i % 2 === 1 ? 'bg-slate-50/70' : ''}>
                          <td className="py-3 px-3">{item.productName}</td>
                          <td className="py-3 px-3 text-center font-mono tabular-nums">{item.quantity} un</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums">{formatCurrencyBR(item.price)}</td>
                          <td className="py-3 px-3 text-right font-mono tabular-nums font-bold">{formatCurrencyBR(item.total)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="border-t border-slate-200 pt-4 flex justify-end">
                  <div
                    className="w-full sm:w-72 rounded-xl border border-slate-200 overflow-hidden"
                  >
                    <div
                      className="px-4 py-3 flex justify-between items-center border-t-2"
                      style={{
                        borderTopColor: previewBranding.theme.hex,
                        backgroundColor: `rgb(${previewBranding.theme.lightRgb.join(',')})`,
                      }}
                    >
                      <span className="text-xs uppercase font-extrabold text-slate-700 tracking-wider">Total do Pedido</span>
                      <span className="text-lg font-black text-slate-950 font-mono tabular-nums">
                        {formatCurrencyBR(selectedOrder.totalValue)}
                      </span>
                    </div>
                  </div>
                </div>

                {previewBranding.docNotes && (
                  <div className="bg-slate-50 border border-slate-200 p-4 rounded-xl text-xs space-y-1">
                    <p className="text-[9px] uppercase font-bold tracking-wider" style={{ color: previewBranding.theme.hex }}>
                      Observações do Documento
                    </p>
                    <p className="text-slate-600 leading-relaxed whitespace-pre-line">{previewBranding.docNotes}</p>
                  </div>
                )}

                <div className="pt-6 border-t border-slate-100 text-center space-y-4">
                  {(previewBranding.docFinalMessage || previewBranding.phrases) && (
                    <p className="text-[11px] text-slate-500 font-medium italic">
                      &ldquo;{previewBranding.docFinalMessage || previewBranding.phrases}&rdquo;
                    </p>
                  )}

                  <div className="w-52 h-[1px] bg-slate-300 mx-auto mt-6" />
                  <p className="text-[9px] uppercase tracking-widest text-slate-500 font-extrabold">
                    {previewBranding.docSignature || 'Assinatura de Recebimento / Ateliê'}
                  </p>

                  {previewBranding.docFooter && (
                    <p className="text-[10px] text-slate-400 pt-2 border-t border-slate-100 font-mono">{previewBranding.docFooter}</p>
                  )}
                </div>
              </div>
            );
          })()}
        </Card>
      )}

      {/* 6. SHARE HUB SCREEN */}
      {activeScreen === 'share' && selectedOrder && (
        <Card padding="lg" className="max-w-xl mx-auto space-y-6">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-[var(--border-subtle)]">
            <div className="flex items-center gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setActiveScreen('list')}
                className="w-10 h-10 flex items-center justify-center border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-secondary)] rounded-xl cursor-pointer shrink-0"
                aria-label="Voltar"
              >
                <ArrowLeft size={16} />
              </button>
              <div className="min-w-0">
                <h3 className="text-base sm:text-lg font-bold text-[var(--fg)] truncate">Compartilhar Pedido</h3>
                <p className="text-xs text-[var(--fg-muted)]">Enviar detalhamento rápido para o cliente</p>
              </div>
            </div>
            <Button variant="ghost" size="sm" onClick={() => setActiveScreen('list')} className="hidden sm:inline-flex">
              Voltar
            </Button>
          </div>

          <div className="space-y-5">
            <div className="p-4 bg-[var(--surface-subtle)] border border-[var(--border)] rounded-2xl">
              <span className="text-[10px] font-bold text-[var(--fg-muted)] uppercase tracking-wide block mb-3">Pré-visualização da mensagem</span>
              <pre className="text-xs text-[var(--fg)] font-sans whitespace-pre-wrap leading-relaxed bg-[var(--surface)] p-4 border border-[var(--border)] rounded-xl max-h-[40vh] overflow-y-auto">
                {getShareText(selectedOrder)}
              </pre>
            </div>

            <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
              <Button
                variant="outline"
                size="lg"
                onClick={() => handleCopyShare(selectedOrder)}
                leftIcon={<Copy size={15} />}
                fullWidth
              >
                Copiar Mensagem
              </Button>

              <a
                href={getWhatsAppShareUrl(selectedOrder)}
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[46px] px-5 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-sm rounded-xl flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-xs"
              >
                <MessageSquare size={15} /> WhatsApp Cliente
              </a>
            </div>
          </div>
        </Card>
      )}

    </div>
  );
};
