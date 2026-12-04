import {
  getDb,
  hashPassword,
  saveDb,
  signJwt,
  verifyPassword,
} from '../../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const email = String(body.email || '').trim().toLowerCase();
  const password = String(body.password || '');
  const tenantId = String(body.tenantId || 'tenant_atelie_sagrado');

  if (!email || !password) {
    return Response.json(
      { error: 'Validação', message: 'Informe e-mail e senha para entrar.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const client = db.studioClients.find(
    (c) => c.email.toLowerCase() === email && (c.tenantId || 'tenant_atelie_sagrado') === tenantId
  );

  if (!client || !client.password) {
    return Response.json(
      { error: 'Credenciais inválidas', message: 'E-mail ou senha incorretos.' },
      { status: 401 }
    );
  }

  const check = verifyPassword(password, client.password);
  if (!check.valid) {
    return Response.json(
      { error: 'Credenciais inválidas', message: 'E-mail ou senha incorretos.' },
      { status: 401 }
    );
  }

  if (check.needsRehash) {
    client.password = hashPassword(password);
  }
  client.lastLoginAt = new Date().toISOString();
  saveDb(db);

  const token = signJwt(
    {
      id: client.id,
      email: client.email,
      name: client.name,
      tenantId,
      type: 'studio_client',
    },
    60 * 60 * 24 * 7
  );

  const { password: _removed, ...safeClient } = client;
  return Response.json({ token, client: safeClient });
}
