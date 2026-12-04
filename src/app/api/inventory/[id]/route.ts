import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN', 'PRODUÇÃO', 'ESTOQUISTA']);
  if (roleError) return roleError;

  const idx = db.inventory.findIndex((i) => i.id === params.id && matchesTenant(i, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Insumo não encontrado nesta organização.' }, { status: 404 });

  const updateData = { ...(await request.json().catch(() => ({}))) };
  delete updateData.tenantId;
  db.inventory[idx] = { ...db.inventory[idx], ...updateData };
  saveDb(db);
  writeAuditLog(db, user.email, 'Insumo atualizado', `Ajustado insumo ${db.inventory[idx].name}`);
  return Response.json(db.inventory[idx]);
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.inventory.findIndex((i) => i.id === params.id && matchesTenant(i, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Insumo não encontrado nesta organização.' }, { status: 404 });

  const name = db.inventory[idx].name;
  db.inventory.splice(idx, 1);
  saveDb(db);
  writeAuditLog(db, user.email, 'Insumo deletado', `Excluído insumo ${name}`);
  return Response.json({ success: true });
}
