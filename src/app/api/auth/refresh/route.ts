import { getDb, signJwt, verifyJwt } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { refreshToken } = await request.json().catch(() => ({}));
  if (!refreshToken) {
    return Response.json({ error: 'Bad Request', message: 'Refresh token não fornecido.' }, { status: 400 });
  }

  const payload = verifyJwt(refreshToken);
  if (!payload) {
    return Response.json({ error: 'Sessão Expirada', message: 'Refresh token inválido ou expirado.' }, { status: 403 });
  }

  const db = getDb();
  const user = db.users.find((u) => u.id === payload.id);
  if (!user) {
    return Response.json({ error: 'Não encontrado', message: 'Usuário não encontrado.' }, { status: 404 });
  }

  const userTenant = user.tenantId || 'tenant_atelie_sagrado';
  const newPayload = {
    id: user.id,
    name: user.name,
    username: user.username || user.name,
    email: user.email,
    role: user.role,
    tenantId: userTenant,
    activeTenantId: userTenant,
  };

  return Response.json({
    accessToken: signJwt(newPayload, 3600),
    refreshToken: signJwt({ id: user.id, tokenVersion: 1 }, 86400 * 7),
  });
}
