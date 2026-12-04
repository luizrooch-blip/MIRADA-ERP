import { authenticateRequest } from '../../../../lib/server/erp-backend';
import { BILLING_PLANS } from '../../../../domain/billing/plans';

export async function GET(request: Request) {
  const { errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  return Response.json(BILLING_PLANS);
}
