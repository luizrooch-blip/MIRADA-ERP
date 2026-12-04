import {
  getDb,
  hashPassword,
  matchesTenant,
  saveDb,
  signJwt,
  writeAuditLog,
} from '../../../../../lib/server/erp-backend';
import type { StudioClientAccount } from '../../../../../types/studio';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const name = String(body.name || '').trim();
  const email = String(body.email || '').trim().toLowerCase();
  const phone = String(body.phone || '').trim();
  const password = String(body.password || '');
  const tenantId = String(body.tenantId || 'tenant_atelie_sagrado');

  if (!name || !email || password.length < 6) {
    return Response.json(
      {
        error: 'Validação',
        message: 'Nome, e-mail válido e senha com no mínimo 6 caracteres são obrigatórios.',
      },
      { status: 400 }
    );
  }

  const db = getDb();
  const existing = db.studioClients.find(
    (c) => c.email.toLowerCase() === email && (c.tenantId || 'tenant_atelie_sagrado') === tenantId
  );
  if (existing) {
    return Response.json(
      {
        error: 'Conta existente',
        message: 'Já existe uma conta cadastrada com este e-mail. Faça login para continuar.',
      },
      { status: 409 }
    );
  }

  let erpClient = db.clients.find(
    (c) => matchesTenant(c, tenantId) && String(c.email || '').toLowerCase() === email
  );

  if (!erpClient) {
    erpClient = {
      id: 'cli_st_' + Date.now() + Math.random().toString(36).slice(2, 5),
      tenantId,
      name,
      email,
      phone,
      document: '',
      address: '',
      notes: 'Cliente cadastrado via Studio Virtual',
      createdAt: new Date().toISOString(),
    };
    db.clients.push(erpClient);
  }

  const now = new Date().toISOString();
  const newClient: StudioClientAccount = {
    id: 'stc_' + Date.now() + Math.random().toString(36).slice(2, 6),
    tenantId,
    erpClientId: erpClient.id,
    name,
    email,
    phone,
    password: hashPassword(password),
    createdAt: now,
    lastLoginAt: now,
  };

  db.studioClients.push(newClient);
  saveDb(db);
  writeAuditLog(db, email, 'Cliente Studio cadastrado', `Novo cliente externo registrado no Studio Virtual: ${name}`, tenantId);

  const token = signJwt(
    {
      id: newClient.id,
      email: newClient.email,
      name: newClient.name,
      tenantId,
      type: 'studio_client',
    },
    60 * 60 * 24 * 7
  );

  const { password: _removed, ...safeClient } = newClient;
  return Response.json({ token, client: safeClient }, { status: 201 });
}
