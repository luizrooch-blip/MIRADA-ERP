import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { getPlanById } from '../../../../domain/billing/plans';
import { BillingService } from '../../../../domain/billing/BillingService';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const { planId, billingCycle } = await request.json().catch(() => ({}));
  if (!planId) {
    return Response.json({ error: 'Bad Request', message: 'Identificador do plano é obrigatório.' }, { status: 400 });
  }

  const subIdx = db.subscriptions.findIndex((s) => s.organizationId === tenantId);
  const currentSub = subIdx !== -1 ? db.subscriptions[subIdx] : BillingService.createInitialSubscription(tenantId, 'free_trial');
  const upgraded = BillingService.upgradeSubscription(currentSub, planId, billingCycle || currentSub.billingCycle || 'monthly');

  if (subIdx !== -1) db.subscriptions[subIdx] = upgraded;
  else db.subscriptions.push(upgraded);

  const tenantIdx = db.tenants.findIndex((t) => t.id === tenantId);
  if (tenantIdx !== -1) db.tenants[tenantIdx].planId = planId;

  saveDb(db);
  writeAuditLog(db, user.email, 'Plano Atualizado (Upgrade)', `Upgrade da organização ${tenantId} para o plano ${planId}`);
  return Response.json({
    success: true,
    subscription: upgraded,
    plan: getPlanById(planId),
    message: 'Upgrade realizado com sucesso! Novos recursos e limites liberados imediatamente.',
  });
}
