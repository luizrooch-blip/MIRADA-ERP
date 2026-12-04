import { authenticateRequest, checkRole } from '../../../../lib/server/erp-backend';
import { createStripeCheckoutSession } from '../../../../lib/stripe/service';
import type { BillingCycle } from '../../../../domain/types/auth';

export async function POST(request: Request) {
  const { user, tenantId: authTenantId, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  try {
    const body = await request.json();
    const origin =
      request.headers.get('origin') ||
      process.env.NEXT_PUBLIC_APP_URL ||
      'http://localhost:3000';

    const mode = body.mode === 'payment' ? 'payment' : 'subscription';
    const requestedTenantId = body.tenantId ? String(body.tenantId) : authTenantId;
    if (requestedTenantId !== authTenantId) {
      return Response.json(
        { success: false, error: 'Isolamento Multi-Tenant: organização inválida para esta sessão.' },
        { status: 403 }
      );
    }

    const result = await createStripeCheckoutSession({
      mode,
      tenantId: authTenantId,
      customerEmail: body.customerEmail || user.email,
      customerName: body.customerName || user.name,
      billingCycle: (body.billingCycle as BillingCycle) || 'monthly',
      amountBrl: typeof body.amountBrl === 'number' ? body.amountBrl : undefined,
      description: body.description,
      receivableId: body.receivableId,
      orderId: body.orderId,
      successUrl: body.successUrl || `${origin}/?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
      cancelUrl: body.cancelUrl || `${origin}/?checkout=cancelled`,
    });

    return Response.json({ success: true, ...result });
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao criar sessão de checkout Stripe.',
      },
      { status: 500 }
    );
  }
}
