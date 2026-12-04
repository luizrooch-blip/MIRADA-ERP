import React, { useState, useMemo } from 'react';
import { InventoryItem, InventoryMovement } from '../../types/erp';
import {
  ArrowLeft,
  BarChart2,
  Package,
  ArrowUpDown,
  Edit3,
  DollarSign,
  Activity,
  Clock,
  Layers,
  FileText,
  ExternalLink,
  CheckCircle2,
  ShieldCheck,
  ShoppingBag,
  Scale,
  Sparkles,
  Check,
  X,
} from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';
import { Button, Badge, Card } from '../ui';
import { toast } from '../Toast';
import { useDb } from '../../context/DbContext';
import { getChartPalette } from '../../utils/theme';
import { calculateComponentCostWithLoss } from '../../utils/units';
import { toDateIsoPrefix, getTodayLocalIso, addDaysLocal, formatDateBR } from '../../utils/date';

export interface InventoryDetailsScreenProps {
  item: InventoryItem;
  itemDetailsData: {
    movements: InventoryMovement[];
    relatedProducts: any[];
    ordersConsuming: any[];
    quotesReserving: any[];
    stats: {
      totalPurchased: number;
      totalConsumed: number;
      totalReserved: number;
      totalSpent: number;
      averageCost: number;
      turnoverRatio: number;
      daysRemaining: number;
    };
  };
  onBack: () => void;
  onOpenAdjust: (item: InventoryItem) => void;
  onOpenEdit: (item: InventoryItem) => void;
  onSaveConference?: (itemId: string, countedQty: number, notes: string) => void;
}

const fieldClass =
  'w-full px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs placeholder:text-[var(--fg-subtle)] focus:outline-none focus:border-[var(--primary)] focus:ring-2 focus:ring-[var(--focus-ring)] transition-all';

export const InventoryDetailsScreen: React.FC<InventoryDetailsScreenProps> = ({
  item,
  itemDetailsData,
  onBack,
  onOpenAdjust,
  onOpenEdit,
  onSaveConference,
}) => {
  const { settings } = useDb();
  const palette = useMemo(
    () =>
      getChartPalette({
        primaryColor: settings.primaryColor,
        secondaryColor: settings.secondaryColor,
        accentColor: settings.accentColor,
      }),
    [settings.primaryColor, settings.secondaryColor, settings.accentColor]
  );

  const [detailsTab, setDetailsTab] = useState<'summary' | 'reservations' | 'history' | 'charts'>('summary');
  const [periodFilter, setPeriodFilter] = useState<'all' | 'week' | 'month' | 'year'>('all');

  const [showConferenceModal, setShowConferenceModal] = useState(false);
  const [conferenceCountedQty, setConferenceCountedQty] = useState<number>(item.packageQty || item.quantity || 100);
  const [conferenceNotes, setConferenceNotes] = useState('');

  const { movements = [], relatedProducts = [], ordersConsuming = [], quotesReserving = [] } = itemDetailsData || {};

  const safeMovements = Array.isArray(movements) ? movements : [];
  const todayIso = getTodayLocalIso();
  const filteredMovements = safeMovements.filter((m) => {
    if (periodFilter === 'all') return true;
    const moveIso = toDateIsoPrefix(m.date);
    if (!moveIso) return false;
    if (periodFilter === 'week') return moveIso >= addDaysLocal(todayIso, -7);
    if (periodFilter === 'month') return moveIso >= addDaysLocal(todayIso, -30);
    if (periodFilter === 'year') return moveIso >= addDaysLocal(todayIso, -365);
    return true;
  });

  const physicalStock = item.quantity || 0;
  const reservedStock = item.reserved || 0;
  const availableStock = Math.max(0, physicalStock - reservedStock);
  const averageCost = item.averageCost || item.unitValue || 0;

  const simulationLoss = calculateComponentCostWithLoss(30, averageCost, 2);

  const handleExecuteConference = () => {
    if (conferenceCountedQty <= 0) {
      toast.error('Validação', 'A quantidade conferida deve ser maior que zero.');
      return;
    }

    if (onSaveConference) {
      onSaveConference(item.id, conferenceCountedQty, conferenceNotes || 'Conferência física de insumo');
    } else {
      toast.success('Conferência Registrada', `Quantidade de ${conferenceCountedQty} ${item.unit} registrada com sucesso.`);
    }

    setShowConferenceModal(false);
  };

  return (
    <div className="space-y-6 pb-12 select-none animate-slide-in-up">
      <Card padding="md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-4">
            <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[var(--surface-subtle)] border border-[var(--border)] overflow-hidden shrink-0 flex items-center justify-center">
              {item.imageUrl ? (
                <img
                  src={item.imageUrl}
                  alt={item.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover"
                />
              ) : (
                <Package size={28} className="text-[var(--fg-subtle)]" />
              )}
            </div>

            <div className="space-y-1">
              <button
                type="button"
                onClick={onBack}
                className="text-xs font-semibold text-[var(--fg-muted)] hover:text-[var(--primary)] transition-colors flex items-center gap-1.5 cursor-pointer mb-1"
              >
                <ArrowLeft size={14} />
                Voltar ao Almoxarifado
              </button>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)]">
                  {item.name}
                </h2>
                <Badge variant="neutral" size="sm">
                  CÓD: {item.code}
                </Badge>
                <Badge variant="primary" size="sm">
                  {item.category}
                </Badge>
                {item.materialType && (
                  <span className="text-[11px] font-semibold text-[var(--fg-secondary)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 rounded-md">
                    Material: {item.materialType}
                  </span>
                )}
                {item.dimensions && (
                  <span className="text-[11px] font-semibold text-[var(--fg-secondary)] bg-[var(--surface-subtle)] border border-[var(--border-subtle)] px-2 py-0.5 rounded-md">
                    Dimensões: {item.dimensions}
                  </span>
                )}
              </div>
              <p className="text-xs text-[var(--fg-muted)] font-mono">
                Fornecedor: <strong className="text-[var(--fg)]">{item.supplier || 'Não informado'}</strong> • Unidade de Estoque:{' '}
                <strong className="text-[var(--fg)]">{item.stockUnit || item.unit}</strong>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConferenceModal(true)}
              leftIcon={<Scale size={14} className="text-[var(--primary)]" />}
            >
              Conferência Física
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => onOpenAdjust(item)}
              leftIcon={<ArrowUpDown size={14} className="text-[var(--primary)]" />}
            >
              Movimentar Saldo
            </Button>
            <Button
              size="sm"
              onClick={() => onOpenEdit(item)}
              leftIcon={<Edit3 size={14} />}
            >
              Editar Ficha
            </Button>
          </div>
        </div>
      </Card>

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Card padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] block">
              Estoque Físico Real
            </span>
            <Package size={14} className="text-[var(--fg-subtle)]" />
          </div>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--fg)] mt-1 block">
            {physicalStock} <span className="text-sm font-sans font-normal text-[var(--fg-muted)]">{item.unit}</span>
          </span>
          <span className="text-[10px] text-[var(--fg-subtle)] mt-0.5 block">Contado fisicamente na bancada</span>
        </Card>

        <Card padding="sm" className="border-[var(--primary-soft-border)] bg-[var(--primary-soft)]">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--primary)] block">
              Quantidade Reservada
            </span>
            <Clock size={14} className="text-[var(--primary)]" />
          </div>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--fg)] mt-1 block">
            {reservedStock} <span className="text-sm font-sans font-normal text-[var(--primary)]">{item.unit}</span>
          </span>
          <span className="text-[10px] text-[var(--fg-secondary)] mt-0.5 block font-medium">
            {quotesReserving.length} orçamentos ativos vinculados
          </span>
        </Card>

        <Card padding="sm" className="border-emerald-500/25 bg-emerald-500/8">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-emerald-700 dark:text-emerald-400 block">
              Saldo Disponível
            </span>
            <CheckCircle2 size={14} className="text-emerald-600 dark:text-emerald-400" />
          </div>
          <span className="text-2xl font-bold font-mono tabular-nums text-emerald-700 dark:text-emerald-300 mt-1 block">
            {availableStock}{' '}
            <span className="text-sm font-sans font-normal text-emerald-600 dark:text-emerald-400">{item.unit}</span>
          </span>
          <span className="text-[10px] text-emerald-700 dark:text-emerald-400 mt-0.5 block font-medium">
            Livre para novas vendas e propostas
          </span>
        </Card>

        <Card padding="sm">
          <div className="flex items-center justify-between">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)] block">
              Custo Médio Ponderado
            </span>
            <DollarSign size={14} className="text-[var(--fg-subtle)]" />
          </div>
          <span className="text-2xl font-bold font-mono tabular-nums text-[var(--fg)] mt-1 block">
            R$ {averageCost.toFixed(4)}
          </span>
          <span className="text-[10px] text-[var(--fg-muted)] mt-0.5 block font-mono tabular-nums">
            Patrimônio: R$ {(physicalStock * averageCost).toFixed(2)}
          </span>
        </Card>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="flex border-b border-[var(--border-subtle)] bg-[var(--surface-subtle)] px-6 gap-2 text-xs font-bold overflow-x-auto no-scrollbar">
          <button
            type="button"
            onClick={() => setDetailsTab('summary')}
            className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              detailsTab === 'summary'
                ? 'border-[var(--primary)] text-[var(--primary)] font-extrabold bg-[var(--surface)]'
                : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            <Activity size={14} />
            1. Ficha Técnica & Unidades
          </button>
          <button
            type="button"
            onClick={() => setDetailsTab('reservations')}
            className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              detailsTab === 'reservations'
                ? 'border-[var(--primary)] text-[var(--primary)] font-extrabold bg-[var(--surface)]'
                : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            <Clock size={14} />
            2. Vínculos & Reservas ({quotesReserving.length + ordersConsuming.length})
          </button>
          <button
            type="button"
            onClick={() => setDetailsTab('history')}
            className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              detailsTab === 'history'
                ? 'border-[var(--primary)] text-[var(--primary)] font-extrabold bg-[var(--surface)]'
                : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            <FileText size={14} />
            3. Histórico de Movimentações ({safeMovements.length})
          </button>
          <button
            type="button"
            onClick={() => setDetailsTab('charts')}
            className={`py-3.5 px-4 border-b-2 transition-all cursor-pointer flex items-center gap-2 whitespace-nowrap ${
              detailsTab === 'charts'
                ? 'border-[var(--primary)] text-[var(--primary)] font-extrabold bg-[var(--surface)]'
                : 'border-transparent text-[var(--fg-muted)] hover:text-[var(--fg)]'
            }`}
          >
            <BarChart2 size={14} />
            4. Curva de Estoque
          </button>
        </div>

        <div className="p-6">
          {detailsTab === 'summary' && (
            <div className="space-y-6">
              <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-2">
                    <Layers size={16} className="text-[var(--primary)]" />
                    Três Unidades de Medida Independentes & Fator de Conversão
                  </h4>
                  <span className="text-[11px] text-[var(--fg-muted)]">
                    Origem:{' '}
                    <strong className="text-[var(--fg)]">
                      {item.conversionFactorOrigin || item.quantityOrigin || 'conferido'}
                    </strong>
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] block">
                      1. Unidade de Compra
                    </span>
                    <span className="text-base font-bold text-[var(--fg)] font-mono block">
                      {item.purchaseUnit || 'Pacote (pct)'}
                    </span>
                    <span className="text-xs text-[var(--fg-muted)] block">
                      {item.packageQty ? `${item.packageQty} peças por embalagem` : 'Embalagem de aquisição'}
                    </span>
                    {item.packageWeightG ? (
                      <span className="text-[11px] text-[var(--fg-subtle)] block font-mono tabular-nums">
                        Peso bruto: {item.packageWeightG} g
                      </span>
                    ) : null}
                  </div>

                  <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] block">
                      2. Unidade de Estoque
                    </span>
                    <span className="text-base font-bold text-[var(--fg)] font-mono block">
                      {item.stockUnit || item.unit || 'Unidade (unid)'}
                    </span>
                    <span className="text-xs text-[var(--fg-muted)] block font-mono tabular-nums">
                      Saldo físico: {physicalStock} {item.unit}
                    </span>
                    <span className="text-[11px] text-emerald-700 dark:text-emerald-400 block font-medium font-mono tabular-nums">
                      Saldo disponível: {availableStock} {item.unit}
                    </span>
                  </div>

                  <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--border)] space-y-1">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)] block">
                      3. Unidade de Consumo
                    </span>
                    <span className="text-base font-bold text-[var(--fg)] font-mono block">
                      {item.consumptionUnit || item.unit || 'Unidade (unid)'}
                    </span>
                    <span className="text-xs text-[var(--fg-muted)] block">
                      Utilizada na composição do produto (BOM)
                    </span>
                    <span className="text-[11px] text-[var(--fg-subtle)] block font-mono tabular-nums">
                      Custo unitário: R$ {averageCost.toFixed(4)}
                    </span>
                  </div>
                </div>

                <div className="bg-[var(--surface)] p-4 rounded-xl border border-[var(--primary-soft-border)]">
                  <div className="flex items-center justify-between text-xs font-bold text-[var(--primary)] mb-2">
                    <span className="flex items-center gap-1.5">
                      <Sparkles size={14} />
                      Simulação Prática de Consumo (Fórmulas do ERP)
                    </span>
                    <span className="text-[10px] font-mono text-[var(--fg-subtle)]">Exemplo com perda de 2%</span>
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div>
                      <span className="text-[var(--fg-subtle)] block text-[10px]">Consumo Base (30 unid)</span>
                      <strong className="text-[var(--fg)] font-mono tabular-nums">
                        R$ {simulationLoss.baseCost.toFixed(3)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--fg-subtle)] block text-[10px]">Perda Prevista (2%)</span>
                      <strong className="text-[var(--primary)] font-mono tabular-nums">
                        +R$ {(simulationLoss.costWithLoss - simulationLoss.baseCost).toFixed(3)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--fg-subtle)] block text-[10px]">Custo c/ Perda</span>
                      <strong className="text-emerald-700 dark:text-emerald-400 font-mono tabular-nums">
                        R$ {simulationLoss.costWithLoss.toFixed(3)}
                      </strong>
                    </div>
                    <div>
                      <span className="text-[var(--fg-subtle)] block text-[10px]">Custo p/ Peça Estimada</span>
                      <strong className="text-[var(--fg)] font-mono tabular-nums">R$ {averageCost.toFixed(4)}</strong>
                    </div>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-3 text-xs">
                  <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center justify-between">
                    <span>Parâmetros de Compra & Fornecedor</span>
                    <ShoppingBag size={16} className="text-[var(--primary)]" />
                  </h4>

                  <div className="space-y-2 pt-1 divide-y divide-[var(--border-subtle)]">
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Fornecedor Principal:</span>
                      <strong className="text-[var(--fg)]">{item.supplier || 'Não informado'}</strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Link de Compra / Fornecedor:</span>
                      {item.purchaseUrl ? (
                        <a
                          href={item.purchaseUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[var(--primary)] hover:opacity-80 font-bold flex items-center gap-1 underline"
                        >
                          <span>Abrir Loja / Shopee</span>
                          <ExternalLink size={11} />
                        </a>
                      ) : (
                        <span className="text-[var(--fg-subtle)] italic">Não vinculado</span>
                      )}
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Preço de Aquisição Informado:</span>
                      <strong className="text-[var(--fg)] font-mono tabular-nums">
                        R$ {(item.purchasePrice || 0).toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Frete / Tributos Rateados:</span>
                      <strong className="text-[var(--fg)] font-mono tabular-nums">
                        R$ {((item.freightCost || 0) + (item.taxCost || 0)).toFixed(2)}
                      </strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Estoque Mínimo de Segurança:</span>
                      <strong className="text-[var(--primary)] font-mono tabular-nums">
                        {item.minQuantity} {item.unit}
                      </strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Ponto de Reposição Sugerido:</span>
                      <strong className="text-[var(--accent)] font-mono tabular-nums">
                        {item.reorderPoint || item.minQuantity * 1.5} {item.unit}
                      </strong>
                    </div>
                  </div>
                </div>

                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-3 text-xs">
                  <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center justify-between">
                    <span>Identificação e Observações</span>
                    <ShieldCheck size={16} className="text-[var(--primary)]" />
                  </h4>

                  <div className="space-y-2 pt-1 divide-y divide-[var(--border-subtle)]">
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Código SKU:</span>
                      <strong className="text-[var(--fg)] font-mono">{item.code}</strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Categoria:</span>
                      <strong className="text-[var(--fg)]">{item.category}</strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Material / Acabamento:</span>
                      <strong className="text-[var(--fg)]">{item.materialType || 'Padrão'}</strong>
                    </div>
                    <div className="flex justify-between py-1">
                      <span className="text-[var(--fg-muted)]">Dimensões / Calibre:</span>
                      <strong className="text-[var(--fg)]">{item.dimensions || 'N/A'}</strong>
                    </div>
                    <div className="py-1">
                      <span className="text-[var(--fg-muted)] block mb-1">Descrição / Observações Técnicas:</span>
                      <p className="text-[var(--fg-secondary)] bg-[var(--surface)] p-2.5 rounded-lg border border-[var(--border)] text-[11px] leading-relaxed">
                        {item.description ||
                          item.notes ||
                          'Nenhuma observação técnica adicional cadastrada para este insumo.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {detailsTab === 'reservations' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-2">
                      <Clock size={16} className="text-[var(--primary)]" />
                      Orçamentos em Aberto (Reservas Ativas)
                    </h4>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--primary)]">
                      Total: {reservedStock} {item.unit}
                    </span>
                  </div>

                  {quotesReserving.length === 0 ? (
                    <div className="p-6 text-center text-[var(--fg-subtle)] bg-[var(--surface)] rounded-xl border border-[var(--border)] text-xs italic">
                      Não há reservas pendentes vinculadas a orçamentos abertos no momento.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                      {quotesReserving.map((q) => (
                        <div
                          key={q.id}
                          className="p-3.5 bg-[var(--surface)] rounded-xl border border-[var(--border)] space-y-1.5 text-xs"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-[var(--fg)] font-mono">{q.quoteNumber}</span>
                            <span className="font-mono tabular-nums font-bold text-[var(--primary)] bg-[var(--primary-soft)] px-2 py-0.5 rounded-md border border-[var(--primary-soft-border)]">
                              {q.reservedQty} {item.unit}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--fg-secondary)]">
                            Cliente: <strong className="text-[var(--fg)]">{q.clientName}</strong>
                          </p>
                          <p className="text-[10px] text-[var(--fg-subtle)] italic">{q.productsLabel}</p>
                          <div className="text-[9.5px] text-[var(--fg-subtle)] flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                            <span>Status: Em Proposta Comercial</span>
                            <span className="text-[var(--primary)] font-medium">Libera se cancelado/rejeitado</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-2">
                      <Activity size={16} className="text-emerald-600 dark:text-emerald-400" />
                      Pedidos de Venda (Consumo Efetivo)
                    </h4>
                    <span className="text-xs font-mono tabular-nums font-bold text-[var(--fg-secondary)]">
                      {ordersConsuming.length} pedidos
                    </span>
                  </div>

                  {ordersConsuming.length === 0 ? (
                    <div className="p-6 text-center text-[var(--fg-subtle)] bg-[var(--surface)] rounded-xl border border-[var(--border)] text-xs italic">
                      Nenhum pedido de venda consumiu este insumo até o momento.
                    </div>
                  ) : (
                    <div className="space-y-2.5 max-h-80 overflow-y-auto pr-1">
                      {ordersConsuming.map((o) => (
                        <div
                          key={o.id}
                          className="p-3.5 bg-[var(--surface)] rounded-xl border border-[var(--border)] space-y-1.5 text-xs"
                        >
                          <div className="flex justify-between items-center">
                            <span className="font-bold text-[var(--fg)] font-mono">Pedido #{o.orderNumber}</span>
                            <span className="font-mono tabular-nums font-bold text-rose-600 dark:text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded-md border border-rose-500/25">
                              -{o.consumedQty} {item.unit}
                            </span>
                          </div>
                          <p className="text-[11px] text-[var(--fg-secondary)]">
                            Cliente: <strong className="text-[var(--fg)]">{o.clientName}</strong>
                          </p>
                          <p className="text-[10px] text-[var(--fg-subtle)] italic">{o.productsLabel}</p>
                          <div className="text-[9.5px] text-[var(--fg-subtle)] flex items-center justify-between pt-1 border-t border-[var(--border-subtle)]">
                            <span>Data: {o.date}</span>
                            <span className="text-[var(--fg-secondary)] font-mono">Status: {o.status}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="bg-[var(--surface-subtle)] border border-[var(--border)] p-5 rounded-2xl space-y-3">
                <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] flex items-center gap-2">
                  <Layers size={16} className="text-[var(--primary)]" />
                  Receitas de Produtos (BOM) que Consomem este Insumo
                </h4>

                {relatedProducts.length === 0 ? (
                  <p className="text-xs text-[var(--fg-subtle)] italic py-2">
                    Este insumo ainda não faz parte de nenhuma receita cadastrada em &quot;Produtos &amp; Composição&quot;.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-2">
                    {relatedProducts.map((p) => {
                      const comp = p.composition?.find((c: any) => c.materialId === item.id);
                      const unitQty = comp ? comp.quantity : 1;
                      const maxUnitsCanMake = Math.floor(availableStock / Math.max(0.001, unitQty));

                      return (
                        <div
                          key={p.id}
                          className="p-3.5 bg-[var(--surface)] rounded-xl border border-[var(--border)] space-y-1.5 text-xs"
                        >
                          <span className="font-bold text-[var(--fg)] block truncate">{p.name}</span>
                          <span className="text-[11px] text-[var(--fg-muted)] font-mono block">SKU: {p.sku}</span>
                          <div className="pt-2 border-t border-[var(--border-subtle)] flex justify-between items-center text-[11px]">
                            <span className="text-[var(--fg-muted)]">Consumo por Peça:</span>
                            <span className="font-mono tabular-nums font-bold text-[var(--primary)]">
                              {unitQty} {item.unit}
                            </span>
                          </div>
                          <div className="flex justify-between items-center text-[10px] text-emerald-700 dark:text-emerald-400 font-medium">
                            <span>Capacidade com saldo disponível:</span>
                            <strong className="font-mono tabular-nums">{maxUnitsCanMake} peças</strong>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}

          {detailsTab === 'history' && (
            <div className="space-y-4">
              <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-3 bg-[var(--surface-subtle)] p-4 rounded-2xl border border-[var(--border)]">
                <div>
                  <h4 className="text-xs font-bold text-[var(--fg)]">Filtrar Histórico de Movimentações</h4>
                  <p className="text-[11px] text-[var(--fg-muted)]">
                    Entradas, saídas, baixas de pedidos, reservas e conferências físicas
                  </p>
                </div>
                <div className="flex gap-1.5 bg-[var(--surface)] p-1 rounded-xl border border-[var(--border)] text-xs font-semibold">
                  {(['all', 'week', 'month', 'year'] as const).map((filterId) => (
                    <button
                      type="button"
                      key={filterId}
                      onClick={() => setPeriodFilter(filterId)}
                      className={`px-3 py-1 rounded-lg transition-all cursor-pointer ${
                        periodFilter === filterId
                          ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                          : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
                      }`}
                    >
                      {filterId === 'all' ? 'Tudo' : filterId === 'week' ? 'Semana' : filterId === 'month' ? 'Mês' : 'Ano'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="border border-[var(--border)] rounded-2xl overflow-hidden divide-y divide-[var(--border-subtle)] text-xs">
                <div className="hidden sm:flex justify-between items-center px-4 py-2.5 bg-[var(--table-header)] font-bold text-[var(--fg-muted)] uppercase text-[10px] tracking-wider">
                  <span className="w-1/4">Data & Operação</span>
                  <span className="w-1/3">Motivo / Origem</span>
                  <span className="w-1/6 text-right">Quantidade</span>
                  <span className="w-1/4 text-right">Saldo Resultante</span>
                </div>

                {filteredMovements.map((m, idx) => (
                  <React.Fragment key={m.id || idx}>
                    <div className="sm:hidden p-3.5 space-y-2 bg-[var(--surface)]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <span className="font-bold text-[var(--fg)] capitalize block">{m.type}</span>
                          <span className="text-[10.5px] text-[var(--fg-subtle)] font-mono">
                            {new Date(m.date).toLocaleString('pt-BR')}
                          </span>
                        </div>
                        <span
                          className={`font-mono tabular-nums font-bold shrink-0 ${
                            m.type === 'saida' || m.type === 'perda'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {m.type === 'saida' || m.type === 'perda' ? '-' : '+'}{m.amount} {item.unit}
                        </span>
                      </div>
                      <p className="text-[var(--fg-secondary)] text-[11px]">{m.reason || 'Movimentação operacional'}</p>
                      <div className="flex items-center justify-between text-[10.5px] font-mono text-[var(--fg-muted)] pt-1.5 border-t border-[var(--border-subtle)]">
                        <span>Por: {m.user || 'Sistema'}</span>
                        <span>
                          Saldo:{' '}
                          <strong className="text-[var(--fg)]">
                            {m.balanceAfter ?? physicalStock} {item.unit}
                          </strong>
                        </span>
                      </div>
                    </div>

                    <div className="hidden sm:flex justify-between items-center px-4 py-3 text-[var(--fg-secondary)] font-medium hover:bg-[var(--table-hover)] transition-colors">
                      <div className="w-1/4">
                        <span className="font-bold text-[var(--fg)] block capitalize">{m.type}</span>
                        <span className="text-[10px] text-[var(--fg-subtle)] font-mono">
                          {new Date(m.date).toLocaleString('pt-BR')}
                        </span>
                      </div>
                      <div className="w-1/3 pr-2">
                        <span className="text-[var(--fg-secondary)] block truncate">
                          {m.reason || 'Movimentação operacional'}
                        </span>
                        <span className="text-[10px] text-[var(--fg-subtle)] block font-mono">
                          Por: {m.user || 'Sistema'}
                        </span>
                      </div>
                      <div className="w-1/6 text-right">
                        <span
                          className={`font-mono tabular-nums font-bold ${
                            m.type === 'saida' || m.type === 'perda'
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-emerald-700 dark:text-emerald-400'
                          }`}
                        >
                          {m.type === 'saida' || m.type === 'perda' ? '-' : '+'}{m.amount} {item.unit}
                        </span>
                        {m.unitValue ? (
                          <span className="text-[10px] text-[var(--fg-subtle)] font-mono tabular-nums block">
                            R$ {m.unitValue.toFixed(4)}
                          </span>
                        ) : null}
                      </div>
                      <div className="w-1/4 text-right">
                        <span className="font-mono tabular-nums font-bold text-[var(--fg)] block">
                          {m.balanceAfter ?? physicalStock} {item.unit}
                        </span>
                        <span className="text-[10px] text-[var(--fg-subtle)] block font-mono tabular-nums">
                          Antes: {m.balanceBefore ?? physicalStock} {item.unit}
                        </span>
                      </div>
                    </div>
                  </React.Fragment>
                ))}

                {filteredMovements.length === 0 && (
                  <div className="py-8 text-center text-[var(--fg-subtle)]">
                    Nenhuma movimentação registrada no período selecionado.
                  </div>
                )}
              </div>
            </div>
          )}

          {detailsTab === 'charts' && (
            <div className="space-y-6">
              <div className="bg-[var(--surface-subtle)] p-5 rounded-2xl border border-[var(--border)]">
                <h4 className="font-bold tracking-tight text-sm text-[var(--fg)] mb-4 flex items-center gap-2">
                  <BarChart2 size={16} className="text-[var(--primary)]" />
                  Evolução do Saldo Físico em Estoque
                </h4>
                <div className="h-64 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart
                      data={safeMovements.map((m) => ({
                        date: formatDateBR(m.date, '--/--').slice(0, 5),
                        saldo: m.balanceAfter ?? physicalStock,
                      }))}
                    >
                      <defs>
                        <linearGradient id="inventoryStockCurve" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={palette.primary} stopOpacity={0.28} />
                          <stop offset="95%" stopColor={palette.primary} stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border-subtle)" />
                      <XAxis dataKey="date" stroke="var(--fg-subtle)" fontSize={11} />
                      <YAxis stroke="var(--fg-subtle)" fontSize={11} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: 'var(--popover)',
                          borderColor: 'var(--border)',
                          borderRadius: '12px',
                          color: 'var(--fg)',
                          fontSize: '12px',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="saldo"
                        stroke={palette.primary}
                        fill="url(#inventoryStockCurve)"
                        strokeWidth={2}
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          )}
        </div>
      </Card>

      {showConferenceModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[var(--overlay)] backdrop-blur-xs">
          <Card padding="lg" className="max-w-lg w-full space-y-5 shadow-[var(--shadow-elevated)] animate-scale-in">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <div className="flex items-center gap-2">
                <Scale className="text-[var(--primary)]" size={20} />
                <h3 className="font-bold tracking-tight text-lg text-[var(--fg)]">
                  Conferência Física de Insumo
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowConferenceModal(false)}
                aria-label="Fechar modal"
                className="w-9 h-9 flex items-center justify-center rounded-lg text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <p className="text-xs text-[var(--fg-secondary)] leading-relaxed">
              Permite corrigir o saldo ou o número real de peças da embalagem após contagem/pesagem na bancada. O custo médio unitário é recalculado automaticamente preservando todo o histórico de auditoria.
            </p>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                  Quantidade Contada / Conferida ({item.unit}) *
                </label>
                <input
                  type="number"
                  step="any"
                  min="0.01"
                  value={conferenceCountedQty}
                  onChange={(e) => setConferenceCountedQty(parseFloat(e.target.value) || 0)}
                  className={`${fieldClass} font-mono tabular-nums font-bold text-sm`}
                />
                <span className="text-[11px] text-[var(--fg-muted)] mt-1 block">
                  Saldo físico registrado atualmente:{' '}
                  <strong className="text-[var(--fg)] font-mono tabular-nums">
                    {physicalStock} {item.unit}
                  </strong>
                </span>
              </div>

              <div>
                <label className="block font-semibold text-[var(--fg-secondary)] mb-1">
                  Observações da Conferência
                </label>
                <input
                  type="text"
                  placeholder="Ex: Contagem física por pesagem de amostragem de 10 peças"
                  value={conferenceNotes}
                  onChange={(e) => setConferenceNotes(e.target.value)}
                  className={fieldClass}
                />
              </div>

              <div className="bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] p-3.5 rounded-xl text-[11px] text-[var(--fg-secondary)] space-y-1">
                <span className="font-bold text-[var(--primary)] block">Impacto da Conferência:</span>
                <p>
                  Diferença apurada:{' '}
                  <strong className="text-[var(--fg)] font-mono tabular-nums">
                    {Number((conferenceCountedQty - physicalStock).toFixed(2))} {item.unit}
                  </strong>
                  . O saldo físico será atualizado e um lançamento de tipo <em>&apos;conferencia&apos;</em> será gravado.
                </p>
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <Button variant="outline" size="sm" onClick={() => setShowConferenceModal(false)}>
                Cancelar
              </Button>
              <Button size="sm" onClick={handleExecuteConference} leftIcon={<Check size={14} />}>
                Confirmar Conferência
              </Button>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
};
