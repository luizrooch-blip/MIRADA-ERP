import React, { useState, useEffect, useMemo } from 'react';
import { useDb } from '../context/DbContext';
import { useSubscription } from '../hooks/useSubscription';
import { Product, ProductMaterialComposition, ProductStatus, ProductPaymentVariation } from '../types/erp';
import { calculateProductCostBreakdown } from '../utils/pricing';
import { calculateOfficialProductPrice } from '../utils/costing';
import { getChartPalette } from '../utils/theme';
import {
  Plus,
  Edit3,
  Trash2,
  Sparkles,
  Layers,
  Clock,
  DollarSign,
  Eye,
  CreditCard,
  Package,
  Sliders,
  Calculator,
  ArrowLeft,
  Check,
  ChevronRight,
  Percent,
  LayoutGrid,
  List,
  ArrowRight,
  Printer,
} from 'lucide-react';
import { toast } from './Toast';
import { Pagination } from './Pagination';
import {
  ConfirmDialog,
  EmptyState,
  Button,
  Card,
  Alert,
  VaultHeader,
  VaultKpiSparkCard,
  VaultKpiGaugeCard,
  VaultSplineChartCard,
  VaultRecommendationCard,
  MotionReveal,
} from './ui';

export interface ProductsViewProps {
  initialScreen?: 'list' | 'create' | 'edit';
  onNavigate?: (view: string) => void;
}

export const ProductsView: React.FC<ProductsViewProps> = ({ initialScreen = 'list', onNavigate }) => {
  const { products, inventory, addProduct, updateProduct, deleteProduct, settings } = useDb();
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

  // Screen State: 'list' | 'create' | 'edit' | 'detail'
  const [activeScreen, setActiveScreen] = useState<'list' | 'create' | 'edit' | 'detail'>(initialScreen);

  useEffect(() => {
    if (initialScreen) {
      setActiveScreen(initialScreen);
    }
  }, [initialScreen]);

  // View States
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [onlyNeedsReview, setOnlyNeedsReview] = useState(false);
  const [catalogMode, setCatalogMode] = useState<'grid' | 'table'>('grid');
  const [chartOffset, setChartOffset] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [deleteConfirm, setDeleteConfirm] = useState<{ id: string; name: string } | null>(null);

  // Detail active tab
  const [detailTab, setDetailTab] = useState<'bom' | 'indirects' | 'payments'>('bom');

  // Form states for Create/Edit
  const [compositionItems, setCompositionItems] = useState<ProductMaterialComposition[]>([]);
  const [formData, setFormData] = useState({
    name: '',
    category: 'Terços de Noiva',
    sku: '',
    description: '',
    image: '',
    productionTimeMin: 45,
    finalWeightG: 80,
    sellingPrice: 150,
    status: 'active' as ProductStatus,
    lossPercent: 5,
    laborHourlyRate: 30,
    costEmbalagem: 2.5,
    costEnergia: 1.0,
    costFerramentas: 0.5,
    costOperacional: 2.0,
    targetMarginPercent: 50,
  });

  // Payment variations form state for custom overrides
  const [customFeePix, setCustomFeePix] = useState(0);
  const [customFeeCard1x, setCustomFeeCard1x] = useState(3.5);
  const [customFeeCard12x, setCustomFeeCard12x] = useState(12.0);
  const [customFeeMarketplace, setCustomFeeMarketplace] = useState(16.0);

  const [customPricePix, setCustomPricePix] = useState('');
  const [customPriceCard1x, setCustomPriceCard1x] = useState('');
  const [customPriceCard12x, setCustomPriceCard12x] = useState('');
  const [customPriceMarketplace, setCustomPriceMarketplace] = useState('');

  // Material selector state
  const [tempMaterialId, setTempMaterialId] = useState('');
  const [tempQty, setTempQty] = useState(1);

  // Simulation states
  const [simulationMargin, setSimulationMargin] = useState(50);
  const [simulationTax, setSimulationTax] = useState(0);
  const [showSimulator, setShowSimulator] = useState(false);

  // Active items
  const activeProducts = useMemo(() => products.filter((p) => !p.isDeleted), [products]);
  const categories = useMemo(
    () => Array.from(new Set(activeProducts.map((p) => p.category))),
    [activeProducts]
  );
  const activeInsumos = useMemo(
    () => inventory.filter((i) => !i.isDeleted && i.status === 'active'),
    [inventory]
  );

  // Enrich active products with real cost & margin breakdown
  const productMetrics = useMemo(() => {
    return activeProducts.map((prod) => {
      const breakdown = calculateProductCostBreakdown(prod, inventory, settings);
      const netProfit = prod.sellingPrice - breakdown.totalBaseCost;
      const marginPercent = prod.sellingPrice > 0 ? (netProfit / prod.sellingPrice) * 100 : 0;
      const hasBom = (prod.composition?.length || 0) > 0;
      const needsReview = !hasBom || marginPercent < (settings?.minMarginPercent || 30);
      return { prod, breakdown, netProfit, marginPercent, hasBom, needsReview };
    });
  }, [activeProducts, inventory, settings]);

  // Pagination state
  const [productsPage, setProductsPage] = useState(1);
  const [productsPerPage, setProductsPerPage] = useState(6);

  const filteredProductMetrics = useMemo(() => {
    return productMetrics.filter(({ prod, needsReview }) => {
      const q = search.trim().toLowerCase();
      const matchesSearch =
        !q ||
        prod.name.toLowerCase().includes(q) ||
        prod.sku.toLowerCase().includes(q) ||
        prod.category.toLowerCase().includes(q);
      const matchesCategory = selectedCategory === 'all' || prod.category === selectedCategory;
      const matchesReview = onlyNeedsReview ? needsReview : true;
      return matchesSearch && matchesCategory && matchesReview;
    });
  }, [productMetrics, search, selectedCategory, onlyNeedsReview]);

  const paginatedMetrics = filteredProductMetrics.slice(
    (productsPage - 1) * productsPerPage,
    productsPage * productsPerPage
  );

  // Global KPI stats
  const totalProducts = activeProducts.length;
  const withBomCount = productMetrics.filter((m) => m.hasBom).length;
  const withBomPct = totalProducts > 0 ? Math.round((withBomCount / totalProducts) * 100) : 0;
  const avgSellingPrice =
    totalProducts > 0
      ? productMetrics.reduce((s, m) => s + m.prod.sellingPrice, 0) / totalProducts
      : 0;
  const avgBaseCost =
    totalProducts > 0
      ? productMetrics.reduce((s, m) => s + m.breakdown.totalBaseCost, 0) / totalProducts
      : 0;
  const avgMargin =
    totalProducts > 0
      ? productMetrics.reduce((s, m) => s + m.marginPercent, 0) / totalProducts
      : 0;
  const avgProdTime =
    totalProducts > 0
      ? Math.round(
          productMetrics.reduce((s, m) => s + (m.prod.productionTimeMin || 0), 0) / totalProducts
        )
      : 0;
  const reviewQueue = useMemo(
    () => productMetrics.filter((m) => m.needsReview),
    [productMetrics]
  );
  const topMarginProducts = useMemo(
    () => [...productMetrics].sort((a, b) => b.marginPercent - a.marginPercent).slice(0, 4),
    [productMetrics]
  );

  // Spline Chart Data
  const splineData = useMemo(() => {
    const slice = filteredProductMetrics.slice(chartOffset, chartOffset + 6);
    return slice.map(({ prod, breakdown }) => ({
      label: prod.name.length > 12 ? `${prod.name.slice(0, 12)}…` : prod.name,
      primary: Number(prod.sellingPrice.toFixed(2)),
      secondary: Number(breakdown.totalBaseCost.toFixed(2)),
    }));
  }, [filteredProductMetrics, chartOffset]);

  const handleOpenAdd = () => {
    if (isExpired) {
      toast.error(
        'Assinatura Expirada',
        'A criação de novos produtos requer regularização da assinatura. Seu catálogo de artigos religiosos e receitas continuam 100% preservados.'
      );
      return;
    }

    setFormData({
      name: '',
      category: 'Terços de Noiva',
      sku: 'PROD-' + Math.floor(1000 + Math.random() * 9000),
      description: '',
      image: '',
      productionTimeMin: 45,
      finalWeightG: 80,
      sellingPrice: 120,
      status: 'active',
      lossPercent: 5,
      laborHourlyRate: settings?.laborHourlyRate || 30,
      costEmbalagem: 2.5,
      costEnergia: 1.0,
      costFerramentas: 0.5,
      costOperacional: 2.0,
      targetMarginPercent: settings?.defaultMarginPercent || 50,
    });
    setCompositionItems([]);
    setTempMaterialId(activeInsumos[0]?.id || '');
    setTempQty(1);

    setCustomFeePix(0);
    setCustomFeeCard1x(3.5);
    setCustomFeeCard12x(12.0);
    setCustomFeeMarketplace(16.0);

    setCustomPricePix('');
    setCustomPriceCard1x('');
    setCustomPriceCard12x('');
    setCustomPriceMarketplace('');

    setActiveScreen('create');
  };

  const handleOpenEdit = (prod: Product) => {
    setSelectedProduct(prod);
    setFormData({
      name: prod.name,
      category: prod.category,
      sku: prod.sku,
      description: prod.description || '',
      image: prod.image || '',
      productionTimeMin: prod.productionTimeMin ?? 45,
      finalWeightG: prod.finalWeightG ?? 80,
      sellingPrice: prod.sellingPrice,
      status: prod.status,
      lossPercent: prod.lossPercent ?? 5,
      laborHourlyRate: prod.laborHourlyRate ?? (settings?.laborHourlyRate || 30),
      costEmbalagem: prod.costEmbalagem ?? 2.5,
      costEnergia: prod.costEnergia ?? 1.0,
      costFerramentas: prod.costFerramentas ?? 0.5,
      costOperacional: prod.costOperacional ?? 2.0,
      targetMarginPercent: prod.targetMarginPercent ?? (settings?.defaultMarginPercent || 50),
    });
    setCompositionItems([...(prod.composition || [])]);
    setTempMaterialId(activeInsumos[0]?.id || '');
    setTempQty(1);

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

    setActiveScreen('edit');
  };

  const handleAddCompositionItem = () => {
    if (!tempMaterialId) return;
    const mat = inventory.find((i) => i.id === tempMaterialId);
    if (!mat) return;

    const existing = compositionItems.find((item) => item.materialId === tempMaterialId);
    if (existing) {
      toast.warning(
        'Material duplicado',
        'Você já adicionou esta matéria-prima. Altere a quantidade na lista.'
      );
      return;
    }

    const cost = Number((tempQty * mat.unitValue).toFixed(2));
    setCompositionItems([...compositionItems, { materialId: tempMaterialId, quantity: tempQty, cost }]);
    toast.success('Insumo vinculado', `${mat.name} x ${tempQty} ${mat.unit}`);
  };

  const handleRemoveCompositionItem = (materialId: string) => {
    setCompositionItems(compositionItems.filter((item) => item.materialId !== materialId));
  };

  const handleUpdateCompQty = (materialId: string, newQty: number) => {
    const mat = inventory.find((i) => i.id === materialId);
    if (!mat) return;

    setCompositionItems(
      compositionItems.map((item) => {
        if (item.materialId === materialId) {
          return {
            ...item,
            quantity: newQty,
            cost: Number((newQty * mat.unitValue).toFixed(2)),
          };
        }
        return item;
      })
    );
  };

  const buildPaymentVariationsFromForm = (
    totalBaseCost: number,
    baseSellingPrice: number
  ): ProductPaymentVariation[] => {
    const methods = [
      { id: 'pix', label: 'Pix / Dinheiro (À Vista)', fee: customFeePix, priceStr: customPricePix },
      {
        id: 'card_1x',
        label: 'Cartão de Crédito (1x à Vista)',
        fee: customFeeCard1x,
        priceStr: customPriceCard1x,
      },
      {
        id: 'card_12x',
        label: 'Cartão Crédito (12x Sem Juros)',
        fee: customFeeCard12x,
        priceStr: customPriceCard12x,
      },
      {
        id: 'marketplace',
        label: 'Marketplace / Shopee / E-commerce',
        fee: customFeeMarketplace,
        priceStr: customPriceMarketplace,
      },
    ];

    return methods.map((m) => {
      const feeFrac = m.fee / 100;
      const taxCost = totalBaseCost * feeFrac;
      const totalCostWithTax = totalBaseCost + taxCost;

      let price = baseSellingPrice;
      const customVal = parseFloat(m.priceStr);
      if (!isNaN(customVal) && customVal > 0) {
        price = customVal;
      } else if (m.id !== 'pix' && baseSellingPrice > 0) {
        price = baseSellingPrice / (1 - Math.min(0.8, feeFrac));
      }

      const profit = price - totalCostWithTax;
      const marginPercent = price > 0 ? (profit / price) * 100 : 0;

      return {
        methodId: m.id,
        methodLabel: m.label,
        feePercent: m.fee,
        price: Number(price.toFixed(2)),
        taxCost: Number(taxCost.toFixed(2)),
        totalCostWithTax: Number(totalCostWithTax.toFixed(2)),
        profit: Number(profit.toFixed(2)),
        marginPercent: Number(marginPercent.toFixed(1)),
      };
    });
  };

  const handleSaveAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name || !formData.sku) {
      toast.error('Validação', 'Informe o nome e SKU do produto.');
      return;
    }

    const draft = { ...formData, composition: compositionItems };
    const b = calculateProductCostBreakdown(draft, inventory, settings);
    const variations = buildPaymentVariationsFromForm(b.totalBaseCost, formData.sellingPrice);

    addProduct({
      ...formData,
      composition: compositionItems,
      paymentVariations: variations,
    });

    toast.success(
      'Produto criado!',
      `O produto "${formData.name}" foi cadastrado com ficha técnica e custos.`
    );
    setActiveScreen('list');
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct) return;

    const draft = { ...formData, composition: compositionItems };
    const b = calculateProductCostBreakdown(draft, inventory, settings);
    const variations = buildPaymentVariationsFromForm(b.totalBaseCost, formData.sellingPrice);

    updateProduct(selectedProduct.id, {
      ...formData,
      composition: compositionItems,
      paymentVariations: variations,
    });

    toast.success(
      'Produto atualizado!',
      `Ficha técnica e custos de "${formData.name}" foram salvos.`
    );
    setActiveScreen('list');
  };

  const handleDelete = (id: string, name: string) => {
    setDeleteConfirm({ id, name });
  };

  const handleConfirmDelete = () => {
    if (!deleteConfirm) return;
    deleteProduct(deleteConfirm.id);
    toast.warning('Produto arquivado', `Produto "${deleteConfirm.name}" foi removido do catálogo ativo.`);
    setDeleteConfirm(null);
  };

  const handleViewDetail = (prod: Product) => {
    setSelectedProduct(prod);
    setDetailTab('bom');
    setActiveScreen('detail');
  };

  const liveDraft = { ...formData, composition: compositionItems };
  const liveCostBreakdown = calculateProductCostBreakdown(liveDraft, inventory, settings);
  const liveNetProfit = formData.sellingPrice - liveCostBreakdown.totalBaseCost;
  const liveMarginPercent =
    formData.sellingPrice > 0 ? (liveNetProfit / formData.sellingPrice) * 100 : 0;

  const fieldCls =
    'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] font-medium';

  // -------------------------------------------------------------
  // DEDICATED SCREEN: CREATE OR EDIT PRODUCT
  // -------------------------------------------------------------
  if (activeScreen === 'create' || activeScreen === 'edit') {
    const isEditMode = activeScreen === 'edit';

    return (
      <div className="space-y-6 pb-12 font-sans select-none animate-slide-in-up">
        <Card padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg-muted)]">
                <button
                  type="button"
                  onClick={() => setActiveScreen('list')}
                  className="hover:text-[var(--primary)] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Produtos (Composição)
                </button>
                <ChevronRight size={13} className="text-[var(--fg-subtle)]" />
                <span className="text-[var(--fg)] font-bold">
                  {isEditMode ? 'Editar Produto' : 'Cadastrar Novo Produto'}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--fg)] tracking-tight">
                {isEditMode
                  ? `Editar: ${formData.name || 'Produto'}`
                  : 'Novo Produto com Ficha Técnica & Composição'}
              </h2>
              <p className="text-xs text-[var(--fg-muted)] max-w-2xl">
                Defina matérias-primas (BOM), tempos de mão de obra artesanal, custos indiretos e preços por canal de venda.
              </p>
            </div>

            <div className="flex items-center gap-2.5 self-start sm:self-auto shrink-0">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveScreen('list')}
              >
                Voltar
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={isEditMode ? handleSaveEdit : handleSaveAdd}
                leftIcon={<Check size={15} />}
              >
                {isEditMode ? 'Salvar Alterações' : 'Salvar Produto'}
              </Button>
            </div>
          </div>
        </Card>

        <form onSubmit={isEditMode ? handleSaveEdit : handleSaveAdd}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
            {/* LEFT COLUMN */}
            <div className="lg:col-span-8 space-y-6">
              {/* CARD 1 */}
              <Card padding="lg" className="space-y-4">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[var(--primary-soft)] text-[var(--primary)] flex items-center justify-center">
                      <Sparkles size={16} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-[var(--fg)] tracking-tight">
                        1. Identificação do Artigo Religioso
                      </h3>
                      <p className="text-xs text-[var(--fg-muted)]">
                        Informações cadastrais, código SKU e valor comercial base
                      </p>
                    </div>
                  </div>
                  <span className="text-[11px] font-mono font-semibold text-[var(--fg-muted)]">
                    Obrigatório
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4 text-xs">
                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Nome do Produto *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                      placeholder="Ex: Terço de Noiva Imperial - Pérola Absoluta"
                      className={fieldCls}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">Categoria *</label>
                    <select
                      value={formData.category}
                      onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                      className={`${fieldCls} cursor-pointer`}
                    >
                      <option value="Terços de Noiva">Terços de Noiva</option>
                      <option value="Terços Tradicionais">Terços Tradicionais</option>
                      <option value="Pulseiras">Pulseiras</option>
                      <option value="Dezenas e Chaveiros">Dezenas e Chaveiros</option>
                      <option value="Artigos Religiosos">Artigos Religiosos</option>
                      <option value="Customizados">Customizados</option>
                      <option value="Outros">Outros</option>
                    </select>
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      SKU / Código do Produto *
                    </label>
                    <input
                      type="text"
                      required
                      value={formData.sku}
                      onChange={(e) => setFormData({ ...formData, sku: e.target.value })}
                      placeholder="PROD-1001"
                      className={`${fieldCls} font-mono font-bold`}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Preço Base de Venda / Pix (R$) *
                    </label>
                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      required
                      value={formData.sellingPrice}
                      onChange={(e) =>
                        setFormData({ ...formData, sellingPrice: Number(e.target.value) })
                      }
                      placeholder="120.00"
                      className={`${fieldCls} font-mono tabular-nums font-bold text-sm`}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Tempo de Produção (minutos)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={formData.productionTimeMin}
                      onChange={(e) =>
                        setFormData({ ...formData, productionTimeMin: Number(e.target.value) })
                      }
                      placeholder="45"
                      className={`${fieldCls} font-mono tabular-nums`}
                    />
                  </div>

                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Peso Final da Peça (gramas)
                    </label>
                    <input
                      type="number"
                      min="1"
                      value={formData.finalWeightG}
                      onChange={(e) =>
                        setFormData({ ...formData, finalWeightG: Number(e.target.value) })
                      }
                      placeholder="80"
                      className={`${fieldCls} font-mono tabular-nums`}
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      URL da Foto do Produto (opcional)
                    </label>
                    <input
                      type="text"
                      value={formData.image}
                      onChange={(e) => setFormData({ ...formData, image: e.target.value })}
                      placeholder="https://... ou /assets/..."
                      className={fieldCls}
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Descrição & Detalhes Artesanais
                    </label>
                    <textarea
                      rows={3}
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Descreva matérias-primas, acabamentos sacros, ocasião recomendada..."
                      className={fieldCls}
                    />
                  </div>
                </div>
              </Card>

              {/* CARD 2: BOM */}
              <Card padding="lg" className="space-y-4">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
                      <Layers size={16} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-[var(--fg)] tracking-tight">
                        2. Composição de Insumos (BOM - Ficha Técnica)
                      </h3>
                      <p className="text-xs text-[var(--fg-muted)]">
                        Vincule as matérias-primas do estoque consumidas na fabricação
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-[var(--fg-muted)]">
                    {compositionItems.length} insumo(s)
                  </span>
                </div>

                {/* Selector */}
                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-4 rounded-xl space-y-3 text-xs">
                  <div className="flex flex-col sm:flex-row items-stretch sm:items-end gap-3">
                    <div className="flex-1">
                      <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                        Selecionar Matéria-Prima do Estoque
                      </label>
                      <select
                        value={tempMaterialId}
                        onChange={(e) => setTempMaterialId(e.target.value)}
                        className={`${fieldCls} cursor-pointer`}
                      >
                        <option value="" disabled>
                          Selecione um insumo cadastrado...
                        </option>
                        {activeInsumos.map((i) => {
                          const unitCost = i.averageCost || i.unitValue || 0;
                          const avail = i.available ?? i.quantity;
                          const unitLabel = i.consumptionUnit || i.unit;
                          return (
                            <option key={i.id} value={i.id}>
                              {i.code ? `[${i.code}] ` : ''}
                              {i.name} · Custo: R$ {unitCost.toFixed(unitCost < 1 ? 4 : 2)}/{unitLabel}{' '}
                              · Disp: {avail} {unitLabel}
                            </option>
                          );
                        })}
                      </select>
                    </div>

                    <div className="w-full sm:w-36">
                      <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                        Qtd Necessária
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        value={tempQty}
                        onChange={(e) => setTempQty(Math.max(0.01, Number(e.target.value)))}
                        className={`${fieldCls} font-bold font-mono tabular-nums`}
                      />
                    </div>

                    <Button
                      type="button"
                      variant="primary"
                      size="md"
                      onClick={handleAddCompositionItem}
                      disabled={!tempMaterialId}
                      leftIcon={<Plus size={15} />}
                      className="shrink-0"
                    >
                      Vincular Insumo
                    </Button>
                  </div>

                  {(() => {
                    const selectedMat = inventory.find((i) => i.id === tempMaterialId);
                    if (!selectedMat) return null;
                    const unitCost = selectedMat.averageCost || selectedMat.unitValue || 0;
                    const avail = selectedMat.available ?? selectedMat.quantity;
                    const unitLabel = selectedMat.consumptionUnit || selectedMat.unit;
                    const itemComponentCost = tempQty * unitCost;
                    const lossFactor = 1 + (formData.lossPercent || 0) / 100;
                    const costWithLoss = itemComponentCost * lossFactor;
                    const isExceeding = tempQty > avail;

                    return (
                      <div className="bg-[var(--surface)] border border-[var(--border)] rounded-xl p-3 grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[11px]">
                        <div>
                          <span className="text-[var(--fg-subtle)] block text-[10px] uppercase font-semibold">
                            Insumo
                          </span>
                          <span className="font-semibold text-[var(--fg)] truncate block">
                            {selectedMat.code ? `[${selectedMat.code}] ` : ''}
                            {selectedMat.name}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--fg-subtle)] block text-[10px] uppercase font-semibold">
                            Custo Unitário
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {unitCost.toFixed(unitCost < 1 ? 4 : 2)}{' '}
                            <span className="text-[10px] text-[var(--fg-subtle)] font-normal">/ {unitLabel}</span>
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--fg-subtle)] block text-[10px] uppercase font-semibold">
                            Saldo Disponível
                          </span>
                          <span
                            className={`font-mono tabular-nums font-bold ${
                              avail <= 0
                                ? 'text-rose-600 dark:text-rose-400'
                                : isExceeding
                                ? 'text-amber-600 dark:text-amber-400'
                                : 'text-emerald-600 dark:text-emerald-400'
                            }`}
                          >
                            {avail} {unitLabel}
                          </span>
                        </div>
                        <div>
                          <span className="text-[var(--fg-subtle)] block text-[10px] uppercase font-semibold">
                            Custo Prev. ({formData.lossPercent}% perda)
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {costWithLoss.toFixed(costWithLoss < 1 ? 4 : 2)}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs bg-[var(--surface)]">
                  <div className="block sm:hidden divide-y divide-[var(--border-subtle)]">
                    {compositionItems.map((comp) => {
                      const mat = inventory.find((i) => i.id === comp.materialId);
                      return (
                        <div key={comp.materialId} className="p-3.5 space-y-2.5">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="font-semibold text-[var(--fg)] text-xs">
                                {mat?.name || 'Insumo'}
                              </p>
                              <p className="text-[10px] text-[var(--fg-subtle)] font-mono">
                                R$ {mat?.unitValue.toFixed(2)} por {mat?.unit}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleRemoveCompositionItem(comp.materialId)}
                              title="Remover insumo"
                              className="text-[var(--fg-subtle)] hover:text-rose-600 p-1.5 rounded-lg border border-[var(--border)] cursor-pointer"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>

                          <div className="flex items-center justify-between pt-1">
                            <div className="flex items-center gap-1.5">
                              <span className="text-[10px] font-semibold text-[var(--fg-muted)] uppercase">
                                Qtd:
                              </span>
                              <input
                                type="number"
                                step="0.01"
                                min="0.01"
                                value={comp.quantity}
                                onChange={(e) =>
                                  handleUpdateCompQty(comp.materialId, Number(e.target.value))
                                }
                                className="w-20 px-2 py-1 text-center border border-[var(--input-border)] rounded-lg text-[var(--fg)] font-bold font-mono tabular-nums bg-[var(--input-bg)]"
                              />
                              <span className="text-[10px] text-[var(--fg-subtle)]">{mat?.unit}</span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] font-mono text-[var(--fg-subtle)] block">
                                Subtotal
                              </span>
                              <span className="font-mono tabular-nums font-bold text-[var(--fg)] text-sm">
                                R$ {comp.cost.toFixed(2)}
                              </span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="hidden sm:grid grid-cols-12 px-4 py-2.5 bg-[var(--table-header)] font-semibold text-[var(--fg-muted)] uppercase text-[10.5px] tracking-wider">
                    <span className="col-span-6">Matéria-Prima</span>
                    <span className="col-span-2 text-center">Qtd Utilizada</span>
                    <span className="col-span-3 text-right">Subtotal</span>
                    <span className="col-span-1 text-right">Ação</span>
                  </div>

                  <div className="hidden sm:block divide-y divide-[var(--border-subtle)]">
                    {compositionItems.map((comp) => {
                      const mat = inventory.find((i) => i.id === comp.materialId);
                      return (
                        <div
                          key={comp.materialId}
                          className="grid grid-cols-12 items-center px-4 py-3 font-medium hover:bg-[var(--table-hover)] transition-colors"
                        >
                          <div className="col-span-6">
                            <p className="font-semibold text-[var(--fg)]">{mat?.name || 'Insumo'}</p>
                            <p className="text-[10px] text-[var(--fg-subtle)] font-mono">
                              R$ {mat?.unitValue.toFixed(2)} por {mat?.unit}
                            </p>
                          </div>

                          <div className="col-span-2 flex justify-center">
                            <input
                              type="number"
                              step="0.01"
                              min="0.01"
                              value={comp.quantity}
                              onChange={(e) =>
                                handleUpdateCompQty(comp.materialId, Number(e.target.value))
                              }
                              className="w-20 px-2 py-1 text-center border border-[var(--input-border)] rounded-lg text-[var(--fg)] font-bold font-mono tabular-nums bg-[var(--input-bg)]"
                            />
                          </div>

                          <div className="col-span-3 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {comp.cost.toFixed(2)}
                          </div>

                          <div className="col-span-1 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveCompositionItem(comp.materialId)}
                              title="Remover insumo da composição"
                              className="text-[var(--fg-subtle)] hover:text-rose-600 p-1 rounded-lg transition-colors cursor-pointer"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {compositionItems.length === 0 && (
                    <div className="p-8 text-center text-[var(--fg-subtle)] space-y-1">
                      <p className="text-xs font-medium">Nenhum insumo vinculado ainda.</p>
                      <p className="text-[11px]">
                        Adicione contas, pérolas, crucifixos ou entremeios acima para calcular o CMV real.
                      </p>
                    </div>
                  )}
                </div>

                <div className="flex justify-between items-center bg-[var(--surface-subtle)] p-4 rounded-xl border border-[var(--border)] text-xs">
                  <div>
                    <span className="text-[10.5px] font-semibold text-[var(--fg-muted)] block">
                      Custo Total dos Insumos Diretos
                    </span>
                    <span className="font-mono tabular-nums text-base font-bold text-[var(--fg)] mt-0.5 block">
                      R$ {liveCostBreakdown.materialsCost.toFixed(2)}
                    </span>
                  </div>
                  <div className="text-right">
                    <span className="text-[10.5px] font-semibold text-[var(--fg-muted)] block">
                      Perda Técnica Estimada ({formData.lossPercent}%)
                    </span>
                    <span className="font-mono tabular-nums text-base font-bold text-amber-600 dark:text-amber-400 mt-0.5 block">
                      + R$ {liveCostBreakdown.lossCost.toFixed(2)}
                    </span>
                  </div>
                </div>
              </Card>

              {/* CARD 3: Mão de Obra e Custos Indiretos */}
              <Card padding="lg" className="space-y-4">
                <div className="border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                  <div className="flex items-center gap-2.5">
                    <div className="w-8 h-8 rounded-xl bg-[var(--secondary-soft)] text-[var(--fg)] flex items-center justify-center">
                      <Clock size={16} />
                    </div>
                    <div>
                      <h3 className="font-bold text-base text-[var(--fg)] tracking-tight">
                        3. Mão de Obra e Custos Indiretos
                      </h3>
                      <p className="text-xs text-[var(--fg-muted)]">
                        Valor da hora artesanal e despesas operacionais por unidade
                      </p>
                    </div>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-bold text-[var(--primary)]">
                    Total: R${' '}
                    {(liveCostBreakdown.laborCost + liveCostBreakdown.indirectCostsTotal).toFixed(2)}
                  </span>
                </div>

                <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-xs">
                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Hora Artesã (R$)
                    </label>
                    <input
                      type="number"
                      step="0.5"
                      value={formData.laborHourlyRate}
                      onChange={(e) =>
                        setFormData({ ...formData, laborHourlyRate: Number(e.target.value) })
                      }
                      className={`${fieldCls} font-mono tabular-nums font-bold`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Embalagem (R$)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.costEmbalagem}
                      onChange={(e) =>
                        setFormData({ ...formData, costEmbalagem: Number(e.target.value) })
                      }
                      className={`${fieldCls} font-mono tabular-nums font-bold`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Energia (R$)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.costEnergia}
                      onChange={(e) =>
                        setFormData({ ...formData, costEnergia: Number(e.target.value) })
                      }
                      className={`${fieldCls} font-mono tabular-nums font-bold`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Ferramentas (R$)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.costFerramentas}
                      onChange={(e) =>
                        setFormData({ ...formData, costFerramentas: Number(e.target.value) })
                      }
                      className={`${fieldCls} font-mono tabular-nums font-bold`}
                    />
                  </div>
                  <div>
                    <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                      Operacional (R$)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={formData.costOperacional}
                      onChange={(e) =>
                        setFormData({ ...formData, costOperacional: Number(e.target.value) })
                      }
                      className={`${fieldCls} font-mono tabular-nums font-bold`}
                    />
                  </div>
                </div>
              </Card>
            </div>

            {/* RIGHT COLUMN */}
            <div className="lg:col-span-4 space-y-6">
              <Card padding="md" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-[var(--fg)]">Foto do Artigo</h4>
                  <span className="text-[11px] font-mono font-bold text-[var(--fg-subtle)]">
                    {formData.sku || 'SKU'}
                  </span>
                </div>

                <div className="w-full h-44 rounded-xl overflow-hidden bg-[var(--surface-subtle)] border border-[var(--border)] relative flex items-center justify-center">
                  {formData.image ? (
                    <img
                      src={formData.image}
                      alt={formData.name || 'Preview'}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="flex flex-col items-center justify-center text-[var(--fg-muted)] gap-1.5">
                      <div className="w-11 h-11 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] flex items-center justify-center text-[var(--primary)]">
                        <Sparkles size={20} />
                      </div>
                      <span className="text-xs font-medium text-[var(--fg-muted)]">
                        {formData.category}
                      </span>
                    </div>
                  )}
                </div>
              </Card>

              {/* DRE & Official Pricing Engine */}
              {(() => {
                const manufacturingCost =
                  liveCostBreakdown.materialsCost +
                  liveCostBreakdown.lossCost +
                  liveCostBreakdown.laborCost;
                const allocatedFixedCosts = liveCostBreakdown.indirectCostsTotal;
                const variableTaxesPercent = customFeePix || settings?.taxPercent || 0;
                const targetMarginPercent = formData.targetMarginPercent || 50;

                const officialPricing = calculateOfficialProductPrice({
                  manufacturingCost,
                  allocatedFixedCosts,
                  variableTaxesPercent,
                  targetMarginPercent,
                });

                const simPricing = calculateOfficialProductPrice({
                  manufacturingCost,
                  allocatedFixedCosts,
                  variableTaxesPercent: simulationTax,
                  targetMarginPercent: simulationMargin,
                });

                const isInvalid = !officialPricing.isValid;

                return (
                  <Card padding="lg" className="space-y-4">
                    <h4 className="font-bold text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
                      <span>DRE e Custeio Automático</span>
                      <Calculator size={16} className="text-[var(--accent)]" />
                    </h4>

                    <div className="space-y-2 text-xs">
                      <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                        <span className="text-[var(--fg-muted)]">Insumos Diretos (BOM):</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {liveCostBreakdown.materialsCost.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                        <span className="text-[var(--fg-muted)]">
                          Perda Técnica ({formData.lossPercent}%):
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {liveCostBreakdown.lossCost.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                        <span className="text-[var(--fg-muted)]">
                          Mão de Obra ({formData.productionTimeMin} min):
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {liveCostBreakdown.laborCost.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                        <span className="font-semibold text-[var(--fg-secondary)]">Custo de Fabricação:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {manufacturingCost.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                        <span className="text-[var(--fg-muted)]">Custos Indiretos Alocados:</span>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {allocatedFixedCosts.toFixed(2)}
                        </span>
                      </div>
                      <div className="flex justify-between py-2 text-sm font-bold border-t-2 border-[var(--border-strong)] text-[var(--fg)]">
                        <span>CUSTO TOTAL BASE:</span>
                        <span className="font-mono tabular-nums text-rose-600 dark:text-rose-400">
                          R$ {liveCostBreakdown.totalBaseCost.toFixed(2)}
                        </span>
                      </div>
                    </div>

                    {/* Featured Brand Surface for Selling Price Summary */}
                    <div className="p-4 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--fg)] space-y-2">
                      <div className="flex justify-between items-baseline">
                        <div>
                          <span className="text-xs font-medium text-[var(--fg-secondary)] block">
                            Preço de Venda Praticado
                          </span>
                          <span className="text-[10.5px] text-[var(--fg-muted)] font-mono">
                            Markup:{' '}
                            {liveCostBreakdown.totalBaseCost > 0
                              ? (
                                  ((formData.sellingPrice - liveCostBreakdown.totalBaseCost) /
                                    liveCostBreakdown.totalBaseCost) *
                                  100
                                ).toFixed(1)
                              : 0}
                            %
                          </span>
                        </div>
                        <span className="text-lg font-bold font-mono tabular-nums text-[var(--primary)]">
                          R$ {formData.sellingPrice.toFixed(2)}
                        </span>
                      </div>

                      <div className="flex justify-between items-center text-xs pt-2 border-t border-[var(--primary-soft-border)]">
                        <span className="font-medium text-[var(--fg-secondary)]">Lucro Líquido Estimado:</span>
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            liveNetProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          R$ {liveNetProfit.toFixed(2)} ({liveMarginPercent.toFixed(1)}%)
                        </span>
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] space-y-2.5 text-xs">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <Sliders size={14} className="text-[var(--accent)]" />
                          <span className="font-bold text-[var(--fg)]">Preço Sugerido Oficial</span>
                        </div>
                        <span className="text-[11px] font-mono text-[var(--fg-muted)] font-semibold">
                          Margem: {targetMarginPercent}%
                        </span>
                      </div>

                      {isInvalid ? (
                        <Alert variant="danger">
                          {officialPricing.errorMessage || 'Soma de taxas e margem excede 100%.'}
                        </Alert>
                      ) : (
                        <div className="flex items-center justify-between pt-1">
                          <div>
                            <span className="text-[var(--fg-subtle)] text-[10px] block font-mono">
                              Sugerido (Markup {officialPricing.markupPercent}%)
                            </span>
                            <span className="text-base font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                              R$ {officialPricing.suggestedPrice.toFixed(2)}
                            </span>
                          </div>
                          <Button
                            type="button"
                            size="xs"
                            variant="success"
                            onClick={() =>
                              setFormData({ ...formData, sellingPrice: officialPricing.suggestedPrice })
                            }
                          >
                            Aplicar Sugerido
                          </Button>
                        </div>
                      )}
                    </div>

                    {/* Simulação Comercial */}
                    <div className="border border-[var(--border)] rounded-xl p-3.5 space-y-2.5 bg-[var(--surface)] text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
                          <Sparkles size={13} className="text-[var(--primary)]" /> Simulação Comercial
                        </span>
                        <button
                          type="button"
                          onClick={() => setShowSimulator(!showSimulator)}
                          className="text-[11px] text-[var(--primary)] hover:underline font-semibold cursor-pointer"
                        >
                          {showSimulator ? 'Ocultar' : 'Simular Margens'}
                        </button>
                      </div>

                      {showSimulator && (
                        <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                                Margem (%)
                              </label>
                              <input
                                type="number"
                                min="1"
                                max="90"
                                value={simulationMargin}
                                onChange={(e) =>
                                  setSimulationMargin(
                                    Math.max(1, Math.min(90, Number(e.target.value)))
                                  )
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] font-bold font-mono text-xs text-[var(--fg)]"
                              />
                            </div>
                            <div>
                              <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                                Taxas (%)
                              </label>
                              <input
                                type="number"
                                min="0"
                                max="40"
                                value={simulationTax}
                                onChange={(e) =>
                                  setSimulationTax(Math.max(0, Math.min(40, Number(e.target.value))))
                                }
                                className="w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] font-bold font-mono text-xs text-[var(--fg)]"
                              />
                            </div>
                          </div>

                          <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-2.5 flex items-center justify-between">
                            <div>
                              <span className="text-[10px] text-[var(--fg-muted)] block font-semibold">
                                Preço Simulado
                              </span>
                              <span className="text-sm font-bold font-mono tabular-nums text-[var(--fg)]">
                                R$ {simPricing.suggestedPrice.toFixed(2)}
                              </span>
                            </div>
                            <div className="text-right">
                              <span className="text-[10px] text-[var(--fg-muted)] block font-semibold">
                                Lucro Simulado
                              </span>
                              <span className="text-xs font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400">
                                R$ {simPricing.estimatedNetProfit.toFixed(2)} ({simulationMargin}%)
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  </Card>
                );
              })()}

              {/* Payment Variations */}
              <Card padding="lg" className="space-y-3">
                <h4 className="font-bold text-sm text-[var(--fg)] flex items-center justify-between border-b border-[var(--border-subtle)] pb-2">
                  <span>Variações por Forma de Pagamento</span>
                  <CreditCard size={15} className="text-[var(--fg-subtle)]" />
                </h4>

                <div className="space-y-2.5 text-xs">
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                      Cartão à Vista 1x (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={customFeeCard1x}
                      onChange={(e) => setCustomFeeCard1x(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-mono tabular-nums font-bold text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                      Cartão Parcelado 12x (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={customFeeCard12x}
                      onChange={(e) => setCustomFeeCard12x(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-mono tabular-nums font-bold text-[var(--fg)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                      Marketplace / Shopee (%)
                    </label>
                    <input
                      type="number"
                      step="0.1"
                      value={customFeeMarketplace}
                      onChange={(e) => setCustomFeeMarketplace(Number(e.target.value))}
                      className="w-full px-3 py-1.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] font-mono tabular-nums font-bold text-[var(--fg)]"
                    />
                  </div>
                </div>
              </Card>

              <div className="pt-2 flex flex-col gap-2">
                <Button type="submit" variant="primary" size="lg" fullWidth leftIcon={<Check size={16} />}>
                  {isEditMode ? 'Salvar Alterações do Produto' : 'Cadastrar Produto no Catálogo'}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  fullWidth
                  onClick={() => setActiveScreen('list')}
                >
                  Cancelar e Voltar à Lista
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>
    );
  }

  // -------------------------------------------------------------
  // DEDICATED SCREEN: FICHA TÉCNICA & COMPOSIÇÃO DETALHADA
  // -------------------------------------------------------------
  if (activeScreen === 'detail' && selectedProduct) {
    const bd = calculateProductCostBreakdown(selectedProduct, inventory, settings);
    const netProfit = selectedProduct.sellingPrice - bd.totalBaseCost;
    const marginPercent =
      selectedProduct.sellingPrice > 0 ? (netProfit / selectedProduct.sellingPrice) * 100 : 0;

    return (
      <div className="space-y-6 pb-12 font-sans select-none animate-slide-in-up">
        <Card padding="md">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-xs font-semibold text-[var(--fg-muted)]">
                <button
                  type="button"
                  onClick={() => setActiveScreen('list')}
                  className="hover:text-[var(--primary)] transition-colors flex items-center gap-1 cursor-pointer"
                >
                  <ArrowLeft size={14} />
                  Produtos (Composição)
                </button>
                <ChevronRight size={13} className="text-[var(--fg-subtle)]" />
                <span className="text-[var(--fg)] font-bold">Ficha Técnica & DRE</span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-[var(--fg)] tracking-tight">
                {selectedProduct.name}
              </h2>
              <p className="text-xs text-[var(--fg-muted)] font-mono">
                SKU: <strong>{selectedProduct.sku}</strong> · Categoria:{' '}
                <strong>{selectedProduct.category}</strong>
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0 print:hidden">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setActiveScreen('list')}
              >
                Voltar ao Catálogo
              </Button>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => window.print()}
                leftIcon={<Printer size={14} />}
              >
                Imprimir Ficha
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={() => handleOpenEdit(selectedProduct)}
                leftIcon={<Edit3 size={14} />}
              >
                Editar Produto
              </Button>
            </div>
          </div>
        </Card>

        {/* Top KPIs Summary Bar */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--fg)] p-4 rounded-2xl shadow-[var(--shadow-card)]">
            <span className="text-xs font-medium text-[var(--fg-secondary)] block">
              Preço de Venda (Pix)
            </span>
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--primary)] mt-1 block">
              R$ {selectedProduct.sellingPrice.toFixed(2)}
            </span>
          </div>
          <Card padding="md">
            <span className="text-xs font-medium text-[var(--fg-muted)] block">Custo Total Base</span>
            <span className="text-xl font-bold font-mono tabular-nums text-[var(--fg)] mt-1 block">
              R$ {bd.totalBaseCost.toFixed(2)}
            </span>
          </Card>
          <Card padding="md">
            <span className="text-xs font-medium text-[var(--fg-muted)] block">Lucro Líquido Real</span>
            <span
              className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
                netProfit >= 0
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-rose-600 dark:text-rose-400'
              }`}
            >
              R$ {netProfit.toFixed(2)}
            </span>
          </Card>
          <Card padding="md">
            <span className="text-xs font-medium text-[var(--fg-muted)] block">Margem de Lucro</span>
            <span
              className={`text-xl font-bold font-mono tabular-nums mt-1 block ${
                marginPercent >= 30
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {marginPercent.toFixed(1)}%
            </span>
          </Card>
        </div>

        {/* Dedicated Tabs Navigation */}
        <Card padding="none" className="overflow-hidden">
          <div className="flex border-b border-[var(--border-subtle)] bg-[var(--table-header)] px-6 gap-2 text-xs font-semibold overflow-x-auto no-scrollbar">
            <button
              onClick={() => setDetailTab('bom')}
              className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                detailTab === 'bom'
                  ? 'border-[var(--primary)] text-[var(--primary)] font-bold bg-[var(--surface)]'
                  : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Layers size={14} />
              1. Composição de Insumos (BOM)
            </button>
            <button
              onClick={() => setDetailTab('indirects')}
              className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                detailTab === 'indirects'
                  ? 'border-[var(--primary)] text-[var(--primary)] font-bold bg-[var(--surface)]'
                  : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <Clock size={14} />
              2. Mão de Obra & Custos Indiretos
            </button>
            <button
              onClick={() => setDetailTab('payments')}
              className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
                detailTab === 'payments'
                  ? 'border-[var(--primary)] text-[var(--primary)] font-bold bg-[var(--surface)]'
                  : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <CreditCard size={14} />
              3. Tabela por Canal & Meio de Pagamento
            </button>
          </div>

          <div className="p-6">
            {detailTab === 'bom' && (
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 bg-[var(--surface-subtle)] p-4 rounded-xl border border-[var(--border)]">
                  <div>
                    <p className="text-[11px] font-semibold text-[var(--fg-muted)]">
                      Custo dos Insumos Diretos
                    </p>
                    <h4 className="text-xl font-bold font-mono tabular-nums text-[var(--fg)] mt-0.5">
                      R$ {bd.materialsCost.toFixed(2)}
                    </h4>
                  </div>
                  <div className="text-left sm:text-right">
                    <p className="text-[11px] font-semibold text-[var(--fg-muted)]">
                      + Margem de Perda ({bd.lossPercent}%)
                    </p>
                    <h4 className="text-xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-0.5">
                      R$ {bd.lossCost.toFixed(2)}
                    </h4>
                  </div>
                </div>

                <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs">
                  <div className="hidden sm:grid grid-cols-12 px-4 py-2.5 bg-[var(--table-header)] font-semibold text-[var(--fg-muted)] uppercase text-[10.5px] tracking-wider">
                    <span className="col-span-5">Matéria-Prima</span>
                    <span className="col-span-3">Custo Unit.</span>
                    <span className="col-span-2">Qtd Usada</span>
                    <span className="col-span-2 text-right">Custo Total</span>
                  </div>

                  {bd.materialsList.map((item, idx) => (
                    <React.Fragment key={idx}>
                      <div className="sm:hidden p-3.5 flex items-center justify-between gap-2 bg-[var(--surface)]">
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg)] truncate">{item.name}</p>
                          <p className="text-[10.5px] font-mono text-[var(--fg-muted)] mt-0.5">
                            {item.quantity} {item.unit} × R$ {item.unitValue.toFixed(2)}
                          </p>
                        </div>
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)] shrink-0">
                          R$ {item.totalCost.toFixed(2)}
                        </span>
                      </div>

                      <div className="hidden sm:grid grid-cols-12 items-center px-4 py-3 text-[var(--fg-secondary)] font-medium hover:bg-[var(--table-hover)]">
                        <span className="col-span-5 font-semibold text-[var(--fg)]">{item.name}</span>
                        <span className="col-span-3 font-mono tabular-nums text-[var(--fg-muted)]">
                          R$ {item.unitValue.toFixed(2)} / {item.unit}
                        </span>
                        <span className="col-span-2 font-mono tabular-nums">
                          {item.quantity} {item.unit}
                        </span>
                        <span className="col-span-2 font-mono tabular-nums font-bold text-[var(--fg)] text-right">
                          R$ {item.totalCost.toFixed(2)}
                        </span>
                      </div>
                    </React.Fragment>
                  ))}

                  {bd.materialsList.length === 0 && (
                    <p className="p-8 text-center text-[var(--fg-subtle)]">
                      Nenhuma matéria-prima cadastrada na composição deste produto.
                    </p>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'indirects' && (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[var(--surface-subtle)] p-5 rounded-xl border border-[var(--border)] space-y-3">
                  <h5 className="font-bold text-xs uppercase tracking-wider text-[var(--fg-secondary)] flex items-center gap-1.5">
                    <Clock size={15} className="text-[var(--accent)]" /> Mão de Obra Direta
                  </h5>
                  <div className="space-y-2 text-xs pt-1">
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Tempo de Fabricação:</span>
                      <span className="font-bold text-[var(--fg)] font-mono tabular-nums">
                        {bd.laborTimeMin} minutos
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Valor da Hora:</span>
                      <span className="font-bold text-[var(--fg)] font-mono tabular-nums">
                        R$ {bd.laborHourlyRate.toFixed(2)}/h
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold text-[var(--fg)]">
                      <span>Custo da Mão de Obra:</span>
                      <span className="font-mono tabular-nums">R$ {bd.laborCost.toFixed(2)}</span>
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--surface-subtle)] p-5 rounded-xl border border-[var(--border)] space-y-3">
                  <h5 className="font-bold text-xs uppercase tracking-wider text-[var(--fg-secondary)] flex items-center gap-1.5">
                    <Package size={15} className="text-[var(--accent)]" /> Custos Indiretos &
                    Operacionais
                  </h5>
                  <div className="space-y-1.5 text-xs pt-1">
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Embalagem:</span>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        R$ {bd.costEmbalagem.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Energia Elétrica:</span>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        R$ {bd.costEnergia.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Ferramentas & Desgaste:</span>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        R$ {bd.costFerramentas.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-[var(--fg-muted)]">Custos de Ateliê:</span>
                      <span className="font-mono tabular-nums text-[var(--fg)]">
                        R$ {bd.costOperacional.toFixed(2)}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-[var(--border-subtle)] text-sm font-bold text-[var(--fg)]">
                      <span>Total Custos Indiretos:</span>
                      <span className="font-mono tabular-nums">
                        R$ {bd.indirectCostsTotal.toFixed(2)}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {detailTab === 'payments' && (
              <div className="space-y-4">
                <p className="text-xs text-[var(--fg-muted)]">
                  Tabela de variação de preços e margem de contribuição conforme o canal e meio de pagamento.
                </p>
                <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs">
                  <div className="hidden sm:grid grid-cols-12 px-4 py-2.5 bg-[var(--table-header)] font-semibold text-[var(--fg-muted)] uppercase text-[10.5px] tracking-wider">
                    <span className="col-span-4">Meio de Pagamento</span>
                    <span className="col-span-2 text-center">Taxa (%)</span>
                    <span className="col-span-2 text-right">Preço Final</span>
                    <span className="col-span-2 text-right">Lucro Líq.</span>
                    <span className="col-span-2 text-right">Margem %</span>
                  </div>

                  {bd.paymentVariations.map((v) => (
                    <React.Fragment key={v.methodId}>
                      <div className="sm:hidden p-3.5 space-y-1.5 bg-[var(--surface)]">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-[var(--fg)] flex items-center gap-1.5">
                            <CreditCard size={13} className="text-[var(--accent)] shrink-0" />
                            {v.methodLabel}
                          </span>
                          <span className="font-mono tabular-nums font-bold text-[var(--fg)]">
                            R$ {v.appliedPrice.toFixed(2)}
                          </span>
                        </div>
                        <div className="flex items-center justify-between text-[10.5px] font-mono tabular-nums text-[var(--fg-muted)]">
                          <span>Taxa: {v.feePercent}%</span>
                          <span
                            className={
                              v.netProfit >= 0
                                ? 'text-emerald-700 dark:text-emerald-400 font-bold'
                                : 'text-rose-600 dark:text-rose-400 font-bold'
                            }
                          >
                            Lucro R$ {v.netProfit.toFixed(2)} ({v.marginPercent.toFixed(1)}%)
                          </span>
                        </div>
                      </div>

                      <div className="hidden sm:grid grid-cols-12 items-center px-4 py-3 font-medium hover:bg-[var(--table-hover)]">
                        <span className="col-span-4 font-semibold text-[var(--fg)] flex items-center gap-1.5">
                          <CreditCard size={13} className="text-[var(--accent)]" />
                          {v.methodLabel}
                        </span>
                        <span className="col-span-2 text-center font-mono tabular-nums text-[var(--fg-muted)]">
                          {v.feePercent}%
                        </span>
                        <span className="col-span-2 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                          R$ {v.appliedPrice.toFixed(2)}
                        </span>
                        <span
                          className={`col-span-2 text-right font-mono tabular-nums font-bold ${
                            v.netProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          R$ {v.netProfit.toFixed(2)}
                        </span>
                        <span
                          className={`col-span-2 text-right font-mono tabular-nums font-bold ${
                            v.marginPercent >= 30
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {v.marginPercent.toFixed(1)}%
                        </span>
                      </div>
                    </React.Fragment>
                  ))}
                </div>
              </div>
            )}
          </div>
        </Card>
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
        title="Produtos & Composição"
        subtitle="Catálogo de artigos sacros, fichas técnicas (BOM), tempos de bancada e rentabilidade real."
        search={search}
        onSearchChange={(val) => {
          setSearch(val);
          setProductsPage(1);
        }}
        searchPlaceholder="Buscar por nome, SKU ou categoria..."
        utilities={
          <div className="flex items-center gap-1 p-1 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
            <button
              type="button"
              onClick={() => setCatalogMode('grid')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                catalogMode === 'grid'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <LayoutGrid size={13} />
              <span>Vitrine</span>
            </button>
            <button
              type="button"
              onClick={() => setCatalogMode('table')}
              className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer transition-colors ${
                catalogMode === 'table'
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              <List size={13} />
              <span>Tabela</span>
            </button>
          </div>
        }
        primaryAction={
          <Button
            type="button"
            variant="primary"
            size="sm"
            onClick={handleOpenAdd}
            disabled={isExpired}
            title={
              isExpired
                ? 'Assinatura expirada: regularize para criar produtos'
                : 'Cadastrar Novo Produto'
            }
            leftIcon={<Plus size={14} />}
          >
            Novo Produto
          </Button>
        }
      />

      {/* 2. 4-CARD KPI STRIP */}
      <MotionReveal>
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          <VaultKpiSparkCard
            id="products-total"
            variant="obsidian"
            icon={<Package size={17} />}
            label="Total de Produtos"
            value={totalProducts}
            deltaText={`${withBomCount} com composição BOM (${withBomPct}%)`}
            trend={withBomPct >= 70 ? 'up' : 'neutral'}
            accentHex={chartColors.primary}
            sparkData={
              productMetrics.slice(0, 6).map((m) => m.prod.sellingPrice).length >= 2
                ? productMetrics.slice(0, 6).map((m) => m.prod.sellingPrice)
                : [80, 110, 95, 140, 125, 160]
            }
            onActionClick={() => {
              setOnlyNeedsReview(false);
              setSelectedCategory('all');
              setProductsPage(1);
            }}
          />

          <VaultKpiSparkCard
            id="products-avg-price"
            variant="light"
            icon={<DollarSign size={17} />}
            label="Preço Médio de Venda"
            value={`R$ ${avgSellingPrice.toLocaleString('pt-BR', {
              minimumFractionDigits: 2,
              maximumFractionDigits: 2,
            })}`}
            deltaText={`Custo base médio R$ ${avgBaseCost.toFixed(2)}`}
            trend={avgSellingPrice > avgBaseCost ? 'up' : 'down'}
            accentHex={chartColors.accent}
            sparkData={
              productMetrics.slice(0, 6).map((m) => m.netProfit).length >= 2
                ? productMetrics.slice(0, 6).map((m) => Math.max(0, m.netProfit))
                : [30, 55, 45, 70, 65, 90]
            }
          />

          <VaultKpiGaugeCard
            id="products-margin"
            icon={<Percent size={17} />}
            label="Margem Média Catálogo"
            value={`${avgMargin.toFixed(1)}%`}
            deltaText={
              reviewQueue.length > 0
                ? `${reviewQueue.length} produto(s) p/ revisar`
                : 'Todas as margens saudáveis'
            }
            trend={avgMargin >= 35 ? 'up' : 'down'}
            gaugePercent={Math.max(0, Math.min(100, avgMargin))}
            gaugeTopLabel={`${avgMargin.toFixed(0)}%`}
            gaugeBottomLabel="Margem"
            tone={avgMargin >= 35 ? 'emerald' : 'amber'}
            onActionClick={() => onNavigate?.('pricing')}
            actionTitle="Abrir Motor de Precificação"
          />

          <VaultKpiGaugeCard
            id="products-bom"
            icon={<Clock size={17} />}
            label="Tempo Médio de Montagem"
            value={`${avgProdTime} min`}
            deltaText={`${withBomPct}% dos SKUs com receita BOM`}
            trend="up"
            gaugePercent={withBomPct}
            gaugeTopLabel={`${withBomCount}`}
            gaugeBottomLabel="Com BOM"
            tone="indigo"
            onActionClick={() => {
              setOnlyNeedsReview((prev) => !prev);
              setProductsPage(1);
            }}
            active={onlyNeedsReview}
          />
        </div>
      </MotionReveal>

      {/* 3. MIDDLE ANALYTICAL & CATEGORY-TABBED SPLIT ROW */}
      <MotionReveal inView delay={0.04}>
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
          <div className="xl:col-span-6">
            <VaultSplineChartCard
              title="Preço de Venda vs Custo Base (BOM + MO)"
              subtitle="Margem bruta visual por produto do catálogo ativo"
              primaryLabel="Preço Venda (R$)"
              secondaryLabel="Custo Real (R$)"
              primaryColor={chartColors.primary}
              secondaryColor={chartColors.accent}
              data={splineData}
              valueFormatter={(v) => `R$ ${v.toFixed(0)}`}
              hasSliceNav={filteredProductMetrics.length > 6}
              onPrevSlice={() => setChartOffset((prev) => Math.max(0, prev - 4))}
              onNextSlice={() =>
                setChartOffset((prev) =>
                  prev + 6 < filteredProductMetrics.length ? prev + 4 : prev
                )
              }
            />
          </div>

          <Card padding="md" className="xl:col-span-6 flex flex-col justify-between">
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                    Categorias & Fichas Técnicas
                  </h3>
                  <p className="text-xs text-[var(--fg-muted)]">
                    Filtre por linha de artigos sacros ou acesse direto a composição
                  </p>
                </div>
                <Button
                  type="button"
                  size="xs"
                  variant="outline"
                  onClick={handleOpenAdd}
                  disabled={isExpired}
                >
                  + Novo
                </Button>
              </div>

              {/* Category Tag Pills */}
              <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                <button
                  type="button"
                  onClick={() => {
                    setSelectedCategory('all');
                    setOnlyNeedsReview(false);
                    setProductsPage(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                    selectedCategory === 'all' && !onlyNeedsReview
                      ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                      : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]'
                  }`}
                >
                  Todas ({activeProducts.length})
                </button>
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => {
                      setSelectedCategory(cat);
                      setOnlyNeedsReview(false);
                      setProductsPage(1);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      selectedCategory === cat
                        ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                        : 'bg-[var(--surface-subtle)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)] border border-[var(--border-subtle)]'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              {/* Compact High-Density Table */}
              <div className="border border-[var(--border)] rounded-xl overflow-hidden divide-y divide-[var(--border-subtle)]">
                <div className="hidden sm:grid grid-cols-12 px-3 py-2 bg-[var(--table-header)] text-[10px] font-semibold uppercase tracking-wider text-[var(--fg-muted)]">
                  <span className="col-span-5">Produto / SKU</span>
                  <span className="col-span-2 text-right">Custo</span>
                  <span className="col-span-2 text-right">Preço</span>
                  <span className="col-span-3 text-right">Ações</span>
                </div>
                {filteredProductMetrics.slice(0, 5).map(({ prod, breakdown }) => (
                  <React.Fragment key={prod.id}>
                    <div className="sm:hidden flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs hover:bg-[var(--table-hover)] transition-colors">
                      <div className="flex items-center gap-2.5 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Sparkles size={13} className="text-[var(--primary)]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg)] truncate">{prod.name}</p>
                          <p className="text-[10.5px] font-mono tabular-nums text-[var(--fg-muted)] mt-0.5">
                            Custo R$ {breakdown.totalBaseCost.toFixed(0)} ·{' '}
                            <strong className="text-[var(--fg)]">R$ {prod.sellingPrice.toFixed(0)}</strong>
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleViewDetail(prod)}
                          title="Ver Ficha Técnica"
                          className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Eye size={14} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(prod)}
                          title="Editar Produto"
                          className="w-9 h-9 flex items-center justify-center rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Edit3 size={14} />
                        </button>
                      </div>
                    </div>

                    <div className="hidden sm:grid grid-cols-12 items-center px-3 py-2.5 text-xs hover:bg-[var(--table-hover)] transition-colors">
                      <div className="col-span-5 flex items-center gap-2 min-w-0 pr-2">
                        <div className="w-7 h-7 rounded-lg bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
                          {prod.image ? (
                            <img
                              src={prod.image}
                              alt={prod.name}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <Sparkles size={12} className="text-[var(--primary)]" />
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-[var(--fg)] truncate">{prod.name}</p>
                          <p className="text-[10px] font-mono text-[var(--fg-subtle)] truncate">{prod.sku}</p>
                        </div>
                      </div>
                      <div className="col-span-2 text-right font-mono tabular-nums text-[var(--fg-secondary)]">
                        R$ {breakdown.totalBaseCost.toFixed(0)}
                      </div>
                      <div className="col-span-2 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                        R$ {prod.sellingPrice.toFixed(0)}
                      </div>
                      <div className="col-span-3 flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => handleViewDetail(prod)}
                          title="Ver Ficha Técnica"
                          className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Eye size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleOpenEdit(prod)}
                          title="Editar Produto"
                          className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                        >
                          <Edit3 size={12} />
                        </button>
                      </div>
                    </div>
                  </React.Fragment>
                ))}
                {filteredProductMetrics.length === 0 && (
                  <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                    Nenhum produto encontrado para o filtro atual.
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      </MotionReveal>

      {/* 4. FULL PRODUCT CATALOG (VITRINE GRID OR HIGH-DENSITY TABLE) */}
      {catalogMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {paginatedMetrics.map(({ prod, breakdown, netProfit, marginPercent }) => {
            const card12xVar = breakdown.paymentVariations.find((v) => v.methodId === 'card_12x');

            return (
              <Card
                key={prod.id}
                padding="none"
                hoverable
                className="overflow-hidden flex flex-col justify-between group"
              >
                <div>
                  <div className="relative h-44 w-full bg-[var(--surface-subtle)] overflow-hidden flex items-center justify-center">
                    {prod.image ? (
                      <img
                        src={prod.image}
                        alt={prod.name}
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-[var(--surface-subtle)] p-4">
                        <Sparkles size={26} className="text-[var(--primary)] mb-1 opacity-75" />
                        <span className="text-[11px] font-semibold text-[var(--fg-muted)]">
                          {prod.category}
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/75 via-slate-950/15 to-transparent pointer-events-none" />

                    <div className="absolute top-3 left-3">
                      <span className="px-2 py-0.5 rounded-md bg-[var(--surface)]/95 text-[10px] font-bold text-[var(--fg)] font-mono tracking-wider shadow-xs border border-[var(--border)]">
                        {prod.sku}
                      </span>
                    </div>

                    <div className="absolute bottom-3 left-3 right-3 flex justify-between items-end">
                      <div>
                        <span className="text-[10px] font-semibold text-white/85 block">
                          Preço Base (Pix)
                        </span>
                        <span className="text-white text-lg font-bold font-mono tabular-nums">
                          R${' '}
                          {prod.sellingPrice.toLocaleString('pt-BR', {
                            minimumFractionDigits: 2,
                            maximumFractionDigits: 2,
                          })}
                        </span>
                      </div>

                      {card12xVar && (
                        <div className="text-right bg-slate-900/75 backdrop-blur-xs px-2.5 py-1 rounded-lg border border-white/15">
                          <span className="text-[9.5px] font-medium text-white/80 block">
                            12x Sem Juros
                          </span>
                          <span className="text-emerald-300 text-xs font-mono tabular-nums font-bold">
                            R$ {card12xVar.appliedPrice.toFixed(2)}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="p-5 space-y-3">
                    <div>
                      <span className="text-[11px] font-semibold text-[var(--fg-muted)]">
                        {prod.category}
                      </span>
                      <h3 className="font-bold text-base text-[var(--fg)] mt-0.5 line-clamp-1">
                        {prod.name}
                      </h3>
                      <p className="text-xs text-[var(--fg-muted)] mt-1 line-clamp-2 h-8 leading-normal">
                        {prod.description || 'Sem descrição informada.'}
                      </p>
                    </div>

                    <div className="grid grid-cols-3 gap-2 bg-[var(--surface-subtle)] p-3 rounded-xl border border-[var(--border)] text-center">
                      <div>
                        <p className="text-[10px] font-semibold text-[var(--fg-subtle)]">Custo Real</p>
                        <p className="text-xs font-bold font-mono tabular-nums text-[var(--fg-secondary)] mt-0.5">
                          R$ {breakdown.totalBaseCost.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-[var(--fg-subtle)]">Lucro Líq.</p>
                        <p
                          className={`text-xs font-bold font-mono tabular-nums mt-0.5 ${
                            netProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          R$ {netProfit.toFixed(2)}
                        </p>
                      </div>
                      <div>
                        <p className="text-[10px] font-semibold text-[var(--fg-subtle)]">Margem</p>
                        <p
                          className={`text-xs font-bold font-mono tabular-nums mt-0.5 ${
                            netProfit >= 0
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          {marginPercent.toFixed(1)}%
                        </p>
                      </div>
                    </div>

                    <div className="flex justify-between text-[11px] font-medium text-[var(--fg-muted)] pt-1">
                      <span className="flex items-center gap-1 font-mono tabular-nums">
                        <Clock size={12} className="text-[var(--fg-subtle)]" /> {prod.productionTimeMin} min
                      </span>
                      <span className="flex items-center gap-1 font-mono tabular-nums">
                        <Layers size={12} className="text-[var(--fg-subtle)]" />{' '}
                        {prod.composition?.length || 0} insumos BOM
                      </span>
                    </div>
                  </div>
                </div>

                <div className="p-4 border-t border-[var(--border-subtle)] flex items-center justify-between gap-2 bg-[var(--surface-subtle)]">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => handleViewDetail(prod)}
                    leftIcon={<Eye size={13} />}
                  >
                    Ficha Técnica & DRE
                  </Button>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleOpenEdit(prod)}
                      className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-[var(--surface-hover)] text-[var(--fg-muted)] hover:text-[var(--fg)] cursor-pointer transition-all"
                      title="Editar Produto"
                    >
                      <Edit3 size={13} />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(prod.id, prod.name)}
                      className="w-9 h-9 sm:w-7 sm:h-7 flex items-center justify-center rounded-lg border border-[var(--border)] bg-[var(--surface)] hover:bg-rose-500/10 text-[var(--fg-muted)] hover:text-rose-600 cursor-pointer transition-all"
                      title="Arquivar Produto"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}

          {filteredProductMetrics.length === 0 && (
            <div className="col-span-1 md:col-span-2 lg:col-span-3">
              <EmptyState
                icon={<Package size={32} className="text-[var(--fg-subtle)]" />}
                title="Nenhum produto encontrado"
                description="Nenhum produto cadastrado corresponde aos critérios ou categoria selecionada."
                action={
                  <Button
                    onClick={handleOpenAdd}
                    disabled={isExpired}
                    size="sm"
                    variant="primary"
                    leftIcon={<Plus size={14} />}
                  >
                    Cadastrar Primeiro Produto
                  </Button>
                }
              />
            </div>
          )}
        </div>
      ) : (
        <Card padding="none" className="overflow-hidden">
          {/* Mobile Product Cards (< md) */}
          <div className="block md:hidden divide-y divide-[var(--border-subtle)]">
            {paginatedMetrics.map(({ prod, breakdown, marginPercent }) => (
              <div key={prod.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[10px] font-mono font-bold text-[var(--fg-muted)]">{prod.sku}</span>
                      <span className="text-[10px] text-[var(--fg-subtle)]">· {prod.category}</span>
                    </div>
                    <h4 className="font-bold text-xs text-[var(--fg)] mt-0.5 truncate">{prod.name}</h4>
                  </div>
                  <span
                    className={`text-xs font-mono tabular-nums font-bold shrink-0 ${
                      marginPercent >= 30
                        ? 'text-emerald-700 dark:text-emerald-400'
                        : 'text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {marginPercent.toFixed(1)}%
                  </span>
                </div>

                <div className="grid grid-cols-3 gap-2 bg-[var(--surface-subtle)] p-2.5 rounded-xl text-center border border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[9.5px] text-[var(--fg-subtle)] block">BOM</span>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg-secondary)]">
                      {prod.composition?.length || 0} itens
                    </span>
                  </div>
                  <div>
                    <span className="text-[9.5px] text-[var(--fg-subtle)] block">Custo Real</span>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg-secondary)]">
                      R$ {breakdown.totalBaseCost.toFixed(2)}
                    </span>
                  </div>
                  <div>
                    <span className="text-[9.5px] text-[var(--fg-subtle)] block">Preço (Pix)</span>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg)]">
                      R$ {prod.sellingPrice.toFixed(2)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-1">
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    className="flex-1"
                    onClick={() => handleViewDetail(prod)}
                    leftIcon={<Eye size={13} />}
                  >
                    Ficha Técnica
                  </Button>
                  <button
                    type="button"
                    onClick={() => handleOpenEdit(prod)}
                    title="Editar"
                    className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] cursor-pointer"
                  >
                    <Edit3 size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDelete(prod.id, prod.name)}
                    title="Arquivar"
                    className="w-9 h-9 flex items-center justify-center rounded-xl border border-[var(--border)] text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 cursor-pointer"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
          </div>

          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] bg-[var(--table-header)] text-[10.5px] font-semibold text-[var(--fg-muted)] uppercase tracking-wider">
                  <th className="py-3 px-4">SKU</th>
                  <th className="py-3 px-4">Produto</th>
                  <th className="py-3 px-4">Categoria</th>
                  <th className="py-3 px-4 text-center">BOM</th>
                  <th className="py-3 px-4 text-right">Custo Real</th>
                  <th className="py-3 px-4 text-right">Preço (Pix)</th>
                  <th className="py-3 px-4 text-right">Margem</th>
                  <th className="py-3 px-4 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {paginatedMetrics.map(({ prod, breakdown, marginPercent }) => (
                  <tr key={prod.id} className="hover:bg-[var(--table-hover)] transition-colors">
                    <td className="py-3 px-4 font-mono font-bold text-[var(--fg-muted)]">{prod.sku}</td>
                    <td className="py-3 px-4 font-semibold text-[var(--fg)]">{prod.name}</td>
                    <td className="py-3 px-4 text-[var(--fg-secondary)]">{prod.category}</td>
                    <td className="py-3 px-4 text-center font-mono tabular-nums text-[var(--fg-secondary)]">
                      {prod.composition?.length || 0}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-[var(--fg-secondary)]">
                      R$ {breakdown.totalBaseCost.toFixed(2)}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                      R$ {prod.sellingPrice.toFixed(2)}
                    </td>
                    <td
                      className={`py-3 px-4 text-right font-mono tabular-nums font-bold ${
                        marginPercent >= 30
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : 'text-amber-700 dark:text-amber-400'
                      }`}
                    >
                      {marginPercent.toFixed(1)}%
                    </td>
                    <td className="py-3 px-4 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          onClick={() => handleViewDetail(prod)}
                          className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                          title="Ficha Técnica"
                        >
                          <Eye size={13} />
                        </button>
                        <button
                          onClick={() => handleOpenEdit(prod)}
                          className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-[var(--surface-hover)] hover:text-[var(--fg)] cursor-pointer"
                          title="Editar"
                        >
                          <Edit3 size={13} />
                        </button>
                        <button
                          onClick={() => handleDelete(prod.id, prod.name)}
                          className="p-1.5 rounded-lg border border-[var(--border)] text-[var(--fg-muted)] hover:bg-rose-500/10 hover:text-rose-600 cursor-pointer"
                          title="Arquivar"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Pagination
        currentPage={productsPage}
        totalPages={Math.ceil(filteredProductMetrics.length / productsPerPage)}
        totalItems={filteredProductMetrics.length}
        itemsPerPage={productsPerPage}
        onPageChange={setProductsPage}
        onItemsPerPageChange={(val) => {
          setProductsPerPage(val);
          setProductsPage(1);
        }}
        labelSingular="produto"
        labelPlural="produtos"
      />

      {/* 5. BOTTOM 3-COLUMN ACTIONABLE BENTO */}
      <MotionReveal inView delay={0.05}>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-5 items-stretch">
          <Card padding="md" className="md:col-span-2 lg:col-span-5 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Maiores Margens do Catálogo
              </h3>
              <span className="text-xs font-mono text-[var(--fg-subtle)]">Top {topMarginProducts.length}</span>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] border border-[var(--border)] rounded-xl overflow-hidden">
              {topMarginProducts.map(({ prod, netProfit, marginPercent }) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => handleViewDetail(prod)}
                  className="w-full px-3.5 py-2.5 flex items-center justify-between text-xs hover:bg-[var(--table-hover)] transition-colors cursor-pointer text-left"
                >
                  <div className="min-w-0 pr-2">
                    <p className="font-semibold text-[var(--fg)] truncate">{prod.name}</p>
                    <p className="text-[10.5px] font-mono text-[var(--fg-muted)]">
                      Lucro R$ {netProfit.toFixed(2)}
                    </p>
                  </div>
                  <span className="font-mono tabular-nums font-bold text-emerald-700 dark:text-emerald-400 shrink-0">
                    {marginPercent.toFixed(1)}%
                  </span>
                </button>
              ))}
              {topMarginProducts.length === 0 && (
                <div className="p-6 text-center text-xs text-[var(--fg-subtle)]">
                  Cadastre produtos para analisar a rentabilidade.
                </div>
              )}
            </div>
          </Card>

          <div className="md:col-span-1 lg:col-span-3">
            <VaultRecommendationCard
              title="Otimizador de Margem"
              description={
                reviewQueue.length > 0
                  ? 'Itens sem composição BOM ou abaixo da margem mínima configurada.'
                  : 'Todos os produtos ativos possuem composição e margem saudável.'
              }
              metricValue={`${reviewQueue.length} ${reviewQueue.length === 1 ? 'Produto' : 'Produtos'}`}
              metricLabel={`Média ${avgMargin.toFixed(0)}%`}
              trendData={productMetrics.slice(0, 6).map((m) => Math.max(5, m.marginPercent))}
              primaryLabel="Motor de Preços"
              onPrimaryClick={() => {
                if (onNavigate) onNavigate('pricing');
                else handleOpenAdd();
              }}
              secondaryLabel="Filtrar Revisão"
              onSecondaryClick={() => {
                setOnlyNeedsReview((prev) => !prev);
                setProductsPage(1);
              }}
            />
          </div>

          <Card padding="md" className="md:col-span-1 lg:col-span-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm sm:text-base font-bold text-[var(--fg)] tracking-tight">
                Atenção na Composição
              </h3>
              <button
                type="button"
                onClick={() => {
                  setOnlyNeedsReview(true);
                  setProductsPage(1);
                }}
                className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] flex items-center gap-1 cursor-pointer"
              >
                <span>Ver Todos</span>
                <ArrowRight size={12} />
              </button>
            </div>

            <div className="space-y-2">
              {reviewQueue.slice(0, 4).map(({ prod, hasBom, marginPercent }) => (
                <div
                  key={prod.id}
                  className="flex items-center justify-between gap-2 p-2.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-[var(--fg)] truncate">{prod.name}</p>
                    <p className="text-[10.5px] font-mono text-amber-700 dark:text-amber-400">
                      {!hasBom ? 'Sem receita BOM' : `Margem ${marginPercent.toFixed(1)}%`}
                    </p>
                  </div>
                  <Button
                    type="button"
                    size="xs"
                    variant="outline"
                    onClick={() => handleOpenEdit(prod)}
                  >
                    Ajustar
                  </Button>
                </div>
              ))}
              {reviewQueue.length === 0 && (
                <div className="py-8 text-center text-xs text-[var(--fg-subtle)]">
                  Catálogo 100% estruturado e com margem adequada.
                </div>
              )}
            </div>
          </Card>
        </div>
      </MotionReveal>

      <ConfirmDialog
        isOpen={Boolean(deleteConfirm)}
        onClose={() => setDeleteConfirm(null)}
        onConfirm={handleConfirmDelete}
        title="Confirmar Arquivamento"
        description={
          <>
            Deseja realmente arquivar o produto{' '}
            <strong className="text-[var(--fg)]">"{deleteConfirm?.name}"</strong>? Ele não aparecerá no catálogo ativo.
          </>
        }
        confirmText="Arquivar Produto"
        variant="danger"
      />
    </div>
  );
};
