import { authenticateRequest, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { user: reqUser, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const user = db.users.find((u) => u.id === reqUser.id);
  if (!user) return Response.json({ error: 'Não encontrado', message: 'Perfil não encontrado.' }, { status: 404 });

  return Response.json({
    id: user.id,
    name: user.name,
    username: user.username,
    email: user.email,
    role: user.role,
    tenantId: user.tenantId,
    photo: user.photo,
    preferences: user.preferences,
  });
}

export async function PUT(request: Request) {
  const { user: reqUser, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { name, photo, photoUrl, preferences } = await request.json().catch(() => ({}));
  const userIdx = db.users.findIndex((u) => u.id === reqUser.id);
  if (userIdx === -1) return Response.json({ error: 'Não encontrado', message: 'Perfil não encontrado.' }, { status: 404 });

  if (name) db.users[userIdx].name = name;
  if (photo !== undefined) db.users[userIdx].photo = photo;
  if (photoUrl !== undefined) db.users[userIdx].photoUrl = photoUrl;
  if (preferences) db.users[userIdx].preferences = { ...db.users[userIdx].preferences, ...preferences };

  saveDb(db);
  writeAuditLog(db, reqUser.email, 'Perfil atualizado', 'Atualização dos dados cadastrais e preferências', reqUser.activeTenantId || reqUser.tenantId || 'tenant_atelie_sagrado');

  const { password: _p, ...safeUser } = db.users[userIdx];
  return Response.json({ success: true, user: safeUser });
}
