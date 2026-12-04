import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const { chargeId, reason } = await request.json().catch(() => ({}));
  const chargeIdx = db.paymentCharges.findIndex((c) => c.id === chargeId && matchesTenant(c, tenantId));
  if (chargeIdx === -1) return Response.json({ error: 'Cobrança não encontrada.' }, { status: 404 });

  const charge = db.paymentCharges[chargeIdx];
  if (charge.status !== 'paid') {
    return Response.json({ error: 'Bad Request', message: 'Somente cobranças pagas podem ser reembolsadas.' }, { status: 400 });
  }

  charge.status = 'refunded';
  charge.refundedAt = new Date().toISOString();
  charge.refundReason = reason || 'Solicitação do cliente';

  db.transactions.unshift({
    id: 'tr_ref_' + charge.id,
    tenantId: charge.tenantId,
    type: 'expense',
    category: 'Estorno de Pagamento',
    contactName: charge.customerName,
    value: charge.amount,
    date: new Date().toISOString().split('T')[0],
    paymentMethod: charge.method,
    notes: `Estorno contábil da cobrança #${charge.id}. Motivo: ${charge.refundReason}`,
    chargeId: charge.id,
    reconciled: true,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  writeAuditLog(db, user.email, 'Estorno Realizado', `Cobrança ${charge.id} estornada no valor de R$ ${charge.amount}`);
  return Response.json({ success: true, charge });
}
