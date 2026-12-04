import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const atelier = db.ateliers.find((a) => a.id === params.id);
  if (!atelier) return Response.json({ error: 'Não encontrado', message: 'Ateliê não encontrado.' }, { status: 404 });
  if (!matchesTenant(atelier, tenantId)) {
    return Response.json({ error: 'Isolamento Multi-Tenant', message: 'Acesso negado: Este ateliê não pertence à sua organização.' }, { status: 403 });
  }
  return Response.json(atelier);
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.ateliers.findIndex((a) => a.id === params.id && matchesTenant(a, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Ateliê não encontrado nesta organização.' }, { status: 404 });

  const updateData = { ...(await request.json().catch(() => ({}))) };
  delete updateData.organizationId;

  db.ateliers[idx] = { ...db.ateliers[idx], ...updateData };
  saveDb(db);
  writeAuditLog(db, user.email, 'Ateliê Atualizado', `Atualizado ateliê ${db.ateliers[idx].name}`);
  return Response.json(db.ateliers[idx]);
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const currentAteliers = db.ateliers.filter((a) => matchesTenant(a, tenantId));
  if (currentAteliers.length <= 1) {
    return Response.json(
      { error: 'Operação Inválida', message: 'Não é permitido excluir o único ateliê operacional da organização.' },
      { status: 400 }
    );
  }

  const idx = db.ateliers.findIndex((a) => a.id === params.id && matchesTenant(a, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Ateliê não encontrado nesta organização.' }, { status: 404 });

  const deleted = db.ateliers.splice(idx, 1)[0];
  const body = await request.json().catch(() => ({}));
  const targetAtelierId = body?.targetAtelierId;

  db.users.forEach((u) => {
    if (u.atelierId === params.id) {
      if (targetAtelierId && db.ateliers.some((a) => a.id === targetAtelierId && matchesTenant(a, tenantId))) {
        u.atelierId = targetAtelierId;
        u.atelierIds = [targetAtelierId];
        const targetAtl = db.ateliers.find((a) => a.id === targetAtelierId);
        if (targetAtl) {
          targetAtl.operatorIds = targetAtl.operatorIds || [];
          if (!targetAtl.operatorIds.includes(u.id)) targetAtl.operatorIds.push(u.id);
        }
      } else {
        u.atelierId = undefined;
        u.atelierIds = [];
      }
    }
  });

  saveDb(db);
  writeAuditLog(db, user.email, 'Ateliê Removido', `Removido ateliê ${deleted.name}`);
  return Response.json({ success: true, message: 'Ateliê removido com sucesso.' });
}
