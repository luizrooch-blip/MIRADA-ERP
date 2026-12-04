import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const idx = db.payables.findIndex((p) => p.id === params.id && matchesTenant(p, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Conta a pagar não encontrada.' }, { status: 404 });

  const updateData = { ...(await request.json().catch(() => ({}))) };
  delete updateData.tenantId;
  db.payables[idx] = { ...db.payables[idx], ...updateData };
  saveDb(db);
  writeAuditLog(db, user.email, 'Conta a Pagar alterada', `Atualizada conta #${db.payables[idx].description}`);
  return Response.json(db.payables[idx]);
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.payables.findIndex((p) => p.id === params.id && matchesTenant(p, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Conta a pagar não encontrada.' }, { status: 404 });

  const desc = db.payables[idx].description;
  db.payables.splice(idx, 1);
  saveDb(db);
  writeAuditLog(db, user.email, 'Conta a Pagar removida', `Removido título ${desc}`);
  return Response.json({ success: true });
}
