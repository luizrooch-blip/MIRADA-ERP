import { getDb, hashPassword, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { token, newPassword } = await request.json().catch(() => ({}));
  if (!token || !newPassword) {
    return Response.json({ error: 'Bad Request', message: 'Código de recuperação e nova senha são obrigatórios.' }, { status: 400 });
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return Response.json({ error: 'Validation', message: 'A nova senha deve ter no mínimo 6 caracteres.' }, { status: 400 });
  }

  const db = getDb();
  const cleanToken = String(token).trim().toUpperCase();
  const tokenRecord = db.passwordResetTokens.find((t) => t.token === cleanToken && !t.used && t.expiresAt > Date.now());
  if (!tokenRecord) {
    return Response.json({ error: 'InvalidToken', message: 'Código de recuperação inválido ou expirado. Solicite um novo código.' }, { status: 400 });
  }

  const userIdx = db.users.findIndex((u) => u.id === tokenRecord.userId || u.email.toLowerCase() === tokenRecord.email.toLowerCase());
  if (userIdx === -1) {
    return Response.json({ error: 'NotFound', message: 'Usuário não localizado.' }, { status: 404 });
  }

  db.users[userIdx].password = hashPassword(newPassword);
  tokenRecord.used = true;
  saveDb(db);
  writeAuditLog(db, db.users[userIdx].email, 'Senha Redefinida', 'Senha de acesso alterada via código de recuperação.');

  return Response.json({ success: true, message: 'Senha redefinida com sucesso. Faça login com suas novas credenciais.' });
}
