import { authenticateRequest, matchesTenant } from '../../../../../../../lib/server/erp-backend';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const charge = db.paymentCharges.find((c) => c.id === params.id && matchesTenant(c, tenantId));
  if (!charge) return Response.json({ error: 'Cobrança não encontrada.' }, { status: 404 });
  return Response.json(charge);
}
