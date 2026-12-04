import type Stripe from 'stripe';
import type { BillingCycle } from '../../domain/types/auth';
import { BillingService } from '../../domain/billing/BillingService';
import { getStripeClient, isStripeConfigured } from './client';
import { createSupabaseAdminClient } from '../supabase/admin';
import { sendTransactionalEmail } from '../email/resend';
import { subscriptionRenewedEmailTemplate } from '../email/templates';

export interface CreateCheckoutInput {
  mode: 'subscription' | 'payment';
  tenantId: string;
  customerEmail?: string;
  customerName?: string;
  billingCycle?: BillingCycle;
  amountBrl?: number;
  description?: string;
  receivableId?: string;
  orderId?: string;
  successUrl: string;
  cancelUrl: string;
}

export interface CheckoutSessionResult {
  provider: 'stripe' | 'sandbox';
  sessionId: string;
  url: string | null;
}

const CYCLE_TO_ENV_PRICE: Record<BillingCycle, string | undefined> = {
  monthly: process.env.STRIPE_PRICE_MONTHLY,
  quarterly: process.env.STRIPE_PRICE_QUARTERLY,
  semiannual: process.env.STRIPE_PRICE_SEMIANNUAL,
  annual: process.env.STRIPE_PRICE_ANNUAL,
};

const CYCLE_INTERVALS: Record<BillingCycle, { interval: 'month' | 'year'; interval_count: number }> = {
  monthly: { interval: 'month', interval_count: 1 },
  quarterly: { interval: 'month', interval_count: 3 },
  semiannual: { interval: 'month', interval_count: 6 },
  annual: { interval: 'year', interval_count: 1 },
};

export async function createStripeCheckoutSession(
  input: CreateCheckoutInput
): Promise<CheckoutSessionResult> {
  const stripe = getStripeClient();

  if (!stripe || !isStripeConfigured()) {
    return {
      provider: 'sandbox',
      sessionId: `cs_sandbox_${Date.now()}`,
      url: null,
    };
  }

  if (input.mode === 'subscription') {
    const cycle: BillingCycle = input.billingCycle || 'monthly';
    const configuredPriceId = CYCLE_TO_ENV_PRICE[cycle];
    const pricing = BillingService.getCyclePrice(cycle);

    const lineItems: Stripe.Checkout.SessionCreateParams.LineItem[] = configuredPriceId
      ? [{ price: configuredPriceId, quantity: 1 }]
      : [
          {
            price_data: {
              currency: 'brl',
              unit_amount: Math.round(pricing.total * 100),
              recurring: CYCLE_INTERVALS[cycle],
              product_data: {
                name: `Ateliê Sagrado ERP — ${pricing.label}`,
                description: 'Assinatura com acesso integral ao ERP para ateliês sacros',
              },
            },
            quantity: 1,
          },
        ];

    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer_email: input.customerEmail,
      line_items: lineItems,
      allow_promotion_codes: true,
      success_url: input.successUrl,
      cancel_url: input.cancelUrl,
      metadata: {
        tenantId: input.tenantId,
        billingCycle: cycle,
        kind: 'erp_subscription',
      },
    });

    return {
      provider: 'stripe',
      sessionId: session.id,
      url: session.url,
    };
  }

  const amountCents = Math.max(100, Math.round((input.amountBrl || 0) * 100));
  const session = await stripe.checkout.sessions.create({
    mode: 'payment',
    customer_email: input.customerEmail,
    line_items: [
      {
        price_data: {
          currency: 'brl',
          unit_amount: amountCents,
          product_data: {
            name: input.description || 'Pedido Ateliê Sagrado',
          },
        },
        quantity: 1,
      },
    ],
    success_url: input.successUrl,
    cancel_url: input.cancelUrl,
    metadata: {
      tenantId: input.tenantId,
      receivableId: input.receivableId || '',
      orderId: input.orderId || '',
      kind: 'customer_charge',
    },
  });

  return {
    provider: 'stripe',
    sessionId: session.id,
    url: session.url,
  };
}

export async function processStripeWebhookEvent(
  rawBody: string | Buffer,
  signature: string | null
): Promise<{ received: boolean; eventType: string; handled: boolean }> {
  const stripe = getStripeClient();
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

  if (!stripe || !webhookSecret) {
    throw new Error('Stripe ou STRIPE_WEBHOOK_SECRET não configurados no ambiente.');
  }

  if (!signature) {
    throw new Error('Cabeçalho stripe-signature ausente.');
  }

  const event = stripe.webhooks.constructEvent(rawBody, signature, webhookSecret);
  const supabaseAdmin = createSupabaseAdminClient();

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      const tenantId = session.metadata?.tenantId;
      const kind = session.metadata?.kind;

      if (kind === 'erp_subscription' && tenantId && supabaseAdmin) {
        const cycle = (session.metadata?.billingCycle as BillingCycle) || 'monthly';
        const period = BillingService.calculatePeriod(cycle);
        const pricing = BillingService.getCyclePrice(cycle);

        await supabaseAdmin
          .from('subscriptions')
          .upsert(
            {
              tenant_id: tenantId,
              plan_id: 'complete',
              status: 'active',
              billing_cycle: cycle,
              price_brl: pricing.total,
              stripe_customer_id:
                typeof session.customer === 'string' ? session.customer : null,
              stripe_subscription_id:
                typeof session.subscription === 'string' ? session.subscription : null,
              current_period_start: period.start,
              current_period_end: period.end,
              cancel_at_period_end: false,
            },
            { onConflict: 'tenant_id' }
          );

        const customerEmail = session.customer_details?.email || session.customer_email;
        if (customerEmail) {
          const tpl = subscriptionRenewedEmailTemplate({
            atelierName: session.customer_details?.name || 'Ateliê Sagrado',
            cycleLabel: pricing.label,
            amountFormatted: `R$ ${pricing.total.toFixed(2).replace('.', ',')}`,
            nextRenewalDate: new Date(period.end).toLocaleDateString('pt-BR'),
          });
          await sendTransactionalEmail({
            to: customerEmail,
            subject: tpl.subject,
            html: tpl.html,
          });
        }
      }

      if (kind === 'customer_charge' && supabaseAdmin) {
        await supabaseAdmin
          .from('payment_charges')
          .update({ status: 'paid' })
          .eq('external_session_id', session.id);
      }

      return { received: true, eventType: event.type, handled: true };
    }

    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice;
      if (supabaseAdmin && invoice.customer) {
        const customerId =
          typeof invoice.customer === 'string' ? invoice.customer : invoice.customer.id;
        const { data: sub } = await supabaseAdmin
          .from('subscriptions')
          .select('id, tenant_id, billing_cycle')
          .eq('stripe_customer_id', customerId)
          .maybeSingle();

        if (sub) {
          await supabaseAdmin.from('billing_invoices').upsert(
            {
              tenant_id: sub.tenant_id,
              subscription_id: sub.id,
              invoice_number: invoice.number || `STRIPE-${invoice.id.slice(-8).toUpperCase()}`,
              amount_brl: (invoice.amount_paid || 0) / 100,
              status: 'paid',
              billing_cycle: sub.billing_cycle,
              stripe_invoice_id: invoice.id,
              hosted_invoice_url: invoice.hosted_invoice_url || null,
            },
            { onConflict: 'stripe_invoice_id' }
          );
        }
      }
      return { received: true, eventType: event.type, handled: true };
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription;
      if (supabaseAdmin) {
        await supabaseAdmin
          .from('subscriptions')
          .update({
            status: 'canceled',
            canceled_at: new Date().toISOString(),
          })
          .eq('stripe_subscription_id', sub.id);
      }
      return { received: true, eventType: event.type, handled: true };
    }

    default:
      return { received: true, eventType: event.type, handled: false };
  }
}
