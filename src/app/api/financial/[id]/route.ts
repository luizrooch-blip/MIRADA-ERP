import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.transactions.findIndex((t) => t.id === params.id && matchesTenant(t, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Lançamento não encontrado nesta organização.' }, { status: 404 });

  const value = Number(db.transactions[idx].value || 0);
  db.transactions.splice(idx, 1);
  saveDb(db);
  writeAuditLog(db, user.email, 'Lançamento financeiro excluído', `Removido lançamento R$ ${value.toFixed(2)}`);
  return Response.json({ success: true });
}
