import { authenticateRequest, matchesTenant } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(db.productionTasks.filter((t) => matchesTenant(t, tenantId)));
}
