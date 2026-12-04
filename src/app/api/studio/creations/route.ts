import {
  authenticateStudioClient,
  computeTenantInventoryAvailability,
  getDb,
  getTenantSettings,
  getTenantStudioConfig,
  matchesTenant,
  saveDb,
} from '../../../../lib/server/erp-backend';
import { calculateCreationBom, DEFAULT_ROSARY_TEMPLATES } from '../../../../lib/studio/catalogHelpers';
import type { StudioCreation } from '../../../../types/studio';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const shareSlug = searchParams.get('share');
  const db = getDb();

  if (shareSlug) {
    const found = db.studioCreations.find((c) => c.shareSlug === shareSlug || c.id === shareSlug);
    if (!found) {
      return Response.json({ error: 'Não encontrada', message: 'Vitrine não encontrada.' }, { status: 404 });
    }
    return Response.json({ creation: found });
  }

  const { client, tenantId, errorResponse } = authenticateStudioClient(request);
  if (errorResponse || !client) return errorResponse!;

  const list = db.studioCreations
    .filter(
      (c) =>
        c.tenantId === tenantId &&
        (c.clientId === client.id ||
          (client.email && c.clientEmail?.toLowerCase() === client.email.toLowerCase()))
    )
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return Response.json({ creations: list });
}

export async function POST(request: Request) {
  const db = getDb();
  const body = await request.json().catch(() => ({}));
  const tenantId = String(body.tenantId || 'tenant_atelie_sagrado');
  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);

  let clientId: string | undefined;
  let erpClientId: string | undefined;
  let clientName: string | undefined = body.clientName ? String(body.clientName).trim() : undefined;
  let clientEmail: string | undefined = body.clientEmail ? String(body.clientEmail).trim().toLowerCase() : undefined;

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const authRes = authenticateStudioClient(request, tenantId);
    if (!authRes.errorResponse && authRes.client) {
      clientId = authRes.client.id;
      erpClientId = authRes.client.erpClientId;
      clientName = authRes.client.name;
      clientEmail = authRes.client.email;
    }
  }

  if (studioConfig.rules.requireLoginToSave && !clientId) {
    return Response.json(
      { error: 'Autenticação necessária', message: 'Faça login no Studio Virtual para salvar sua criação.' },
      { status: 401 }
    );
  }

  const name = String(body.name || 'Meu Terço Personalizado').trim();
  const templateId = String(body.templateId || DEFAULT_ROSARY_TEMPLATES[0].id);
  const slots = body.slots || {};
  const personalization = body.personalization || {};

  if (
    personalization.engravingText &&
    !studioConfig.rules.allowCustomEngraving
  ) {
    return Response.json(
      { error: 'Regra do Ateliê', message: 'Gravação personalizada não está habilitada neste ateliê.' },
      { status: 400 }
    );
  }

  const template =
    studioConfig.templates.find((t) => t.id === templateId && t.enabled !== false) ||
    studioConfig.templates.find((t) => t.enabled !== false) ||
    DEFAULT_ROSARY_TEMPLATES[0];

  const availableMap = computeTenantInventoryAvailability(db, tenantId);
  const inventoryMap = new Map<string, any>();
  db.inventory.filter((i) => matchesTenant(i, tenantId)).forEach((i) => inventoryMap.set(i.id, i));

  const bomCalc = calculateCreationBom(
    template,
    slots,
    inventoryMap,
    availableMap,
    studioConfig.materials,
    studioConfig.rules,
    settings
  );

  const now = new Date().toISOString();
  const id = 'stc_cr_' + Date.now() + Math.random().toString(36).slice(2, 6);
  const shareSlug = 'terco-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6);

  const creation: StudioCreation = {
    id,
    tenantId,
    shareSlug,
    clientId,
    erpClientId,
    clientName,
    clientEmail,
    name,
    templateId: template.id,
    templateName: template.name,
    slots,
    personalization,
    previewImageUrl: typeof body.previewImageUrl === 'string' ? body.previewImageUrl : undefined,
    bomSummary: bomCalc.bom,
    estimatedPrice: bomCalc.estimatedPrice,
    estimatedWeightG: bomCalc.estimatedWeightG,
    compositionDescription: bomCalc.compositionDescription,
    status: 'saved',
    createdAt: now,
    updatedAt: now,
  };

  db.studioCreations.unshift(creation);
  saveDb(db);

  return Response.json(
    {
      creation,
      allStockSufficient: bomCalc.allStockSufficient,
      missingMaterials: bomCalc.missingMaterials,
    },
    { status: 201 }
  );
}
