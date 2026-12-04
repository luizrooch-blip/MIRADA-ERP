import { processStripeWebhookEvent } from '../../../../lib/stripe/service';

export async function POST(request: Request) {
  try {
    const rawBody = await request.text();
    const signature = request.headers.get('stripe-signature');
    const result = await processStripeWebhookEvent(rawBody, signature);
    return Response.json(result, { status: 200 });
  } catch (error) {
    return Response.json(
      {
        received: false,
        error: error instanceof Error ? error.message : 'Webhook Stripe inválido.',
      },
      { status: 400 }
    );
  }
}
