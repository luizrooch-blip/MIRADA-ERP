import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const tenant = db.tenants.find((t) => t.id === params.id || t.slug === params.id);
  if (!tenant) return Response.json({ error: 'Organização não encontrada' }, { status: 404 });
  if (tenant.id !== tenantId) {
    return Response.json(
      { error: 'Isolamento Multi-Tenant', message: 'Acesso negado: Você não possui autorização para acessar esta organização.' },
      { status: 403 }
    );
  }
  return Response.json(tenant);
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const idx = db.tenants.findIndex((t) => t.id === params.id);
  if (idx === -1) return Response.json({ error: 'Organização não encontrada' }, { status: 404 });
  if (db.tenants[idx].id !== tenantId) {
    return Response.json(
      { error: 'Isolamento Multi-Tenant', message: 'Acesso negado: Você não pode alterar outra organização.' },
      { status: 403 }
    );
  }

  const body = await request.json().catch(() => ({}));
  db.tenants[idx] = { ...db.tenants[idx], ...body, id: params.id };
  saveDb(db);
  writeAuditLog(db, user.email || 'admin', 'Organização Atualizada', `Atualizada unidade ${db.tenants[idx].name}`);
  return Response.json(db.tenants[idx]);
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  if (db.tenants.length <= 1) {
    return Response.json({ error: 'Não é permitido excluir o único ateliê do sistema.' }, { status: 400 });
  }
  const idx = db.tenants.findIndex((t) => t.id === params.id);
  if (idx !== -1) {
    if (db.tenants[idx].id !== tenantId) {
      return Response.json(
        { error: 'Isolamento Multi-Tenant', message: 'Acesso negado: Você não pode excluir outra organização.' },
        { status: 403 }
      );
    }
    const deleted = db.tenants.splice(idx, 1)[0];
    saveDb(db);
    writeAuditLog(db, user.email || 'admin', 'Organização Removida', `Excluída unidade ${deleted.name}`);
  }
  return Response.json({ success: true });
}
