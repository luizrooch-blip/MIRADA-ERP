import {
  authenticateRequest,
  checkRole,
  getTenantPaymentConfig,
  saveDb,
  updateTenantPaymentConfig,
  writeAuditLog,
} from '../../../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(getTenantPaymentConfig(db, tenantId));
}

export async function PUT(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const updated = updateTenantPaymentConfig(db, tenantId, body);
  saveDb(db);
  writeAuditLog(db, user.email, 'Gateway Configurado', `Atualizada integração: ${updated.gateway}`, tenantId);
  return Response.json(updated);
}
