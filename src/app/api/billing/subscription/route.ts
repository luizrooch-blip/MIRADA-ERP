import { authenticateRequest, matchesTenant, saveDb } from '../../../../lib/server/erp-backend';
import { getPlanById } from '../../../../domain/billing/plans';
import { BillingService } from '../../../../domain/billing/BillingService';
import { getCurrentMonthLocalIso } from '../../../../utils/date';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  let sub = db.subscriptions.find((s) => s.organizationId === tenantId);
  if (!sub) {
    sub = BillingService.createInitialSubscription(tenantId, 'basic' as any);
    sub.price = 49.9;
    sub.status = 'active';
    db.subscriptions.push(sub);
    saveDb(db);
  }

  if (BillingService.isSubscriptionExpired(sub) && sub.status !== 'expired') {
    sub.status = 'expired';
    saveDb(db);
  }

  const plan = getPlanById(sub.planId);
  const currentMonth = getCurrentMonthLocalIso();

  return Response.json({
    subscription: sub,
    plan,
    usage: {
      ordersThisMonth: db.orders.filter((o) => matchesTenant(o, tenantId) && !o.isCancelled && (o.date || o.createdAt || '').startsWith(currentMonth)).length,
      quotesThisMonth: db.quotes.filter((q) => matchesTenant(q, tenantId) && (q.date || q.createdAt || '').startsWith(currentMonth)).length,
      usersCount: db.users.filter((u) => matchesTenant(u, tenantId) && !u.isAdmin && u.role !== 'ADMIN').length,
      ateliersCount: db.ateliers.filter((a) => matchesTenant(a, tenantId)).length,
      productsCount: db.products.filter((p) => matchesTenant(p, tenantId)).length,
    },
    limits: plan.limits,
    features: plan.features,
    isExpired: BillingService.isSubscriptionExpired(sub),
    trialDaysRemaining: BillingService.getTrialDaysRemaining(sub),
    daysUntilRenewal: BillingService.getDaysUntilRenewal(sub),
  });
}
