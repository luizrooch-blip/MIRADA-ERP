import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { addMonthsClamped, getTodayLocalIso, toDateIsoPrefix } from '../../../../utils/date';
import { roundCurrency } from '../../../../utils/finance';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  return Response.json(db.payables.filter((p) => matchesTenant(p, tenantId)));
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { description, supplierName, category, issueDate, dueDate, amount, totalInstallments, notes, barcode, pixKey } =
    await request.json().catch(() => ({}));
  if (!description || !supplierName || !amount) {
    return Response.json({ error: 'Validation', message: 'Descrição, fornecedor e valor são obrigatórios.' }, { status: 400 });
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
    const inst = {
      id: 'pay_' + Date.now() + '_' + i,
      tenantId,
      description: installmentsCount > 1 ? `${description} (${i}/${installmentsCount})` : description,
      supplierName,
      category: category || 'Compra de Materiais',
      issueDate: baseIssueIso,
      dueDate: addMonthsClamped(baseDueIso, i - 1),
      amount: instCents / 100,
      paidAmount: 0,
      installmentNumber: i,
      totalInstallments: installmentsCount,
      status: 'pending',
      barcode: barcode || '',
      pixKey: pixKey || '',
      notes: notes || '',
      createdAt: new Date().toISOString(),
    };
    db.payables.push(inst);
    created.push(inst);
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Conta a Pagar criada', `${description} - ${installmentsCount} parcelas na unidade ${tenantId}`, tenantId);
  return Response.json(created, { status: 201 });
}
