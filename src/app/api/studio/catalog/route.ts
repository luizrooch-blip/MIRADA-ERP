import {
  computeTenantInventoryAvailability,
  getDb,
  getTenantSettings,
  getTenantStudioConfig,
  matchesTenant,
} from '../../../../lib/server/erp-backend';
import { buildStudioCatalogMaterial } from '../../../../lib/studio/catalogHelpers';
import type { StudioAtelierPublicInfo, StudioCatalogMaterial } from '../../../../types/studio';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const requestedTenant = searchParams.get('tenantId') || searchParams.get('atelier') || 'tenant_atelie_sagrado';

  const db = getDb();
  const matchedTenant =
    db.tenants.find((t) => t.id === requestedTenant || t.slug === requestedTenant) ||
    db.tenants[0];
  const tenantId = matchedTenant?.id || 'tenant_atelie_sagrado';

  const studioConfig = getTenantStudioConfig(db, tenantId);
  const settings = getTenantSettings(db, tenantId);
  const availableMap = computeTenantInventoryAvailability(db, tenantId);

  const activeInventory = db.inventory.filter(
    (item) => matchesTenant(item, tenantId) && item.status !== 'inactive'
  );

  const materials: StudioCatalogMaterial[] = [];
  activeInventory.forEach((item) => {
    const cfg = studioConfig.materials[item.id];
    if (cfg && cfg.enabled === false) return;
    const available = availableMap.get(item.id) ?? 0;
    materials.push(buildStudioCatalogMaterial(item, cfg, available, studioConfig.rules, settings));
  });

  materials.sort((a, b) => {
    const orderA = studioConfig.materials[a.id]?.sortOrder ?? 9999;
    const orderB = studioConfig.materials[b.id]?.sortOrder ?? 9999;
    if (orderA !== orderB) return orderA - orderB;
    return a.displayName.localeCompare(b.displayName, 'pt-BR');
  });

  const enabledTemplates = studioConfig.templates.filter((t) => t.enabled !== false);

  const atelier: StudioAtelierPublicInfo = {
    tenantId,
    companyName: matchedTenant?.nomeFantasia || matchedTenant?.name || settings.companyName || 'Ateliê Sagrado',
    logo: settings.logo || '📿',
    slogan: settings.slogan || 'Arte Sacra & Terços Artesanais Sob Medida',
    primaryColor: settings.primaryColor || matchedTenant?.primaryColor || '#D4A039',
    phone: settings.phone || matchedTenant?.phone || '',
    whatsapp: settings.whatsapp || settings.phone || matchedTenant?.phone || '',
    email: settings.email || matchedTenant?.email || '',
    address: settings.address || matchedTenant?.address || '',
  };

  return Response.json({
    atelier,
    rules: studioConfig.rules,
    templates: enabledTemplates,
    materials,
  });
}
