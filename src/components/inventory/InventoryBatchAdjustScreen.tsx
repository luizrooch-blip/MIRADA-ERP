import React, { useState } from 'react';
import { InventoryItem } from '../../types/erp';
import { ArrowLeft, Package, Check, Layers } from 'lucide-react';
import { Button, Card } from '../ui';
import { toast } from '../Toast';

export interface InventoryBatchAdjustScreenProps {
  selectedItems: InventoryItem[];
  onBack: () => void;
  onSave: (
    type: 'add' | 'subtract',
    amount: number,
    notes: string,
    supplier: string,
    updatePrice: boolean,
    priceMethod: 'weighted' | 'replace',
    manualUnitPrice?: number,
    packagePrice?: number,
    freightValue?: number
  ) => void;
}

const fieldClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-all';

export const InventoryBatchAdjustScreen: React.FC<InventoryBatchAdjustScreenProps> = ({
  selectedItems,
  onBack,
  onSave,
}) => {
  const [type, setType] = useState<'add' | 'subtract'>('add');
  const [amount, setAmount] = useState<number>(10);
  const [notes, setNotes] = useState<string>('Ajuste de estoque em lote');
  const [supplierName, setSupplierName] = useState<string>('');
  const [updatePrice] = useState(false);
  const [manualUnitPrice] = useState<number>(0);
  const [packagePrice] = useState<number>(0);
  const [freightValue] = useState<number>(0);
  const [priceMethod] = useState<'weighted' | 'replace'>('weighted');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (amount <= 0) {
      toast.error('Quantidade Inválida', 'Informe uma quantidade por item maior que zero.');
      return;
    }

    onSave(
      type,
      amount,
      notes,
      supplierName,
      updatePrice,
      priceMethod,
      manualUnitPrice,
      packagePrice,
      freightValue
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
              <Package className="text-[var(--primary)]" size={22} />
              Movimentação de Estoque em Lote ({selectedItems.length} insumos selecionados)
            </h2>
            <p className="text-xs text-[var(--fg-muted)]">
              Aplique a mesma entrada ou saída para todos os insumos selecionados de uma só vez.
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
            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] uppercase tracking-wider mb-2">
                Insumos Selecionados ({selectedItems.length})
              </label>
              <div className="max-h-48 overflow-y-auto border border-[var(--border)] rounded-2xl p-3 bg-[var(--surface-subtle)] text-xs space-y-2 divide-y divide-[var(--border-subtle)] font-mono">
                {selectedItems.map((item) => (
                  <div
                    key={item.id}
                    className="pt-2 first:pt-0 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-0.5 text-[var(--fg-secondary)]"
                  >
                    <span className="font-sans font-bold text-[var(--fg)] truncate">{item.name}</span>
                    <span className="text-[var(--fg-muted)] text-[11px] tabular-nums shrink-0">
                      Saldo: <strong className="text-[var(--fg)]">{item.quantity} {item.unit}</strong> • R$ {item.unitValue.toFixed(2)}/un
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-3">
              <label className="block text-xs font-semibold text-[var(--fg-secondary)]">
                Tipo de Movimentação *
              </label>
              <div className="grid grid-cols-1 min-[420px]:grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setType('add')}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    type === 'add'
                      ? 'bg-emerald-500/12 border-emerald-500/40 text-emerald-700 dark:text-emerald-300 shadow-xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-500" />
                  Entrada (+) para Todos
                </button>
                <button
                  type="button"
                  onClick={() => setType('subtract')}
                  className={`py-3 px-4 rounded-2xl text-xs font-bold border transition-all cursor-pointer flex items-center justify-center gap-2 ${
                    type === 'subtract'
                      ? 'bg-rose-500/12 border-rose-500/40 text-rose-700 dark:text-rose-300 shadow-xs'
                      : 'bg-[var(--surface-subtle)] border-[var(--border)] text-[var(--fg-secondary)] hover:bg-[var(--surface-hover)]'
                  }`}
                >
                  <span className="w-2 h-2 rounded-full bg-rose-500" />
                  Saída / Perda (-) para Todos
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
              <div>
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Quantidade por Insumo *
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
                  Fornecedor / Oficina
                </label>
                <input
                  type="text"
                  value={supplierName}
                  onChange={(e) => setSupplierName(e.target.value)}
                  placeholder="Nome do fornecedor"
                  className={fieldClass}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-[var(--fg-secondary)] mb-1">
                  Justificativa / Observações da Movimentação *
                </label>
                <input
                  type="text"
                  required
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className={fieldClass}
                />
              </div>
            </div>
          </Card>
        </div>

        <div className="lg:col-span-4 space-y-6">
          <Card padding="lg" className="space-y-5">
            <h4 className="font-bold tracking-tight text-base text-[var(--fg)] border-b border-[var(--border-subtle)] pb-3 flex items-center justify-between">
              <span>Resumo da Operação em Lote</span>
              <Layers size={18} className="text-[var(--primary)]" />
            </h4>

            <div className="space-y-3 text-xs">
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Insumos Afetados:</span>
                <span className="font-bold text-[var(--fg)] font-mono tabular-nums">{selectedItems.length} itens</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[var(--border-subtle)]">
                <span className="text-[var(--fg-muted)]">Operação por Item:</span>
                <span
                  className={`font-mono tabular-nums font-bold ${
                    type === 'add' ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600 dark:text-rose-400'
                  }`}
                >
                  {type === 'add' ? '+' : '-'}{amount} un/g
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
                Salvar Movimentação em Lote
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
