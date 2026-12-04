import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';
import { addDaysLocal, getTodayLocalIso } from '../../../../../utils/date';

export async function POST(request: Request, { params }: { params: { id: string } }) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const idx = db.quotes.findIndex((q) => q.id === params.id && matchesTenant(q, tenantId));
  if (idx === -1) return Response.json({ error: 'Não encontrado', message: 'Orçamento não encontrado nesta organização.' }, { status: 404 });

  const quote = db.quotes[idx];
  if (quote.status === 'converted') {
    return Response.json({ error: 'Bad Request', message: 'Este orçamento já foi convertido em pedido anteriormente.' }, { status: 400 });
  }

  const missingMaterials: any[] = [];
  (quote.items || []).forEach((item: any) => {
    const prod = db.products.find((p) => p.id === item.productId && matchesTenant(p, tenantId));
    const composition = item.customComposition || prod?.composition;
    if (composition) {
      composition.forEach((comp: any) => {
        const mat = db.inventory.find((i) => i.id === comp.materialId && matchesTenant(i, tenantId));
        if (mat) {
          const reqQty = comp.quantity * item.quantity;
          if ((mat.quantity || 0) < reqQty) {
            missingMaterials.push({ name: mat.name, required: reqQty, available: mat.quantity || 0, unit: mat.unit });
          }
        }
      });
    }
  });

  if (missingMaterials.length > 0) {
    return Response.json(
      { error: 'Estoque Insuficiente', message: 'Insumos insuficientes em estoque para realizar a conversão do orçamento.', missingMaterials },
      { status: 400 }
    );
  }

  (quote.items || []).forEach((item: any) => {
    const prod = db.products.find((p) => p.id === item.productId && matchesTenant(p, tenantId));
    const composition = item.customComposition || prod?.composition;
    if (composition) {
      composition.forEach((comp: any) => {
        const mat = db.inventory.find((i) => i.id === comp.materialId && matchesTenant(i, tenantId));
        if (mat) {
          const deducted = Number((comp.quantity * item.quantity).toFixed(2));
          const prev = mat.quantity || 0;
          mat.quantity = Math.max(0, Number((prev - deducted).toFixed(2)));
          mat.movements = mat.movements || [];
          mat.movements.unshift({
            id: 'mov_' + Date.now() + Math.random().toString(36).substring(2, 6),
            date: new Date().toISOString(),
            type: 'saida',
            amount: deducted,
            balanceBefore: prev,
            balanceAfter: mat.quantity,
            unitValue: mat.unitValue || 0,
            cost: Number((deducted * (mat.unitValue || 0)).toFixed(2)),
            reason: `Baixa automática: Conversão do Orçamento ${quote.id} no Pedido`,
            sourceType: 'pedido',
            sourceId: quote.id,
            user: user.email,
          });
        }
      });
    }
  });

  quote.status = 'converted';
  const todayIso = getTodayLocalIso();
  const year = todayIso.slice(0, 4);
  const orderNumber = `PED-${year}-${Math.floor(1000 + Math.random() * 9000)}`;
  const quoteRefCode = `Q-${quote.id.substring(6, 11).toUpperCase()}`;

  const newOrder = {
    id: 'order_' + Date.now(),
    tenantId,
    orderNumber,
    originQuoteId: quote.id,
    originQuoteCode: quoteRefCode,
    clientId: quote.clientId,
    clientName: quote.clientName,
    items: (quote.items || []).map((i: any) => ({
      productId: i.productId,
      productName: i.productName,
      quantity: i.quantity,
      price: i.unitPrice || i.price || 0,
      total: i.total || (i.unitPrice || i.price || 0) * i.quantity,
    })),
    totalValue: quote.total,
    date: todayIso,
    dueDate: addDaysLocal(todayIso, 10),
    status: 'received',
    productionProgress: 0,
    timeline: [
      {
        id: 'timeline_' + Date.now(),
        date: new Date().toISOString(),
        description: `Pedido gerado a partir da conversão do orçamento ${quoteRefCode}`,
        user: user.email,
      },
    ],
    createdAt: new Date().toISOString(),
  };

  db.orders.unshift(newOrder);
  (quote.items || []).forEach((item: any, taskIdx: number) => {
    db.productionTasks.push({
      id: `task_${Date.now()}_${taskIdx}`,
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
      totalEstimatedMinutes: 45 * item.quantity,
      createdAt: new Date().toISOString(),
    });
  });

  const newReceivable = {
    id: 'rec_' + Date.now(),
    tenantId,
    description: `Pedido de Venda #${orderNumber} (${quoteRefCode}) - ${quote.clientName}`,
    clientName: quote.clientName,
    clientId: quote.clientId,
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
    paymentMethod: 'pix',
    notes: `Título gerado pela conversão do orçamento ${quoteRefCode}`,
    createdAt: new Date().toISOString(),
  };
  db.receivables.push(newReceivable);

  saveDb(db);
  writeAuditLog(db, user.email, 'Orçamento convertido em pedido', `Orçamento ${quoteRefCode} convertido no Pedido #${orderNumber}`);
  return Response.json({ success: true, order: newOrder, receivable: newReceivable }, { status: 201 });
}
