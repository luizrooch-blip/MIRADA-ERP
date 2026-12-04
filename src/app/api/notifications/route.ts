import { authenticateRequest, matchesTenant, saveDb } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(db.notifications.filter((n) => matchesTenant(n, tenantId)));
}

export async function DELETE(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  db.notifications = db.notifications.filter((n) => !matchesTenant(n, tenantId));
  saveDb(db);
  return Response.json({ success: true });
}
