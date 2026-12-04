import {
  authenticateRequest,
  checkRole,
  computeTenantInventoryAvailability,
  getTenantSettings,
  getTenantStudioConfig,
  matchesTenant,
  saveDb,
  updateTenantStudioConfig,
  writeAuditLog,
} from '../../../../lib/server/erp-backend';
import { buildStudioCatalogMaterial } from '../../../../lib/studio/catalogHelpers';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN', 'VENDEDOR', 'ESTOQUISTA', 'PRODUÇÃO']);
  if (roleError) return roleError;

  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);
  const availableMap = computeTenantInventoryAvailability(db, tenantId);

  const inventory = db.inventory
    .filter((i) => matchesTenant(i, tenantId))
    .map((item) => {
      const available = availableMap.get(item.id) ?? 0;
      const cfg = studioConfig.materials[item.id];
      const preview = buildStudioCatalogMaterial(item, cfg, available, studioConfig.rules, settings);
      return {
        ...item,
        available,
        studioConfig: cfg || {
          inventoryId: item.id,
          enabled: item.status !== 'inactive',
          role: preview.role,
          displayName: preview.displayName,
          colorName: preview.colorName,
          hexColor: preview.hexColor,
          finish: preview.finish,
          beadSizeMm: preview.beadSizeMm,
          shape: preview.shape,
          updatedAt: item.createdAt || new Date().toISOString(),
        },
      };
    });

  const creations = db.studioCreations
    .filter((c) => c.tenantId === tenantId)
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  const quotes = db.quotes
    .filter((q) => matchesTenant(q, tenantId) && q.source === 'studio_virtual')
    .sort((a, b) => new Date(b.createdAt || b.date).getTime() - new Date(a.createdAt || a.date).getTime());

  return Response.json({
    config: studioConfig,
    inventory,
    creations,
    quotes,
  });
}

export async function PATCH(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));

  if (body.materialUpdate && body.materialUpdate.inventoryId) {
    const current = getTenantStudioConfig(db, tenantId);
    const invId = String(body.materialUpdate.inventoryId);
    const existingMat = current.materials[invId] || { inventoryId: invId };
    const updatedMaterials = {
      ...current.materials,
      [invId]: {
        ...existingMat,
        ...body.materialUpdate,
        inventoryId: invId,
        updatedAt: new Date().toISOString(),
      },
    };
    const updated = updateTenantStudioConfig(db, tenantId, { materials: updatedMaterials });
    saveDb(db);
    writeAuditLog(db, user.email, 'Material Studio configurado', `Material ${invId} atualizado no Studio Virtual.`, tenantId);
    return Response.json({ config: updated });
  }

  const patch: any = {};
  if (body.materials) patch.materials = body.materials;
  if (Array.isArray(body.templates)) patch.templates = body.templates;
  if (body.rules) patch.rules = body.rules;

  const updated = updateTenantStudioConfig(db, tenantId, patch);
  saveDb(db);
  writeAuditLog(db, user.email, 'Configuração Studio Virtual', 'Parâmetros do Studio Virtual atualizados.', tenantId);

  return Response.json({ config: updated });
}
