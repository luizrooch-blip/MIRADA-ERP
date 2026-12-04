import React, { useState, useEffect } from 'react';
import { useDb } from '../../context/DbContext';
import { OnlinePaymentCharge } from '../../types/erp';
import {
  CreditCard,
  QrCode,
  ShieldCheck,
  CheckCircle2,
  Clock,
  RotateCcw,
  Copy,
  Settings,
  Send,
  FileText,
  Zap,
  Plus,
} from 'lucide-react';
import { toast } from '../Toast';
import { Pagination } from '../Pagination';
import { MotionReveal, AnimatedMetric } from '../ui/MotionPrimitives';
import { Card, Button, Badge, Modal, EmptyState } from '../ui';

interface GatewayTabProps {
  initialReceivableToCharge?: {
    id: string;
    description: string;
    amount: number;
    clientName?: string;
  } | null;
}

const inputClass =
  'w-full px-3 py-2 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] placeholder:text-[var(--fg-subtle)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

const selectClass =
  'w-full px-3 py-2 border border-[var(--input-border)] rounded-xl text-xs bg-[var(--input-bg)] text-[var(--fg)] focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export const GatewayTab: React.FC<GatewayTabProps> = ({ initialReceivableToCharge }) => {
  const {
    paymentCharges,
    paymentConfig,
    createPaymentCheckout,
    simulateWebhookPayment,
    refundCharge,
    updatePaymentConfig,
    receivables,
  } = useDb();

  const [filterStatus, setFilterStatus] = useState<'all' | 'pending' | 'paid' | 'refunded'>('all');
  const [showConfigModal, setShowConfigModal] = useState(false);
  const [showNewChargeModal, setShowNewChargeModal] = useState(!!initialReceivableToCharge);
  const [refundModalCharge, setRefundModalCharge] = useState<OnlinePaymentCharge | null>(null);
  const [refundReason, setRefundReason] = useState('');
  const [isRefunding, setIsRefunding] = useState(false);
  const [activeWebhookSimulatingId, setActiveWebhookSimulatingId] = useState<string | null>(null);

  // New Charge Form
  const [customerName, setCustomerName] = useState(initialReceivableToCharge?.clientName || '');
  const [customerDoc, setCustomerDoc] = useState('');
  const [chargeAmount, setChargeAmount] = useState(
    initialReceivableToCharge?.amount ? initialReceivableToCharge.amount.toFixed(2) : ''
  );
  const [chargeMethod, setChargeMethod] = useState<'pix' | 'credit_card' | 'bank_slip'>('pix');
  const [installments, setInstallments] = useState(1);
  const [selectedReceivableId, setSelectedReceivableId] = useState(initialReceivableToCharge?.id || '');
  const [isGenerating, setIsGenerating] = useState(false);
  const [createdChargeResult, setCreatedChargeResult] = useState<OnlinePaymentCharge | null>(null);

  // Gateway Config Form
  const [gwEnabled, setGwEnabled] = useState(paymentConfig.enabled ?? true);
  const [gwProvider, setGwProvider] = useState(paymentConfig.gateway || 'pix_bacen');
  const [gwPixKey, setGwPixKey] = useState(paymentConfig.pixKey || 'pix@ateliesagrado.com.br');
  const [gwAutoReconcile, setGwAutoReconcile] = useState(paymentConfig.autoReconcile ?? true);
  const [gwSandbox, setGwSandbox] = useState(paymentConfig.sandbox ?? true);

  useEffect(() => {
    setGwEnabled(paymentConfig.enabled ?? true);
    setGwProvider(paymentConfig.gateway || 'pix_bacen');
    setGwPixKey(paymentConfig.pixKey || 'pix@ateliesagrado.com.br');
    setGwAutoReconcile(paymentConfig.autoReconcile ?? true);
    setGwSandbox(paymentConfig.sandbox ?? true);
  }, [
    paymentConfig.enabled,
    paymentConfig.gateway,
    paymentConfig.pixKey,
    paymentConfig.autoReconcile,
    paymentConfig.sandbox,
  ]);

  const filteredCharges = paymentCharges.filter((c) => {
    if (filterStatus !== 'all' && c.status !== filterStatus) return false;
    return true;
  });

  const [chargesPage, setChargesPage] = useState(1);
  const [chargesPerPage, setChargesPerPage] = useState(10);
  const paginatedCharges = filteredCharges.slice(
    (chargesPage - 1) * chargesPerPage,
    chargesPage * chargesPerPage
  );

  const totalProcessed = paymentCharges
    .filter((c) => c.status === 'paid')
    .reduce((acc, c) => acc + c.amount, 0);

  const totalPending = paymentCharges
    .filter((c) => c.status === 'pending')
    .reduce((acc, c) => acc + c.amount, 0);

  const handleGenerateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    const val = parseFloat(chargeAmount);
    if (isNaN(val) || val <= 0) {
      toast.error('Informe um valor válido para a cobrança.');
      return;
    }
    if (!customerName.trim()) {
      toast.error('Informe o nome do cliente.');
      return;
    }

    setIsGenerating(true);
    try {
      const charge = await createPaymentCheckout({
        receivableId: selectedReceivableId || undefined,
        customerName: customerName.trim(),
        customerDocument: customerDoc.trim() || undefined,
        amount: val,
        method: chargeMethod,
        installments: Number(installments) || 1,
      });

      setCreatedChargeResult(charge);
      toast.success('Cobrança online gerada com sucesso!');
    } catch (err: any) {
      toast.error(err.message || 'Erro ao gerar checkout online.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSimulateWebhook = async (chargeId: string) => {
    setActiveWebhookSimulatingId(chargeId);
    try {
      const success = await simulateWebhookPayment(chargeId);
      if (success) {
        toast.success('Webhook recebido com idempotência! Pagamento confirmado e saldo reconciliado.');
      } else {
        toast.error('Falha ao processar simulação de webhook.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro na chamada de webhook.');
    } finally {
      setActiveWebhookSimulatingId(null);
    }
  };

  const handleConfirmRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refundModalCharge) return;

    setIsRefunding(true);
    try {
      const success = await refundCharge(
        refundModalCharge.id,
        refundReason.trim() || 'Cancelamento solicitado pelo cliente'
      );
      if (success) {
        toast.success('Estorno processado no gateway e estornado no caixa!');
        setRefundModalCharge(null);
        setRefundReason('');
      } else {
        toast.error('Não foi possível efetuar o reembolso.');
      }
    } catch (err: any) {
      toast.error(err.message || 'Erro no estorno.');
    } finally {
      setIsRefunding(false);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    await updatePaymentConfig({
      enabled: gwEnabled,
      gateway: gwProvider as any,
      pixKey: gwPixKey.trim(),
      autoReconcile: gwAutoReconcile,
      sandbox: gwSandbox,
    });
    setShowConfigModal(false);
    toast.success('Configurações do Gateway atualizadas com sucesso!');
  };

  const renderStatusBadge = (status: OnlinePaymentCharge['status']) => {
    if (status === 'paid') {
      return (
        <Badge variant="success" size="xs" icon={<CheckCircle2 size={11} />}>
          Pago
        </Badge>
      );
    }
    if (status === 'refunded') {
      return (
        <Badge variant="purple" size="xs" icon={<RotateCcw size={11} />}>
          Estornado
        </Badge>
      );
    }
    if (status === 'cancelled') {
      return (
        <Badge variant="neutral" size="xs">
          Cancelado
        </Badge>
      );
    }
    return (
      <Badge variant="warning" size="xs" icon={<Clock size={11} />}>
        Pendente
      </Badge>
    );
  };

  return (
    <div className="space-y-6">
      {/* Gateway Status Header */}
      <MotionReveal>
        <Card padding="md" className="flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
          <div className="flex items-start sm:items-center gap-3.5 min-w-0">
            <div className="p-3 bg-[var(--primary-soft)] text-[var(--primary)] border border-[var(--primary-soft-border)] rounded-xl shrink-0">
              <Zap size={24} />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-base font-bold text-[var(--fg)]">Integração de Pagamentos Online & PIX</h3>
                <Badge variant={paymentConfig.sandbox ? 'warning' : 'success'} size="xs">
                  {paymentConfig.sandbox ? 'Ambiente de Teste (Sandbox)' : 'Produção Ativa'}
                </Badge>
              </div>
              <p className="text-xs text-[var(--fg-muted)] mt-1 break-words">
                Gateway ativo:{' '}
                <strong className="text-[var(--fg)] capitalize">
                  {paymentConfig.gateway?.replace('_', ' ') || 'PIX Bacen'}
                </strong>{' '}
                · Chave PIX:{' '}
                <span className="font-mono break-all text-[var(--fg-secondary)]">
                  {paymentConfig.pixKey || 'pix@ateliesagrado.com.br'}
                </span>
              </p>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 w-full md:w-auto shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfigModal(true)}
              leftIcon={<Settings size={14} />}
              className="w-full sm:w-auto"
            >
              Configurar Gateway
            </Button>
            <Button
              type="button"
              variant="primary"
              onClick={() => {
                setCreatedChargeResult(null);
                setShowNewChargeModal(true);
              }}
              leftIcon={<Plus size={14} />}
              className="w-full sm:w-auto"
            >
              Nova Cobrança Online
            </Button>
          </div>
        </Card>
      </MotionReveal>

      {/* KPI Stats */}
      <MotionReveal delay={0.05} className="grid grid-cols-1 md:grid-cols-3 gap-3 sm:gap-4">
        <Card hoverable padding="md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)]">
            Total Liquidado via Gateway
          </span>
          <h4 className="text-2xl font-bold font-mono tabular-nums text-emerald-600 dark:text-emerald-400 mt-1">
            <AnimatedMetric
              value={`R$ ${totalProcessed.toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
            />
          </h4>
          <span className="text-xs text-[var(--fg-muted)] mt-1 block">Reconciliado automaticamente no caixa</span>
        </Card>

        <Card hoverable padding="md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)]">
            Cobranças Pendentes no Checkout
          </span>
          <h4 className="text-2xl font-bold font-mono tabular-nums text-amber-600 dark:text-amber-400 mt-1">
            <AnimatedMetric
              value={`R$ ${totalPending.toLocaleString('pt-BR', {
                minimumFractionDigits: 2,
                maximumFractionDigits: 2,
              })}`}
            />
          </h4>
          <span className="text-xs text-[var(--fg-muted)] mt-1 block">Aguardando leitura do PIX / cartão</span>
        </Card>

        <Card hoverable padding="md">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--fg-subtle)]">
            Segurança & Idempotência
          </span>
          <h4 className="text-lg font-bold text-[var(--fg)] mt-1 flex items-center gap-1.5">
            <ShieldCheck size={20} className="text-emerald-600 dark:text-emerald-400 shrink-0" />
            Anti-Duplicação Ativo
          </h4>
          <span className="text-xs text-[var(--fg-muted)] mt-1 block">Webhooks idempotentes via UUID</span>
        </Card>
      </MotionReveal>

      {/* Filter Tabs */}
      <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-1 bg-[var(--surface-subtle)] p-1 rounded-xl border border-[var(--border)] overflow-x-auto no-scrollbar w-full sm:w-auto">
          {(['all', 'pending', 'paid', 'refunded'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => {
                setFilterStatus(st);
                setChargesPage(1);
              }}
              className={`shrink-0 whitespace-nowrap min-h-[32px] px-3 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer ${
                filterStatus === st
                  ? 'bg-[var(--surface)] text-[var(--fg)] shadow-xs border border-[var(--border)]'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)]'
              }`}
            >
              {st === 'all' && 'Todas as Cobranças'}
              {st === 'pending' && 'Pendentes'}
              {st === 'paid' && 'Pagas'}
              {st === 'refunded' && 'Estornadas'}
            </button>
          ))}
        </div>
        <span className="text-xs text-[var(--fg-subtle)] font-mono tabular-nums self-end sm:self-auto shrink-0">
          {filteredCharges.length} registro(s)
        </span>
      </Card>

      {/* Charges List */}
      <Card padding="none" className="overflow-hidden">
        {/* Mobile Cards (< md) */}
        <div className="block md:hidden divide-y divide-[var(--border-subtle)]">
          {paginatedCharges.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<QrCode size={26} />}
                title="Nenhuma transação registrada"
                description="Crie uma nova cobrança online para gerar PIX ou checkout."
                actionLabel="Nova Cobrança Online"
                onAction={() => {
                  setCreatedChargeResult(null);
                  setShowNewChargeModal(true);
                }}
              />
            </div>
          ) : (
            paginatedCharges.map((charge) => (
              <div key={charge.id} className="p-4 space-y-3 hover:bg-[var(--table-hover)] transition-colors">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-bold text-xs text-[var(--fg)]">#{charge.id}</span>
                      <Badge
                        variant="neutral"
                        size="xs"
                        className="uppercase"
                        icon={
                          charge.method === 'pix' ? (
                            <QrCode size={10} className="text-emerald-600 dark:text-emerald-400" />
                          ) : charge.method === 'credit_card' ? (
                            <CreditCard size={10} className="text-sky-600 dark:text-sky-400" />
                          ) : (
                            <FileText size={10} className="text-amber-600 dark:text-amber-400" />
                          )
                        }
                      >
                        {charge.method}
                      </Badge>
                    </div>
                    <p className="font-semibold text-sm text-[var(--fg)] truncate mt-1">{charge.customerName}</p>
                    <p className="text-[11px] font-mono text-[var(--fg-subtle)]">
                      {new Date(charge.createdAt).toLocaleString('pt-BR')}
                      {charge.customerDocument ? ` · ${charge.customerDocument}` : ''}
                    </p>
                  </div>
                  <div className="shrink-0">{renderStatusBadge(charge.status)}</div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-[var(--border-subtle)]">
                  <div>
                    <span className="text-[10px] text-[var(--fg-subtle)] block uppercase">Valor</span>
                    <span className="font-mono font-bold text-base text-[var(--fg)] tabular-nums">
                      R$ {charge.amount.toFixed(2)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    {charge.status === 'pending' && (
                      <Button
                        type="button"
                        size="xs"
                        variant="success"
                        onClick={() => handleSimulateWebhook(charge.id)}
                        disabled={activeWebhookSimulatingId === charge.id}
                        leftIcon={<Send size={12} />}
                      >
                        {activeWebhookSimulatingId === charge.id ? 'Disparando...' : 'Simular Webhook'}
                      </Button>
                    )}

                    {charge.status === 'paid' && (
                      <Button
                        type="button"
                        size="xs"
                        variant="secondary"
                        onClick={() => setRefundModalCharge(charge)}
                        leftIcon={<RotateCcw size={12} />}
                      >
                        Estornar
                      </Button>
                    )}

                    {charge.pixCopyPaste && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(charge.pixCopyPaste!);
                          toast.success('Código PIX Copia e Cola copiado!');
                        }}
                        className="w-9 h-9 flex items-center justify-center text-[var(--fg-muted)] hover:text-[var(--fg)] bg-[var(--surface-subtle)] hover:bg-[var(--surface-hover)] border border-[var(--border)] rounded-xl transition-colors cursor-pointer"
                        title="Copiar Chave PIX"
                      >
                        <Copy size={14} />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Desktop Table (>= md) */}
        <div className="hidden md:block overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[var(--border)] bg-[var(--table-header)] text-[10px] font-bold uppercase tracking-wider text-[var(--fg-muted)]">
                <th className="py-3 px-4">ID & Data</th>
                <th className="py-3 px-4">Cliente / Documento</th>
                <th className="py-3 px-4">Método</th>
                <th className="py-3 px-4 text-right">Valor</th>
                <th className="py-3 px-4 text-center">Status</th>
                <th className="py-3 px-4 text-center">Idempotência</th>
                <th className="py-3 px-4 text-right">Ações do Gateway</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border-subtle)] text-xs text-[var(--fg-secondary)]">
              {paginatedCharges.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-12 text-center text-[var(--fg-subtle)]">
                    Nenhuma transação online registrada. Crie uma nova cobrança acima.
                  </td>
                </tr>
              ) : (
                paginatedCharges.map((charge) => (
                  <tr key={charge.id} className="hover:bg-[var(--table-hover)] transition-colors">
                    <td className="py-3.5 px-4 font-mono text-[11px]">
                      <div className="font-bold text-[var(--fg)]">#{charge.id}</div>
                      <div className="text-[var(--fg-subtle)] text-[10px]">
                        {new Date(charge.createdAt).toLocaleString('pt-BR')}
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="font-medium text-[var(--fg)]">{charge.customerName}</div>
                      {charge.customerDocument && (
                        <div className="font-mono text-[10px] text-[var(--fg-subtle)]">{charge.customerDocument}</div>
                      )}
                    </td>
                    <td className="py-3.5 px-4">
                      <Badge
                        variant="neutral"
                        size="xs"
                        className="uppercase"
                        icon={
                          charge.method === 'pix' ? (
                            <QrCode size={11} className="text-emerald-600 dark:text-emerald-400" />
                          ) : charge.method === 'credit_card' ? (
                            <CreditCard size={11} className="text-sky-600 dark:text-sky-400" />
                          ) : (
                            <FileText size={11} className="text-amber-600 dark:text-amber-400" />
                          )
                        }
                      >
                        {charge.method}
                      </Badge>
                    </td>
                    <td className="py-3.5 px-4 text-right font-mono tabular-nums font-bold text-[var(--fg)]">
                      R$ {charge.amount.toFixed(2)}
                    </td>
                    <td className="py-3.5 px-4 text-center">{renderStatusBadge(charge.status)}</td>
                    <td className="py-3.5 px-4 text-center font-mono text-[10px] text-[var(--fg-muted)]">
                      {charge.idempotencyKey ? (
                        <span
                          title={charge.idempotencyKey}
                          className="cursor-help bg-[var(--surface-subtle)] px-1.5 py-0.5 rounded border border-[var(--border)]"
                        >
                          {charge.idempotencyKey.slice(0, 10)}...
                        </span>
                      ) : (
                        '—'
                      )}
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {charge.status === 'pending' && (
                          <Button
                            type="button"
                            size="xs"
                            variant="success"
                            onClick={() => handleSimulateWebhook(charge.id)}
                            disabled={activeWebhookSimulatingId === charge.id}
                            leftIcon={<Send size={11} />}
                            title="Simular disparo de Webhook do gateway confirmando pagamento"
                          >
                            {activeWebhookSimulatingId === charge.id ? 'Disparando...' : 'Simular Webhook'}
                          </Button>
                        )}

                        {charge.status === 'paid' && (
                          <Button
                            type="button"
                            size="xs"
                            variant="secondary"
                            onClick={() => setRefundModalCharge(charge)}
                            leftIcon={<RotateCcw size={11} />}
                            title="Solicitar estorno/reembolso no gateway"
                          >
                            Estornar
                          </Button>
                        )}

                        {charge.pixCopyPaste && (
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(charge.pixCopyPaste!);
                              toast.success('Código PIX Copia e Cola copiado!');
                            }}
                            className="p-1.5 text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)] rounded-lg transition-colors cursor-pointer"
                            title="Copiar Chave PIX"
                          >
                            <Copy size={13} />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination */}
        <div className="p-3 border-t border-[var(--border-subtle)]">
          <Pagination
            currentPage={chargesPage}
            totalPages={Math.ceil(filteredCharges.length / chargesPerPage)}
            totalItems={filteredCharges.length}
            itemsPerPage={chargesPerPage}
            onPageChange={setChargesPage}
            onItemsPerPageChange={(val) => {
              setChargesPerPage(val);
              setChargesPage(1);
            }}
            labelSingular="cobrança"
            labelPlural="cobranças"
          />
        </div>
      </Card>

      {/* MODAL: NOVA COBRANÇA ONLINE */}
      <Modal
        isOpen={showNewChargeModal}
        onClose={() => setShowNewChargeModal(false)}
        size="md"
        title={
          <span className="flex items-center gap-2">
            <QrCode size={18} className="text-[var(--primary)]" />
            Gerar Cobrança Online / PIX
          </span>
        }
      >
        {createdChargeResult ? (
          <div className="space-y-4">
            <div className="text-center space-y-2">
              <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                <CheckCircle2 size={24} />
              </div>
              <h4 className="font-bold text-[var(--fg)]">Cobrança Gerada com Sucesso!</h4>
              <p className="text-xs text-[var(--fg-muted)]">
                Compartilhe a chave PIX ou envie o link de pagamento para o cliente.
              </p>
            </div>

            <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-4 text-center space-y-3">
              <div className="text-xs text-[var(--fg-muted)]">Valor da Cobrança</div>
              <div className="text-3xl font-bold font-mono tabular-nums text-[var(--fg)]">
                R$ {createdChargeResult.amount.toFixed(2)}
              </div>

              {createdChargeResult.pixCopyPaste && (
                <div className="space-y-2 text-left">
                  <label className="text-[10px] font-bold uppercase text-[var(--fg-subtle)] tracking-wider">
                    PIX Copia e Cola:
                  </label>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={createdChargeResult.pixCopyPaste}
                      className="w-full px-3 py-1.5 bg-[var(--input-bg)] border border-[var(--input-border)] rounded-lg text-xs font-mono text-[var(--fg)] select-all"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="primary"
                      onClick={() => {
                        navigator.clipboard.writeText(createdChargeResult.pixCopyPaste!);
                        toast.success('Código PIX copiado!');
                      }}
                      leftIcon={<Copy size={12} />}
                    >
                      Copiar
                    </Button>
                  </div>
                </div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-2.5 pt-2">
              <Button
                type="button"
                variant="success"
                onClick={() => {
                  handleSimulateWebhook(createdChargeResult.id);
                  setShowNewChargeModal(false);
                }}
                leftIcon={<Send size={13} />}
              >
                Simular Pagamento Imediato
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowNewChargeModal(false)}>
                Fechar
              </Button>
            </div>
          </div>
        ) : (
          <form onSubmit={handleGenerateCheckout} className="space-y-4">
            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                Vincular a Título a Receber (Opcional)
              </label>
              <select
                value={selectedReceivableId}
                onChange={(e) => {
                  setSelectedReceivableId(e.target.value);
                  const rec = receivables.find((r) => r.id === e.target.value);
                  if (rec) {
                    setChargeAmount((rec.amount - (rec.receivedAmount || 0)).toFixed(2));
                    if (rec.clientName) setCustomerName(rec.clientName);
                  }
                }}
                className={selectClass}
              >
                <option value="">Cobrança Avulsa (Sem título prévio)</option>
                {receivables
                  .filter((r) => r.status !== 'received')
                  .map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.description} — R$ {(r.amount - (r.receivedAmount || 0)).toFixed(2)} (
                      {r.clientName || 'Cliente'})
                    </option>
                  ))}
              </select>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Nome do Cliente *</label>
                <input
                  type="text"
                  required
                  placeholder="Ex: Ana Maria Silva"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  className={inputClass}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
                  CPF / CNPJ do Pagador
                </label>
                <input
                  type="text"
                  placeholder="000.000.000-00"
                  value={customerDoc}
                  onChange={(e) => setCustomerDoc(e.target.value)}
                  className={`${inputClass} font-mono`}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Valor (R$) *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0.01"
                  required
                  placeholder="0.00"
                  value={chargeAmount}
                  onChange={(e) => setChargeAmount(e.target.value)}
                  className={`${inputClass} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Meio de Pagamento</label>
                <select
                  value={chargeMethod}
                  onChange={(e) => setChargeMethod(e.target.value as 'pix' | 'credit_card' | 'bank_slip')}
                  className={selectClass}
                >
                  <option value="pix">PIX Dinâmico</option>
                  <option value="credit_card">Cartão de Crédito</option>
                  <option value="bank_slip">Boleto Bancário</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Parcelas</label>
                <select
                  value={installments}
                  onChange={(e) => setInstallments(parseInt(e.target.value, 10) || 1)}
                  disabled={chargeMethod !== 'credit_card'}
                  className={`${selectClass} font-mono disabled:opacity-50`}
                >
                  <option value="1">1x (À vista)</option>
                  <option value="2">2x</option>
                  <option value="3">3x</option>
                  <option value="6">6x</option>
                  <option value="12">12x</option>
                </select>
              </div>
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewChargeModal(false)}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="primary"
                disabled={isGenerating}
                isLoading={isGenerating}
                leftIcon={<Zap size={14} />}
                className="w-full sm:w-auto"
              >
                Gerar Cobrança
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: CONFIGURAÇÃO DO GATEWAY */}
      <Modal
        isOpen={showConfigModal}
        onClose={() => setShowConfigModal(false)}
        size="sm"
        title={
          <span className="flex items-center gap-2">
            <Settings size={18} className="text-[var(--primary)]" />
            Configurar Gateway de Pagamentos
          </span>
        }
      >
        <form onSubmit={handleSaveConfig} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Provedor de Pagamento</label>
            <select
              value={gwProvider}
              onChange={(e) => setGwProvider(e.target.value as typeof gwProvider)}
              className={selectClass}
            >
              <option value="stripe">Stripe Checkout (Cartão / Assinaturas / Webhooks)</option>
              <option value="pix_bacen">PIX Direto (Banco Central do Brasil)</option>
              <option value="pagarme">Pagar.me / Stone</option>
              <option value="asaas">Asaas Gestão Financeira</option>
              <option value="mercadopago">Mercado Pago Gateway</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Chave PIX Cadastrada</label>
            <input
              type="text"
              required
              value={gwPixKey}
              onChange={(e) => setGwPixKey(e.target.value)}
              className={`${inputClass} font-mono`}
            />
          </div>

          <div className="space-y-3 pt-2">
            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gwAutoReconcile}
                onChange={(e) => setGwAutoReconcile(e.target.checked)}
                className="rounded border-[var(--input-border)]"
              />
              <span className="text-xs text-[var(--fg-secondary)] font-medium">
                Reconciliação automática (Dar baixa no título e lançar no caixa ao receber Webhook)
              </span>
            </label>

            <label className="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                checked={gwSandbox}
                onChange={(e) => setGwSandbox(e.target.checked)}
                className="rounded border-[var(--input-border)]"
              />
              <span className="text-xs text-[var(--fg-secondary)] font-medium">
                Modo Sandbox / Homologação (Sem cobrança real de cartões)
              </span>
            </label>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
            <Button
              type="button"
              variant="outline"
              onClick={() => setShowConfigModal(false)}
              className="w-full sm:w-auto"
            >
              Cancelar
            </Button>
            <Button type="submit" variant="primary" className="w-full sm:w-auto">
              Salvar Configurações
            </Button>
          </div>
        </form>
      </Modal>

      {/* MODAL: ESTORNO / REEMBOLSO */}
      <Modal
        isOpen={Boolean(refundModalCharge)}
        onClose={() => setRefundModalCharge(null)}
        size="sm"
        title={
          <span className="flex items-center gap-2">
            <RotateCcw size={18} className="text-purple-600 dark:text-purple-400" />
            Confirmar Estorno / Reembolso
          </span>
        }
      >
        {refundModalCharge && (
          <form onSubmit={handleConfirmRefund} className="space-y-4">
            <div className="bg-[var(--surface-subtle)] border border-[var(--border)] rounded-xl p-3 text-xs space-y-1">
              <div className="font-bold text-[var(--fg)]">Cobrança #{refundModalCharge.id}</div>
              <div className="text-[var(--fg-muted)]">Cliente: {refundModalCharge.customerName}</div>
              <div className="font-mono font-bold text-purple-600 dark:text-purple-400 pt-1">
                Valor a Estornar: R$ {refundModalCharge.amount.toFixed(2)}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">Motivo do Estorno *</label>
              <input
                type="text"
                required
                placeholder="Ex: Desistência da compra / Devolução de produto"
                value={refundReason}
                onChange={(e) => setRefundReason(e.target.value)}
                className={inputClass}
              />
            </div>

            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col-reverse sm:flex-row justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                onClick={() => setRefundModalCharge(null)}
                className="w-full sm:w-auto"
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                variant="danger"
                disabled={isRefunding}
                isLoading={isRefunding}
                leftIcon={<RotateCcw size={14} />}
                className="w-full sm:w-auto"
              >
                Confirmar Estorno
              </Button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
