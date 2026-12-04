import {
  authenticateRequest,
  checkRole,
  getTenantSettings,
  saveDb,
  updateTenantSettings,
  writeAuditLog,
} from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(getTenantSettings(db, tenantId));
}

export async function PUT(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const updatedSettings = updateTenantSettings(db, tenantId, body);

  const tIdx = db.tenants.findIndex((t) => t.id === tenantId);
  if (tIdx !== -1) {
    if (body.nomeFantasia || body.companyName) {
      db.tenants[tIdx].name = body.nomeFantasia || body.companyName;
      db.tenants[tIdx].nomeFantasia = body.nomeFantasia || db.tenants[tIdx].nomeFantasia;
      db.tenants[tIdx].razaoSocial = body.razaoSocial || body.companyName || db.tenants[tIdx].razaoSocial;
    }
    if (body.cnpj !== undefined) db.tenants[tIdx].document = body.cnpj;
    if (body.address !== undefined) db.tenants[tIdx].address = body.address;
    if (body.phone !== undefined) db.tenants[tIdx].phone = body.phone;
    if (body.email !== undefined) db.tenants[tIdx].email = body.email;
    if (body.primaryColor !== undefined) db.tenants[tIdx].primaryColor = body.primaryColor;
    db.tenants[tIdx].settings = updatedSettings;
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Configurações de Sistema atualizadas', 'Identidade do ateliê e configurações monetárias/fiscais sincronizadas', tenantId);
  return Response.json(updatedSettings);
}
