import React, { useState, useEffect, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { useSubscription } from '../hooks/useSubscription';
import { Product, ProductPaymentVariation } from '../types/erp';
import { calculateProductCostBreakdown } from '../utils/pricing';
import { getChartPalette } from '../utils/theme';
import {
  DollarSign,
  RefreshCw,
  Calculator,
  Settings,
  CheckCircle2,
  Sliders,
  Layers,
  Info,
  CreditCard,
  ShieldCheck,
  Clock,
  Package,
  Percent,
  Check,
} from 'lucide-react';
import { toast } from './Toast';
import {
  Button,
  Card,
  Alert,
  VaultHeader,
  VaultKpiSparkCard,
  VaultKpiGaugeCard,
  VaultSplineChartCard,
  MotionReveal,
} from './ui';

interface PricingViewProps {
  onNavigate?: (view: string) => void;
}

export const PricingView: React.FC<PricingViewProps> = ({ onNavigate }) => {
  const { products, inventory, settings, updateProduct, addProduct, updateSettings } = useDb();
  const { isExpired } = useSubscription();

  const chartColors = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings.primaryColor,
        secondaryColor: settings.secondaryColor,
        accentColor: settings.accentColor,
      }),
    [settings.primaryColor, settings.secondaryColor, settings.accentColor]
  );

  // Selected existing product to clone or edit
  const [selectedProductId, setSelectedProductId] = useState('');

  // Basic Product Details
  const [prodName, setProdName] = useState('Novo Terço Customizado');
  const [prodCategory, setProdCategory] = useState('Terços de Noiva');
  const [prodSku, setProdSku] = useState('SKU-' + Math.floor(100000 + Math.random() * 900000));
  const [prodDescription, setProdDescription] = useState(
    'Produto precificado pelo Motor de Precificação'
  );

  // Materials Composition
  const [selectedInsumos, setSelectedInsumos] = useState<
    Array<{ materialId: string; quantity: number }>
  >([]);

  // Production Time & Labor Rate
  const [laborTimeInput, setLaborTimeInput] = useState<string>('45');
  const [laborTimeUnit, setLaborTimeUnit] = useState<'min' | 'h'>('min');
  const [laborHourlyRate, setLaborHourlyRate] = useState<number>(30);

  // Loss % and Indirect Costs
  const [lossPercent, setLossPercent] = useState<number>(5);
  const [costEmbalagem, setCostEmbalagem] = useState<number>(2.5);
  const [costEnergia, setCostEnergia] = useState<number>(1.0);
  const [costFerramentas, setCostFerramentas] = useState<number>(0.5);
  const [costOperacional, setCostOperacional] = useState<number>(2.0);

  // Margins
  const [minMargin, setMinMargin] = useState<number>(30);
  const [idealMargin, setIdealMargin] = useState<number>(50);
  const [targetMarginPercent, setTargetMarginPercent] = useState<number>(50);

  // Manual Base Price Override
  const [overridePriceStr, setOverridePriceStr] = useState<string>('');

  // Payment Method Fees & Custom Price Adjustments
  const [customFeePix, setCustomFeePix] = useState<number>(0);
  const [customFeeCard1x, setCustomFeeCard1x] = useState<number>(3.5);
  const [customFeeCard12x, setCustomFeeCard12x] = useState<number>(12.0);
  const [customFeeMarketplace, setCustomFeeMarketplace] = useState<number>(16.0);

  // Custom price overrides per payment method
  const [customPricePix, setCustomPricePix] = useState<string>('');
  const [customPriceCard1x, setCustomPriceCard1x] = useState<string>('');
  const [customPriceCard12x, setCustomPriceCard12x] = useState<string>('');
  const [customPriceMarketplace, setCustomPriceMarketplace] = useState<string>('');

  // Auto-adjust prices per payment method to protect margin
  const [autoPassOnFees, setAutoPassOnFees] = useState<boolean>(true);

  // Analytical preview tab
  const [insightTab, setInsightTab] = useState<'channels' | 'costs'>('channels');

  // Insumo selector temporary state
  const [tempMatId, setTempMatId] = useState('');
  const [tempQty, setTempQty] = useState(1);

  const activeInsumos = useMemo(
    () => inventory.filter((i) => !i.isDeleted && i.status === 'active'),
    [inventory]
  );
  const activeProducts = useMemo(() => products.filter((p) => !p.isDeleted), [products]);

  // Initialize defaults from system settings
  useEffect(() => {
    if (settings) {
      if (settings.laborHourlyRate) setLaborHourlyRate(settings.laborHourlyRate);
      if (settings.minMarginPercent) setMinMargin(settings.minMarginPercent);
      if (settings.idealMarginPercent) setIdealMargin(settings.idealMarginPercent);
      if (settings.defaultMarginPercent) setTargetMarginPercent(settings.defaultMarginPercent);
      if (settings.taxPercent !== undefined) setCustomFeePix(settings.taxPercent);
    }
  }, [settings]);

  const handleSaveGlobalSettings = () => {
    updateSettings({
      laborHourlyRate,
      minMarginPercent: minMargin,
      idealMarginPercent: idealMargin,
      defaultMarginPercent: targetMarginPercent,
      taxPercent: customFeePix,
      indirectCosts: costEmbalagem + costEnergia + costFerramentas + costOperacional,
    });
    toast.success('Parâmetros Salvos', 'Parâmetros globais do ateliê atualizados no sistema.');
  };

  // Derived production time in minutes
  const productionTimeMin = useMemo(() => {
    const val = parseFloat(laborTimeInput);
    if (isNaN(val) || val <= 0) return 45;
    return laborTimeUnit === 'h' ? val * 60 : val;
  }, [laborTimeInput, laborTimeUnit]);

  // Construct draft product object for calculation engine
  const draftProduct: Partial<Product> = useMemo(() => {
    const overrideVal = parseFloat(overridePriceStr);
    const sellingPrice = !isNaN(overrideVal) && overrideVal > 0 ? overrideVal : 0;

    return {
      name: prodName,
      productionTimeMin,
      sellingPrice,
      composition: selectedInsumos.map((i) => {
        const mat = inventory.find((m) => m.id === i.materialId);
        return {
          materialId: i.materialId,
          quantity: i.quantity,
          cost: Number((i.quantity * (mat?.unitValue || 0)).toFixed(2)),
        };
      }),
      lossPercent,
      laborHourlyRate,
      costEmbalagem,
      costEnergia,
      costFerramentas,
      costOperacional,
      targetMarginPercent,
    };
  }, [
    prodName,
    productionTimeMin,
    overridePriceStr,
    selectedInsumos,
    inventory,
    lossPercent,
    laborHourlyRate,
    costEmbalagem,
    costEnergia,
    costFerramentas,
    costOperacional,
    targetMarginPercent,
  ]);

  const breakdown = useMemo(() => {
    return calculateProductCostBreakdown(draftProduct, inventory, settings);
  }, [draftProduct, inventory, settings]);

  const suggestedBasePrice = useMemo(() => {
    const marginFrac = targetMarginPercent / 100;
    if (marginFrac >= 0.99) return breakdown.totalBaseCost * 10;
    return breakdown.totalBaseCost / (1 - marginFrac);
  }, [breakdown.totalBaseCost, targetMarginPercent]);

  const basePriceFinal = useMemo(() => {
    const overrideVal = parseFloat(overridePriceStr);
    return !isNaN(overrideVal) && overrideVal > 0 ? overrideVal : suggestedBasePrice;
  }, [overridePriceStr, suggestedBasePrice]);

  const paymentMethodDetails = useMemo(() => {
    const methods = [
      {
        id: 'pix',
        shortLabel: 'Pix',
        label: 'Pix / Dinheiro (À Vista)',
        fee: customFeePix,
        customPriceStr: customPricePix,
      },
      {
        id: 'card_1x',
        shortLabel: 'Cartão 1x',
        label: 'Cartão de Crédito (1x à Vista)',
        fee: customFeeCard1x,
        customPriceStr: customPriceCard1x,
      },
      {
        id: 'card_12x',
        shortLabel: '12x Cartão',
        label: 'Cartão Crédito (12x Sem Juros)',
        fee: customFeeCard12x,
        customPriceStr: customPriceCard12x,
      },
      {
        id: 'marketplace',
        shortLabel: 'Marketplace',
        label: 'Marketplace / Shopee / E-commerce',
        fee: customFeeMarketplace,
        customPriceStr: customPriceMarketplace,
      },
    ];

    return methods.map((m) => {
      const feeFrac = m.fee / 100;
      const taxCost = breakdown.totalBaseCost * feeFrac;
      const totalCostWithTax = breakdown.totalBaseCost + taxCost;

      let methodPrice = basePriceFinal;
      const customVal = parseFloat(m.customPriceStr);

      if (!isNaN(customVal) && customVal > 0) {
        methodPrice = customVal;
      } else if (autoPassOnFees && m.id !== 'pix') {
        methodPrice = basePriceFinal / (1 - Math.min(0.8, feeFrac));
      }

      const netProfit = methodPrice - totalCostWithTax;
      const marginPercent = methodPrice > 0 ? (netProfit / methodPrice) * 100 : 0;

      return {
        methodId: m.id,
        shortLabel: m.shortLabel,
        methodLabel: m.label,
        feePercent: m.fee,
        taxCost,
        totalCostWithTax,
        suggestedPrice: autoPassOnFees
          ? basePriceFinal / (1 - Math.min(0.8, feeFrac))
          : basePriceFinal,
        methodPrice,
        netProfit,
        marginPercent,
      };
    });
  }, [
    customFeePix,
    customFeeCard1x,
    customFeeCard12x,
    customFeeMarketplace,
    customPricePix,
    customPriceCard1x,
    customPriceCard12x,
    customPriceMarketplace,
    breakdown.totalBaseCost,
    basePriceFinal,
    autoPassOnFees,
  ]);

  const pixDetail = paymentMethodDetails[0];
  const avgChannelFee =
    (customFeePix + customFeeCard1x + customFeeCard12x + customFeeMarketplace) / 4;
  const effectiveMarginPct = pixDetail
    ? Math.max(0, Math.min(100, pixDetail.marginPercent))
    : targetMarginPercent;

  const splineChannelData = useMemo(
    () =>
      paymentMethodDetails.map((m) => ({
        label: m.shortLabel,
        primary: Number(m.methodPrice.toFixed(2)),
        secondary: Number(Math.max(0, m.netProfit).toFixed(2)),
      })),
    [paymentMethodDetails]
  );

  // Load existing product parameters for editing or cloning
  const handleProductLoad = (prodId: string) => {
    setSelectedProductId(prodId);
    if (!prodId) return;
    const prod = products.find((p) => p.id === prodId);
    if (!prod) return;

    setProdName(prod.name);
    setProdCategory(prod.category || 'Terços de Noiva');
    setProdSku(prod.sku || 'SKU-' + Math.floor(100000 + Math.random() * 900000));
    setProdDescription(prod.description || '');

    const timeMin = prod.productionTimeMin ?? 45;
    if (timeMin >= 60 && timeMin % 60 === 0) {
      setLaborTimeInput((timeMin / 60).toString());
      setLaborTimeUnit('h');
    } else {
      setLaborTimeInput(timeMin.toString());
      setLaborTimeUnit('min');
    }

    if (prod.lossPercent !== undefined) setLossPercent(prod.lossPercent);
    if (prod.laborHourlyRate !== undefined) setLaborHourlyRate(prod.laborHourlyRate);
    if (prod.costEmbalagem !== undefined) setCostEmbalagem(prod.costEmbalagem);
    if (prod.costEnergia !== undefined) setCostEnergia(prod.costEnergia);
    if (prod.costFerramentas !== undefined) setCostFerramentas(prod.costFerramentas);
    if (prod.costOperacional !== undefined) setCostOperacional(prod.costOperacional);
    if (prod.targetMarginPercent !== undefined) setTargetMarginPercent(prod.targetMarginPercent);

    if (prod.sellingPrice > 0) {
      setOverridePriceStr(prod.sellingPrice.toString());
    } else {
      setOverridePriceStr('');
    }

    const sims = (prod.composition || []).map((c) => ({
      materialId: c.materialId,
      quantity: c.quantity,
    }));
    setSelectedInsumos(sims);

    setCustomFeePix(settings?.taxPercent ?? 0);
    setCustomFeeCard1x(3.5);
    setCustomFeeCard12x(12.0);
    setCustomFeeMarketplace(16.0);
    setCustomPricePix('');
    setCustomPriceCard1x('');
    setCustomPriceCard12x('');
    setCustomPriceMarketplace('');

    if (prod.paymentVariations && prod.paymentVariations.length > 0) {
      prod.paymentVariations.forEach((v) => {
        if (v.methodId === 'pix') {
          setCustomFeePix(v.feePercent);
          setCustomPricePix(v.price.toString());
        } else if (v.methodId === 'card_1x') {
          setCustomFeeCard1x(v.feePercent);
          setCustomPriceCard1x(v.price.toString());
        } else if (v.methodId === 'card_12x') {
          setCustomFeeCard12x(v.feePercent);
          setCustomPriceCard12x(v.price.toString());
        } else if (v.methodId === 'marketplace') {
          setCustomFeeMarketplace(v.feePercent);
          setCustomPriceMarketplace(v.price.toString());
        }
      });
    }

    toast.success('Produto Carregado', `Parâmetros e custos de "${prod.name}" foram importados.`);
  };

  const handleClearSimulation = () => {
    setSelectedProductId('');
    setProdName('Novo Terço Customizado');
    setProdCategory('Terços de Noiva');
    setProdSku('SKU-' + Math.floor(100000 + Math.random() * 900000));
    setProdDescription('Produto precificado pelo Motor de Precificação');
    setSelectedInsumos([]);
    setLaborTimeInput('45');
    setLaborTimeUnit('min');
    setOverridePriceStr('');
    setCustomPricePix('');
    setCustomPriceCard1x('');
    setCustomPriceCard12x('');
    setCustomPriceMarketplace('');
    toast.info('Simulação Limpa', 'Pronto para criar uma nova precificação do zero.');
  };

  const handleAddMaterialSim = () => {
    if (!tempMatId) return;
    const existing = selectedInsumos.find((i) => i.materialId === tempMatId);
    if (existing) {
      toast.warning(
        'Insumo já adicionado',
        'Este insumo já está na composição. Altere a quantidade na lista.'
      );
      return;
    }
    setSelectedInsumos([...selectedInsumos, { materialId: tempMatId, quantity: tempQty }]);
    setTempQty(1);
    setTempMatId('');
  };

  const handleRemoveMaterialSim = (matId: string) => {
    setSelectedInsumos(selectedInsumos.filter((i) => i.materialId !== matId));
  };

  const handleUpdateQtySim = (matId: string, newQty: number) => {
    setSelectedInsumos(
      selectedInsumos.map((i) => (i.materialId === matId ? { ...i, quantity: newQty } : i))
    );
  };

  const handleApplyToProduct = () => {
    if (isExpired) {
      toast.warning(
        'Modo Limitado Ativo',
        'Sua assinatura de 30 dias expirou. Renove sua assinatura para salvar alterações e novos produtos.'
      );
      return;
    }
    if (selectedInsumos.length === 0) {
      toast.warning('Composição vazia', 'Adicione pelo menos um insumo antes de salvar o produto.');
      return;
    }

    const roundedBasePrice = Math.round(basePriceFinal * 100) / 100;

    const formattedPaymentVariations: ProductPaymentVariation[] = paymentMethodDetails.map((m) => ({
      methodId: m.methodId,
      methodLabel: m.methodLabel,
      feePercent: m.feePercent,
      price: Math.round(m.methodPrice * 100) / 100,
      taxCost: Number(m.taxCost.toFixed(2)),
      totalCostWithTax: Number(m.totalCostWithTax.toFixed(2)),
      profit: Number(m.netProfit.toFixed(2)),
      marginPercent: Number(m.marginPercent.toFixed(1)),
    }));

    const compositionPayload = selectedInsumos.map((item) => {
      const mat = inventory.find((i) => i.id === item.materialId);
      return {
        materialId: item.materialId,
        quantity: item.quantity,
        cost: Number((item.quantity * (mat?.unitValue || 0)).toFixed(2)),
      };
    });

    const productPayload = {
      name: prodName,
      category: prodCategory,
      sku: prodSku,
      description: prodDescription,
      productionTimeMin,
      sellingPrice: roundedBasePrice,
      composition: compositionPayload,
      lossPercent,
      laborHourlyRate,
      costEmbalagem,
      costEnergia,
      costFerramentas,
      costOperacional,
      targetMarginPercent,
      paymentVariations: formattedPaymentVariations,
      status: 'active' as const,
    };

    if (selectedProductId) {
      updateProduct(selectedProductId, productPayload);
      toast.success(
        'Produto Atualizado!',
        `Custo e precificação salvos com sucesso em "${prodName}".`
      );
    } else {
      addProduct({
        ...productPayload,
        image: '',
        finalWeightG: 80,
      });
      toast.success(
        'Produto Cadastrado!',
        `Novo produto "${prodName}" salvo com precificação completa.`
      );
    }
  };

  const inputCls =
    'w-full px-3 py-2 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] font-medium focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]';

  return (
    <div className="space-y-6 pb-12 animate-slide-in-up text-[var(--fg)] font-sans select-none">
      {/* Expired Subscription Banner */}
      {isExpired && (
        <Alert
          variant="danger"
          title="Sua Assinatura Expirou — Redirecionado para Regularização de Planos"
          action={
            onNavigate ? (
              <Button size="sm" variant="danger" onClick={() => onNavigate('subscription')}>
                Ver Opções de Renovação
              </Button>
            ) : undefined
          }
        >
          Sua assinatura de 30 dias expirou. Seus dados estão seguros, mas novas precificações e produtos estão temporariamente bloqueados.
        </Alert>
      )}

      {/* 1. HEADER */}
      <VaultHeader
        title="Motor de Precificação"
        subtitle="Estruture insumos (BOM), mão de obra, custos indiretos e preços protegidos por canal de venda."
        utilities={
          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <select
              value={selectedProductId}
              onChange={(e) => handleProductLoad(e.target.value)}
              className="w-full sm:w-auto px-3 py-2 min-h-[38px] sm:min-h-0 text-xs rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] cursor-pointer font-medium sm:max-w-[230px]"
            >
              <option value="">-- Nova Simulação / Produto --</option>
              {activeProducts.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} (R$ {p.sellingPrice.toFixed(2)})
                </option>
              ))}
            </select>

            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleClearSimulation}
              leftIcon={<RefreshCw size={13} />}
            >
              Limpar
            </Button>
          </div>
        }
        primaryAction={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleApplyToProduct}
            disabled={selectedInsumos.length === 0}
            leftIcon={<Check size={14} />}
          >
            {selectedProductId ? 'Salvar no Produto' : 'Cadastrar Produto'}
          </Button>
        }
      />

      {/* 2. 4-CARD KPI STRIP */}
      <MotionReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <VaultKpiSparkCard
            id="pricing-base"
            variant="obsidian"
            icon={<DollarSign size={17} />}
            label="Preço Base (Pix)"
            value={`R$ ${basePriceFinal.toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            deltaText={`Sugerido: R$ ${suggestedBasePrice.toFixed(2)}`}
            trend={pixDetail && pixDetail.netProfit >= 0 ? 'up' : 'down'}
            accentHex={chartColors.primary}
            sparkData={paymentMethodDetails.map((m) => m.methodPrice)}
          />

          <VaultKpiSparkCard
            id="pricing-cost"
            variant="light"
            icon={<Layers size={17} />}
            label="Custo Total Real (Base)"
            value={`R$ ${breakdown.totalBaseCost.toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            deltaText={`${selectedInsumos.length} insumo(s) · ${productionTimeMin} min`}
            trend="neutral"
            accentHex={chartColors.accent}
            sparkData={[
              breakdown.materialsCost,
              breakdown.lossCost,
              breakdown.laborCost,
              breakdown.indirectCostsTotal,
            ]}
          />

          <VaultKpiGaugeCard
            id="pricing-margin"
            icon={<Percent size={17} />}
            label="Margem Líquida (Pix)"
            value={`${(pixDetail?.marginPercent ?? targetMarginPercent).toFixed(1)}%`}
            deltaText={
              (pixDetail?.marginPercent ?? 0) >= idealMargin
                ? `Acima da meta ideal (${idealMargin}%)`
                : (pixDetail?.marginPercent ?? 0) >= minMargin
                ? `Acima do mínimo (${minMargin}%)`
                : `Abaixo do mínimo (${minMargin}%)`
            }
            trend={(pixDetail?.marginPercent ?? 0) >= minMargin ? 'up' : 'down'}
            gaugePercent={effectiveMarginPct}
            gaugeTopLabel={`${targetMarginPercent}%`}
            gaugeBottomLabel="Alvo"
            tone={(pixDetail?.marginPercent ?? 0) >= minMargin ? 'emerald' : 'rose'}
          />

          <VaultKpiGaugeCard
            id="pricing-fees"
            icon={<CreditCard size={17} />}
            label="Carga Média de Taxas"
            value={`${avgChannelFee.toFixed(1)}%`}
            deltaText={`Perda técnica configurada: ${lossPercent}%`}
            trend="neutral"
            gaugePercent={Math.min(100, Math.round(avgChannelFee * 2.5))}
            gaugeTopLabel={`${lossPercent}%`}
            gaugeBottomLabel="Perda"
            tone="amber"
          />
        </div>
      </MotionReveal>

      {/* 3. MIDDLE ANALYTICAL & CHANNEL TABLE SPLIT ROW */}
      <MotionReveal inView delay={0.04}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-6">
            <VaultSplineChartCard
              title="Preço Aplicado vs Lucro Líquido por Canal"
              subtitle="Comparativo automático considerando taxas de cada meio de pagamento"
              primaryLabel="Preço Final (R$)"
              secondaryLabel="Lucro Líquido (R$)"
              primaryColor={chartColors.primary}
              secondaryColor={chartColors.accent}
              data={splineChannelData}
              valueFormatter={(v) => `R$ ${v.toFixed(0)}`}
            />
          </div>

          <Card padding="md" className="xl:col-span-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                    Composição & Variação por Canal
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Auditoria instantânea da margem e dos pilares do custo real
                  </p>
                </div>

                <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
                  <button
                    type="button"
                    onClick={() => setInsightTab('channels')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      insightTab === 'channels'
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                        : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    Canais
                  </button>
                  <button
                    type="button"
                    onClick={() => setInsightTab('costs')}
                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer transition-colors ${
                      insightTab === 'costs'
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                        : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                    }`}
                  >
                    Pilares do Custo
                  </button>
                </div>
              </div>

              {insightTab === 'channels' ? (
                <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)]">
                  <div className="hidden sm:grid grid-cols-12 px-3 py-2 bg-[var(--table-header)] text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                    <span className="col-span-4">Canal</span>
                    <span className="col-span-2 text-center">Taxa</span>
                    <span className="col-span-3 text-right">Preço</span>
                    <span className="col-span-3 text-right">Lucro / Margem</span>
                  </div>
                  {paymentMethodDetails.map((m) => (
                    <React.Fragment key={m.methodId}>
                      <div className="sm:hidden flex items-center justify-between gap-2 px-3 py-2.5 text-xs">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg)] truncate">{m.shortLabel}</p>
                          <p className="text-[10.5px] font-mono text-[var(--fg-muted)]">Taxa: {m.feePercent}%</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {m.methodPrice.toFixed(2)}
                          </p>
                          <p
                            className={`text-[10.5px] font-mono tabular-nums font-semibold ${
                              m.netProfit >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            Margem {m.marginPercent.toFixed(1)}%
                          </p>
                        </div>
                      </div>

                      <div className="hidden sm:grid grid-cols-12 items-center px-3 py-2.5 text-xs hover:bg-[var(--table-hover)]">
                        <span className="col-span-4 font-semibold text-[var(--fg)] truncate pr-2">
                          {m.shortLabel}
                        </span>
                        <span className="col-span-2 text-center font-mono tabular-nums text-[var(--fg-muted)]">
                          {m.feePercent}%
                        </span>
                        <span className="col-span-3 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {m.methodPrice.toFixed(2)}
                        </span>
                        <span
                          className={`col-span-3 text-right font-mono tabular-nums font-semibold ${
                            m.netProfit >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {m.marginPercent.toFixed(1)}%
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              ) : (
                <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs">
                  {[
                    {
                      label: 'Insumos Diretos (BOM)',
                      val: breakdown.materialsCost,
                      note: `${selectedInsumos.length} itens`,
                    },
                    {
                      label: 'Perda Técnica Estimada',
                      val: breakdown.lossCost,
                      note: `${breakdown.lossPercent}%`,
                    },
                    {
                      label: 'Mão de Obra Direta',
                      val: breakdown.laborCost,
                      note: `${laborTimeInput}${laborTimeUnit} × R$ ${breakdown.laborHourlyRate.toFixed(0)}/h`,
                    },
                    {
                      label: 'Custos Indiretos',
                      val: breakdown.indirectCostsTotal,
                      note: 'Emb. + Energia + Op.',
                    },
                  ].map((row) => (
                    <div
                      key={row.label}
                      className="flex items-center justify-between px-3.5 py-2.5 hover:bg-[var(--table-hover)]"
                    >
                      <div>
                        <p className="font-semibold text-[var(--fg)]">{row.label}</p>
                        <p className="text-[10.5px] text-[var(--fg-subtle)] font-mono">{row.note}</p>
                      </div>
                      <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                        R$ {row.val.toFixed(2)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </Card>
        </div>
      </MotionReveal>

      {/* 4. MAIN SIMULATION WORKSPACE */}
      <MotionReveal inView delay={0.05}>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* LEFT COLUMN */}
          <Card padding="lg" className="lg:col-span-7 space-y-6 flex flex-col justify-between">
            <div className="space-y-5">
              <div className="border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                <div>
                  <h4 className="font-bold text-base text-[var(--fg)] tracking-tight">
                    1. Identificação e Tempo de Produção
                  </h4>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Dados cadastrais do produto e estimativa de bancada
                  </p>
                </div>
                <Layers size={18} className="text-[var(--accent)]" />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                    Nome do Produto *
                  </label>
                  <input
                    type="text"
                    value={prodName}
                    onChange={(e) => setProdName(e.target.value)}
                    className={inputCls}
                    placeholder="Ex: Terço de Noiva Banhado a Ouro"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                    Categoria
                  </label>
                  <select
                    value={prodCategory}
                    onChange={(e) => setProdCategory(e.target.value)}
                    className={`${inputCls} cursor-pointer`}
                  >
                    <option value="Terços de Noiva">Terços de Noiva</option>
                    <option value="Terços Comuns">Terços Comuns</option>
                    <option value="Pulseiras">Pulseiras</option>
                    <option value="Dezenas e Chaveiros">Dezenas e Chaveiros</option>
                    <option value="Artigos Religiosos">Artigos Religiosos</option>
                    <option value="Outros">Outros</option>
                  </select>
                </div>
              </div>

              {/* Production Time & Labor Inputs */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 bg-[var(--surface-subtle)] p-3.5 rounded-xl border border-[var(--border)]">
                <div>
                  <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1 flex items-center gap-1">
                    <Clock size={12} className="text-[var(--accent)]" /> Tempo de Produção
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={laborTimeInput}
                    onChange={(e) => setLaborTimeInput(e.target.value)}
                    className={`${inputCls} font-mono tabular-nums font-bold`}
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                    Unidade de Tempo
                  </label>
                  <select
                    value={laborTimeUnit}
                    onChange={(e) => setLaborTimeUnit(e.target.value as 'min' | 'h')}
                    className={`${inputCls} cursor-pointer`}
                  >
                    <option value="min">Minutos (min)</option>
                    <option value="h">Horas (h)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                    Hora de Trabalho (R$/h)
                  </label>
                  <input
                    type="number"
                    step="0.5"
                    value={laborHourlyRate}
                    onChange={(e) => setLaborHourlyRate(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums font-bold`}
                  />
                </div>
              </div>

              {/* Insumos Addition Section */}
              <div className="space-y-3 pt-1">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-base text-[var(--fg)] tracking-tight">
                    2. Matérias-Primas do Estoque (BOM)
                  </h4>
                  <span className="text-xs font-semibold text-[var(--fg-muted)] font-mono tabular-nums">
                    {selectedInsumos.length} insumo(s)
                  </span>
                </div>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-2.5 p-3 bg-[var(--surface-subtle)] rounded-xl border border-[var(--border)]">
                  <div className="flex-1">
                    <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1 sm:hidden">
                      Selecionar Insumo
                    </label>
                    <select
                      value={tempMatId}
                      onChange={(e) => setTempMatId(e.target.value)}
                      className={`${inputCls} cursor-pointer`}
                    >
                      <option value="">Selecione um insumo do estoque...</option>
                      {activeInsumos.map((i) => (
                        <option key={i.id} value={i.id}>
                          {i.name} (Saldo: {i.quantity} {i.unit} · Custo: R${' '}
                          {i.unitValue.toFixed(2)})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-center gap-2">
                    <div className="w-full sm:w-24">
                      <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1 sm:hidden">
                        Quantidade
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={tempQty}
                        onChange={(e) => setTempQty(Number(e.target.value))}
                        placeholder="Qtd"
                        className={`${inputCls} text-center font-mono tabular-nums font-bold`}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleAddMaterialSim}
                      className="flex-1 sm:flex-none shrink-0"
                    >
                      + Incluir
                    </Button>
                  </div>
                </div>

                {/* Composition Itemized Table */}
                <div className="border border-[var(--border)] rounded-xl divide-y divide-[var(--border-subtle)] overflow-hidden bg-[var(--surface)]">
                  <div className="flex justify-between items-center px-4 py-2.5 bg-[var(--table-header)] text-[10.5px] font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
                    <span>Insumo / Especificação</span>
                    <span>Custo Calculado</span>
                  </div>

                  {breakdown.materialsList.map((item, idx) => (
                    <div key={idx} className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 px-4 py-3 text-xs">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <button
                          type="button"
                          onClick={() => handleRemoveMaterialSim(item.materialId)}
                          className="text-rose-500 hover:text-rose-700 dark:hover:text-rose-300 font-bold hover:bg-rose-500/10 w-8 h-8 sm:w-6 sm:h-6 rounded-lg flex items-center justify-center cursor-pointer transition-all shrink-0 border border-rose-500/25 sm:border-transparent"
                          title="Remover insumo"
                        >
                          ✕
                        </button>
                        <div className="min-w-0">
                          <span className="font-semibold text-[var(--fg)] block truncate">{item.name}</span>
                          <span className="text-[10.5px] text-[var(--fg-subtle)] font-mono">
                            R$ {item.unitValue.toFixed(2)}/{item.unit}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-3 pl-10 sm:pl-0 shrink-0">
                        <div className="flex items-center gap-1.5">
                          <input
                            type="number"
                            step="0.1"
                            min="0.01"
                            value={item.quantity}
                            onChange={(e) =>
                              handleUpdateQtySim(item.materialId, Number(e.target.value))
                            }
                            className="w-16 px-2 py-1 border border-[var(--input-border)] bg-[var(--input-bg)] rounded-lg text-center font-mono tabular-nums font-bold text-[var(--fg)] focus:outline-none focus:border-[var(--primary)]"
                          />
                          <span className="text-[10.5px] text-[var(--fg-muted)] font-medium">
                            {item.unit}
                          </span>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)] min-w-[72px] text-right">
                          R$ {item.totalCost.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  ))}

                  {breakdown.materialsList.length === 0 && (
                    <div className="p-5 text-center text-[var(--fg-subtle)] text-xs">
                      Nenhum insumo vinculado a esta simulação. Selecione acima para adicionar.
                    </div>
                  )}

                  <div className="flex justify-between items-center px-4 py-2 bg-[var(--surface-subtle)] text-xs border-t border-[var(--border-subtle)]">
                    <span className="text-[var(--fg-secondary)] font-medium">Soma de Materiais</span>
                    <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                      R$ {breakdown.materialsCost.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center px-4 py-2 bg-amber-500/8 text-xs text-amber-800 dark:text-amber-300">
                    <span className="font-medium">
                      + Margem de Perda / Desperdício ({breakdown.lossPercent}%)
                    </span>
                    <span className="font-mono tabular-nums font-bold">
                      R$ {breakdown.lossCost.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center px-4 py-2 bg-[var(--surface-subtle)] text-xs">
                    <span className="text-[var(--fg-secondary)] font-medium">
                      Mão de Obra Direta ({laborTimeInput}
                      {laborTimeUnit} × R$ {breakdown.laborHourlyRate.toFixed(2)}/h)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                      R$ {breakdown.laborCost.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center px-4 py-2 text-xs">
                    <span className="text-[var(--fg-muted)] font-medium">
                      Custos Indiretos (Embalagem, Energia, Ferramentas, Op.)
                    </span>
                    <span className="font-mono tabular-nums font-bold text-[var(--fg-secondary)]">
                      R$ {breakdown.indirectCostsTotal.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex justify-between items-center px-4 py-3 bg-[var(--primary-soft)] border-t border-[var(--primary-soft-border)] text-sm text-[var(--fg)] font-bold">
                    <span className="flex items-center gap-1.5">
                      <ShieldCheck size={16} className="text-[var(--primary)]" />
                      Custo Total Real de Fabricação (Base)
                    </span>
                    <span className="font-mono tabular-nums text-[var(--primary)] text-base">
                      R$ {breakdown.totalBaseCost.toFixed(2)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-3 flex items-center gap-2 text-xs text-[var(--fg-secondary)] bg-[var(--surface-subtle)] p-3 rounded-xl border border-[var(--border)]">
              <Info size={15} className="text-[var(--accent)] shrink-0" />
              <span>
                <strong>Transparência Total:</strong> O Custo Total Real (
                <span className="font-mono font-semibold text-[var(--fg)]">
                  R$ {breakdown.totalBaseCost.toFixed(2)}
                </span>
                ) soma exatamente Insumos + Perda + Mão de Obra + Custos Indiretos.
              </span>
            </div>
          </Card>

          {/* RIGHT COLUMN: Calculator & Payment Variations */}
          <div className="lg:col-span-5 space-y-6 flex flex-col justify-between">
            <Card padding="lg" className="space-y-5 h-full flex flex-col justify-between">
              <div className="space-y-5">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                  <div>
                    <h4 className="font-bold text-base text-[var(--fg)] tracking-tight">
                      Calculadora & Variação de Preço
                    </h4>
                    <p className="text-xs text-[var(--fg-muted)]">
                      Ajuste margens e proteja o lucro em cada canal
                    </p>
                  </div>
                  <Calculator size={18} className="text-[var(--accent)]" />
                </div>

                {/* Target Margin Slider */}
                <div className="space-y-3 bg-[var(--surface-subtle)] p-4 rounded-xl border border-[var(--border)]">
                  <div className="flex justify-between items-center">
                    <span className="text-xs font-semibold text-[var(--fg-secondary)]">
                      Margem de Lucro Desejada
                    </span>
                    <span className="text-2xl font-bold text-[var(--fg)] font-mono tabular-nums">
                      {targetMarginPercent}%
                    </span>
                  </div>

                  <div className="py-1">
                    <input
                      type="range"
                      min="0"
                      max="100"
                      value={targetMarginPercent}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTargetMarginPercent(val);
                        setOverridePriceStr('');
                      }}
                      className="w-full h-2.5 sm:h-2 rounded-lg appearance-none cursor-pointer accent-[var(--primary)] focus:outline-none"
                      style={{
                        background: `linear-gradient(to right, var(--primary) 0%, var(--primary) ${targetMarginPercent}%, var(--border-strong) ${targetMarginPercent}%, var(--border-strong) 100%)`,
                      }}
                    />
                  </div>

                  <div className="flex justify-between text-[10.5px] font-semibold font-mono tabular-nums text-[var(--fg-muted)]">
                    <span>0%</span>
                    <span className="text-rose-600 dark:text-rose-400">Mín: {minMargin}%</span>
                    <span className="text-emerald-700 dark:text-emerald-400">Ideal: {idealMargin}%</span>
                    <span>100%</span>
                  </div>
                </div>

                {/* Base Suggested Price & Base Override (Featured Brand Surface) */}
                <div className="bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--fg)] p-4 rounded-xl text-center space-y-2.5">
                  <span className="text-[11px] font-semibold text-[var(--fg-secondary)] block">
                    Preço Base Sugerido (À Vista / Pix)
                  </span>
                  <h2 className="text-3xl font-bold font-mono tabular-nums text-[var(--primary)]">
                    R${' '}
                    {suggestedBasePrice.toLocaleString('pt-BR', {
                      minimumFractionDigits: 2,
                      maximumFractionDigits: 2,
                    })}
                  </h2>
                  <div className="pt-2.5 border-t border-[var(--primary-soft-border)] flex flex-col min-[380px]:flex-row items-stretch min-[380px]:items-center justify-between gap-2 text-xs">
                    <span className="text-[var(--fg-secondary)] font-medium text-left">
                      Preço Praticado no Pix:
                    </span>
                    <div className="relative w-full min-[380px]:w-36">
                      <span className="absolute left-2.5 top-2 min-[380px]:top-1.5 text-[11px] font-bold text-[var(--fg-muted)] font-mono">
                        R$
                      </span>
                      <input
                        type="number"
                        step="0.01"
                        placeholder={suggestedBasePrice.toFixed(2)}
                        value={overridePriceStr}
                        onChange={(e) => setOverridePriceStr(e.target.value)}
                        className="w-full pl-7 pr-2 py-1.5 min-[380px]:py-1 text-xs rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] font-mono tabular-nums font-bold text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)]"
                      />
                    </div>
                  </div>
                </div>

                {/* Auto-Repasse toggle */}
                <div className="flex items-center justify-between bg-[var(--surface-subtle)] p-3 rounded-xl border border-[var(--border)] text-xs">
                  <div className="pr-2">
                    <p className="font-semibold text-[var(--fg)]">Repasse Automático de Taxas</p>
                    <p className="text-[11px] text-[var(--fg-muted)]">
                      Ajusta cada canal para preservar a margem líquida
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setAutoPassOnFees(!autoPassOnFees)}
                    aria-label="Alternar repasse automático de taxas"
                    className={`w-11 h-6 rounded-full transition-colors relative cursor-pointer shrink-0 ${
                      autoPassOnFees ? 'bg-[var(--primary)]' : 'bg-[var(--border-strong)]'
                    }`}
                  >
                    <span
                      className={`block w-4 h-4 bg-white rounded-full transition-transform absolute top-1 shadow-xs ${
                        autoPassOnFees ? 'left-6' : 'left-1'
                      }`}
                    />
                  </button>
                </div>

                {/* Payment Methods Breakdown Table */}
                <div className="space-y-2">
                  <h5 className="text-xs font-bold text-[var(--fg)] flex items-center justify-between">
                    <span>Tabela de Variação por Forma de Pagamento</span>
                    <CreditCard size={14} className="text-[var(--accent)]" />
                  </h5>

                  <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs bg-[var(--surface)]">
                    {paymentMethodDetails.map((m) => (
                      <div
                        key={m.methodId}
                        className="p-3 hover:bg-[var(--table-hover)] transition-colors flex justify-between items-center gap-2"
                      >
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg)] truncate">{m.methodLabel}</p>
                          <p className="text-[10.5px] text-[var(--fg-subtle)] font-mono">
                            Taxa: {m.feePercent}%
                          </p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono tabular-nums font-bold text-[var(--fg)] text-sm">
                            R$ {m.methodPrice.toFixed(2)}
                          </p>
                          <p
                            className={`text-[10.5px] font-semibold font-mono tabular-nums ${
                              m.netProfit >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            Lucro: R$ {m.netProfit.toFixed(2)} ({m.marginPercent.toFixed(1)}%)
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="pt-4 border-t border-[var(--border-subtle)]">
                <Button
                  type="button"
                  variant="primary"
                  size="lg"
                  fullWidth
                  onClick={handleApplyToProduct}
                  disabled={selectedInsumos.length === 0}
                  leftIcon={<Calculator size={15} />}
                >
                  {selectedProductId
                    ? 'Salvar Precificação no Produto'
                    : 'Cadastrar Produto com esta Precificação'}
                </Button>
              </div>
            </Card>
          </div>
        </div>
      </MotionReveal>

      {/* 5. GLOBAL ATELIER CONFIGURATION PANEL */}
      <MotionReveal inView delay={0.05}>
        <Card padding="lg" className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
            <h4 className="font-bold text-base text-[var(--fg)] flex items-center gap-2 tracking-tight">
              <Settings size={17} className="text-[var(--fg-muted)]" />
              <span>Parâmetros Globais do Ateliê e Taxas de Venda</span>
            </h4>
            <span className="text-xs text-[var(--fg-muted)]">
              Valores padrão usados em novas simulações e receitas
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-xs">
            {/* Mão de Obra */}
            <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl space-y-3">
              <h5 className="font-bold text-[var(--fg-secondary)] flex items-center gap-1.5 text-xs">
                <Clock size={13} className="text-[var(--accent)]" /> Mão de Obra Padrão
              </h5>
              <div>
                <label className="block text-[11px] font-medium text-[var(--fg-muted)] mb-1">
                  Hora de Trabalho (R$/h)
                </label>
                <input
                  type="number"
                  value={laborHourlyRate}
                  onChange={(e) => setLaborHourlyRate(Number(e.target.value))}
                  className={`${inputCls} font-mono tabular-nums font-bold`}
                />
              </div>
            </div>

            {/* Custos Indiretos */}
            <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl space-y-3">
              <h5 className="font-bold text-[var(--fg-secondary)] flex items-center gap-1.5 text-xs">
                <Package size={13} className="text-[var(--accent)]" /> Custos Indiretos (R$)
              </h5>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Embalagem
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={costEmbalagem}
                    onChange={(e) => setCostEmbalagem(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Energia
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={costEnergia}
                    onChange={(e) => setCostEnergia(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Ferramentas
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={costFerramentas}
                    onChange={(e) => setCostFerramentas(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Operacional
                  </label>
                  <input
                    type="number"
                    step="0.1"
                    value={costOperacional}
                    onChange={(e) => setCostOperacional(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Margens & Perdas */}
            <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl space-y-3">
              <h5 className="font-bold text-[var(--fg-secondary)] flex items-center gap-1.5 text-xs">
                <Sliders size={13} className="text-[var(--accent)]" /> Margens & Perdas (%)
              </h5>
              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                      Margem Mínima
                    </label>
                    <input
                      type="number"
                      value={minMargin}
                      onChange={(e) => setMinMargin(Number(e.target.value))}
                      className={`${inputCls} font-mono tabular-nums font-bold text-center`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                      Margem Ideal
                    </label>
                    <input
                      type="number"
                      value={idealMargin}
                      onChange={(e) => setIdealMargin(Number(e.target.value))}
                      className={`${inputCls} font-mono tabular-nums font-bold text-center`}
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    % de Perda de Insumos
                  </label>
                  <input
                    type="number"
                    value={lossPercent}
                    onChange={(e) => setLossPercent(Number(e.target.value))}
                    className={`${inputCls} text-center font-mono tabular-nums font-bold text-[var(--primary)]`}
                  />
                </div>
              </div>
            </div>

            {/* Taxas de Venda */}
            <div className="bg-[var(--surface-subtle)] p-4 border border-[var(--border)] rounded-xl space-y-3">
              <h5 className="font-bold text-[var(--fg-secondary)] flex items-center gap-1.5 text-xs">
                <DollarSign size={13} className="text-[var(--accent)]" /> Taxas de Venda (%)
              </h5>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Pix / Dinheiro
                  </label>
                  <input
                    type="number"
                    value={customFeePix}
                    onChange={(e) => setCustomFeePix(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums text-center`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Cartão 1x
                  </label>
                  <input
                    type="number"
                    value={customFeeCard1x}
                    onChange={(e) => setCustomFeeCard1x(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums text-center`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Cartão 12x
                  </label>
                  <input
                    type="number"
                    value={customFeeCard12x}
                    onChange={(e) => setCustomFeeCard12x(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums text-center`}
                  />
                </div>
                <div>
                  <label className="block text-[10.5px] font-medium text-[var(--fg-muted)] mb-1">
                    Marketplace
                  </label>
                  <input
                    type="number"
                    value={customFeeMarketplace}
                    onChange={(e) => setCustomFeeMarketplace(Number(e.target.value))}
                    className={`${inputCls} font-mono tabular-nums text-center`}
                  />
                </div>
              </div>
            </div>
          </div>

          <div className="flex justify-end pt-3 border-t border-[var(--border-subtle)]">
            <Button
              type="button"
              variant="primary"
              size="md"
              onClick={handleSaveGlobalSettings}
              leftIcon={<CheckCircle2 size={15} />}
            >
              Salvar Parâmetros Globais do Ateliê
            </Button>
          </div>
        </Card>
      </MotionReveal>
    </div>
  );
};
