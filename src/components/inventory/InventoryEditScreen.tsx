import React, { useState, useMemo } from 'react';
import { InventoryItem } from '../../types/erp';
import {
  ArrowLeft,
  Edit3,
  Check,
  DollarSign,
  Layers,
  Tag,
  ShieldCheck,
  Sparkles,
  Image as ImageIcon,
  Upload,
} from 'lucide-react';
import { Button, Card } from '../ui';
import { toast } from '../Toast';
import {
  PURCHASE_UNITS,
  STOCK_UNITS,
  CONSUMPTION_UNITS,
  calculateAcquisitionBreakdown,
  calculateComponentCostWithLoss,
} from '../../utils/units';

export interface InventoryEditScreenProps {
  item: InventoryItem;
  onBack: () => void;
  onSave: (id: string, updates: Partial<InventoryItem>) => void;
  categories: string[];
}

const fieldClass =
  'w-full px-3.5 py-2 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-all';

export const InventoryEditScreen: React.FC<InventoryEditScreenProps> = ({
  item,
  onBack,
  onSave,
  categories,
}) => {
  const [name, setName] = useState(item.name || '');
  const [category, setCategory] = useState(item.category || categories[0] || 'Contas e Pérolas');
  const [code, setCode] = useState(item.code || '');
  const [materialType, setMaterialType] = useState(item.materialType || 'ABS');
  const [dimensions, setDimensions] = useState(item.dimensions || '8 mm');
  const [supplier, setSupplier] = useState(item.supplier || '');
  const [purchaseUrl, setPurchaseUrl] = useState(item.purchaseUrl || '');
  const [imageUrl, setImageUrl] = useState(item.imageUrl || '');
  const [description, setDescription] = useState(item.description || '');
  const [notes] = useState(item.notes || '');
  const [status] = useState<'active' | 'inactive'>(item.status || 'active');

  const [purchaseUnit, setPurchaseUnit] = useState(item.purchaseUnit || 'pacote');
  const [stockUnit, setStockUnit] = useState(item.stockUnit || item.unit || 'unidade');
  const [consumptionUnit, setConsumptionUnit] = useState(item.consumptionUnit || item.unit || 'unidade');

  const [packageQty, setPackageQty] = useState<number>(item.packageQty || item.quantity || 100);
  const [packageWeightG, setPackageWeightG] = useState<number>(item.packageWeightG || item.weightG || 0);
  const [quantityOrigin, setQuantityOrigin] = useState<'estimado' | 'fornecedor' | 'conferido'>(
    item.quantityOrigin || 'conferido'
  );
  const [conversionFactorOrigin] = useState<'estimado' | 'fornecedor' | 'conferido'>(
    item.conversionFactorOrigin || 'fornecedor'
  );

  const [purchasePrice, setPurchasePrice] = useState<number>(
    item.purchasePrice || item.unitValue * (item.packageQty || 1) || 50
  );
  const [discountCost, setDiscountCost] = useState<number>(item.discountCost || 0);
  const [freightCost, setFreightCost] = useState<number>(item.freightCost || 0);
  const [taxCost, setTaxCost] = useState<number>(item.taxCost || 0);
  const [additionalExpenses, setAdditionalExpenses] = useState<number>(item.additionalExpenses || 0);

  const [quantity, setQuantity] = useState<number>(item.quantity || 0);
  const [minQuantity, setMinQuantity] = useState<number>(item.minQuantity || 10);
  const [reorderPoint, setReorderPoint] = useState<number>(item.reorderPoint || item.minQuantity * 1.5 || 25);

  const breakdown = useMemo(() => {
    return calculateAcquisitionBreakdown({
      purchasePrice,
      freightCost,
      discountCost,
      taxCost,
      additionalExpenses,
      packageQty,
      packageWeightG,
      purchaseUnit,
      stockUnit,
      consumptionUnit,
    });
  }, [
    purchasePrice,
    freightCost,
    discountCost,
    taxCost,
    additionalExpenses,
    packageQty,
    packageWeightG,
    purchaseUnit,
    stockUnit,
    consumptionUnit,
  ]);

  const unitCostToApply = breakdown.unitCost > 0 ? breakdown.unitCost : item.unitValue;

  const simulation = useMemo(() => {
    return calculateComponentCostWithLoss(30, unitCostToApply, 2);
  }, [unitCostToApply]);

  const handleImageFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(16, Math.round(img.width * scale));
        canvas.height = Math.max(16, Math.round(img.height * scale));
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          const mime = file.type === 'image/png' ? 'image/png' : 'image/webp';
          setImageUrl(canvas.toDataURL(mime, 0.88));
        }
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim() || !code.trim()) {
      toast.error('Validação', 'Preencha o nome e o código do insumo.');
      return;
    }

    const reserved = item.reserved || 0;
    if (quantity < reserved) {
      toast.error(
        'Saldo Comprometido',
        `O saldo físico (${quantity}) não pode ser inferior à quantidade atualmente reservada (${reserved} ${item.unit}) para orçamentos e pedidos.`
      );
      return;
    }

    const updates: Partial<InventoryItem> = {
      name: name.trim(),
      category,
      code: code.trim(),
      description: description.trim(),
      supplier: supplier.trim(),
      unit: stockUnit,
      weightG: breakdown.weightPerUnitG || item.weightG,
      quantity,
      minQuantity,
      reorderPoint,
      unitValue: unitCostToApply,
      averageCost: unitCostToApply,
      notes: notes.trim(),
      status,
      imageUrl: imageUrl.trim(),
      materialType: materialType.trim(),
      dimensions: dimensions.trim(),
      purchaseUrl: purchaseUrl.trim(),
      purchaseUnit,
      stockUnit,
      consumptionUnit,
      packageQty,
      packageWeightG,
      quantityOrigin,
      conversionFactor: packageQty > 0 ? packageQty : 1,
      conversionFactorOrigin,
      purchasePrice,
      freightCost,
      discountCost,
      taxCost,
      additionalExpenses,
      totalAcquisitionCost: breakdown.totalAcquisitionCost,
      available: Math.max(0, quantity - reserved),
      updatedAt: new Date().toISOString(),
    };

    onSave(item.id, updates);
  };

  return (
    <div className="space-y-6 pb-12 select-none animate-slide-in-up">
      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBack}
              className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer mb-1"
            >
              <ArrowLeft size={14} />
              Voltar ao Almoxarifado
            </button>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)] flex items-center gap-2">
              <Edit3 className="text-[var(--primary)]" size={22} />
              Editar Ficha: {item.name}
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Código SKU: <strong className="font-mono text-[var(--fg)]">{item.code}</strong> • Categoria:{' '}
              <strong className="text-[var(--fg)]">{item.category}</strong>
            </p>
          </div>

          <Button
            variant="outline"
            size="sm"
            onClick={onBack}
            leftIcon={<ArrowLeft size={14} />}
          >
            Cancelar e Voltar
          </Button>
        </div>
      </Card>

      <form onSubmit={handleSubmit} className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 space-y-6">
          <Card padding="lg" className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-bold tracking-tight text-base text-[var(--fg)] flex items-center gap-2">
                <Tag size={18} className="text-[var(--primary)]" />
                1. Identificação do Insumo
              </h3>
              <span className="text-[11px] text-[var(--fg-subtle)] font-mono">Dados Cadastrais</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Nome da Matéria-Prima / Insumo *
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className={`${fieldClass} py-2.5 font-semibold`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Código SKU / Referência *
                </label>
                <input
                  type="text"
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className={`${fieldClass} font-mono font-bold`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Categoria
                </label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className={fieldClass}
                >
                  {categories.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                  <option value="Metais e Entremeios">Metais e Entremeios</option>
                  <option value="Cruzes e Crucifixos">Cruzes e Crucifixos</option>
                  <option value="Cordões e Fios">Cordões e Fios</option>
                  <option value="Embalagens e Sacos">Embalagens e Sacos</option>
                  <option value="Cristais e Pedras">Cristais e Pedras</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Material
                </label>
                <input
                  type="text"
                  placeholder="Ex: ABS, Cristal, Metal Ouro Velho"
                  value={materialType}
                  onChange={(e) => setMaterialType(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Dimensões / Calibre
                </label>
                <input
                  type="text"
                  placeholder="Ex: 8 mm, 10 mm, 45x30 mm"
                  value={dimensions}
                  onChange={(e) => setDimensions(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Fornecedor
                </label>
                <input
                  type="text"
                  value={supplier}
                  onChange={(e) => setSupplier(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Link de Compra (Shopee ou Loja)
                </label>
                <input
                  type="url"
                  placeholder="https://shopee.com.br/produto/..."
                  value={purchaseUrl}
                  onChange={(e) => setPurchaseUrl(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div className="sm:col-span-2 space-y-2">
                <label className="block text-xs font-semibold text-[var(--fg-secondary)]">
                  Fotografia do Insumo (URL ou Upload · usada no Studio Virtual)
                </label>
                <div className="flex flex-wrap items-center gap-2">
                  <input
                    type="text"
                    value={imageUrl}
                    onChange={(e) => setImageUrl(e.target.value)}
                    placeholder="https://... ou envie uma foto local"
                    className={`${fieldClass} flex-1 min-w-0 sm:min-w-[200px]`}
                  />
                  <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-[var(--primary-soft-border)] bg-[var(--primary-soft)] hover:opacity-90 text-[var(--primary)] text-xs font-semibold cursor-pointer transition-opacity whitespace-nowrap">
                    <Upload size={14} />
                    <span>Enviar Foto</span>
                    <input type="file" accept="image/*" onChange={handleImageFileUpload} className="hidden" />
                  </label>
                  {imageUrl && (
                    <button
                      type="button"
                      onClick={() => setImageUrl('')}
                      className="px-2.5 py-2 rounded-xl border border-[var(--border)] text-xs text-[var(--fg-muted)] hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                    >
                      Limpar
                    </button>
                  )}
                </div>
                {imageUrl && (
                  <div className="flex items-center gap-3 p-2 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)]">
                    <img
                      src={imageUrl}
                      alt="Prévia do insumo"
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-contain bg-[var(--surface)] border border-[var(--border)]"
                    />
                    <span className="text-[11px] text-[var(--fg-muted)]">
                      Prévia carregada para recorte automático no Studio Virtual
                    </span>
                  </div>
                )}
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Descrição e Observações
                </label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
          </Card>

          <Card padding="lg" className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-bold tracking-tight text-base text-[var(--fg)] flex items-center gap-2">
                <Layers size={18} className="text-[var(--primary)]" />
                2. Unidades de Medida e Conversões Inteligentes
              </h3>
              <span className="text-[11px] text-[var(--fg-subtle)] font-mono">Unidades</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  1. Unidade de Compra
                </label>
                <select
                  value={purchaseUnit}
                  onChange={(e) => setPurchaseUnit(e.target.value)}
                  className={fieldClass}
                >
                  {PURCHASE_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>{u.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  2. Unidade de Estoque
                </label>
                <select
                  value={stockUnit}
                  onChange={(e) => setStockUnit(e.target.value)}
                  className={fieldClass}
                >
                  {STOCK_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>{u.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  3. Unidade de Consumo (BOM)
                </label>
                <select
                  value={consumptionUnit}
                  onChange={(e) => setConsumptionUnit(e.target.value)}
                  className={fieldClass}
                >
                  {CONSUMPTION_UNITS.map((u) => (
                    <option key={u.id} value={u.id}>{u.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs pt-2">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Quantidade p/ Embalagem ({stockUnit})
                </label>
                <input
                  type="number"
                  min="0.001"
                  step="any"
                  value={packageQty}
                  onChange={(e) => setPackageQty(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums font-bold`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Peso da Embalagem (g)
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={packageWeightG}
                  onChange={(e) => setPackageWeightG(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Origem da Quantidade
                </label>
                <select
                  value={quantityOrigin}
                  onChange={(e) => setQuantityOrigin(e.target.value as 'estimado' | 'fornecedor' | 'conferido')}
                  className={fieldClass}
                >
                  <option value="estimado">Estimado pelo fornecedor</option>
                  <option value="fornecedor">Oficial da embalagem</option>
                  <option value="conferido">Conferido na bancada</option>
                </select>
              </div>
            </div>
          </Card>

          <Card padding="lg" className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-bold tracking-tight text-base text-[var(--fg)] flex items-center gap-2">
                <DollarSign size={18} className="text-[var(--primary)]" />
                3. Aquisição & Custo Médio Ponderado
              </h3>
              <span className="text-[11px] text-[var(--fg-subtle)] font-mono">Custeio</span>
            </div>

            <div className="grid grid-cols-1 min-[380px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                  Preço Lote *
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={purchasePrice}
                  onChange={(e) => setPurchasePrice(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums font-bold`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                  Frete
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={freightCost}
                  onChange={(e) => setFreightCost(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                  Desconto (-)
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={discountCost}
                  onChange={(e) => setDiscountCost(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                  Tributos
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={taxCost}
                  onChange={(e) => setTaxCost(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-[var(--fg-secondary)] mb-1">
                  Despesas Adicionais
                </label>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  value={additionalExpenses}
                  onChange={(e) => setAdditionalExpenses(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>
            </div>

            <div className="bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] p-4 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--primary)] block">
                  Custo Total de Aquisição
                </span>
                <span className="text-xl font-bold font-mono tabular-nums text-[var(--fg)]">
                  R$ {breakdown.totalAcquisitionCost.toFixed(2)}
                </span>
              </div>
              <div className="flex gap-4 sm:border-l sm:border-[var(--primary-soft-border)] sm:pl-4">
                <div>
                  <span className="text-[10px] uppercase font-bold tracking-wider text-[var(--primary)] block">
                    Custo Unitário ({stockUnit})
                  </span>
                  <span className="text-xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-400">
                    R$ {unitCostToApply.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          <Card padding="lg" className="space-y-5">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h3 className="font-bold tracking-tight text-base text-[var(--fg)] flex items-center gap-2">
                <ShieldCheck size={18} className="text-[var(--primary)]" />
                4. Gestão do Saldo Físico & Reposição
              </h3>
              <span className="text-[11px] text-[var(--fg-subtle)] font-mono">Níveis</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Estoque Físico Atual ({stockUnit}) *
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={quantity}
                  onChange={(e) => setQuantity(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums font-bold`}
                />
                <span className="text-[10px] text-[var(--primary)] mt-1 block font-medium">
                  Reservado ativo: {item.reserved || 0} {stockUnit}
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Estoque Mínimo de Segurança
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={minQuantity}
                  onChange={(e) => setMinQuantity(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Ponto de Reposição
                </label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={reorderPoint}
                  onChange={(e) => setReorderPoint(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums`}
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card padding="lg" className="space-y-5 lg:sticky lg:top-24">
            <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <span>Ficha Técnica do Insumo</span>
              <Sparkles size={16} className="text-[var(--primary)]" />
            </h4>

            <div className="w-full h-44 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border)] flex items-center justify-center overflow-hidden">
              {imageUrl ? (
                <img
                  src={imageUrl}
                  alt={name || 'Preview Insumo'}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="flex flex-col items-center justify-center text-[var(--fg-subtle)] gap-1.5 p-4 text-center">
                  <ImageIcon size={28} />
                  <span className="text-[11px] font-medium">Sem fotografia cadastrada</span>
                </div>
              )}
            </div>

            <div className="space-y-2 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] block">
                {category}
              </span>
              <h4 className="font-bold tracking-tight text-base text-[var(--fg)] leading-snug">
                {name || 'Nome do Insumo'}
              </h4>
              <p className="text-[11px] text-[var(--fg-muted)] font-mono">
                SKU: {code} • {materialType} {dimensions ? `(${dimensions})` : ''}
              </p>
            </div>

            <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-2xl p-4 space-y-2.5 text-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] block">
                Simulação de Consumo
              </span>
              <div className="flex justify-between items-center">
                <span className="text-[var(--fg-secondary)]">Consumo de 30 peças:</span>
                <strong className="font-mono tabular-nums text-[var(--fg)]">R$ {simulation.baseCost.toFixed(3)}</strong>
              </div>
              <div className="flex justify-between items-center text-[var(--primary)]">
                <span>Com perda técnica de 2%:</span>
                <strong className="font-mono tabular-nums">R$ {simulation.costWithLoss.toFixed(3)}</strong>
              </div>
              <div className="pt-2 border-t border-[var(--border)] flex justify-between items-center text-emerald-700 dark:text-emerald-400 font-bold">
                <span>Custo Unitário Aplicado:</span>
                <span className="font-mono tabular-nums">R$ {unitCostToApply.toFixed(4)}</span>
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                size="lg"
                className="w-full justify-center"
                leftIcon={<Check size={16} />}
              >
                Salvar Alterações do Insumo
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
};
