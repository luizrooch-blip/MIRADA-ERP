import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../lib/server/erp-backend';

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['PRODUÇÃO', 'ADMIN']);
  if (roleError) return roleError;

  const idx = db.productionTasks.findIndex((t) => t.id === params.id && matchesTenant(t, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Tarefa de produção não encontrada nesta organização.' }, { status: 404 });

  const oldStatus = db.productionTasks[idx].status;
  const updateData = { ...(await request.json().catch(() => ({}))) };
  delete updateData.tenantId;

  db.productionTasks[idx] = { ...db.productionTasks[idx], ...updateData };
  const task = db.productionTasks[idx];

  if (task.status === 'producing' && oldStatus === 'todo') {
    task.startDate = new Date().toISOString();
  }
  if (task.status === 'done' && oldStatus !== 'done') {
    task.endDate = new Date().toISOString();
    const allOrderTasks = db.productionTasks.filter((t) => t.orderId === task.orderId && matchesTenant(t, tenantId));
    const allCompleted = allOrderTasks.every((t) => t.status === 'done');
    const orderIdx = db.orders.findIndex((o) => o.id === task.orderId && matchesTenant(o, tenantId));
    if (orderIdx !== -1) {
      db.orders[orderIdx].productionProgress = Math.round(
        (allOrderTasks.filter((t) => t.status === 'done').length / allOrderTasks.length) * 100
      );
      if (allCompleted) {
        db.orders[orderIdx].status = 'completed';
        db.orders[orderIdx].timeline = db.orders[orderIdx].timeline || [];
        db.orders[orderIdx].timeline.push({
          id: 'tl_prod_comp_' + Date.now(),
          date: new Date().toISOString(),
          description: 'Todas as etapas de produção finalizadas com sucesso!',
          user: 'Sistema de Produção',
        });
      }
    }
  }

  saveDb(db);
  writeAuditLog(db, user.email, 'Tarefa de produção atualizada', `Tarefa do produto ${task.productName} para status ${task.status}`);
  return Response.json(task);
}
