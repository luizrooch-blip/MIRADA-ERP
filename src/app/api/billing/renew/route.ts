import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { BillingService } from '../../../../domain/billing/BillingService';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const { cycle } = await request.json().catch(() => ({}));
  let subIdx = db.subscriptions.findIndex((s) => s.organizationId === tenantId);
  if (subIdx === -1) {
    db.subscriptions.push(BillingService.createInitialSubscription(tenantId, 'basic' as any));
    subIdx = db.subscriptions.length - 1;
  }

  db.subscriptions[subIdx] = BillingService.renew(db.subscriptions[subIdx], cycle);
  saveDb(db);
  writeAuditLog(db, user.email, 'Assinatura Renovada', `Assinatura renovada para ciclo ${cycle || db.subscriptions[subIdx].billingCycle} na organização ${tenantId}`);
  return Response.json({ success: true, subscription: db.subscriptions[subIdx], message: 'Assinatura renovada com sucesso! Todas as operações foram liberadas.' });
}
