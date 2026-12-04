import { authenticateRequest, checkRole, decryptField, encryptField, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const clientIdx = db.clients.findIndex((c) => c.id === params.id && matchesTenant(c, tenantId));
  if (clientIdx === -1) return Response.json({ error: 'Não encontrado', message: 'Cliente não encontrado nesta organização.' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const updateData = { ...body };
  delete updateData.tenantId;
  if (updateData.cpf) updateData.cpf = encryptField(updateData.cpf);
  if (updateData.cnpj) updateData.cnpj = encryptField(updateData.cnpj);
  if (updateData.phone) updateData.phone = encryptField(updateData.phone);

  db.clients[clientIdx] = { ...db.clients[clientIdx], ...updateData };
  saveDb(db);
  writeAuditLog(db, user.email, 'Cliente atualizado', `Modificado cliente ${db.clients[clientIdx].name}`);

  return Response.json({
    ...db.clients[clientIdx],
    cpf: body.cpf || (db.clients[clientIdx].cpf ? decryptField(db.clients[clientIdx].cpf) : ''),
    cnpj: body.cnpj || (db.clients[clientIdx].cnpj ? decryptField(db.clients[clientIdx].cnpj) : ''),
    phone: body.phone || (db.clients[clientIdx].phone ? decryptField(db.clients[clientIdx].phone) : ''),
  });
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const clientIdx = db.clients.findIndex((c) => c.id === params.id && matchesTenant(c, tenantId));
  if (clientIdx === -1) return Response.json({ error: 'Não encontrado', message: 'Cliente não encontrado nesta organização.' }, { status: 404 });

  const clientName = db.clients[clientIdx].name;
  db.clients.splice(clientIdx, 1);
  saveDb(db);
  writeAuditLog(db, user.email, 'Cliente deletado', `Removido cliente ${clientName}`);

  return Response.json({ success: true, message: `Cliente ${clientName} removido com sucesso.` });
}
