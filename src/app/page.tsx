import React from 'react';
import { ErpClientShell } from '../components/ErpClientShell';
import { isSupabaseConfigured } from '../lib/supabase/client';
import { isStripeConfigured } from '../lib/stripe/client';
import { isResendConfigured } from '../lib/email/resend';

export const dynamic = 'force-dynamic';

/**
 * Next.js 14 App Router Server Component (RSC) Entry Point.
 * Evaluates server-side integration flags safely before hydrating the ERP Client Shell.
 */
export default async function HomePage() {
  const stackCapabilities = {
    supabase: isSupabaseConfigured(),
    stripe: isStripeConfigured(),
    resend: isResendConfigured(),
    geminiOcr: Boolean(process.env.GEMINI_API_KEY),
  };

  return <ErpClientShell stackCapabilities={stackCapabilities} />;
}
