import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../../lib/server/erp-backend';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const idx = db.payables.findIndex((p) => p.id === params.id && matchesTenant(p, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Conta a pagar não encontrada.' }, { status: 404 });

  const { paidAmount, paymentDate, paymentMethod, notes } = await request.json().catch(() => ({}));
  const payable = db.payables[idx];
  const paymentValue = Number(paidAmount) || payable.amount - (payable.paidAmount || 0);

  payable.paidAmount = Number(((payable.paidAmount || 0) + paymentValue).toFixed(2));
  payable.paymentDate = paymentDate || new Date().toISOString().split('T')[0];
  payable.paymentMethod = paymentMethod || 'pix';
  payable.status = payable.paidAmount >= payable.amount ? 'paid' : 'partially_paid';

  const transactionId = 'tr_pay_' + payable.id + '_' + Date.now();
  db.transactions.unshift({
    id: transactionId,
    tenantId,
    type: 'expense',
    category: payable.category || 'Contas a Pagar',
    contactName: payable.supplierName,
    value: paymentValue,
    date: payable.paymentDate,
    paymentMethod: payable.paymentMethod,
    notes: `Baixa de título #${payable.description} - ${notes || 'Liquidação'}`.trim(),
    payableId: payable.id,
    reconciled: true,
    reconciledToId: payable.id,
    reconciledToType: 'payable',
    reconciledToNumber: payable.description,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  writeAuditLog(db, user.email, 'Baixa de Conta a Pagar', `Liquidado R$ ${paymentValue.toFixed(2)} referente a ${payable.description}`);
  return Response.json({ success: true, payable, transactionId });
}
