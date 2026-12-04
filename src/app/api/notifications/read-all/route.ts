import { authenticateRequest, matchesTenant, saveDb } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  db.notifications.forEach((n) => {
    if (matchesTenant(n, tenantId)) n.read = true;
  });
  saveDb(db);
  return Response.json({ success: true });
}
