import { authenticateRequest, matchesTenant, saveDb } from '../../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const idx = db.notifications.findIndex((n) => n.id === params.id && matchesTenant(n, tenantId));
  if (idx !== -1) {
    db.notifications[idx].read = true;
    saveDb(db);
  }
  return Response.json({ success: true });
}
