import {
  authenticateStudioClient,
  computeTenantInventoryAvailability,
  getDb,
  getTenantSettings,
  getTenantStudioConfig,
  matchesTenant,
  saveDb,
} from '../../../../../lib/server/erp-backend';
import { calculateCreationBom, DEFAULT_ROSARY_TEMPLATES } from '../../../../../lib/studio/catalogHelpers';

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const db = getDb();
  const creation = db.studioCreations.find((c) => c.id === id || c.shareSlug === id);
  if (!creation) {
    return Response.json({ error: 'Não encontrada', message: 'Criação não encontrada.' }, { status: 404 });
  }

  const tenantId = creation.tenantId || 'tenant_atelie_sagrado';
  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);
  const availableMap = computeTenantInventoryAvailability(db, tenantId);
  const inventoryMap = new Map<string, any>();
  db.inventory.filter((i) => matchesTenant(i, tenantId)).forEach((i) => inventoryMap.set(i.id, i));

  const template =
    studioConfig.templates.find((t) => t.id === creation.templateId) ||
    DEFAULT_ROSARY_TEMPLATES[0];

  const recalculated = calculateCreationBom(
    template,
    creation.slots,
    inventoryMap,
    availableMap,
    studioConfig.materials,
    studioConfig.rules,
    settings
  );

  return Response.json({
    creation: {
      ...creation,
      bomSummary: recalculated.bom,
      estimatedPrice: recalculated.estimatedPrice,
      estimatedWeightG: recalculated.estimatedWeightG,
      compositionDescription: recalculated.compositionDescription,
    },
    allStockSufficient: recalculated.allStockSufficient,
    missingMaterials: recalculated.missingMaterials,
    showPrices: studioConfig.rules.showPrices,
  });
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { client, tenantId, db, errorResponse } = authenticateStudioClient(request);
  if (errorResponse || !client) return errorResponse!;

  const idx = db.studioCreations.findIndex((c) => c.id === id && c.tenantId === tenantId);
  if (idx === -1) {
    return Response.json({ error: 'Não encontrada', message: 'Criação não encontrada.' }, { status: 404 });
  }

  const existing = db.studioCreations[idx];
  if (existing.clientId && existing.clientId !== client.id) {
    return Response.json({ error: 'Acesso negado', message: 'Sem permissão para alterar esta criação.' }, { status: 403 });
  }

  const body = await request.json().catch(() => ({}));
  const nextSlots = body.slots || existing.slots;
  const nextTemplateId = body.templateId || existing.templateId;
  const nextPersonalization = body.personalization || existing.personalization;
  const nextName = String(body.name || existing.name).trim() || existing.name;

  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);
  const availableMap = computeTenantInventoryAvailability(db, tenantId);
  const inventoryMap = new Map<string, any>();
  db.inventory.filter((i) => matchesTenant(i, tenantId)).forEach((i) => inventoryMap.set(i.id, i));

  const template =
    studioConfig.templates.find((t) => t.id === nextTemplateId) ||
    DEFAULT_ROSARY_TEMPLATES[0];

  const bomCalc = calculateCreationBom(
    template,
    nextSlots,
    inventoryMap,
    availableMap,
    studioConfig.materials,
    studioConfig.rules,
    settings
  );

  db.studioCreations[idx] = {
    ...existing,
    name: nextName,
    templateId: template.id,
    templateName: template.name,
    slots: nextSlots,
    personalization: nextPersonalization,
    previewImageUrl: typeof body.previewImageUrl === 'string' ? body.previewImageUrl : existing.previewImageUrl,
    bomSummary: bomCalc.bom,
    estimatedPrice: bomCalc.estimatedPrice,
    estimatedWeightG: bomCalc.estimatedWeightG,
    compositionDescription: bomCalc.compositionDescription,
    updatedAt: new Date().toISOString(),
  };

  saveDb(db);
  return Response.json({ creation: db.studioCreations[idx] });
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const { client, tenantId, db, errorResponse } = authenticateStudioClient(request);
  if (errorResponse || !client) return errorResponse!;

  const idx = db.studioCreations.findIndex((c) => c.id === id && c.tenantId === tenantId);
  if (idx === -1) {
    return Response.json({ error: 'Não encontrada', message: 'Criação não encontrada.' }, { status: 404 });
  }

  const existing = db.studioCreations[idx];
  if (existing.clientId && existing.clientId !== client.id) {
    return Response.json({ error: 'Acesso negado', message: 'Sem permissão para excluir esta criação.' }, { status: 403 });
  }

  db.studioCreations.splice(idx, 1);
  saveDb(db);
  return Response.json({ success: true });
}
