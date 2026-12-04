import {
  authenticateStudioClient,
  computeTenantInventoryAvailability,
  getDb,
  getTenantSettings,
  getTenantStudioConfig,
  matchesTenant,
  saveDb,
  writeAuditLog,
} from '../../../../lib/server/erp-backend';
import {
  buildCompositionNote,
  calculateCreationBom,
  DEFAULT_ROSARY_TEMPLATES,
} from '../../../../lib/studio/catalogHelpers';
import type { StudioCreation } from '../../../../types/studio';
import { addDaysLocal, getTodayLocalIso } from '../../../../utils/date';

export async function POST(request: Request) {
  const db = getDb();
  const body = await request.json().catch(() => ({}));
  const tenantId = String(body.tenantId || 'tenant_atelie_sagrado');
  const quantity = Math.max(1, Math.min(100, parseInt(String(body.quantity || '1'), 10) || 1));

  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);

  let clientId: string | undefined;
  let erpClientId: string | undefined;
  let clientName = String(body.clientName || '').trim();
  let clientEmail = String(body.clientEmail || '').trim().toLowerCase();
  let clientPhone = String(body.clientPhone || '').trim();

  const authHeader = request.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const authRes = authenticateStudioClient(request, tenantId);
    if (!authRes.errorResponse && authRes.client) {
      clientId = authRes.client.id;
      erpClientId = authRes.client.erpClientId;
      clientName = authRes.client.name || clientName;
      clientEmail = authRes.client.email || clientEmail;
      clientPhone = authRes.client.phone || clientPhone;
    }
  }

  if (!clientName || (!clientEmail && !clientPhone)) {
    return Response.json(
      {
        error: 'Dados do Cliente',
        message: 'Informe seu nome e pelo menos um contato (e-mail ou WhatsApp) para solicitar o orçamento.',
      },
      { status: 400 }
    );
  }

  let creation: StudioCreation | undefined;
  if (body.creationId) {
    creation = db.studioCreations.find((c) => c.id === body.creationId && c.tenantId === tenantId);
  }

  const templateId = String(body.templateId || creation?.templateId || DEFAULT_ROSARY_TEMPLATES[0].id);
  const slots = body.slots || creation?.slots || {};
  const personalization = body.personalization || creation?.personalization || {};
  const creationName = String(body.name || creation?.name || 'Terço Personalizado').trim();

  const template =
    studioConfig.templates.find((t) => t.id === templateId) ||
    DEFAULT_ROSARY_TEMPLATES[0];

  const availableMap = computeTenantInventoryAvailability(db, tenantId);
  const inventoryMap = new Map<string, any>();
  db.inventory.filter((i) => matchesTenant(i, tenantId)).forEach((i) => inventoryMap.set(i.id, i));

  if (inventoryMap.size === 0) {
    return Response.json(
      {
        error: 'Catálogo Indisponível',
        message: 'O ateliê ainda não possui insumos cadastrados para montar este orçamento.',
      },
      { status: 409 }
    );
  }

  const bomCalc = calculateCreationBom(
    template,
    slots,
    inventoryMap,
    availableMap,
    studioConfig.materials,
    { ...studioConfig.rules, showPrices: true },
    settings
  );

  if (bomCalc.bom.length === 0) {
    return Response.json(
      {
        error: 'Composição Vazia',
        message: 'Selecione os componentes do terço antes de solicitar um orçamento.',
      },
      { status: 400 }
    );
  }

  const multiMissing: Array<{ name: string; required: number; available: number; unit: string }> = [];
  bomCalc.bom.forEach((b) => {
    const reqTotal = Number((b.quantity * quantity).toFixed(2));
    const avail = availableMap.get(b.materialId) ?? 0;
    if (avail < reqTotal) {
      multiMissing.push({
        name: b.name,
        required: reqTotal,
        available: avail,
        unit: b.unit,
      });
    }
  });

  if (multiMissing.length > 0) {
    return Response.json(
      {
        error: 'Estoque Insuficiente',
        message:
          'Um ou mais materiais da sua composição não possuem saldo disponível suficiente para a quantidade solicitada.',
        missingMaterials: multiMissing,
      },
      { status: 409 }
    );
  }

  let targetErpClient =
    (erpClientId && db.clients.find((c) => c.id === erpClientId && matchesTenant(c, tenantId))) ||
    db.clients.find(
      (c) =>
        matchesTenant(c, tenantId) &&
        ((clientEmail && String(c.email || '').toLowerCase() === clientEmail) ||
          (clientPhone && c.phone === clientPhone))
    );

  if (!targetErpClient) {
    targetErpClient = {
      id: 'cli_st_' + Date.now() + Math.random().toString(36).slice(2, 5),
      tenantId,
      name: clientName,
      email: clientEmail,
      phone: clientPhone,
      document: '',
      address: '',
      notes: 'Solicitante via Studio Virtual',
      createdAt: new Date().toISOString(),
    };
    db.clients.push(targetErpClient);
  }

  const now = new Date().toISOString();
  if (!creation) {
    creation = {
      id: 'stc_cr_' + Date.now() + Math.random().toString(36).slice(2, 6),
      tenantId,
      shareSlug: 'terco-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 6),
      clientId,
      erpClientId: targetErpClient.id,
      clientName,
      clientEmail,
      name: creationName,
      templateId: template.id,
      templateName: template.name,
      slots,
      personalization,
      previewImageUrl: typeof body.previewImageUrl === 'string' ? body.previewImageUrl : undefined,
      bomSummary: bomCalc.bom,
      estimatedPrice: studioConfig.rules.showPrices ? bomCalc.estimatedPrice : undefined,
      estimatedWeightG: bomCalc.estimatedWeightG,
      compositionDescription: bomCalc.compositionDescription,
      status: 'quote_requested',
      createdAt: now,
      updatedAt: now,
    };
    db.studioCreations.unshift(creation);
  }

  const unitRetailPrice = bomCalc.estimatedPrice || 0;
  const subtotal = Number((unitRetailPrice * quantity).toFixed(2));
  const quoteId = 'q_st_' + Date.now();
  const compositionNotes = buildCompositionNote(creationName, template.name, bomCalc.bom, personalization);

  const newQuote = {
    id: quoteId,
    tenantId,
    source: 'studio_virtual',
    studioCreationId: creation.id,
    studioShareSlug: creation.shareSlug,
    clientId: targetErpClient.id,
    clientName: targetErpClient.name,
    date: getTodayLocalIso(),
    validUntil: addDaysLocal(getTodayLocalIso(), 15),
    items: [
      {
        productId: 'studio_' + creation.id,
        productName: `${creationName} (Studio Virtual)`,
        quantity,
        unitPrice: unitRetailPrice,
        discount: 0,
        total: subtotal,
        notes: compositionNotes,
        customComposition: bomCalc.bom.map((b) => ({
          materialId: b.materialId,
          quantity: b.quantity,
        })),
      },
    ],
    subtotal,
    discount: 0,
    shipping: 0,
    total: subtotal,
    status: 'analysis',
    notes: compositionNotes,
    createdAt: now,
  };

  db.quotes.push(newQuote);
  creation.status = 'quote_requested';
  creation.quoteId = quoteId;
  creation.erpClientId = targetErpClient.id;
  creation.updatedAt = now;

  db.notifications.unshift({
    id: 'notif_st_' + Date.now(),
    tenantId,
    title: 'Novo Orçamento do Studio Virtual',
    message: `${targetErpClient.name} solicitou orçamento para "${creationName}" (${quantity} un.).`,
    type: 'info',
    date: now,
    read: false,
  });

  saveDb(db);
  writeAuditLog(
    db,
    clientEmail || clientName,
    'Orçamento Studio Virtual',
    `Solicitação ${quoteId} criada para "${creationName}" (${quantity} un.) por ${clientName}`,
    tenantId
  );

  return Response.json(
    {
      quote: {
        id: newQuote.id,
        status: newQuote.status,
        total: studioConfig.rules.showPrices ? newQuote.total : undefined,
        date: newQuote.date,
        validUntil: newQuote.validUntil,
      },
      creation,
    },
    { status: 201 }
  );
}
