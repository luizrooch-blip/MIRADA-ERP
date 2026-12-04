import { getDb, hashPassword, saveDb, signJwt, verifyPassword, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const { email, username, emailOrUsername, password } = body;
  const loginIdentifier = String(emailOrUsername || email || username || '').trim();

  if (!loginIdentifier || !password || typeof password !== 'string') {
    return Response.json(
      { error: 'Bad Request', message: 'Identificador (e-mail ou usuário) e senha são obrigatórios.' },
      { status: 400 }
    );
  }

  const db = getDb();
  const userIdx = db.users.findIndex(
    (u) =>
      u.isDeleted !== true &&
      ((u.email && u.email.toLowerCase() === loginIdentifier.toLowerCase()) ||
        (u.username && u.username.toLowerCase() === loginIdentifier.toLowerCase()))
  );
  const user = userIdx !== -1 ? db.users[userIdx] : null;

  const verification = user ? verifyPassword(password, user.password) : { valid: false, needsRehash: false };

  if (!user || !verification.valid) {
    return Response.json(
      { error: 'Não autorizado', message: 'Credenciais inválidas. Verifique seu e-mail/usuário e senha.' },
      { status: 401 }
    );
  }

  // Transparently upgrade legacy SHA-256 digests to salted scrypt
  if (verification.needsRehash) {
    db.users[userIdx].password = hashPassword(password);
    saveDb(db);
  }

  const userTenant = user.tenantId || 'tenant_atelie_sagrado';
  const payload = {
    id: user.id,
    name: user.name,
    username: user.username || user.name,
    email: user.email,
    role: user.role,
    tenantId: userTenant,
    activeTenantId: userTenant,
  };

  const accessToken = signJwt(payload, 3600);
  const refreshToken = signJwt({ id: user.id, tokenVersion: 1 }, 86400 * 7);

  writeAuditLog(db, user.email, 'Login efetuado', `Acesso ao sistema como ${user.role} na organização ${userTenant}`, userTenant);

  return Response.json({
    user: {
      id: user.id,
      name: user.name,
      username: user.username,
      email: user.email,
      role: user.role,
      tenantId: userTenant,
      activeTenantId: userTenant,
      photo: user.photo,
      preferences: user.preferences,
    },
    accessToken,
    refreshToken,
  });
}
