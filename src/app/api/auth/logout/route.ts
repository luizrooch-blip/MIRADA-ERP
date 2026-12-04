import { authenticateRequest, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function POST(request: Request) {
  const { user, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  writeAuditLog(db, user.email, 'Logout efetuado', 'Encerramento formal de sessão.');
  return Response.json({ success: true, message: 'Sessão encerrada com sucesso.' });
}
