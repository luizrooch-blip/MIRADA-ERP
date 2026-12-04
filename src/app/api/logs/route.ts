import { authenticateRequest, checkRole, matchesTenant } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;
  return Response.json(db.auditLogs.filter((log) => matchesTenant(log, tenantId)));
}
