import { authenticateRequest, checkRole, hashPassword, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const userIdx = db.users.findIndex((u) => u.id === params.id && matchesTenant(u, tenantId));
  if (userIdx === -1) {
    return Response.json({ error: 'Não encontrado', message: 'Usuário não encontrado nesta organização.' }, { status: 404 });
  }

  const updateData = { ...(await request.json().catch(() => ({}))) };
  delete updateData.tenantId;
  if (updateData.password) {
    updateData.password = hashPassword(updateData.password);
  } else {
    delete updateData.password;
  }
  if (updateData.role && updateData.isAdmin === undefined) {
    updateData.isAdmin = updateData.role === 'Administrador';
  }

  db.users[userIdx] = { ...db.users[userIdx], ...updateData };
  saveDb(db);
  writeAuditLog(db, user.email, 'Usuário Atualizado', `Atualizado operador ${db.users[userIdx].name} na organização ${tenantId}`);

  const { password: _p, ...safeUser } = db.users[userIdx];
  return Response.json(safeUser);
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  if (user.id === params.id) {
    return Response.json({ error: 'Operação Inválida', message: 'Não é permitido excluir o próprio usuário logado.' }, { status: 400 });
  }

  const userIdx = db.users.findIndex((u) => u.id === params.id && matchesTenant(u, tenantId));
  if (userIdx === -1) {
    return Response.json({ error: 'Não encontrado', message: 'Usuário não encontrado nesta organização.' }, { status: 404 });
  }

  const deleted = db.users.splice(userIdx, 1)[0];
  saveDb(db);
  writeAuditLog(db, user.email, 'Usuário Removido', `Removido usuário ${deleted.name} (${deleted.email})`);
  return Response.json({ success: true, message: 'Usuário removido com sucesso.' });
}
