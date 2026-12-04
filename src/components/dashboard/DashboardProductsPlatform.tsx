import React, { useState, useMemo } from 'react';
import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer } from 'recharts';
import { ShoppingBag, CreditCard, Tag, ArrowRight, Package } from 'lucide-react';
import { Order, Product, InventoryItem, FinancialTransaction } from '../../types/erp';
import { roundCurrency, safeNumber } from '../../utils/finance';
import { getChartPalette } from '../../utils/theme';
import { useDb } from '../../context/DbContext';
import { Card } from '../ui';

interface DashboardProductsPlatformProps {
  activeOrders: Order[];
  products: Product[];
  inventory: InventoryItem[];
  transactions?: FinancialTransaction[];
  onViewChange?: (view: string, params?: Record<string, any>) => void;
}

export const DashboardProductsPlatform: React.FC<DashboardProductsPlatformProps> = ({
  activeOrders,
  products,
  inventory,
  transactions = [],
  onViewChange,
}) => {
  const { settings } = useDb();
  const [distributionMode, setDistributionMode] = useState<'category' | 'payment'>('category');

  const palette = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings?.primaryColor,
        secondaryColor: settings?.secondaryColor,
        accentColor: settings?.accentColor,
      }),
    [settings?.primaryColor, settings?.secondaryColor, settings?.accentColor]
  );

  const chartColors = useMemo(
    () => [palette.primary, palette.accent, palette.chart4, palette.chart5, '#0EA5E9', '#64748B'],
    [palette]
  );

  const rankingData = useMemo(() => {
    const productSales: Record<
      string,
      { qty: number; revenue: number; id: string; category: string }
    > = {};

    activeOrders
      .filter((o) => !o.isCancelled && o.status !== 'cancelled')
      .forEach((o) => {
        o.items.forEach((item) => {
          const prod = products.find(
            (p) =>
              p.id === item.productId || p.sku === item.productId || p.name === item.productName
          );
          const name = item.productName || prod?.name || 'Produto Não Identificado';
          if (!productSales[name]) {
            productSales[name] = {
              qty: 0,
              revenue: 0,
              id: item.productId,
              category: prod?.category || 'Geral',
            };
          }
          productSales[name].qty += safeNumber(item.quantity, 1);
          productSales[name].revenue += safeNumber(item.total, 0);
        });
      });

    return Object.keys(productSales)
      .map((name) => {
        const sales = productSales[name];
        const prod = products.find((p) => p.id === sales.id || p.name === name);
        let costPerUnit = 0;
        if (prod && prod.composition && Array.isArray(prod.composition)) {
          prod.composition.forEach((comp) => {
            const mat = inventory.find((i) => i.id === comp.materialId);
            costPerUnit += safeNumber(comp.quantity, 0) * safeNumber(mat?.unitValue, 0);
          });
        }
        const totalCost = costPerUnit * sales.qty;
        const profit = Math.max(0, sales.revenue - totalCost);

        return {
          id: sales.id,
          name,
          category: sales.category,
          qty: sales.qty,
          revenue: roundCurrency(sales.revenue),
          profit: roundCurrency(profit),
          image: prod?.image || '',
        };
      })
      .sort((a, b) => b.qty - a.qty)
      .slice(0, 4);
  }, [activeOrders, products, inventory]);

  const categoryData = useMemo(() => {
    const categoryTotals: Record<string, number> = {};
    activeOrders
      .filter((o) => !o.isCancelled && o.status !== 'cancelled')
      .forEach((o) => {
        o.items.forEach((item) => {
          const prod = products.find(
            (p) =>
              p.id === item.productId || p.sku === item.productId || p.name === item.productName
          );
          const cat = prod?.category || 'Geral';
          categoryTotals[cat] = (categoryTotals[cat] || 0) + safeNumber(item.total, 0);
        });
      });

    return Object.entries(categoryTotals)
      .map(([name, value]) => ({ name, value: roundCurrency(value) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [activeOrders, products]);

  const paymentMethodData = useMemo(() => {
    const methodLabels: Record<string, string> = {
      pix: 'PIX',
      credit_card: 'Cartão de Crédito',
      debit_card: 'Cartão de Débito',
      cash: 'Dinheiro',
      bank_slip: 'Boleto',
      transfer: 'Transferência',
    };

    const methodTotals: Record<string, number> = {};
    transactions
      .filter((t) => !t.isDeleted && t.type === 'income')
      .forEach((t) => {
        const key = t.paymentMethod || 'pix';
        const label = methodLabels[key] || key;
        methodTotals[label] = (methodTotals[label] || 0) + safeNumber(t.value, 0);
      });

    return Object.entries(methodTotals)
      .map(([name, value]) => ({ name, value: roundCurrency(value) }))
      .filter((item) => item.value > 0)
      .sort((a, b) => b.value - a.value);
  }, [transactions]);

  const activeDistributionData =
    distributionMode === 'category' ? categoryData : paymentMethodData;
  const totalDistributionValue = activeDistributionData.reduce((sum, item) => sum + item.value, 0);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 sm:gap-6">
      <Card padding="lg" hoverable className="space-y-4 flex flex-col justify-between">
        <div>
          <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-bold text-base text-[var(--fg)]">
                Produtos em Destaque
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Ranking por volume vendido e lucro após insumos
              </p>
            </div>
            {onViewChange && (
              <button
                type="button"
                onClick={() => onViewChange('products')}
                className="text-xs font-semibold text-[var(--fg-secondary)] hover:text-[var(--primary)] flex items-center gap-1 cursor-pointer min-h-[34px] px-1.5 rounded-lg transition-colors"
              >
                <span>Catálogo</span>
                <ArrowRight size={12} />
              </button>
            )}
          </div>

          <div className="divide-y divide-[var(--border-subtle)] mt-2">
            {rankingData.map((item, idx) => (
              <div
                key={item.id || idx}
                onClick={() => onViewChange?.('products')}
                className="flex items-center justify-between gap-2 py-3 hover:bg-[var(--surface-hover)] px-2 -mx-2 rounded-xl transition-colors cursor-pointer group"
              >
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0 flex-1">
                  <span className="font-mono tabular-nums text-xs font-bold text-[var(--fg-subtle)] w-4 shrink-0">
                    {idx + 1}
                  </span>

                  <div className="w-10 h-10 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] shrink-0 overflow-hidden flex items-center justify-center text-[var(--fg-muted)]">
                    {item.image ? (
                      <img
                        src={item.image}
                        alt={item.name}
                        className="w-full h-full object-cover"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <Package size={16} />
                    )}
                  </div>

                  <div className="min-w-0 flex-1">
                    <h4 className="font-semibold text-xs sm:text-[13px] text-[var(--fg)] truncate group-hover:text-[var(--primary)] transition-colors">
                      {item.name}
                    </h4>
                    <p className="text-[11px] text-[var(--fg-muted)] mt-0.5 flex items-center gap-1.5">
                      <span className="font-mono tabular-nums shrink-0">{item.qty} un</span>
                      <span aria-hidden="true">·</span>
                      <span className="truncate">{item.category}</span>
                    </p>
                  </div>
                </div>

                <div className="text-right shrink-0 pl-2">
                  <p className="font-mono tabular-nums font-bold text-xs text-[var(--fg)]">
                    R$ {item.revenue.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-emerald-700 dark:text-emerald-400 font-medium mt-0.5">
                    +R$ {item.profit.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </p>
                </div>
              </div>
            ))}

            {rankingData.length === 0 && (
              <div className="text-center py-10 space-y-2">
                <ShoppingBag size={22} className="mx-auto text-[var(--fg-subtle)]" />
                <p className="text-xs text-[var(--fg-muted)]">
                  Nenhum pedido de venda registrado até o momento.
                </p>
                {onViewChange && (
                  <button
                    type="button"
                    onClick={() => onViewChange('orders')}
                    className="mt-1 text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer inline-flex items-center gap-1"
                  >
                    Criar Primeiro Pedido <ArrowRight size={12} />
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </Card>

      <Card padding="lg" hoverable className="space-y-4 flex flex-col justify-between">
        <div>
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <div>
              <h3 className="font-bold text-base text-[var(--fg)]">
                {distributionMode === 'category'
                  ? 'Vendas por Categoria'
                  : 'Receitas por Pagamento'}
              </h3>
              <p className="text-xs text-[var(--fg-muted)]">
                Composição do faturamento do ateliê
              </p>
            </div>

            <div className="flex items-center gap-0.5 bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)] text-[11px] font-semibold">
              <button
                type="button"
                onClick={() => setDistributionMode('category')}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  distributionMode === 'category'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <Tag size={11} /> Categorias
              </button>
              <button
                type="button"
                onClick={() => setDistributionMode('payment')}
                className={`px-2.5 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 whitespace-nowrap ${
                  distributionMode === 'payment'
                    ? 'bg-[var(--surface)] text-[var(--fg)] shadow-2xs border border-[var(--border-subtle)]'
                    : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                }`}
              >
                <CreditCard size={11} /> Pagamentos
              </button>
            </div>
          </div>

          {activeDistributionData.length > 0 ? (
            <>
              <div className="h-44 sm:h-48 flex items-center justify-center relative mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={activeDistributionData}
                      cx="50%"
                      cy="50%"
                      innerRadius={52}
                      outerRadius={72}
                      paddingAngle={3}
                      dataKey="value"
                      animationDuration={650}
                    >
                      {activeDistributionData.map((_, index) => (
                        <Cell
                          key={`cell-${index}`}
                          fill={chartColors[index % chartColors.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => [
                        `R$ ${Number(val ?? 0).toLocaleString('pt-BR', {
                          minimumFractionDigits: 2,
                        })}`,
                        'Faturamento',
                      ]}
                      contentStyle={{
                        fontSize: '11px',
                        borderRadius: '10px',
                        border: '1px solid var(--border)',
                        backgroundColor: 'var(--popover)',
                        color: 'var(--fg)',
                        boxShadow: 'var(--shadow-md)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
                <div className="absolute flex flex-col items-center select-none pointer-events-none">
                  <span className="text-base font-mono tabular-nums font-bold text-[var(--fg)]">
                    R${' '}
                    {totalDistributionValue > 1000
                      ? `${(totalDistributionValue / 1000).toFixed(1)}k`
                      : totalDistributionValue.toFixed(0)}
                  </span>
                  <span className="text-[10px] text-[var(--fg-subtle)] font-medium">
                    Total
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 min-[380px]:grid-cols-2 gap-x-4 gap-y-2 pt-3 border-t border-[var(--border-subtle)]">
                {activeDistributionData.map((item, idx) => (
                  <div
                    key={item.name}
                    className="flex items-center justify-between gap-2 text-xs text-[var(--fg-secondary)]"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className="w-2 h-2 rounded-full shrink-0"
                        style={{ backgroundColor: chartColors[idx % chartColors.length] }}
                      />
                      <span className="truncate">{item.name}</span>
                    </div>
                    <span className="font-mono tabular-nums text-[11px] font-semibold text-[var(--fg-muted)] shrink-0">
                      {totalDistributionValue > 0
                        ? `${Math.round((item.value / totalDistributionValue) * 100)}%`
                        : '0%'}
                    </span>
                  </div>
                ))}
              </div>
            </>
          ) : (
            <div className="text-center py-12 space-y-1 text-xs text-[var(--fg-subtle)]">
              {distributionMode === 'category'
                ? 'Aguardando primeiros pedidos para consolidar categorias.'
                : 'Nenhuma transação financeira classificada por meio de pagamento.'}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
};
