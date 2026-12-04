import { authenticateRequest, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const idx = db.orders.findIndex((o) => o.id === params.id && matchesTenant(o, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Pedido não encontrado nesta organização.' }, { status: 404 });

  const body = await request.json().catch(() => ({}));
  const { status, timelineDescription, ...rest } = body;
  if (status) db.orders[idx].status = status;
  if (timelineDescription) {
    db.orders[idx].timeline = db.orders[idx].timeline || [];
    db.orders[idx].timeline.push({
      id: 'timeline_' + Date.now(),
      date: new Date().toISOString(),
      description: timelineDescription,
      user: user.email,
    });
  }

  delete rest.tenantId;
  db.orders[idx] = { ...db.orders[idx], ...rest };
  saveDb(db);
  writeAuditLog(db, user.email, 'Pedido atualizado', `Ajustado status do pedido #${db.orders[idx].orderNumber}`);
  return Response.json(db.orders[idx]);
}
