import { authenticateRequest, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const idx = db.orders.findIndex((o) => o.id === params.id && matchesTenant(o, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Pedido não encontrado.' }, { status: 404 });

  const order = db.orders[idx];
  if (order.isCancelled || order.status === 'cancelled') {
    return Response.json({ error: 'Bad Request', message: 'Este pedido já está cancelado.' }, { status: 400 });
  }

  (order.items || []).forEach((item: any) => {
    const prod = db.products.find((p) => p.id === item.productId && matchesTenant(p, tenantId));
    if (prod?.composition) {
      prod.composition.forEach((comp: any) => {
        const mat = db.inventory.find((i) => i.id === comp.materialId && matchesTenant(i, tenantId));
        if (mat) {
          mat.quantity = Number(((mat.quantity || 0) + comp.quantity * item.quantity).toFixed(2));
        }
      });
    }
  });

  db.receivables.forEach((r) => {
    if (r.orderId === order.id || (r.orderNumber && r.orderNumber === order.orderNumber)) {
      r.status = 'cancelled';
    }
  });

  db.productionTasks.forEach((t) => {
    if (t.orderId === order.id) {
      t.status = 'todo';
      t.isCancelled = true;
    }
  });

  order.status = 'cancelled';
  order.isCancelled = true;
  order.timeline = order.timeline || [];
  order.timeline.push({
    id: 'timeline_' + Date.now(),
    date: new Date().toISOString(),
    description: 'Pedido cancelado. Insumos estornados ao estoque e contas a receber canceladas.',
    user: user.email,
  });

  saveDb(db);
  writeAuditLog(db, user.email, 'Pedido cancelado', `Cancelado pedido #${order.orderNumber}. Insumos e financeiro estornados.`);
  return Response.json({ success: true, order });
}
