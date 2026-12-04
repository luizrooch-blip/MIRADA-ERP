import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';
import { getPlanById } from '../../../domain/billing/plans';
import { BillingService } from '../../../domain/billing/BillingService';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  return Response.json(db.ateliers.filter((a) => matchesTenant(a, tenantId)));
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const { name, code, address, phone, operatorIds, isActive } = body;
  if (!name) {
    return Response.json({ error: 'Validation', message: 'Nome do ateliê é obrigatório.' }, { status: 400 });
  }

  const orgSub = db.subscriptions.find((s) => s.organizationId === tenantId);
  const plan = getPlanById(orgSub?.planId || 'free_trial');

  if (BillingService.isSubscriptionExpired(orgSub)) {
    return Response.json(
      {
        error: 'Assinatura Expirada',
        message: 'Assinatura expirada. Seus dados continuam preservados. Algumas operações estão temporariamente limitadas. Renove sua assinatura para continuar operando.',
      },
      { status: 403 }
    );
  }

  const maxAteliers = plan.limits.maxAteliers;
  const currentAteliers = db.ateliers.filter((a) => matchesTenant(a, tenantId));
  if (maxAteliers !== -1 && maxAteliers < 9999 && currentAteliers.length >= maxAteliers) {
    return Response.json(
      {
        error: 'Limite de Ateliês Atingido',
        message: `Limite atingido. O seu plano permite até ${maxAteliers} ateliês operacionais. Faça upgrade para expandir para mais unidades.`,
      },
      { status: 429 }
    );
  }

  const newAtelier = {
    id: body.id || 'atl_' + Date.now(),
    organizationId: tenantId,
    name,
    code: code || 'ATL-0' + (currentAteliers.length + 1),
    address: address || '',
    phone: phone || '',
    operatorIds: operatorIds || [user.id],
    isActive: isActive !== false,
    createdAt: new Date().toISOString(),
  };

  db.ateliers.push(newAtelier);
  saveDb(db);
  writeAuditLog(db, user.email, 'Ateliê Criado', `Criado ateliê ${name} na organização ${tenantId}`);
  return Response.json(newAtelier, { status: 201 });
}
