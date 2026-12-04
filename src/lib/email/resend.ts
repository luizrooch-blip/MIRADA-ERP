import { Resend } from 'resend';

let resendInstance: Resend | null = null;

export function isResendConfigured(): boolean {
  const key = process.env.RESEND_API_KEY;
  return Boolean(key && key.startsWith('re_'));
}

export function getResendClient(): Resend | null {
  if (!isResendConfigured()) {
    return null;
  }
  if (!resendInstance) {
    resendInstance = new Resend(process.env.RESEND_API_KEY!);
  }
  return resendInstance;
}

export interface SendEmailPayload {
  to: string | string[];
  subject: string;
  html: string;
  replyTo?: string;
}

export interface SendEmailResult {
  success: boolean;
  provider: 'resend' | 'sandbox';
  id?: string;
  error?: string;
}

export async function sendTransactionalEmail(payload: SendEmailPayload): Promise<SendEmailResult> {
  const resend = getResendClient();
  const from = process.env.RESEND_FROM_EMAIL || 'Ateliê Sagrado ERP <onboarding@resend.dev>';

  if (!resend) {
    return {
      success: true,
      provider: 'sandbox',
      id: `sandbox_email_${Date.now()}`,
    };
  }

  try {
    const { data, error } = await resend.emails.send({
      from,
      to: payload.to,
      subject: payload.subject,
      html: payload.html,
      replyTo: payload.replyTo,
    });

    if (error) {
      return {
        success: false,
        provider: 'resend',
        error: error.message,
      };
    }

    return {
      success: true,
      provider: 'resend',
      id: data?.id,
    };
  } catch (err) {
    return {
      success: false,
      provider: 'resend',
      error: err instanceof Error ? err.message : 'Erro ao enviar e-mail via Resend.',
    };
  }
}
