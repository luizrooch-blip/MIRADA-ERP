import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';
import { getPlanById } from '../../../domain/billing/plans';
import { BillingService } from '../../../domain/billing/BillingService';
import { getCurrentMonthLocalIso, getTodayLocalIso } from '../../../utils/date';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(db.orders.filter((o) => matchesTenant(o, tenantId)));
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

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

  const maxOrders = plan.limits.maxOrdersPerMonth;
  if (maxOrders !== -1 && maxOrders < 9999) {
    const currentMonth = getCurrentMonthLocalIso();
    const countThisMonth = db.orders.filter(
      (o) => matchesTenant(o, tenantId) && !o.isCancelled && (o.date || o.createdAt || '').startsWith(currentMonth)
    ).length;
    if (countThisMonth >= maxOrders) {
      return Response.json(
        {
          error: 'Limite Mensal Atingido',
          message: `Limite mensal de pedidos atingido (${countThisMonth}/${maxOrders}). Para continuar operando sem interrupções, consulte os planos disponíveis.`,
        },
        { status: 429 }
      );
    }
  }

  const body = await request.json().catch(() => ({}));
  const { clientId, clientName, items = [], totalValue, date, dueDate, paymentMethod } = body;
  const missingMaterials: any[] = [];

  items.forEach((item: any) => {
    const prod = db.products.find((p) => p.id === item.productId && matchesTenant(p, tenantId));
    if (prod?.composition) {
      prod.composition.forEach((comp: any) => {
        const mat = db.inventory.find((i) => i.id === comp.materialId && matchesTenant(i, tenantId));
        if (mat) {
          const reqQty = comp.quantity * item.quantity;
          if (mat.quantity < reqQty) {
            missingMaterials.push({ name: mat.name, required: reqQty, available: mat.quantity, unit: mat.unit });
          }
        }
      });
    }
  });

  if (missingMaterials.length > 0) {
    return Response.json(
      { error: 'MaterialShortage', message: 'Insumos insuficientes em estoque para produzir este pedido.', missingMaterials },
      { status: 409 }
    );
  }

  items.forEach((item: any) => {
    const prod = db.products.find((p) => p.id === item.productId && matchesTenant(p, tenantId));
    if (prod?.composition) {
      prod.composition.forEach((comp: any) => {
        const mat = db.inventory.find((i) => i.id === comp.materialId && matchesTenant(i, tenantId));
        if (mat) mat.quantity -= comp.quantity * item.quantity;
      });
    }
  });

  const tenantOrders = db.orders.filter((o) => matchesTenant(o, tenantId));
  const orderNumber = '00' + (100 + tenantOrders.length + 1);
  const todayIso = getTodayLocalIso();
  const newOrder = {
    id: 'o' + Date.now(),
    tenantId,
    orderNumber,
    clientId,
    clientName,
    items,
    totalValue,
    date: date || todayIso,
    dueDate: dueDate || todayIso,
    status: 'received',
    productionProgress: 0,
    timeline: [
      { id: 'timeline_' + Date.now(), date: new Date().toISOString(), description: 'Pedido registrado e gerado no sistema.', user: user.email },
    ],
    createdAt: new Date().toISOString(),
  };

  items.forEach((item: any) => {
    db.productionTasks.push({
      id: 't' + Date.now() + Math.random().toString(36).substring(2, 5),
      tenantId,
      orderId: newOrder.id,
      orderNumber,
      productId: item.productId,
      productName: item.productName,
      status: 'todo',
      responsible: 'Equipe de Produção',
      startDate: null,
      endDate: null,
      timeSpentMinutes: 0,
      totalEstimatedMinutes: 60 * item.quantity,
      createdAt: new Date().toISOString(),
    });
  });

  const newReceivable = {
    id: 'rec_' + Date.now(),
    tenantId,
    description: `Pedido de Venda #${orderNumber} - ${clientName}`,
    clientName,
    clientId,
    orderId: newOrder.id,
    orderNumber,
    category: 'Venda de Produtos',
    issueDate: newOrder.date,
    dueDate: newOrder.dueDate,
    amount: newOrder.totalValue,
    receivedAmount: 0,
    installmentNumber: 1,
    totalInstallments: 1,
    status: 'pending',
    paymentMethod: paymentMethod || 'pix',
    notes: `Título gerado automaticamente pelo Pedido #${orderNumber}`,
    createdAt: new Date().toISOString(),
  };

  db.receivables.push(newReceivable);
  db.orders.push(newOrder);
  saveDb(db);
  writeAuditLog(db, user.email, 'Pedido de venda criado', `Gerado pedido #${orderNumber} para ${clientName} na unidade ${tenantId}`);
  return Response.json({ success: true, order: newOrder, receivable: newReceivable }, { status: 201 });
}
