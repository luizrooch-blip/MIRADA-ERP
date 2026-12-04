import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { user, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const userTenant = user.activeTenantId || user.tenantId || 'tenant_atelie_sagrado';
  const allowedIds = [userTenant, ...(user.tenants || []).map((t: any) => t.tenantId)].filter(Boolean);
  const allowed = db.tenants.filter((t) => allowedIds.includes(t.id));
  return Response.json(allowed);
}

export async function POST(request: Request) {
  const { user, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const { name, slug, document, razaoSocial, nomeFantasia, email, phone, address, primaryColor, planId } = body;
  if (!name || !slug) {
    return Response.json({ error: 'Nome e slug são obrigatórios' }, { status: 400 });
  }

  const cleanSlug = String(slug).toLowerCase().replace(/[^a-z0-9-]/g, '');
  if (db.tenants.some((t) => t.slug === cleanSlug)) {
    return Response.json({ error: 'Identificador / Slug já está em uso.' }, { status: 400 });
  }

  const newTenant = {
    id: body.id || 'tenant_' + Date.now(),
    name,
    slug: cleanSlug,
    document: document || '',
    razaoSocial: razaoSocial || '',
    nomeFantasia: nomeFantasia || name,
    email: email || '',
    phone: phone || '',
    address: address || '',
    primaryColor: primaryColor || '#D4AF37',
    planId: planId || 'professional',
    status: 'active',
    ownerId: user.id || 'u1',
    createdAt: new Date().toISOString(),
    settings: {
      companyName: name,
      razaoSocial: razaoSocial || '',
      nomeFantasia: nomeFantasia || name,
      cnpj: document || '',
      address: address || '',
      email: email || '',
      phone: phone || '',
      primaryColor: primaryColor || '#D4AF37',
    },
  };

  db.tenants.push(newTenant);
  saveDb(db);
  writeAuditLog(db, user.email || 'admin', 'Organização Criada', `Criada unidade ${newTenant.name} (${newTenant.slug})`);
  return Response.json(newTenant, { status: 201 });
}
