import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../../lib/server/erp-backend';

export async function DELETE(
  request: Request,
  { params }: { params: { id: string; operatorId: string } }
) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.ateliers.findIndex((a) => a.id === params.id && matchesTenant(a, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Ateliê não encontrado nesta organização.' }, { status: 404 });

  db.ateliers[idx].operatorIds = (db.ateliers[idx].operatorIds || []).filter((id: string) => id !== params.operatorId);
  saveDb(db);
  writeAuditLog(db, user.email, 'Operador Desvinculado', `Operador ${params.operatorId} desvinculado do ateliê ${db.ateliers[idx].name}`);
  return Response.json({ success: true, atelier: db.ateliers[idx] });
}
