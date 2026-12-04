import React, { useState } from 'react';
import { InventoryItem } from '../../types/erp';
import { ArrowLeft, ArrowUpDown, Check, DollarSign } from 'lucide-react';
import { Button, Card } from '../ui';
import { toast } from '../Toast';

export interface InventoryAdjustScreenProps {
  item: InventoryItem;
  onBack: () => void;
  onSave: (
    id: string,
    amount: number,
    notes: string,
    category: string,
    supplier: string,
    unitValue?: number,
    expense?: number
  ) => void;
}

const fieldClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-all';

export const InventoryAdjustScreen: React.FC<InventoryAdjustScreenProps> = ({
  item,
  onBack,
  onSave,
}) => {
  const [adjustType, setAdjustType] = useState<'add' | 'subtract'>('add');
  const [amount, setAmount] = useState<number>(10);
  const [notes, setNotes] = useState<string>('Entrada de lote complementar');
  const [supplierName, setSupplierName] = useState<string>(item.supplier || '');

  const [adjustUpdatePrice, setAdjustUpdatePrice] = useState(false);
  const [adjustCalcType, setAdjustCalcType] = useState<'manual' | 'calc'>('manual');
  const [adjustManualUnitPrice, setAdjustManualUnitPrice] = useState<number>(item.unitValue);
  const [adjustPackagePrice, setAdjustPackagePrice] = useState<number>(0);
  const [adjustFreightValue, setAdjustFreightValue] = useState<number>(0);
  const [adjustMethod, setAdjustMethod] = useState<'weighted' | 'replace'>('weighted');

  const targetUnitPriceToApply =
    adjustCalcType === 'manual'
      ? adjustManualUnitPrice
      : amount > 0
        ? (adjustPackagePrice + adjustFreightValue) / amount
        : item.unitValue;

  const currentTotalStock = item.quantity;
  const newTotalStock =
    adjustType === 'add' ? currentTotalStock + amount : Math.max(0, currentTotalStock - amount);

  const weightedCalculatedUnitPrice =
    newTotalStock > 0
      ? (currentTotalStock * item.unitValue + amount * targetUnitPriceToApply) / newTotalStock
      : targetUnitPriceToApply;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      toast.error('Quantidade Inválida', 'Informe uma quantidade maior que zero.');
      return;
    }

    const finalAmount = adjustType === 'add' ? amount : -amount;
    let finalUnitValue: number | undefined = undefined;
    let finalExpenseValue: number | undefined = undefined;

    if (adjustType === 'add' && adjustUpdatePrice) {
      finalUnitValue =
        adjustMethod === 'weighted'
          ? weightedCalculatedUnitPrice
          : targetUnitPriceToApply;

      if (adjustCalcType === 'calc') {
        finalExpenseValue = adjustPackagePrice + adjustFreightValue;
      } else {
        finalExpenseValue = amount * adjustManualUnitPrice;
      }
    }

    onSave(
      item.id,
      finalAmount,
      notes,
      item.category,
      supplierName,
      finalUnitValue,
      finalExpenseValue
    );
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
              Voltar ao Estoque
            </button>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)] flex items-center gap-2">
              <ArrowUpDown className="text-[var(--primary)]" size={22} />
              Movimentar Saldo de Estoque: {item.name}
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Registre entradas de fornecedores, saídas de fabricação ou perdas de bancada com atualização do custo médio.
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
          <Card padding="lg" className="space-y-6">
            <div className="p-4 bg-[var(--surface-subtle)] rounded-2xl border border-[var(--border)] flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="text-[10px] text-[var(--fg-subtle)] uppercase font-bold tracking-wider block font-mono">
                  Insumo Selecionado
                </span>
                <h4 className="font-bold tracking-tight text-base text-[var(--fg)] mt-0.5">
                  {item.name}
                </h4>
                <span className="text-[11px] text-[var(--fg-muted)] font-mono">
                  Código: {item.code} • Categoria: {item.category}
                </span>
              </div>
              <div className="flex items-center gap-3 text-center">
                <div className="bg-[var(--surface)] px-3.5 py-2 rounded-xl border border-[var(--border)]">
                  <span className="text-[9px] text-[var(--fg-subtle)] uppercase font-bold block">Saldo Atual</span>
                  <span className="text-sm font-mono tabular-nums font-bold text-[var(--fg)]">
                    {item.quantity} {item.unit}
                  </span>
                </div>
                <div className="bg-[var(--surface)] px-3.5 py-2 rounded-xl border border-[var(--border)]">
                  <span className="text-[9px] text-[var(--fg-subtle)] uppercase font-bold block">Custo Atual</span>
                  <span className="text-sm font-mono tabular-nums font-bold text-[var(--fg)]">
                    R$ {item.unitValue.toFixed(4)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[var(--fg-secondary)]">
                Tipo de Operação *
              </label>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setAdjustType('add')}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    adjustType === 'add'
                      ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Entrada (+) de Insumos
                </button>
                <button
                  type="button"
                  onClick={() => setAdjustType('subtract')}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    adjustType === 'subtract'
                      ? 'bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300 shadow-xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Saída / Perda (-)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Quantidade a Movimentar ({item.unit}) *
                </label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(Math.max(0, parseFloat(e.target.value) || 0))}
                  className={`${fieldClass} font-mono tabular-nums font-bold text-sm`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Fornecedor / Contato da Operação
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Nome do fornecedor ou oficina"
                  className={fieldClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Motivo / Observações do Ajuste *
                </label>
                <input
                  type="text"
                  required
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Ex: Compra de lote novo com frete rateado..."
                  className={fieldClass}
                />
              </div>
            </div>

            {adjustType === 'add' && (
              <div className="space-y-4 pt-4 border-t border-[var(--border-subtle)]">
                <label className="flex items-center gap-2.5 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={adjustUpdatePrice}
                    onChange={(e) => setAdjustUpdatePrice(e.target.checked)}
                    className="w-4 h-4 rounded border-[var(--border-strong)] accent-[var(--primary)] cursor-pointer"
                  />
                  <span className="text-xs font-semibold text-[var(--fg)]">
                    Recalcular / atualizar o custo unitário deste lote de compra?
                  </span>
                </label>

                {adjustUpdatePrice && (
                  <div className="p-5 bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] rounded-2xl space-y-4 animate-slide-in-up">
                    <div className="flex gap-2 justify-end border-b border-[var(--primary-soft-border)] pb-2">
                      <button
                        type="button"
                        onClick={() => setAdjustCalcType('manual')}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                          adjustCalcType === 'manual'
                            ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        Digitar Valor Manual
                      </button>
                      <button
                        type="button"
                        onClick={() => setAdjustCalcType('calc')}
                        className={`px-3 py-1 text-xs font-semibold rounded-lg border transition-all cursor-pointer ${
                          adjustCalcType === 'calc'
                            ? 'bg-[var(--primary)] border-[var(--primary)] text-[var(--primary-foreground)]'
                            : 'bg-[var(--surface)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                        }`}
                      >
                        Assistente (Lote + Frete)
                      </button>
                    </div>

                    {adjustCalcType === 'manual' ? (
                      <div>
                        <label className="block text-[10px] font-bold text-[var(--fg-secondary)] uppercase mb-1">
                          Novo Valor Unitário de Compra (R$)
                        </label>
                        <div className="relative">
                          <span className="absolute left-3 top-2.5 text-[var(--fg-muted)] font-bold text-xs">R$</span>
                          <input
                            type="number"
                            step="0.0001"
                            min="0"
                            value={adjustManualUnitPrice || ''}
                            onChange={(e) => setAdjustManualUnitPrice(Number(e.target.value))}
                            className={`${fieldClass} pl-9 py-2 font-mono tabular-nums font-bold`}
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--fg-secondary)] uppercase mb-1">
                            Preço do Lote (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={adjustPackagePrice || ''}
                            onChange={(e) => setAdjustPackagePrice(Number(e.target.value))}
                            placeholder="0.00"
                            className={`${fieldClass} py-2 font-mono tabular-nums font-bold`}
                          />
                        </div>
                        <div>
                          <label className="block text-[10px] font-bold text-[var(--fg-secondary)] uppercase mb-1">
                            Valor do Frete (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            value={adjustFreightValue || ''}
                            onChange={(e) => setAdjustFreightValue(Number(e.target.value))}
                            placeholder="0.00"
                            className={`${fieldClass} py-2 font-mono tabular-nums font-bold`}
                          />
                        </div>
                      </div>
                    )}

                    <div className="space-y-2 pt-2 border-t border-[var(--primary-soft-border)] text-xs">
                      <span className="block font-bold text-[var(--fg-secondary)] uppercase tracking-wider text-[10px]">
                        Método de Aplicação no Custo
                      </span>
                      <label className="flex items-start gap-2 cursor-pointer select-none">
                        <input
                          type="radio"
                          name="adjustMethod"
                          checked={adjustMethod === 'weighted'}
                          onChange={() => setAdjustMethod('weighted')}
                          className="mt-0.5 accent-[var(--primary)]"
                        />
                        <div>
                          <span className="font-bold text-[var(--fg)]">Custo Médio Ponderado (Recomendado)</span>
                          <p className="text-[var(--fg-muted)] text-[11px]">
                            Pondera o estoque atual ({item.quantity} {item.unit} a R$ {item.unitValue.toFixed(4)}) com a nova entrada. Custo final resultante:{' '}
                            <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                              R$ {weightedCalculatedUnitPrice.toFixed(4)}
                            </strong>
                          </p>
                        </div>
                      </label>
                      <label className="flex items-start gap-2 cursor-pointer select-none mt-2">
                        <input
                          type="radio"
                          name="adjustMethod"
                          checked={adjustMethod === 'replace'}
                          onChange={() => setAdjustMethod('replace')}
                          className="mt-0.5 accent-[var(--primary)]"
                        />
                        <div>
                          <span className="font-bold text-[var(--fg)]">Substituir Custo Unitário Inteiro</span>
                          <p className="text-[var(--fg-muted)] text-[11px]">
                            Substitui o custo de todo o estoque pelo novo valor inserido:{' '}
                            <strong className="text-[var(--fg)] font-mono tabular-nums">
                              R$ {targetUnitPriceToApply.toFixed(4)}
                            </strong>
                          </p>
                        </div>
                      </label>
                    </div>
                  </div>
                )}
              </div>
            )}
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card padding="lg" className="space-y-5">
            <h4 className="font-bold tracking-tight text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
              <span>Impacto no Saldo</span>
              <DollarSign size={18} className="text-[var(--primary)]" />
            </h4>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Saldo Atual:</span>
                <span className="font-mono tabular-nums font-bold text-[var(--fg-secondary)]">
                  {currentTotalStock} {item.unit}
                </span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Operação:</span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    adjustType === 'add' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {adjustType === 'add' ? '+' : '-'}{amount} {item.unit}
                </span>
              </div>
              <div className="flex justify-between py-2.5 text-sm font-bold border-t-2 border-[var(--fg)] text-[var(--fg)]">
                <span>NOVO SALDO ESTIMADO:</span>
                <span className="font-mono tabular-nums text-[var(--primary)] text-base">
                  {newTotalStock} {item.unit}
                </span>
              </div>
            </div>

            <div className="pt-2 flex flex-col gap-2.5">
              <Button
                type="submit"
                size="lg"
                className="w-full justify-center"
                leftIcon={<Check size={16} />}
              >
                Confirmar Movimentação
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={onBack}
                className="w-full justify-center"
              >
                Cancelar e Voltar
              </Button>
            </div>
          </Card>
        </div>
      </form>
    </div>
  );
};
