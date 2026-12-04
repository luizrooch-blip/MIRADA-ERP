import { authenticateRequest, checkRole, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';
import { BillingService } from '../../../../domain/billing/BillingService';

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const subIdx = db.subscriptions.findIndex((s) => s.organizationId === tenantId);
  if (subIdx === -1) {
    return Response.json({ error: 'Não encontrado', message: 'Assinatura não encontrada para esta organização.' }, { status: 404 });
  }

  db.subscriptions[subIdx] = BillingService.scheduleCancel(db.subscriptions[subIdx]);
  saveDb(db);
  writeAuditLog(db, user.email, 'Cancelamento Agendado', `Cancelamento agendado para o fim do período na organização ${tenantId}`);
  return Response.json({
    success: true,
    subscription: db.subscriptions[subIdx],
    message: 'Cancelamento agendado para o final do período atual. O acesso continuará ativo até o vencimento.',
  });
}
