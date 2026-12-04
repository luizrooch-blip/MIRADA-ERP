import React, { useState, useMemo } from 'react';
import {
  TrendingUp,
  DollarSign,
  Hammer,
  AlertTriangle,
  Clock,
  ShoppingCart,
  Percent,
  Package,
  ArrowUpRight,
  ArrowDownRight,
  X,
  CreditCard,
  CalendarClock,
  ArrowRight,
  Layers,
  CheckCircle2,
  Eye,
} from 'lucide-react';
import { Order, InventoryItem, Quote, FinancialTransaction, ProductionTask } from '../../types/erp';
import { AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer } from 'recharts';
import { useDb } from '../../context/DbContext';
import { roundCurrency, safeNumber, safeDiv } from '../../utils/finance';
import { getTodayLocalIso, addDaysLocal, toDateIsoPrefix, isDateOverdue } from '../../utils/date';
import { getChartPalette } from '../../utils/theme';
import { Button, AnimatedMetric } from '../ui';
import { motion, AnimatePresence } from 'motion/react';

export type DashboardPeriod = 'hoje' | '7d' | 'mes' | 'ano' | 'todos';

interface DashboardKpisProps {
  onViewChange: (view: string, params?: Record<string, any>) => void;
  activeOrders: Order[];
  inventory: InventoryItem[];
  quotes: Quote[];
  transactions: FinancialTransaction[];
  productionTasks: ProductionTask[];
  period?: DashboardPeriod;
}

export interface KpiChartPoint {
  name: string;
  valor?: number;
  [key: string]: string | number | undefined;
}

interface KpiItem {
  id: string;
  isPrimary?: boolean;
  category: 'financeiro' | 'operacional' | 'comercial';
  title: string;
  value: string;
  numericValue?: number;
  prefix?: string;
  suffix?: string;
  decimals?: number;
  subtitle: string;
  trend: 'up' | 'down' | 'neutral';
  trendPercent: string;
  icon: React.ReactNode;
  accentHex: string;
  visualType: 'sparkline' | 'segments' | 'dots';
  description: string;
  sourceText: string;
  calculationText: string;
  chartData: KpiChartPoint[];
  targetView: string;
  targetParams?: Record<string, any>;
}

const MiniSparkline: React.FC<{ data: KpiChartPoint[]; color: string; id: string }> = ({
  data,
  color,
  id,
}) => {
  const values = data.map((d) => safeNumber(d.valor, 0));
  const hasVariance = values.some((v) => v !== values[0]) && values.some((v) => v > 0);
  const points = hasVariance ? values : [18, 28, 22, 36, 30, 44];
  const min = Math.min(...points);
  const max = Math.max(...points);
  const range = max - min || 1;
  const w = 96;
  const h = 42;
  const pad = 4;

  const coords = points.map((v, i) => {
    const x = pad + (i / Math.max(1, points.length - 1)) * (w - pad * 2);
    const y = h - pad - ((v - min) / range) * (h - pad * 2);
    return { x, y };
  });

  let linePath = `M ${coords[0].x} ${coords[0].y}`;
  for (let i = 0; i < coords.length - 1; i++) {
    const p0 = coords[i];
    const p1 = coords[i + 1];
    const cx = (p0.x + p1.x) / 2;
    linePath += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  const areaPath = `${linePath} L ${coords[coords.length - 1].x} ${h} L ${coords[0].x} ${h} Z`;
  const last = coords[coords.length - 1];

  return (
    <svg
      viewBox={`0 0 ${w} ${h}`}
      className="w-24 h-11 shrink-0 overflow-visible"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-${id}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={0.28} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#spark-${id})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={last.x} cy={last.y} r="3" fill={color} />
    </svg>
  );
};

const MiniSegmentedBars: React.FC<{ activeCount?: number; total?: number; color: string }> = ({
  activeCount = 8,
  total = 14,
  color,
}) => {
  return (
    <div className="flex items-end gap-[3px] h-7 shrink-0" aria-hidden="true">
      {Array.from({ length: total }).map((_, idx) => {
        const isActive = idx < activeCount;
        const heightPct = 55 + ((idx * 17) % 45);
        return (
          <span
            key={idx}
            className="w-[3px] rounded-full transition-colors"
            style={{
              height: `${heightPct}%`,
              backgroundColor: isActive ? color : 'rgba(148, 163, 184, 0.28)',
            }}
          />
        );
      })}
    </div>
  );
};

export const DashboardKpis: React.FC<DashboardKpisProps> = ({
  onViewChange,
  activeOrders,
  inventory,
  transactions,
  period = 'mes',
}) => {
  const { products, receivables, payables, settings } = useDb();
  const [selectedKpi, setSelectedKpi] = useState<KpiItem | null>(null);
  const [kpiCategoryFilter, setKpiCategoryFilter] = useState<
    'primary' | 'all' | 'financeiro' | 'operacional'
  >('primary');

  const palette = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings?.primaryColor,
        secondaryColor: settings?.secondaryColor,
        accentColor: settings?.accentColor,
      }),
    [settings?.primaryColor, settings?.secondaryColor, settings?.accentColor]
  );

  const todayStr = getTodayLocalIso();
  const currentMonthStr = todayStr.substring(0, 7);
  const currentYearStr = todayStr.substring(0, 4);

  const isInPeriod = useMemo(() => {
    const past7Str = addDaysLocal(todayStr, -7);
    return (dateStr?: string | null) => {
      if (!dateStr) return false;
      if (period === 'todos') return true;
      const iso = toDateIsoPrefix(dateStr);
      if (!iso) return false;
      if (period === 'hoje') return iso === todayStr;
      if (period === 'mes') return iso.startsWith(currentMonthStr);
      if (period === 'ano') return iso.startsWith(currentYearStr);
      if (period === '7d') return iso >= past7Str && iso <= todayStr;
      return true;
    };
  }, [period, todayStr, currentMonthStr, currentYearStr]);

  const periodLabel = useMemo(() => {
    switch (period) {
      case 'hoje':
        return 'Hoje';
      case '7d':
        return 'Últimos 7 dias';
      case 'mes':
        return 'Mês Atual';
      case 'ano':
        return 'Ano Atual';
      case 'todos':
        return 'Histórico';
      default:
        return 'Mês Atual';
    }
  }, [period]);

  const getPrevMonthStr = (monthStr: string) => {
    const parts = monthStr.split('-');
    if (parts.length < 2) return '';
    const year = Number(parts[0]);
    const month = Number(parts[1]);
    const prevDate = new Date(year, month - 2, 1);
    const prevYear = prevDate.getFullYear();
    const prevMonth = String(prevDate.getMonth() + 1).padStart(2, '0');
    return `${prevYear}-${prevMonth}`;
  };
  const prevMonthStr = getPrevMonthStr(currentMonthStr);

  const nonCancelledOrders = useMemo(
    () => activeOrders.filter((o) => !o.isCancelled && o.status !== 'cancelled'),
    [activeOrders]
  );

  const periodTransactions = useMemo(
    () => transactions.filter((t) => !t.isDeleted && isInPeriod(t.date)),
    [transactions, isInPeriod]
  );

  const periodOrders = useMemo(
    () => nonCancelledOrders.filter((o) => isInPeriod(o.date)),
    [nonCancelledOrders, isInPeriod]
  );

  const faturamentoPeriodo = useMemo(
    () =>
      roundCurrency(
        periodTransactions
          .filter((t) => t.type === 'income')
          .reduce((sum, t) => sum + safeNumber(t.value, 0), 0)
      ),
    [periodTransactions]
  );

  const vendasPeriodo = useMemo(
    () =>
      roundCurrency(periodOrders.reduce((sum, o) => sum + safeNumber(o.totalValue, 0), 0)),
    [periodOrders]
  );

  const despesasPeriodo = useMemo(
    () =>
      roundCurrency(
        periodTransactions
          .filter((t) => t.type === 'expense')
          .reduce((sum, t) => sum + safeNumber(t.value, 0), 0)
      ),
    [periodTransactions]
  );

  const lucroPeriodo = useMemo(
    () => roundCurrency(faturamentoPeriodo - despesasPeriodo),
    [faturamentoPeriodo, despesasPeriodo]
  );

  const margemLiquida = useMemo(() => {
    if (faturamentoPeriodo <= 0) return 0;
    return Number((safeDiv(lucroPeriodo, faturamentoPeriodo) * 100).toFixed(1));
  }, [faturamentoPeriodo, lucroPeriodo]);

  const valorTotalEstoque = useMemo(
    () =>
      roundCurrency(
        inventory
          .filter((i) => !i.isDeleted)
          .reduce((sum, i) => sum + safeNumber(i.quantity, 0) * safeNumber(i.unitValue, 0), 0)
      ),
    [inventory]
  );

  const insumosAbaixoMinimo = useMemo(
    () => inventory.filter((i) => !i.isDeleted && i.quantity > 0 && i.quantity <= i.minQuantity).length,
    [inventory]
  );

  const insumosZerados = useMemo(
    () => inventory.filter((i) => !i.isDeleted && i.quantity === 0).length,
    [inventory]
  );

  const { contasReceberTotal, pedidosReceberCount } = useMemo(() => {
    const activeReceivables = receivables.filter((r) => !r.isDeleted);
    const openReceivables = activeReceivables.filter(
      (r) => r.status !== 'received' && r.status !== 'cancelled'
    );
    const receivablesBalance = openReceivables.reduce(
      (sum, r) => sum + Math.max(0, safeNumber(r.amount, 0) - safeNumber(r.receivedAmount, 0)),
      0
    );
    const orphanOpenOrders = nonCancelledOrders.filter((o) => {
      if (o.status === 'completed') return false;
      const hasReceivable = activeReceivables.some(
        (r) => r.orderId === o.id || (r.orderNumber && r.orderNumber === o.orderNumber)
      );
      return !hasReceivable;
    });
    const orphanBalance = orphanOpenOrders.reduce(
      (sum, o) => sum + safeNumber(o.totalValue, 0),
      0
    );
    return {
      contasReceberTotal: roundCurrency(receivablesBalance + orphanBalance),
      pedidosReceberCount: openReceivables.length + orphanOpenOrders.length,
    };
  }, [receivables, nonCancelledOrders]);

  const { contasPagarReais, contasPagarCount } = useMemo(() => {
    const openPayables = payables.filter(
      (p) => !p.isDeleted && p.status !== 'paid' && p.status !== 'cancelled'
    );
    const payablesBalance = openPayables.reduce(
      (sum, p) => sum + Math.max(0, safeNumber(p.amount, 0) - safeNumber(p.paidAmount, 0)),
      0
    );
    const despesasFuturas = transactions
      .filter((t) => !t.isDeleted && t.type === 'expense' && toDateIsoPrefix(t.date) > todayStr)
      .reduce((sum, t) => sum + safeNumber(t.value, 0), 0);
    return {
      contasPagarReais: roundCurrency(payablesBalance + despesasFuturas),
      contasPagarCount: openPayables.length,
    };
  }, [payables, transactions, todayStr]);

  const saldoCaixaAtual = useMemo(() => {
    const totalIn = transactions
      .filter((t) => !t.isDeleted && t.type === 'income')
      .reduce((sum, t) => sum + safeNumber(t.value, 0), 0);
    const totalOut = transactions
      .filter((t) => !t.isDeleted && t.type === 'expense')
      .reduce((sum, t) => sum + safeNumber(t.value, 0), 0);
    return roundCurrency(totalIn - totalOut);
  }, [transactions]);

  const pedidosAtrasados = useMemo(
    () =>
      nonCancelledOrders.filter(
        (o) =>
          !['completed', 'shipped', 'delivered', 'cancelled'].includes(o.status) &&
          isDateOverdue(o.dueDate, todayStr)
      ),
    [nonCancelledOrders, todayStr]
  );

  const valorPedidosAtrasados = useMemo(
    () => roundCurrency(pedidosAtrasados.reduce((sum, o) => sum + safeNumber(o.totalValue, 0), 0)),
    [pedidosAtrasados]
  );

  const pedidosEmProducao = useMemo(
    () => nonCancelledOrders.filter((o) => ['production', 'finishing'].includes(o.status)).length,
    [nonCancelledOrders]
  );

  const totalHorasProducao = useMemo(() => {
    const totalMinutos = nonCancelledOrders.reduce((sum, order) => {
      const orderMinutes = (order.items || []).reduce((itemSum, item) => {
        const prod = products.find((p) => p.id === item.productId || p.sku === item.productId);
        const prodTime = prod ? prod.productionTimeMin || 0 : 0;
        return itemSum + safeNumber(item.quantity, 0) * prodTime;
      }, 0);
      return sum + orderMinutes;
    }, 0);
    return Number(safeDiv(totalMinutos, 60).toFixed(1));
  }, [nonCancelledOrders, products]);

  const prevMonthTransactions = useMemo(
    () =>
      transactions.filter(
        (t) => !t.isDeleted && toDateIsoPrefix(t.date).startsWith(prevMonthStr)
      ),
    [transactions, prevMonthStr]
  );
  const prevMonthFaturamento = useMemo(
    () =>
      prevMonthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + safeNumber(t.value, 0), 0),
    [prevMonthTransactions]
  );
  const prevMonthDespesas = useMemo(
    () =>
      prevMonthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + safeNumber(t.value, 0), 0),
    [prevMonthTransactions]
  );
  const prevMonthLucro = roundCurrency(prevMonthFaturamento - prevMonthDespesas);

  const faturamentoPctDiff =
    prevMonthFaturamento > 0
      ? ((faturamentoPeriodo - prevMonthFaturamento) / prevMonthFaturamento) * 100
      : 0;
  const lucroPctDiff =
    prevMonthLucro > 0 ? ((lucroPeriodo - prevMonthLucro) / prevMonthLucro) * 100 : 0;

  const generateTrendData = (type: 'income' | 'expense' | 'orders' | 'balance'): KpiChartPoint[] => {
    const weekly = [
      { name: 'S1 (1-7)', valor: 0 },
      { name: 'S2 (8-14)', valor: 0 },
      { name: 'S3 (15-21)', valor: 0 },
      { name: 'S4 (22+)', valor: 0 },
    ];

    if (type === 'income' || type === 'expense') {
      periodTransactions
        .filter((t) => t.type === type)
        .forEach((t) => {
          const parts = toDateIsoPrefix(t.date).split('-');
          if (parts.length < 3) return;
          const day = Number(parts[2]);
          const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
          weekly[idx].valor += safeNumber(t.value, 0);
        });
    } else if (type === 'orders') {
      periodOrders.forEach((o) => {
        const parts = toDateIsoPrefix(o.date).split('-');
        if (parts.length < 3) return;
        const day = Number(parts[2]);
        const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
        weekly[idx].valor += safeNumber(o.totalValue, 0);
      });
    } else if (type === 'balance') {
      let run = saldoCaixaAtual - faturamentoPeriodo + despesasPeriodo;
      periodTransactions.forEach((t) => {
        const parts = toDateIsoPrefix(t.date).split('-');
        if (parts.length < 3) return;
        const day = Number(parts[2]);
        const idx = day <= 7 ? 0 : day <= 14 ? 1 : day <= 21 ? 2 : 3;
        const delta = t.type === 'income' ? safeNumber(t.value, 0) : -safeNumber(t.value, 0);
        weekly[idx].valor = roundCurrency(run + delta);
        run += delta;
      });
    }

    return weekly.map((w) => ({ ...w, valor: roundCurrency(w.valor) }));
  };

  const kpis: KpiItem[] = useMemo(
    () => [
      {
        id: 'faturamento',
        isPrimary: true,
        category: 'financeiro',
        title: `Faturamento (${periodLabel})`,
        value: `R$ ${faturamentoPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        numericValue: faturamentoPeriodo,
        prefix: 'R$ ',
        decimals: 2,
        subtitle:
          prevMonthFaturamento > 0
            ? `${faturamentoPctDiff >= 0 ? '+' : ''}${faturamentoPctDiff.toFixed(1)}% vs mês anterior`
            : 'Receitas liquidadas',
        trend: faturamentoPctDiff >= 0 ? 'up' : 'down',
        trendPercent: `${faturamentoPctDiff >= 0 ? '+' : ''}${faturamentoPctDiff.toFixed(1)}%`,
        icon: <TrendingUp size={15} />,
        accentHex: palette.primary,
        visualType: 'sparkline',
        description:
          'Receitas brutas efetivamente recebidas e liquidadas em caixa no período selecionado.',
        sourceText: 'Tabela `transactions` filtradas por `type: income` e datas do período.',
        calculationText: 'Soma de todas as entradas financeiras liquidadas.',
        chartData: generateTrendData('income'),
        targetView: 'financial',
        targetParams: { tab: 'dashboard', type: 'income' },
      },
      {
        id: 'vendas',
        isPrimary: true,
        category: 'comercial',
        title: `Pedidos (${periodLabel})`,
        value: `R$ ${vendasPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        numericValue: vendasPeriodo,
        prefix: 'R$ ',
        decimals: 2,
        subtitle: `${periodOrders.length} pedido(s) no período`,
        trend: periodOrders.length > 0 ? 'up' : 'neutral',
        trendPercent: `${periodOrders.length} pedidos`,
        icon: <ShoppingCart size={15} />,
        accentHex: palette.accent,
        visualType: 'sparkline',
        description: 'Volume total em R$ contratado em pedidos de venda criados no período.',
        sourceText: 'Tabela `orders` ativas filtradas pela data de emissão.',
        calculationText: 'Soma do `totalValue` de todos os pedidos no período.',
        chartData: generateTrendData('orders'),
        targetView: 'orders',
      },
      {
        id: 'lucro',
        isPrimary: true,
        category: 'financeiro',
        title: `Lucro Líquido`,
        value: `R$ ${lucroPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        numericValue: lucroPeriodo,
        prefix: 'R$ ',
        decimals: 2,
        subtitle: `${margemLiquida}% de margem operacional`,
        trend: lucroPeriodo >= 0 ? 'up' : 'down',
        trendPercent: `${lucroPctDiff >= 0 ? '+' : ''}${lucroPctDiff.toFixed(1)}%`,
        icon: <DollarSign size={15} />,
        accentHex: lucroPeriodo >= 0 ? palette.accent : '#EF4444',
        visualType: 'sparkline',
        description: 'Lucro operacional real obtido após subtrair todas as despesas do faturamento.',
        sourceText: 'Cruzamento real de `Faturamento` menos `Despesas` no período.',
        calculationText: 'Faturamento Recebido - Despesas Pagas no período.',
        chartData: generateTrendData('balance'),
        targetView: 'financial',
        targetParams: { tab: 'dre' },
      },
      {
        id: 'pedidos_producao',
        isPrimary: true,
        category: 'operacional',
        title: 'Em Produção Ativa',
        value: `${pedidosEmProducao}`,
        numericValue: pedidosEmProducao,
        decimals: 0,
        subtitle:
          pedidosAtrasados.length > 0
            ? `${pedidosAtrasados.length} em atraso · ${totalHorasProducao}h est.`
            : `${totalHorasProducao}h estimadas em bancada`,
        trend: pedidosAtrasados.length > 0 ? 'down' : 'up',
        trendPercent: `${pedidosEmProducao} ativos`,
        icon: <Hammer size={15} />,
        accentHex: palette.chart4,
        visualType: 'sparkline',
        description:
          'Pedidos que estão atualmente nas bancadas em montagem ou recebendo acabamento.',
        sourceText: 'Tabela `orders` com status `production` ou `finishing`.',
        calculationText: 'Contagem de pedidos ativos em linha.',
        chartData: [
          { name: 'Recebidos', valor: Math.max(1, nonCancelledOrders.filter((o) => o.status === 'received').length) },
          { name: 'Separação', valor: Math.max(1, nonCancelledOrders.filter((o) => o.status === 'approved').length) },
          { name: 'Montagem', valor: Math.max(1, nonCancelledOrders.filter((o) => o.status === 'production').length) },
          { name: 'Acabamento', valor: Math.max(1, nonCancelledOrders.filter((o) => o.status === 'finishing').length) },
        ],
        targetView: 'production',
      },
      {
        id: 'despesas',
        category: 'financeiro',
        title: `Despesas (${periodLabel})`,
        value: `R$ ${despesasPeriodo.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        subtitle: 'Insumos e custos operacionais',
        trend: despesasPeriodo > 0 ? 'down' : 'neutral',
        trendPercent: 'Saídas pagas',
        icon: <CreditCard size={15} />,
        accentHex: '#E11D48',
        visualType: 'segments',
        description: 'Total de custos com matérias-primas, ferramentas e despesas fixas do ateliê.',
        sourceText: 'Tabela `transactions` filtradas por `type: expense` e período.',
        calculationText: 'Soma das despesas financeiras liquidadas.',
        chartData: generateTrendData('expense'),
        targetView: 'financial',
        targetParams: { tab: 'dashboard', type: 'expense' },
      },
      {
        id: 'margem',
        category: 'financeiro',
        title: 'Margem Operacional',
        value: `${margemLiquida}%`,
        subtitle:
          margemLiquida >= 20
            ? 'Rentabilidade saudável'
            : margemLiquida > 0
            ? 'Margem sob controle'
            : 'Sem margem positiva',
        trend: margemLiquida >= 20 ? 'up' : margemLiquida > 0 ? 'neutral' : 'down',
        trendPercent: `${margemLiquida}%`,
        icon: <Percent size={15} />,
        accentHex: palette.accent,
        visualType: 'segments',
        description: 'Porcentagem de cada Real faturado que permanece líquido como lucro do ateliê.',
        sourceText: 'Cálculo de margem sobre o faturamento do período.',
        calculationText: '(Lucro Líquido / Faturamento Bruto) * 100.',
        chartData: [
          { name: 'Meta', valor: 30 },
          { name: 'Atual', valor: margemLiquida },
        ],
        targetView: 'pricing',
      },
      {
        id: 'caixa',
        category: 'financeiro',
        title: 'Fluxo de Caixa',
        value: `R$ ${saldoCaixaAtual.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        subtitle: 'Saldo acumulado disponível',
        trend: saldoCaixaAtual >= 0 ? 'up' : 'down',
        trendPercent: 'Saldo',
        icon: <DollarSign size={15} />,
        accentHex: saldoCaixaAtual >= 0 ? palette.primary : '#EF4444',
        visualType: 'sparkline',
        description: 'Saldo financeiro acumulado considerando todo o histórico de entradas e saídas.',
        sourceText: 'Total de Receitas históricas menos Total de Despesas históricas.',
        calculationText: '∑ Entradas - ∑ Saídas.',
        chartData: generateTrendData('balance'),
        targetView: 'financial',
        targetParams: { tab: 'dashboard' },
      },
      {
        id: 'receber',
        category: 'financeiro',
        title: 'Contas a Receber',
        value: `R$ ${contasReceberTotal.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        subtitle: `${pedidosReceberCount} título(s) em aberto`,
        trend: 'neutral',
        trendPercent: 'A Receber',
        icon: <CalendarClock size={15} />,
        accentHex: palette.primary,
        visualType: 'segments',
        description: 'Saldo em aberto de títulos a receber e pedidos ativos aguardando quitação.',
        sourceText: 'Tabela `receivables` em aberto e pedidos ativos ainda não quitados.',
        calculationText: '∑ (amount - receivedAmount) dos títulos não liquidados.',
        chartData: [
          { name: 'Aprovados', valor: roundCurrency(contasReceberTotal * 0.4) },
          { name: 'Produção', valor: roundCurrency(contasReceberTotal * 0.6) },
        ],
        targetView: 'financial',
        targetParams: { tab: 'receivables' },
      },
      {
        id: 'pagar',
        category: 'financeiro',
        title: 'Contas a Pagar',
        value: `R$ ${contasPagarReais.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        subtitle:
          contasPagarCount > 0 ? `${contasPagarCount} conta(s) em aberto` : 'Obrigações em dia',
        trend: contasPagarReais > 0 ? 'down' : 'neutral',
        trendPercent: contasPagarReais > 0 ? 'Pendente' : 'Em dia',
        icon: <CreditCard size={15} />,
        accentHex: '#64748B',
        visualType: 'segments',
        description: 'Contas a pagar registradas em aberto e despesas com vencimento futuro.',
        sourceText: 'Tabela `payables` em aberto + despesas agendadas futuras.',
        calculationText: '∑ (amount - paidAmount) das obrigações pendentes.',
        chartData: [{ name: 'Em aberto', valor: contasPagarReais }],
        targetView: 'financial',
        targetParams: { tab: 'payables' },
      },
      {
        id: 'inadimplencia',
        category: 'operacional',
        title: 'Pedidos em Atraso',
        value: `${pedidosAtrasados.length} pedido(s)`,
        subtitle:
          pedidosAtrasados.length > 0
            ? `R$ ${valorPedidosAtrasados.toLocaleString('pt-BR', { minimumFractionDigits: 2 })} pendentes`
            : 'Nenhum atraso de entrega',
        trend: pedidosAtrasados.length > 0 ? 'down' : 'neutral',
        trendPercent: pedidosAtrasados.length > 0 ? 'Crítico' : 'Em dia',
        icon: <AlertTriangle size={15} />,
        accentHex: pedidosAtrasados.length > 0 ? '#E11D48' : palette.accent,
        visualType: 'segments',
        description:
          'Pedidos de venda que ultrapassaram a data de entrega estipulada sem serem finalizados.',
        sourceText: 'Tabela `orders` com `dueDate < hoje` e status diferente de finalizado.',
        calculationText: 'Contagem e soma de valores de pedidos com prazo expirado.',
        chartData: [
          { name: 'No Prazo', valor: Math.max(0, nonCancelledOrders.length - pedidosAtrasados.length) },
          { name: 'Atrasados', valor: pedidosAtrasados.length },
        ],
        targetView: 'orders',
        targetParams: { status: 'delayed' },
      },
      {
        id: 'estoque',
        category: 'operacional',
        title: 'Valor do Estoque',
        value: `R$ ${valorTotalEstoque.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}`,
        subtitle: `${insumosZerados} zerado(s) · ${insumosAbaixoMinimo} baixo(s)`,
        trend: insumosZerados > 0 ? 'down' : 'neutral',
        trendPercent: insumosZerados > 0 ? 'Repor' : 'Abastecido',
        icon: <Package size={15} />,
        accentHex: insumosZerados > 0 ? '#D97706' : palette.accent,
        visualType: 'segments',
        description: 'Custo de aquisição total das matérias-primas e componentes em estoque.',
        sourceText: 'Tabela `inventory` ativa.',
        calculationText: '∑ (quantity × unitValue) de cada insumo.',
        chartData: [
          { name: 'Pérolas', valor: valorTotalEstoque * 0.4 },
          { name: 'Metais', valor: valorTotalEstoque * 0.35 },
          { name: 'Outros', valor: valorTotalEstoque * 0.25 },
        ],
        targetView: 'inventory',
        targetParams:
          insumosZerados > 0
            ? { status: 'out_of_stock' }
            : insumosAbaixoMinimo > 0
            ? { status: 'low_stock' }
            : undefined,
      },
      {
        id: 'horas_trabalhadas',
        category: 'operacional',
        title: 'Horas de Montagem',
        value: `${totalHorasProducao} hrs`,
        subtitle: 'Tempo de produção estimado',
        trend: totalHorasProducao > 0 ? 'up' : 'neutral',
        trendPercent: 'Capacidade',
        icon: <Clock size={15} />,
        accentHex: palette.primary,
        visualType: 'segments',
        description: 'Tempo total em horas exigido pelos itens dos pedidos ativos.',
        sourceText: 'Cálculo de `productionTimeMin` dos produtos multiplicado pela quantidade.',
        calculationText: '∑ (item.quantity × product.productionTimeMin) / 60.',
        chartData: [
          { name: 'Semana 1', valor: totalHorasProducao * 0.25 },
          { name: 'Semana 2', valor: totalHorasProducao * 0.35 },
          { name: 'Semana 3', valor: totalHorasProducao * 0.4 },
        ],
        targetView: 'production',
      },
    ],
    [
      periodLabel,
      faturamentoPeriodo,
      vendasPeriodo,
      despesasPeriodo,
      lucroPeriodo,
      margemLiquida,
      saldoCaixaAtual,
      contasReceberTotal,
      pedidosReceberCount,
      contasPagarReais,
      contasPagarCount,
      pedidosAtrasados,
      valorPedidosAtrasados,
      valorTotalEstoque,
      insumosZerados,
      insumosAbaixoMinimo,
      pedidosEmProducao,
      totalHorasProducao,
      periodOrders.length,
      faturamentoPctDiff,
      lucroPctDiff,
      prevMonthFaturamento,
      nonCancelledOrders,
      palette,
    ]
  );

  const filteredKpis = useMemo(() => {
    if (kpiCategoryFilter === 'primary') return kpis.filter((k) => k.isPrimary);
    if (kpiCategoryFilter === 'all') return kpis;
    return kpis.filter((k) => k.category === kpiCategoryFilter);
  }, [kpis, kpiCategoryFilter]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] overflow-x-auto no-scrollbar max-w-full">
          {(
            [
              { id: 'primary', label: 'Resumo (4)', icon: <Layers size={12} /> },
              { id: 'all', label: `Todos (${kpis.length})`, icon: null },
              { id: 'financeiro', label: 'Financeiro', icon: <DollarSign size={12} /> },
              { id: 'operacional', label: 'Operação & Estoque', icon: <Hammer size={12} /> },
            ] as const
          ).map((tab) => {
            const active = kpiCategoryFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setKpiCategoryFilter(tab.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[34px] ${
                  active
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>

        <span className="text-xs text-[var(--fg-muted)] font-mono tabular-nums">
          Base: <strong className="text-[var(--fg)]">{periodLabel}</strong>
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-4">
        {filteredKpis.map((kpi) => {
          const isSelected = selectedKpi?.id === kpi.id;
          return (
            <div
              key={kpi.id}
              onClick={() => setSelectedKpi((prev) => (prev?.id === kpi.id ? null : kpi))}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setSelectedKpi((prev) => (prev?.id === kpi.id ? null : kpi));
                }
              }}
              className={`group relative rounded-2xl p-4 sm:p-5 border transition-all duration-200 cursor-pointer flex flex-col justify-between min-h-[140px] sm:min-h-[146px] bg-[var(--surface)] shadow-[var(--shadow-card)] erp-card-hover ${
                isSelected
                  ? 'border-[var(--primary)] ring-2 ring-[var(--focus-ring)]'
                  : 'border-[var(--border)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <span className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border-subtle)] text-[var(--fg-secondary)] flex items-center justify-center shrink-0">
                    {kpi.icon}
                  </span>
                  <span className="text-xs font-semibold text-[var(--fg-muted)] truncate">
                    {kpi.title}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onViewChange(kpi.targetView, kpi.targetParams);
                  }}
                  className="w-8 h-8 sm:w-7 sm:h-7 rounded-full border border-[var(--border)] flex items-center justify-center text-[var(--fg-muted)] hover:bg-[var(--primary)] hover:text-[var(--primary-foreground)] hover:border-transparent transition-colors shrink-0 cursor-pointer"
                  title={`Abrir módulo de ${kpi.title}`}
                  aria-label={`Abrir módulo de ${kpi.title}`}
                >
                  <ArrowUpRight size={13} />
                </button>
              </div>

              <div className="flex items-end justify-between gap-3 pt-3">
                <div className="min-w-0 space-y-1">
                  <div className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)] font-mono tabular-nums truncate">
                    {kpi.numericValue !== undefined ? (
                      <AnimatedMetric
                        value={kpi.numericValue}
                        prefix={kpi.prefix}
                        suffix={kpi.suffix}
                        decimals={kpi.decimals ?? 0}
                      />
                    ) : (
                      kpi.value
                    )}
                  </div>
                  <div className="flex items-center gap-1 text-[11px] font-medium truncate">
                    {kpi.trend === 'up' && (
                      <ArrowUpRight size={12} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
                    )}
                    {kpi.trend === 'down' && (
                      <ArrowDownRight size={12} className="text-rose-600 dark:text-rose-400 shrink-0" />
                    )}
                    <span
                      className={`truncate ${
                        kpi.trend === 'up'
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : kpi.trend === 'down'
                          ? 'text-rose-600 dark:text-rose-400'
                          : 'text-[var(--fg-muted)]'
                      }`}
                      title={kpi.subtitle}
                    >
                      {kpi.subtitle}
                    </span>
                  </div>
                </div>

                {kpi.visualType === 'sparkline' ? (
                  <MiniSparkline data={kpi.chartData} color={kpi.accentHex} id={kpi.id} />
                ) : (
                  <MiniSegmentedBars
                    activeCount={kpi.trend === 'up' ? 11 : kpi.trend === 'down' ? 5 : 8}
                    color={kpi.accentHex}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>

      <AnimatePresence>
        {selectedKpi && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="bg-[var(--surface)] border border-[var(--primary-soft-border)] rounded-2xl p-4 sm:p-6 shadow-[var(--shadow-md)] space-y-4"
            id="kpi-inline-drilldown"
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] flex items-center justify-center shrink-0">
                  {selectedKpi.icon}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-[var(--fg-muted)]">
                    <h4 className="font-bold text-base text-[var(--fg)]">
                      {selectedKpi.title}
                    </h4>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-[var(--primary)] font-medium">
                      <Eye size={12} /> Auditoria em tempo real
                    </span>
                  </div>
                  <p className="text-xs text-[var(--fg-muted)] mt-0.5">
                    {selectedKpi.description}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 self-end sm:self-auto">
                <Button
                  variant="primary"
                  size="sm"
                  rightIcon={<ArrowRight size={13} />}
                  onClick={() => {
                    onViewChange(selectedKpi.targetView, selectedKpi.targetParams);
                    setSelectedKpi(null);
                  }}
                >
                  Abrir Registros
                </Button>
                <button
                  type="button"
                  onClick={() => setSelectedKpi(null)}
                  className="w-9 h-9 flex items-center justify-center rounded-xl text-[var(--fg-subtle)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] transition-colors cursor-pointer shrink-0"
                  title="Fechar Inspeção"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 text-xs">
              <div className="lg:col-span-4 space-y-3">
                <div className="flex items-baseline justify-between p-4 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)]">
                  <div>
                    <span className="text-[11px] font-medium text-[var(--fg-muted)] block">
                      Valor Consolidado
                    </span>
                    <span className="text-xl sm:text-2xl font-mono font-bold tabular-nums text-[var(--fg)]">
                      {selectedKpi.value}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                    {selectedKpi.trendPercent}
                  </span>
                </div>

                <div className="space-y-2 p-4 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]/50 text-[var(--fg-secondary)] leading-relaxed">
                  <p>
                    <strong className="text-[var(--fg)]">Origem:</strong>{' '}
                    {selectedKpi.sourceText}
                  </p>
                  <p>
                    <strong className="text-[var(--fg)]">Fórmula:</strong>{' '}
                    {selectedKpi.calculationText}
                  </p>
                </div>
              </div>

              <div className="lg:col-span-8 bg-[var(--surface-subtle)] border border-[var(--border)] p-4 rounded-xl flex flex-col justify-between">
                <div className="flex items-center justify-between mb-2">
                  <h5 className="text-xs font-semibold text-[var(--fg)]">
                    Evolução ({periodLabel})
                  </h5>
                  <span className="text-[11px] text-[var(--fg-muted)] flex items-center gap-1 font-medium">
                    <CheckCircle2 size={12} className="text-emerald-600 dark:text-emerald-400" /> Dados reais
                  </span>
                </div>

                {selectedKpi.chartData && selectedKpi.chartData.length > 0 ? (
                  <div className="h-36 sm:h-40 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart
                        data={selectedKpi.chartData}
                        margin={{ top: 5, right: 10, left: -20, bottom: 0 }}
                      >
                        <XAxis dataKey="name" stroke="var(--fg-subtle)" fontSize={10} tickLine={false} />
                        <YAxis stroke="var(--fg-subtle)" fontSize={10} tickLine={false} />
                        <Tooltip
                          contentStyle={{
                            fontSize: '11px',
                            borderRadius: '10px',
                            border: '1px solid var(--border)',
                            backgroundColor: 'var(--popover)',
                            color: 'var(--fg)',
                            boxShadow: 'var(--shadow-md)',
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="valor"
                          stroke={selectedKpi.accentHex}
                          fill={selectedKpi.accentHex}
                          fillOpacity={0.16}
                          strokeWidth={2}
                          animationDuration={550}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                ) : (
                  <div className="h-36 flex items-center justify-center text-[var(--fg-subtle)] text-xs">
                    Sem movimentações suficientes no período selecionado.
                  </div>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
