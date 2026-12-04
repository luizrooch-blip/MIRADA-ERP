import { authenticateRequest, checkRole, hashPassword, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';
import { getPlanById } from '../../../domain/billing/plans';
import { BillingService } from '../../../domain/billing/BillingService';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const safeUsers = db.users
    .filter((u) => matchesTenant(u, tenantId))
    .map(({ password: _p, ...rest }) => rest);

  return Response.json(safeUsers);
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const { username, name, email, password, role, isActive, photoUrl, permissions, phone, isAdmin, atelierIds } = body;
  if (!name || !email) {
    return Response.json({ error: 'Validation', message: 'Nome e e-mail são obrigatórios para novo operador.' }, { status: 400 });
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

  const maxUsers = plan.limits.maxUsers;
  const currentNonAdminUsers = db.users.filter((u) => matchesTenant(u, tenantId) && !u.isAdmin && u.role !== 'ADMIN');
  if (maxUsers !== -1 && maxUsers < 9999 && currentNonAdminUsers.length >= maxUsers) {
    return Response.json(
      {
        error: 'Limite de Operadores Atingido',
        message: `Limite atingido. O seu plano permite até ${maxUsers} operadores adicionais. Faça upgrade para adicionar mais membros.`,
      },
      { status: 429 }
    );
  }

  const isOperatorAdmin = isAdmin !== undefined ? Boolean(isAdmin) : role === 'Administrador';
  const newUser = {
    id: body.id || 'user_' + Date.now(),
    username: username || String(name).toLowerCase().replace(/\s+/g, ''),
    name,
    email,
    phone: phone || '',
    password: password ? hashPassword(password) : hashPassword('123456'),
    role: role || 'Vendedor',
    isAdmin: isOperatorAdmin,
    tenantId,
    atelierIds: atelierIds || [],
    isActive: isActive !== false,
    photoUrl: photoUrl || '',
    permissions: permissions || {
      dashboard: true, inventory: true, purchases: true, products: true, pricing: true,
      clients: true, quotes: true, orders: true, production: true, financial: true, settings: true,
    },
    createdAt: new Date().toISOString(),
  };

  const existingIdx = db.users.findIndex(
    (u) => u.id === newUser.id || (u.email.toLowerCase() === String(newUser.email).toLowerCase() && matchesTenant(u, tenantId))
  );
  if (existingIdx !== -1) {
    db.users[existingIdx] = { ...db.users[existingIdx], ...newUser };
  } else {
    db.users.push(newUser);
  }

  if (Array.isArray(atelierIds) && atelierIds.length > 0) {
    db.ateliers.forEach((a) => {
      if (a.organizationId === tenantId && atelierIds.includes(a.id)) {
        a.operatorIds = Array.from(new Set([...(a.operatorIds || []), newUser.id]));
      }
    });
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Usuário Cadastrado', `Cadastrado operador ${newUser.name} (${newUser.email}) com cargo ${newUser.role} na organização ${tenantId}`);
  const { password: _p, ...safeUser } = newUser;
  return Response.json(safeUser, { status: 201 });
}
