import crypto from 'crypto';
import { getDb, saveDb, writeAuditLog } from '../../../../../lib/server/erp-backend';

function verifyWebhookSecret(request: Request): boolean {
  const configuredSecret = process.env.GATEWAY_WEBHOOK_SECRET;
  if (!configuredSecret) {
    // Allow local sandbox webhooks if no external webhook secret is configured
    return true;
  }
  const provided =
    request.headers.get('x-webhook-secret') ||
    request.headers.get('authorization')?.replace(/^Bearer\s+/i, '') ||
    '';
  if (!provided) return false;
  const a = Buffer.from(provided);
  const b = Buffer.from(configuredSecret);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export async function POST(request: Request) {
  if (!verifyWebhookSecret(request)) {
    return Response.json({ error: 'Não autorizado', message: 'Assinatura de webhook inválida.' }, { status: 401 });
  }

  const { event, chargeId, status, paidAmount, paymentDate, method, tenantId: payloadTenantId } =
    await request.json().catch(() => ({}));
  if (!chargeId || !event) {
    return Response.json({ error: 'Bad Request', message: 'Payload de webhook incompleto.' }, { status: 400 });
  }

  const db = getDb();
  const chargeIdx = db.paymentCharges.findIndex((c) => c.id === chargeId);
  if (chargeIdx === -1) {
    return Response.json({ error: 'Cobrança não localizada.' }, { status: 404 });
  }

  const charge = db.paymentCharges[chargeIdx];
  if (payloadTenantId && charge.tenantId && payloadTenantId !== charge.tenantId) {
    return Response.json({ error: 'Isolamento Multi-Tenant: cobrança pertence a outra organização.' }, { status: 403 });
  }

  if (charge.webhookReceivedAt && charge.status === 'paid' && event === 'payment.confirmed') {
    return Response.json({ status: 'already_processed', message: 'Evento já processado anteriormente (Idempotência garantida).' });
  }

  charge.webhookReceivedAt = new Date().toISOString();

  if (event === 'payment.confirmed' || status === 'paid') {
    charge.status = 'paid';
    charge.paidAt = paymentDate || new Date().toISOString();

    if (charge.receivableId) {
      const recIdx = db.receivables.findIndex(
        (r) => r.id === charge.receivableId && (!r.tenantId || r.tenantId === charge.tenantId)
      );
      if (recIdx !== -1) {
        const rec = db.receivables[recIdx];
        rec.receivedAmount = charge.amount;
        rec.receiptDate = charge.paidAt.split('T')[0];
        rec.paymentMethod = method || charge.method;
        rec.status = 'received';
      }
    }

    db.transactions.unshift({
      id: 'tr_wh_' + charge.id,
      tenantId: charge.tenantId,
      type: 'income',
      category: 'Recebimento Gateway Online',
      contactName: charge.customerName,
      value: Number(paidAmount) || charge.amount,
      date: (charge.paidAt || new Date().toISOString()).split('T')[0],
      paymentMethod: charge.method,
      notes: `Confirmação automática via Webhook (${charge.gatewayName}) - Cobrança #${charge.id}`,
      chargeId: charge.id,
      reconciled: true,
      reconciledToId: charge.id,
      reconciledToType: 'receivable',
      reconciledToNumber: charge.id,
      createdAt: new Date().toISOString(),
    });

    writeAuditLog(
      db,
      'Webhook Gateway',
      'Pagamento Confirmado',
      `Cobrança ${charge.id} de R$ ${charge.amount} liquidada com sucesso via webhook`,
      charge.tenantId
    );
  } else if (event === 'payment.failed' || status === 'failed') {
    charge.status = 'failed';
    writeAuditLog(
      db,
      'Webhook Gateway',
      'Pagamento Falhou',
      `Falha no pagamento da cobrança ${charge.id}`,
      charge.tenantId
    );
  }

  saveDb(db);
  return Response.json({ success: true, chargeId: charge.id, status: charge.status });
}
