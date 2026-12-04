import { authenticateRequest, getTenantPaymentConfig, getTenantSettings, matchesTenant } from '../../../lib/server/erp-backend';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  return Response.json({
    tenants: db.tenants.filter((t) => t.id === tenantId && t.isDeleted !== true),
    clients: db.clients.filter((c) => matchesTenant(c, tenantId)),
    inventory: db.inventory.filter((i) => matchesTenant(i, tenantId)),
    products: db.products.filter((p) => matchesTenant(p, tenantId)),
    quotes: db.quotes.filter((q) => matchesTenant(q, tenantId)),
    orders: db.orders.filter((o) => matchesTenant(o, tenantId)),
    productionTasks: db.productionTasks.filter((pt) => matchesTenant(pt, tenantId)),
    transactions: db.transactions.filter((tr) => matchesTenant(tr, tenantId)),
    payables: db.payables.filter((pb) => matchesTenant(pb, tenantId)),
    receivables: db.receivables.filter((rc) => matchesTenant(rc, tenantId)),
    paymentCharges: db.paymentCharges.filter((pc) => matchesTenant(pc, tenantId)),
    notifications: db.notifications.filter((n) => matchesTenant(n, tenantId)),
    ateliers: db.ateliers.filter((a) => matchesTenant(a, tenantId)),
    settings: getTenantSettings(db, tenantId),
    paymentConfig: getTenantPaymentConfig(db, tenantId),
  });
}
