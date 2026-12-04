import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { BillingService } from '../../../../domain/billing/BillingService';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const { status } = await request.json().catch(() => ({}));
  let subIdx = db.subscriptions.findIndex((s) => s.organizationId === tenantId);
  if (subIdx === -1) {
    db.subscriptions.push(BillingService.createInitialSubscription(tenantId, 'basic' as any));
    subIdx = db.subscriptions.length - 1;
  }

  db.subscriptions[subIdx].status = status;
  if (status === 'expired') {
    db.subscriptions[subIdx].currentPeriodEnd = new Date(Date.now() - 1000 * 60).toISOString();
  } else if (status === 'active') {
    db.subscriptions[subIdx].currentPeriodEnd = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  }
  saveDb(db);
  writeAuditLog(db, user.email, 'Status Simulado', `Status da assinatura alterado para ${status}`);
  return Response.json({ success: true, subscription: db.subscriptions[subIdx] });
}
