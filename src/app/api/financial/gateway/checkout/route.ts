import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { receivableId, orderId, customerName, customerDocument, amount, method, installments } =
    await request.json().catch(() => ({}));
  if (!amount || amount <= 0 || !customerName) {
    return Response.json({ error: 'Validation', message: 'Valor e nome do cliente são obrigatórios.' }, { status: 400 });
  }

  const chargeId = 'chg_' + Date.now() + '_' + Math.random().toString(36).substring(2, 6);
  const idempotencyKey = request.headers.get('idempotency-key') || 'idemp_' + chargeId;
  const pixKey = db.paymentConfig?.pixKey || 'pix@ateliesagrado.com.br';
  const cleanAmount = Number(amount).toFixed(2);
  const pixCopyPaste = `00020126580014br.gov.bcb.pix0136${pixKey}520400005303986540${cleanAmount.length.toString().padStart(2, '0')}${cleanAmount}5802BR5921Atelie Sagrado LTDA6009Sao Paulo62190515${chargeId}6304E1F2`;
  const bankSlipBarcode = `34191.79001 01043.510047 91020.150008 8 ${Math.floor(Date.now() / 1000000)}${Math.round(amount * 100).toString().padStart(10, '0')}`;

  const newCharge = {
    id: chargeId,
    tenantId,
    receivableId,
    orderId,
    customerName,
    customerDocument: customerDocument || '',
    amount: Number(amount),
    method: method || 'pix',
    status: 'pending',
    pixCopyPaste,
    bankSlipBarcode: method === 'bank_slip' ? bankSlipBarcode : undefined,
    bankSlipUrl: method === 'bank_slip' ? `https://boleto.ateliesagrado.com/${chargeId}.pdf` : undefined,
    installments: Number(installments) || 1,
    gatewayName: db.paymentConfig?.gateway || 'pix_bacen',
    idempotencyKey,
    createdAt: new Date().toISOString(),
  };

  db.paymentCharges.push(newCharge);
  if (receivableId) {
    const recIdx = db.receivables.findIndex((r) => r.id === receivableId && matchesTenant(r, tenantId));
    if (recIdx !== -1) {
      db.receivables[recIdx].gatewayChargeId = chargeId;
      db.receivables[recIdx].pixCopyPaste = pixCopyPaste;
      db.receivables[recIdx].paymentMethod = method || 'pix';
    }
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Cobrança Gerada', `Cobrança ${chargeId} de R$ ${cleanAmount} para ${customerName}`);
  return Response.json(newCharge, { status: 201 });
}
