import React, { useState, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import {
  ShoppingBag,
  Package,
  AlertCircle,
  DollarSign,
  ArrowLeft,
  Check,
  ShieldCheck,
  Hammer,
  ArrowRight,
  SlidersHorizontal,
} from 'lucide-react';
import { toast } from './Toast';
import { Pagination } from './Pagination';
import { InventoryItem } from '../types/erp';
import { calculatePurchaseNeed, roundCurrency, roundQty, safeNumber } from '../utils/finance';
import { getChartPalette } from '../utils/theme';
import {
  EmptyState,
  Button,
  Badge,
  Card,
  VaultHeader,
  VaultKpiSparkCard,
  VaultKpiGaugeCard,
  VaultSplineChartCard,
  VaultRecommendationCard,
  MotionReveal,
} from './ui';

export interface PurchaseNeed {
  item: InventoryItem;
  required: number;
  available: number;
  shortfall: number;
  totalCost: number;
}

export interface PurchasesViewProps {
  initialFilter?: any;
}

export const PurchasesView: React.FC<PurchasesViewProps> = () => {
  const { inventory, products, orders, productionTasks, adjustStock, settings } = useDb();

  const chartColors = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings.primaryColor,
        secondaryColor: settings.secondaryColor,
        accentColor: settings.accentColor,
      }),
    [settings.primaryColor, settings.secondaryColor, settings.accentColor]
  );

  // Screen state: 'list' | 'register_purchase' (zero modals)
  const [activeScreen, setActiveScreen] = useState<'list' | 'register_purchase'>('list');
  const [selectedNeed, setSelectedNeed] = useState<PurchaseNeed | null>(null);

  const [search, setSearch] = useState('');
  const [selectedSupplier, setSelectedSupplier] = useState('all');
  const [onlyMissingFilter, setOnlyMissingFilter] = useState(false);
  const [chartOffset, setChartOffset] = useState(0);
  const [purchaseQty, setPurchaseQty] = useState<number>(0);
  const [purchaseNotes, setPurchaseNotes] = useState('');

  // 1. Calculate required quantities of each material based on pending production tasks
  const pendingTasks = useMemo(
    () => productionTasks.filter((task) => task.status !== 'done'),
    [productionTasks]
  );

  // Aggregate required product quantities
  const materialRequired = useMemo(() => {
    const productQuantitiesToProduce: Record<string, number> = {};
    pendingTasks.forEach((task) => {
      if (task.orderId) {
        const order = orders.find((o) => o.id === task.orderId);
        if (!order || order.isDeleted || order.isCancelled || order.status === 'cancelled') return;
        const item = order.items.find((i) => i.productId === task.productId);
        if (item) {
          productQuantitiesToProduce[task.productId] =
            (productQuantitiesToProduce[task.productId] || 0) + item.quantity;
        }
      } else {
        productQuantitiesToProduce[task.productId] =
          (productQuantitiesToProduce[task.productId] || 0) + 1;
      }
    });

    const reqMap: Record<string, number> = {};
    Object.keys(productQuantitiesToProduce).forEach((prodId) => {
      const prodQty = productQuantitiesToProduce[prodId];
      const prod = products.find((p) => p.id === prodId);
      if (prod && prod.composition) {
        prod.composition.forEach((comp) => {
          reqMap[comp.materialId] = (reqMap[comp.materialId] || 0) + comp.quantity * prodQty;
        });
      }
    });
    return reqMap;
  }, [pendingTasks, orders, products]);

  // Build full list of MRP evaluations (unfiltered by search for global KPIs)
  const allNeeds: PurchaseNeed[] = useMemo(() => {
    return inventory
      .filter((item) => !item.isDeleted)
      .map((item) => {
        const required = roundQty(materialRequired[item.id] || 0);
        const available = roundQty(
          item.available !== undefined
            ? item.available
            : item.quantity - (item.reserved || 0)
        );
        const { shortfall, totalCost } = calculatePurchaseNeed(
          available,
          item.minQuantity,
          required,
          item.unitValue
        );
        return { item, required, available, shortfall, totalCost };
      })
      .sort((a, b) => b.shortfall - a.shortfall || b.totalCost - a.totalCost);
  }, [inventory, materialRequired]);

  const purchaseNeeds = useMemo(() => {
    return allNeeds.filter((need) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        need.item.name.toLowerCase().includes(q) ||
        (need.item.code || '').toLowerCase().includes(q) ||
        (need.item.supplier || '').toLowerCase().includes(q);
      const matchSupplier =
        selectedSupplier === 'all' || need.item.supplier === selectedSupplier;
      const matchMissing = onlyMissingFilter ? need.shortfall > 0 : true;
      return matchSearch && matchSupplier && matchMissing;
    });
  }, [allNeeds, search, selectedSupplier, onlyMissingFilter]);

  // Pagination state
  const [purchasesPage, setPurchasesPage] = useState(1);
  const [purchasesPerPage, setPurchasesPerPage] = useState(10);

  const paginatedNeeds = purchaseNeeds.slice(
    (purchasesPage - 1) * purchasesPerPage,
    purchasesPage * purchasesPerPage
  );

  const actualMissingNeeds = useMemo(
    () => purchaseNeeds.filter((need) => need.shortfall > 0),
    [purchaseNeeds]
  );

  const totalItemsToBuy = actualMissingNeeds.length;
  const totalEstimatedCost = roundCurrency(
    actualMissingNeeds.reduce((acc, curr) => acc + curr.totalCost, 0)
  );
  const coveredCount = Math.max(0, purchaseNeeds.length - totalItemsToBuy);
  const coveragePercent =
    purchaseNeeds.length > 0 ? Math.round((coveredCount / purchaseNeeds.length) * 100) : 100;
  const shortfallPressurePercent =
    purchaseNeeds.length > 0 ? Math.round((totalItemsToBuy / purchaseNeeds.length) * 100) : 0;

  const suppliers = useMemo(
    () =>
      Array.from(
        new Set(
          inventory
            .filter((i) => !i.isDeleted)
            .map((i) => i.supplier)
            .filter(Boolean)
        )
      ) as string[],
    [inventory]
  );

  // Spline Chart Data: Required vs Available for prioritized items
  const splinePool = useMemo(() => {
    const base = allNeeds.filter((n) => n.shortfall > 0 || n.required > 0);
    return base.length > 0 ? base : allNeeds;
  }, [allNeeds]);

  const splineData = useMemo(() => {
    const slice = splinePool.slice(chartOffset, chartOffset + 6);
    return slice.map((n) => ({
      label: n.item.name.length > 12 ? `${n.item.name.slice(0, 12)}…` : n.item.name,
      primary: Math.max(n.required, n.shortfall),
      secondary: n.available,
    }));
  }, [splinePool, chartOffset]);

  // Supplier Summary
  const supplierSummary = useMemo(() => {
    const map: Record<string, { supplier: string; count: number; cost: number }> = {};
    allNeeds
      .filter((n) => n.shortfall > 0)
      .forEach((n) => {
        const key = n.item.supplier || 'Sem fornecedor';
        if (!map[key]) map[key] = { supplier: key, count: 0, cost: 0 };
        map[key].count += 1;
        map[key].cost = roundCurrency(map[key].cost + n.totalCost);
      });
    return Object.values(map).sort((a, b) => b.cost - a.cost);
  }, [allNeeds]);

  const handleOpenPurchase = (need: PurchaseNeed) => {
    setSelectedNeed(need);
    setPurchaseQty(need.shortfall > 0 ? need.shortfall : 1);
    setPurchaseNotes('Compra de reabastecimento via painel de compras necessárias.');
    setActiveScreen('register_purchase');
  };

  const handleConfirmPurchase = (e: React.FormEvent) => {
    e.preventDefault();
    const safeQty = roundQty(Math.max(0, safeNumber(purchaseQty, 0)));
    if (!selectedNeed || safeQty <= 0) {
      toast.error('Quantidade Inválida', 'Informe uma quantidade válida maior que zero.');
      return;
    }

    adjustStock(
      selectedNeed.item.id,
      safeQty,
      purchaseNotes,
      'Compra de Insumo',
      selectedNeed.item.supplier || 'Fornecedor'
    );

    toast.success(
      'Compra Registrada!',
      `Foram adicionadas ${safeQty} ${selectedNeed.item.unit} de ${selectedNeed.item.name}. Despesa lançada no financeiro.`
    );

    setSelectedNeed(null);
    setActiveScreen('list');
  };

  // -------------------------------------------------------------
  // DEDICATED SCREEN: REGISTRAR COMPRA
  // -------------------------------------------------------------
  if (activeScreen === 'register_purchase' && selectedNeed) {
    const totalGasto = purchaseQty * selectedNeed.item.unitValue;

    return (
      <div className="space-y-6 pb-12 font-sans select-none animate-slide-in-up">
        <Card padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <button
                type="button"
                onClick={() => {
                  setSelectedNeed(null);
                  setActiveScreen('list');
                }}
                className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer mb-1"
              >
                <ArrowLeft size={14} />
                Voltar para Compras Necessárias
              </button>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--fg)] tracking-tight flex items-center gap-2">
                <ShoppingBag className="text-[var(--primary)]" size={22} />
                Registrar Compra de Insumo
              </h2>
              <p className="text-xs text-[var(--fg-muted)]">
                Esta ação adicionará saldo físico ao estoque e lançará a despesa correspondente no Fluxo de Caixa.
              </p>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                setSelectedNeed(null);
                setActiveScreen('list');
              }}
              leftIcon={<ArrowLeft size={14} />}
            >
              Cancelar e Voltar
            </Button>
          </div>
        </Card>

        <form onSubmit={handleConfirmPurchase} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-8 space-y-6">
            <Card padding="lg" className="space-y-6">
              <div className="border-b border-[var(--border-subtle)] pb-4">
                <span className="text-[11px] text-[var(--fg-subtle)] uppercase font-semibold tracking-wider block font-mono">
                  Material Selecionado
                </span>
                <h3 className="font-bold text-lg text-[var(--fg)] mt-1">
                  {selectedNeed.item.name}
                </h3>
                <div className="flex flex-wrap items-center gap-2 text-xs text-[var(--fg-muted)] mt-1">
                  <span>
                    Código:{' '}
                    <strong className="font-mono text-[var(--fg)]">
                      {selectedNeed.item.code || 'S/N'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Fornecedor:{' '}
                    <strong className="text-[var(--fg)]">
                      {selectedNeed.item.supplier || 'Não cadastrado'}
                    </strong>
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>
                    Unidade: <strong className="text-[var(--fg)]">{selectedNeed.item.unit}</strong>
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="bg-amber-500/10 border border-amber-500/25 p-4 rounded-xl text-center">
                  <span className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold block">
                    Falta Real
                  </span>
                  <span className="text-xl font-bold text-amber-800 dark:text-amber-200 font-mono tabular-nums mt-1 block">
                    {selectedNeed.shortfall} {selectedNeed.item.unit}
                  </span>
                </div>

                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-4 rounded-xl text-center">
                  <span className="text-[11px] text-[var(--fg-muted)] font-semibold block">
                    Estoque Disponível
                  </span>
                  <span className="text-xl font-bold text-[var(--fg)] font-mono tabular-nums mt-1 block">
                    {selectedNeed.available} {selectedNeed.item.unit}
                  </span>
                </div>

                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-4 rounded-xl text-center">
                  <span className="text-[11px] text-[var(--fg-muted)] font-semibold block">
                    Custo Unitário
                  </span>
                  <span className="text-xl font-bold text-[var(--fg)] font-mono tabular-nums mt-1 block">
                    R$ {selectedNeed.item.unitValue.toFixed(2)}
                  </span>
                </div>
              </div>

              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1.5">
                    Quantidade a Comprar ({selectedNeed.item.unit}) *
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min="0.01"
                    required
                    value={purchaseQty}
                    onChange={(e) => setPurchaseQty(Math.max(0, parseFloat(e.target.value) || 0))}
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-sm font-mono tabular-nums font-bold text-[var(--fg)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1.5">
                    Observações do Registro de Compra
                  </label>
                  <textarea
                    rows={3}
                    value={purchaseNotes}
                    onChange={(e) => setPurchaseNotes(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs text-[var(--fg)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] resize-none"
                    placeholder="Ex: Compra urgente para atender o lote de terços de noiva..."
                  />
                </div>
              </div>
            </Card>
          </div>

          <div className="lg:col-span-4 space-y-6">
            <Card padding="lg" className="space-y-5">
              <h4 className="font-bold text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                <span>Resumo da Operação</span>
                <DollarSign size={18} className="text-[var(--accent)]" />
              </h4>

              <div className="space-y-3 text-xs">
                <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--fg-muted)]">Insumo:</span>
                  <span className="font-semibold text-[var(--fg)] text-right">
                    {selectedNeed.item.name}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--fg-muted)]">Qtd Comprada:</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                    {purchaseQty} {selectedNeed.item.unit}
                  </span>
                </div>
                <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                  <span className="text-[var(--fg-muted)]">Valor Unitário:</span>
                  <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                    R$ {selectedNeed.item.unitValue.toFixed(2)}
                  </span>
                </div>
                <div className="flex justify-between py-3 text-sm font-bold border-t-2 border-[var(--border-strong)] text-[var(--fg)]">
                  <span>DESPESA TOTAL:</span>
                  <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                    R${' '}
                    {totalGasto.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </span>
                </div>
              </div>

              <div className="pt-3 flex flex-col gap-2.5">
                <Button
                  type="submit"
                  variant="primary"
                  size="lg"
                  fullWidth
                  leftIcon={<Check size={16} />}
                >
                  Confirmar Compra
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => {
                    setSelectedNeed(null);
                    setActiveScreen('list');
                  }}
                >
                  Cancelar e Voltar
                </Button>
              </div>
            </Card>
          </div>
        </form>
      </div>
    );
  }

  // -------------------------------------------------------------
  // LIST SCREEN
  // -------------------------------------------------------------
  return (
    <div className="space-y-6 pb-12 font-sans select-none animate-slide-in-up">
      {/* 1. HEADER */}
      <VaultHeader
        title="Compras Necessárias & MRP"
        subtitle="Planejamento de matérias-primas com base nas reservas e demandas reais do Chão de Fábrica."
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setPurchasesPage(1);
        }}
        searchPlaceholder="Buscar material, código ou fornecedor..."
        utilities={
          <Button
            type="button"
            variant={onlyMissingFilter ? 'primary' : 'outline'}
            size="sm"
            onClick={() => {
              setOnlyMissingFilter((prev) => !prev);
              setPurchasesPage(1);
            }}
            leftIcon={<SlidersHorizontal size={13} />}
          >
            {onlyMissingFilter ? 'Apenas Faltantes' : 'Filtrar Faltantes'}
          </Button>
        }
        primaryAction={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={() => {
              if (actualMissingNeeds.length > 0) {
                handleOpenPurchase(actualMissingNeeds[0]);
              } else if (purchaseNeeds.length > 0) {
                handleOpenPurchase(purchaseNeeds[0]);
              } else {
                toast.info('Estoque Vazio', 'Cadastre matérias-primas no Estoque primeiro.');
              }
            }}
            leftIcon={<ShoppingBag size={14} />}
          >
            {actualMissingNeeds.length > 0 ? 'Repor Faltante Urgente' : 'Registrar Compra'}
          </Button>
        }
      />

      {/* 2. 4-CARD KPI STRIP */}
      <MotionReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <VaultKpiSparkCard
            id="purchases-missing"
            variant="obsidian"
            icon={<AlertCircle size={17} />}
            label="Materiais Faltantes"
            value={`${totalItemsToBuy} ${totalItemsToBuy === 1 ? 'item' : 'itens'}`}
            deltaText={
              totalItemsToBuy > 0
                ? `${shortfallPressurePercent}% do catálogo em déficit`
                : '100% da demanda suprida'
            }
            trend={totalItemsToBuy > 0 ? 'down' : 'up'}
            accentHex={chartColors.primary}
            sparkData={
              allNeeds.slice(0, 6).map((n) => n.shortfall).length >= 2
                ? allNeeds.slice(0, 6).map((n) => n.shortfall)
                : [4, 2, 6, 3, 5, totalItemsToBuy]
            }
            onActionClick={() => {
              setOnlyMissingFilter((prev) => !prev);
              setPurchasesPage(1);
            }}
            active={onlyMissingFilter}
            actionTitle="Alternar filtro para materiais faltantes"
          />

          <VaultKpiSparkCard
            id="purchases-cost"
            variant="light"
            icon={<DollarSign size={17} />}
            label="Custo Estimado MRP"
            value={`R$ ${totalEstimatedCost.toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            deltaText="Para suprir 100% da produção"
            trend={totalEstimatedCost > 0 ? 'down' : 'up'}
            accentHex={chartColors.accent}
            sparkData={
              actualMissingNeeds.slice(0, 6).map((n) => n.totalCost).length >= 2
                ? actualMissingNeeds.slice(0, 6).map((n) => n.totalCost)
                : [120, 240, 180, 320, 290, totalEstimatedCost || 50]
            }
          />

          <VaultKpiGaugeCard
            id="purchases-coverage"
            icon={<ShieldCheck size={17} />}
            label="Cobertura de Estoque"
            value={`${coveredCount} itens`}
            deltaText={`${coveragePercent}% prontos para produção`}
            trend="up"
            gaugePercent={coveragePercent}
            gaugeTopLabel={`${coveragePercent}%`}
            gaugeBottomLabel="Coberto"
            tone="emerald"
            onActionClick={() => {
              setOnlyMissingFilter(false);
              setSelectedSupplier('all');
              setPurchasesPage(1);
            }}
          />

          <VaultKpiGaugeCard
            id="purchases-tasks"
            icon={<Hammer size={17} />}
            label="Tarefas de Produção"
            value={`${pendingTasks.length}`}
            deltaText={
              pendingTasks.length > 0
                ? 'Ativas no cálculo MRP'
                : 'Nenhuma tarefa pendente'
            }
            trend={shortfallPressurePercent > 25 ? 'down' : 'neutral'}
            gaugePercent={shortfallPressurePercent}
            gaugeTopLabel={`${totalItemsToBuy}`}
            gaugeBottomLabel="Em falta"
            tone={totalItemsToBuy > 0 ? 'rose' : 'indigo'}
          />
        </div>
      </MotionReveal>

      {/* 3. MIDDLE ANALYTICAL & SUPPLIER-TABBED SPLIT ROW */}
      <MotionReveal inView delay={0.04}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-6">
            <VaultSplineChartCard
              title="Demanda Necessária vs Saldo Disponível"
              subtitle="Comparativo por insumo priorizado para ordens em aberto"
              primaryLabel="Demanda / Falta"
              secondaryLabel="Disponível"
              primaryColor={chartColors.primary}
              secondaryColor={chartColors.accent}
              data={splineData}
              valueFormatter={(v) => `${v}`}
              hasSliceNav={splinePool.length > 6}
              onPrevSlice={() => setChartOffset((prev) => Math.max(0, prev - 4))}
              onNextSlice={() =>
                setChartOffset((prev) =>
                  prev + 6 < splinePool.length ? prev + 4 : prev
                )
              }
            />
          </div>

          <Card padding="md" className="xl:col-span-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                    Filtro por Fornecedor & Fila Rápida
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Selecione um fornecedor para isolar pedidos de compra
                  </p>
                </div>
                <span className="text-xs font-mono tabular-nums text-[var(--fg-muted)]">
                  {purchaseNeeds.length} itens
                </span>
              </div>

              {/* Supplier Tabs */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSupplier('all');
                    setPurchasesPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedSupplier === 'all'
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                      : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]'
                  }`}
                >
                  Todos
                </button>
                {suppliers.map((sup) => (
                  <button
                    key={sup}
                    type="button"
                    onClick={() => {
                      setSelectedSupplier(sup);
                      setPurchasesPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedSupplier === sup
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                        : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {sup}
                  </button>
                ))}
              </div>

              {/* High-density preview rows */}
              <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)]">
                <div className="hidden sm:grid grid-cols-12 px-3 py-2 bg-[var(--table-header)] text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  <span className="col-span-5">Insumo</span>
                  <span className="col-span-2 text-right">Disp.</span>
                  <span className="col-span-2 text-right">Falta</span>
                  <span className="col-span-3 text-right">Ação</span>
                </div>
                {purchaseNeeds.slice(0, 5).map((need) => (
                  <React.Fragment key={need.item.id}>
                    <div className="sm:hidden flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs hover:bg-[var(--table-hover)] transition-colors">
                      <div className="min-w-0 flex-1">
                        <p className="font-semibold text-[var(--fg)] truncate">{need.item.name}</p>
                        <div className="flex items-center gap-2 text-[10.5px] font-mono tabular-nums mt-0.5">
                          <span className="text-[var(--fg-muted)]">Disp: {need.available}</span>
                          <span
                            className={`font-bold ${
                              need.shortfall > 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            · Falta: {need.shortfall > 0 ? need.shortfall : '0'}
                          </span>
                        </div>
                      </div>
                      <Button
                        type="button"
                        size="xs"
                        variant="primary"
                        onClick={() => handleOpenPurchase(need)}
                      >
                        Comprar
                      </Button>
                    </div>

                    <div className="hidden sm:grid grid-cols-12 items-center px-3 py-2.5 text-xs hover:bg-[var(--table-hover)] transition-colors">
                      <div className="col-span-5 min-w-0 pr-2">
                        <p className="font-semibold text-[var(--fg)] truncate">{need.item.name}</p>
                        <p className="text-[10px] text-[var(--fg-subtle)] font-mono truncate">
                          {need.item.code || 'S/N'}
                        </p>
                      </div>
                      <div className="col-span-2 text-right font-mono tabular-nums text-[var(--fg-secondary)]">
                        {need.available}
                      </div>
                      <div
                        className={`col-span-2 text-right font-mono tabular-nums font-bold ${
                          need.shortfall > 0
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-emerald-600 dark:text-emerald-400'
                        }`}
                      >
                        {need.shortfall > 0 ? need.shortfall : '0'}
                      </div>
                      <div className="col-span-3 text-right">
                        <Button
                          type="button"
                          size="xs"
                          variant="primary"
                          onClick={() => handleOpenPurchase(need)}
                        >
                          Comprar
                        </Button>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
                {purchaseNeeds.length === 0 && (
                  <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                    Nenhum material encontrado para este filtro.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </MotionReveal>

      {/* 4. FULL MRP REQUIREMENTS TABLE */}
      <MotionReveal inView delay={0.05}>
        <Card padding="none" className="overflow-hidden">
          <div className="p-4 sm:p-5 bg-[var(--table-header)] border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <h3 className="font-bold text-sm sm:text-base text-[var(--fg)] tracking-tight">
                Planejamento Completo de Matéria-Prima (MRP)
              </h3>
              <span className="text-xs font-mono tabular-nums text-[var(--fg-muted)]">
                · {purchaseNeeds.length} itens
              </span>
            </div>
            {onlyMissingFilter && (
              <button
                type="button"
                onClick={() => setOnlyMissingFilter(false)}
                className="text-xs font-semibold text-[var(--primary)] hover:underline cursor-pointer"
              >
                Mostrar todos os materiais
              </button>
            )}
          </div>

          {/* Mobile Cards View (< sm) */}
          <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
            {purchaseNeeds.length === 0 ? (
              <div className="p-6">
                <EmptyState
                  icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                  title="Nenhum material pendente"
                  description="Não há materiais pendentes de compra para os filtros selecionados."
                />
              </div>
            ) : (
              paginatedNeeds.map((need) => {
                const hasShortfall = need.shortfall > 0;
                return (
                  <div
                    key={need.item.id}
                    className={`p-4 space-y-3 ${hasShortfall ? 'bg-amber-500/5' : ''}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className={`w-2.5 h-2.5 rounded-full shrink-0 ${
                            hasShortfall ? 'bg-amber-500' : 'bg-emerald-500'
                          }`}
                        />
                        <div>
                          <h4 className="font-bold text-xs text-[var(--fg)] leading-snug">
                            {need.item.name}
                          </h4>
                          <p className="text-[10px] text-[var(--fg-subtle)] font-mono mt-0.5">
                            {need.item.code} · {need.item.supplier || 'Sem fornecedor'}
                          </p>
                        </div>
                      </div>

                      <div>
                        {hasShortfall ? (
                          <Badge variant="warning" size="sm">
                            Faltam {need.shortfall} {need.item.unit}
                          </Badge>
                        ) : (
                          <Badge variant="emerald" size="sm">
                            Suficiente
                          </Badge>
                        )}
                      </div>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[var(--surface-subtle)] p-2.5 rounded-xl text-center border border-[var(--border-subtle)]">
                      <div>
                        <span className="text-[9px] text-[var(--fg-subtle)] font-semibold block">
                          Necessário
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg-secondary)] mt-0.5 block">
                          {need.required} {need.item.unit}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[var(--fg-subtle)] font-semibold block">
                          Disponível
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg-secondary)] mt-0.5 block">
                          {need.available} {need.item.unit}
                        </span>
                      </div>
                      <div>
                        <span className="text-[9px] text-[var(--fg-subtle)] font-semibold block">
                          Custo Total
                        </span>
                        <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)] mt-0.5 block">
                          R$ {need.totalCost.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    <Button
                      size="sm"
                      variant="primary"
                      fullWidth
                      onClick={() => handleOpenPurchase(need)}
                      leftIcon={<ShoppingBag size={14} />}
                    >
                      Registrar Compra
                    </Button>
                  </div>
                );
              })
            )}
          </div>

          {/* Desktop Table View (>= sm) */}
          <div className="hidden sm:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--table-header)] text-[10.5px] font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
                  <th className="py-3 px-4">Material / Insumo</th>
                  <th className="py-3 px-4">Fornecedor</th>
                  <th className="py-3 px-4 text-center">Necessário</th>
                  <th className="py-3 px-4 text-center">Disponível</th>
                  <th className="py-3 px-4 text-center">Status / Falta</th>
                  <th className="py-3 px-4 text-right">Custo Est.</th>
                  <th className="py-3 px-4 text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {purchaseNeeds.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="p-8">
                      <EmptyState
                        icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                        title="Nenhum material pendente"
                        description="Não há materiais com necessidade de compra para os filtros atuais."
                      />
                    </td>
                  </tr>
                ) : (
                  paginatedNeeds.map((need) => {
                    const hasShortfall = need.shortfall > 0;
                    return (
                      <tr
                        key={need.item.id}
                        className={`hover:bg-[var(--table-hover)] transition-colors ${
                          hasShortfall ? 'bg-amber-500/5' : ''
                        }`}
                      >
                        <td className="py-3.5 px-4">
                          <div className="flex items-center gap-2.5">
                            <span
                              className={`w-2 h-2 rounded-full shrink-0 ${
                                hasShortfall ? 'bg-amber-500' : 'bg-emerald-500'
                              }`}
                            />
                            <div>
                              <span className="font-semibold text-[var(--fg)] block">
                                {need.item.name}
                              </span>
                              <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
                                {need.item.code || 'S/N'}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-[var(--fg-secondary)]">
                          {need.item.supplier || (
                            <span className="text-[var(--fg-subtle)] italic">Não informado</span>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono tabular-nums font-medium text-[var(--fg-secondary)]">
                          {need.required} {need.item.unit}
                        </td>
                        <td className="py-3.5 px-4 text-center font-mono tabular-nums font-medium text-[var(--fg-secondary)]">
                          {need.available} {need.item.unit}
                        </td>
                        <td className="py-3.5 px-4 text-center">
                          {hasShortfall ? (
                            <Badge variant="warning" size="sm">
                              Faltam {need.shortfall} {need.item.unit}
                            </Badge>
                          ) : (
                            <Badge variant="emerald" size="sm">
                              Suficiente
                            </Badge>
                          )}
                        </td>
                        <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                          R${' '}
                          {need.totalCost.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </td>
                        <td className="py-3.5 px-4 text-right">
                          <Button
                            size="sm"
                            variant="primary"
                            onClick={() => handleOpenPurchase(need)}
                            leftIcon={<ShoppingBag size={13} />}
                          >
                            Comprar
                          </Button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </MotionReveal>

      <Pagination
        currentPage={purchasesPage}
        totalPages={Math.ceil(purchaseNeeds.length / purchasesPerPage)}
        totalItems={purchaseNeeds.length}
        itemsPerPage={purchasesPerPage}
        onPageChange={setPurchasesPage}
        onItemsPerPageChange={(val) => {
          setPurchasesPerPage(val);
          setPurchasesPage(1);
        }}
        labelSingular="item de compra"
        labelPlural="itens de compra"
      />

      {/* 5. BOTTOM 3-COLUMN ACTIONABLE BENTO */}
      <MotionReveal inView delay={0.05}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
          <Card padding="md" className="md:col-span-2 lg:col-span-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Pendências por Fornecedor
              </h3>
              <span className="text-xs font-mono text-[var(--fg-subtle)]">
                {supplierSummary.length} ativo(s)
              </span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border)] rounded-xl overflow-hidden">
              {supplierSummary.slice(0, 4).map((sup) => (
                <button
                  key={sup.supplier}
                  type="button"
                  onClick={() => {
                    if (sup.supplier !== 'Sem fornecedor') {
                      setSelectedSupplier(sup.supplier);
                      setPurchasesPage(1);
                    }
                  }}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[var(--table-hover)] transition-colors cursor-pointer text-left"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-[var(--fg)] truncate">{sup.supplier}</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">
                      {sup.count} {sup.count === 1 ? 'material em falta' : 'materiais em falta'}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-[var(--fg)] shrink-0">
                    R$ {sup.cost.toLocaleString('pt-BR', { minimumFractionDigits: 2 })}
                  </span>
                </button>
              ))}
              {supplierSummary.length === 0 && (
                <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                  Nenhuma pendência de compra por fornecedor.
                </div>
              )}
            </div>
          </Card>

          <div className="md:col-span-1 lg:col-span-3">
            <VaultRecommendationCard
              title="Recomendação MRP"
              description={
                totalItemsToBuy > 0
                  ? 'Insumos abaixo do mínimo ou exigidos por pedidos na bancada.'
                  : 'Todos os materiais estão acima do nível mínimo operacional.'
              }
              metricValue={`${totalItemsToBuy} ${totalItemsToBuy === 1 ? 'Insumo' : 'Insumos'}`}
              metricLabel={`R$ ${totalEstimatedCost.toLocaleString('pt-BR', {
                minimumFractionDigits: 0,
                maximumFractionDigits: 0,
              })}`}
              trendData={allNeeds.slice(0, 6).map((n) => Math.max(1, n.required))}
              primaryLabel="Ver Faltantes"
              onPrimaryClick={() => {
                setOnlyMissingFilter(true);
                setPurchasesPage(1);
              }}
              secondaryLabel="Repor Agora"
              onSecondaryClick={() => {
                if (actualMissingNeeds.length > 0) {
                  handleOpenPurchase(actualMissingNeeds[0]);
                } else {
                  toast.success('Estoque em Dia', 'Não há itens faltantes no momento.');
                }
              }}
            />
          </div>

          <Card padding="md" className="md:col-span-1 lg:col-span-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Aguardando Reposição
              </h3>
              <button
                type="button"
                onClick={() => {
                  setOnlyMissingFilter(true);
                  setPurchasesPage(1);
                }}
                className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] flex items-center gap-1 cursor-pointer"
              >
                <span>Ver Todos</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div className="space-y-2">
              {actualMissingNeeds.slice(0, 4).map((need) => (
                <div
                  key={need.item.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--fg)] truncate">
                      {need.item.name}
                    </p>
                    <p className="text-[10px] font-mono text-[var(--fg-muted)]">
                      Falta: {need.shortfall} {need.item.unit}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => handleOpenPurchase(need)}
                  >
                    Comprar
                  </Button>
                </div>
              ))}
              {actualMissingNeeds.length === 0 && (
                <div className="py-8 text-center text-xs text-[var(--fg-subtle)]">
                  Nenhum item crítico aguardando compra.
                </div>
              )}
            </div>
          </Card>
        </div>
      </MotionReveal>
    </div>
  );
};
