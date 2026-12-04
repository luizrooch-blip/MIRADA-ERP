import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../../lib/server/erp-backend';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const idx = db.receivables.findIndex((r) => r.id === params.id && matchesTenant(r, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Conta a receber não encontrada.' }, { status: 404 });

  const { receivedAmount, receiptDate, paymentMethod, notes } = await request.json().catch(() => ({}));
  const receivable = db.receivables[idx];
  const receiptValue = Number(receivedAmount) || receivable.amount - (receivable.receivedAmount || 0);

  receivable.receivedAmount = Number(((receivable.receivedAmount || 0) + receiptValue).toFixed(2));
  receivable.receiptDate = receiptDate || new Date().toISOString().split('T')[0];
  receivable.paymentMethod = paymentMethod || 'pix';
  receivable.status = receivable.receivedAmount >= receivable.amount ? 'received' : 'partially_received';

  const transactionId = 'tr_rec_' + receivable.id + '_' + Date.now();
  db.transactions.unshift({
    id: transactionId,
    tenantId,
    type: 'income',
    category: receivable.category || 'Contas a Receber',
    contactName: receivable.clientName,
    value: receiptValue,
    date: receivable.receiptDate,
    paymentMethod: receivable.paymentMethod,
    notes: `Recebimento #${receivable.description} - ${notes || 'Liquidação'}`.trim(),
    receivableId: receivable.id,
    reconciled: true,
    reconciledToId: receivable.id,
    reconciledToType: 'receivable',
    reconciledToNumber: receivable.description,
    createdAt: new Date().toISOString(),
  });

  saveDb(db);
  writeAuditLog(db, user.email, 'Baixa de Conta a Receber', `Recebido R$ ${receiptValue.toFixed(2)} de ${receivable.clientName}`);
  return Response.json({ success: true, receivable, transactionId });
}
