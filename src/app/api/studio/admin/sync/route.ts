import {
  authenticateRequest,
  getTenantStudioConfig,
  matchesTenant,
  saveDb,
  updateTenantSettings,
} from '../../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const body = await request.json().catch(() => ({}));

  if (Array.isArray(body.inventory)) {
    const incomingIds = new Set(body.inventory.map((i: any) => i.id));
    const otherTenantsInventory = db.inventory.filter((i) => !matchesTenant(i, tenantId));
    const preservedCurrent = db.inventory.filter(
      (i) => matchesTenant(i, tenantId) && i.isDeleted === true && !incomingIds.has(i.id)
    );
    const normalizedIncoming = body.inventory.map((i: any) => ({
      ...i,
      tenantId: i.tenantId || tenantId,
    }));
    db.inventory = [...otherTenantsInventory, ...preservedCurrent, ...normalizedIncoming];
  }

  if (Array.isArray(body.products)) {
    const otherTenantsProducts = db.products.filter((p) => !matchesTenant(p, tenantId));
    const normalizedProducts = body.products.map((p: any) => ({
      ...p,
      tenantId: p.tenantId || tenantId,
    }));
    db.products = [...otherTenantsProducts, ...normalizedProducts];
  }

  if (Array.isArray(body.quotes)) {
    const incomingIds = new Set(body.quotes.map((q: any) => q.id));
    const otherTenantsQuotes = db.quotes.filter((q) => !matchesTenant(q, tenantId));
    const serverStudioQuotes = db.quotes.filter(
      (q) =>
        matchesTenant(q, tenantId) &&
        q.source === 'studio_virtual' &&
        !incomingIds.has(q.id)
    );
    const normalizedQuotes = body.quotes.map((q: any) => ({
      ...q,
      tenantId: q.tenantId || tenantId,
    }));
    db.quotes = [...otherTenantsQuotes, ...normalizedQuotes, ...serverStudioQuotes];
  }

  if (Array.isArray(body.clients)) {
    const incomingIds = new Set(body.clients.map((c: any) => c.id));
    const otherTenantsClients = db.clients.filter((c) => !matchesTenant(c, tenantId));
    const serverStudioClients = db.clients.filter(
      (c) => matchesTenant(c, tenantId) && !incomingIds.has(c.id)
    );
    const normalizedClients = body.clients.map((c: any) => ({
      ...c,
      tenantId: c.tenantId || tenantId,
    }));
    db.clients = [...otherTenantsClients, ...normalizedClients, ...serverStudioClients];
  }

  if (body.settings && typeof body.settings === 'object') {
    updateTenantSettings(db, tenantId, body.settings);
  }

  if (body.tenant && typeof body.tenant === 'object') {
    const idx = db.tenants.findIndex((t) => t.id === tenantId);
    if (idx !== -1) {
      db.tenants[idx] = { ...db.tenants[idx], ...body.tenant, id: tenantId };
    }
  }

  saveDb(db);

  const studioQuotes = db.quotes.filter(
    (q) => matchesTenant(q, tenantId) && q.source === 'studio_virtual'
  );
  const studioClients = db.clients.filter(
    (c) => matchesTenant(c, tenantId) && String(c.id || '').startsWith('cli_st_')
  );
  const studioConfig = getTenantStudioConfig(db, tenantId);
  const studioCreations = db.studioCreations.filter((c) => c.tenantId === tenantId);

  return Response.json({
    synced: true,
    studioQuotes,
    studioClients,
    studioCreations,
    studioConfig,
  });
}
