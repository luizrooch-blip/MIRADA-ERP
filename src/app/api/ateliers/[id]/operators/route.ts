import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const { operatorId, action } = await request.json().catch(() => ({}));
  const idx = db.ateliers.findIndex((a) => a.id === params.id && matchesTenant(a, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Ateliê não encontrado nesta organização.' }, { status: 404 });

  const operator = db.users.find((u) => u.id === operatorId && matchesTenant(u, tenantId));
  if (!operator) return Response.json({ error: 'Não encontrado', message: 'Operador não encontrado nesta organização.' }, { status: 404 });

  const atelier = db.ateliers[idx];
  atelier.operatorIds = atelier.operatorIds || [];

  if (action === 'remove') {
    atelier.operatorIds = atelier.operatorIds.filter((id: string) => id !== operatorId);
  } else if (!atelier.operatorIds.includes(operatorId)) {
    atelier.operatorIds.push(operatorId);
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Operador em Ateliê', `${action === 'remove' ? 'Removido' : 'Associado'} operador ${operator.name} ao ateliê ${atelier.name}`);
  return Response.json({ success: true, atelier });
}
