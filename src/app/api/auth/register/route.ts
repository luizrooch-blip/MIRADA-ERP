import { getDb, hashPassword, saveDb, signJwt, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { name, email, password, companyName, planId } = body;

  if (!name || !email || !password) {
    return Response.json(
      { error: 'Validation', message: 'Nome, e-mail e senha são obrigatórios.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const cleanEmail = String(email).trim().toLowerCase();
  const existingUser = db.users.find((u) => u.email && u.email.toLowerCase() === cleanEmail);
  if (existingUser) {
    return Response.json(
      { error: 'Conflict', message: 'Já existe um usuário cadastrado com este e-mail.' },
      { status: 409 }
    );
  }

  const tenantSlug = String(companyName || name).toLowerCase().replace(/[^a-z0-9]/g, '-').slice(0, 30) || 'atelie';
  const newTenantId = 'tenant_' + tenantSlug + '_' + Date.now().toString(36);
  const newTenant = {
    id: newTenantId,
    name: companyName || `${name} Ateliê`,
    slug: tenantSlug,
    document: '',
    razaoSocial: companyName || `${name} Ateliê`,
    nomeFantasia: companyName || `${name} Ateliê`,
    email: cleanEmail,
    phone: '',
    address: '',
    primaryColor: '#D4AF37',
    planId: planId || 'free_trial',
    status: 'active',
    ownerId: '',
    createdAt: new Date().toISOString(),
  };

  const newUser = {
    id: 'u_' + Date.now(),
    username: cleanEmail.split('@')[0].replace(/[^a-zA-Z0-9]/g, '_'),
    name,
    email: cleanEmail,
    password: hashPassword(password),
    role: 'ADMIN',
    tenantId: newTenantId,
    photo: '',
    preferences: { theme: 'light', language: 'pt-BR' },
    createdAt: new Date().toISOString(),
  };

  newTenant.ownerId = newUser.id;
  db.tenants.push(newTenant);
  db.users.push(newUser);
  saveDb(db);
  writeAuditLog(db, cleanEmail, 'Conta Criada', `Novo ateliê registrado: ${newTenant.name} (${newTenantId}) com usuário admin ${name}`);

  const payload = {
    id: newUser.id,
    name: newUser.name,
    username: newUser.username,
    email: newUser.email,
    role: newUser.role,
    tenantId: newTenantId,
    activeTenantId: newTenantId,
  };

  return Response.json(
    {
      user: {
        ...payload,
        photo: '',
        preferences: newUser.preferences,
      },
      tenant: newTenant,
      accessToken: signJwt(payload, 3600),
      refreshToken: signJwt({ id: newUser.id, tokenVersion: 1 }, 86400 * 7),
    },
    { status: 201 }
  );
}
