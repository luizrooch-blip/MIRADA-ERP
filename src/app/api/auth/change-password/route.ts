import { authenticateRequest, hashPassword, saveDb, verifyPassword, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { currentPassword, newPassword } = await request.json().catch(() => ({}));
  if (!currentPassword || !newPassword || typeof currentPassword !== 'string') {
    return Response.json({ error: 'Bad Request', message: 'Senha atual e nova senha são obrigatórias.' }, { status: 400 });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return Response.json({ error: 'Validation', message: 'A nova senha deve ter no mínimo 6 caracteres.' }, { status: 400 });
  }

  const userIdx = db.users.findIndex((u) => u.id === user.id);
  if (userIdx === -1) {
    return Response.json({ error: 'NotFound', message: 'Usuário não localizado.' }, { status: 404 });
  }

  const verification = verifyPassword(currentPassword, db.users[userIdx].password);
  if (!verification.valid) {
    return Response.json({ error: 'InvalidPassword', message: 'A senha atual informada está incorreta.' }, { status: 400 });
  }

  db.users[userIdx].password = hashPassword(newPassword);
  saveDb(db);
  writeAuditLog(db, user.email, 'Senha Alterada', 'Senha alterada pelo próprio usuário.', tenantId);

  return Response.json({ success: true, message: 'Senha alterada com sucesso.' });
}
