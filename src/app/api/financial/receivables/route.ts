import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { addMonthsClamped, getTodayLocalIso, toDateIsoPrefix } from '../../../../utils/date';
import { roundCurrency } from '../../../../utils/finance';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  return Response.json(db.receivables.filter((r) => matchesTenant(r, tenantId)));
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { description, clientName, clientId, orderId, orderNumber, category, issueDate, dueDate, amount, totalInstallments, notes } =
    await request.json().catch(() => ({}));
  if (!description || !clientName || !amount) {
    return Response.json({ error: 'Validation', message: 'Descrição, cliente e valor são obrigatórios.' }, { status: 400 });
  }

  const installmentsCount = Math.max(1, Number(totalInstallments) || 1);
  const totalAmount = roundCurrency(Math.max(0, Number(amount) || 0));
  const totalCents = Math.round(totalAmount * 100);
  const baseCents = Math.floor(totalCents / installmentsCount);
  const remainderCents = totalCents % installmentsCount;

  const todayIso = getTodayLocalIso();
  const baseIssueIso = toDateIsoPrefix(issueDate) || todayIso;
  const baseDueIso = toDateIsoPrefix(dueDate) || baseIssueIso;
  const created: any[] = [];

  for (let i = 1; i <= installmentsCount; i++) {
    const instCents = baseCents + (i <= remainderCents ? 1 : 0);
    const instId = 'rec_' + Date.now() + '_' + i;
    const inst = {
      id: instId,
      tenantId,
      description: installmentsCount > 1 ? `${description} (${i}/${installmentsCount})` : description,
      clientName,
      clientId,
      orderId,
      orderNumber,
      category: category || 'Venda',
      issueDate: baseIssueIso,
      dueDate: addMonthsClamped(baseDueIso, i - 1),
      amount: instCents / 100,
      receivedAmount: 0,
      installmentNumber: i,
      totalInstallments: installmentsCount,
      status: 'pending',
      paymentLink: `https://pay.ateliesagrado.com/c/${instId}`,
      notes: notes || '',
      createdAt: new Date().toISOString(),
    };
    db.receivables.push(inst);
    created.push(inst);
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Conta a Receber criada', `${description} - ${installmentsCount} parcelas na unidade ${tenantId}`, tenantId);
  return Response.json(created, { status: 201 });
}
