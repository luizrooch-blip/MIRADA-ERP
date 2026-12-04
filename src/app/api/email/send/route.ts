import { authenticateRequest, checkRole } from '../../../../lib/server/erp-backend';
import { sendTransactionalEmail } from '../../../../lib/email/resend';
import {
  welcomeEmailTemplate,
  orderConfirmationEmailTemplate,
  passwordResetEmailTemplate,
  subscriptionRenewedEmailTemplate,
} from '../../../../lib/email/templates';

export async function POST(request: Request) {
  const { user, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  try {
    const body = await request.json();
    const { to, template, data, subject, html } = body;

    if (!to) {
      return Response.json(
        { success: false, error: 'Destinatário (to) é obrigatório.' },
        { status: 400 }
      );
    }

    let finalSubject = subject as string | undefined;
    let finalHtml = html as string | undefined;

    if (template === 'welcome') {
      const tpl = welcomeEmailTemplate(data || { name: 'Artesão', atelierName: 'Ateliê Sagrado' });
      finalSubject = tpl.subject;
      finalHtml = tpl.html;
    } else if (template === 'order_confirmation') {
      const tpl = orderConfirmationEmailTemplate(
        data || { clientName: 'Cliente', orderNumber: '0001', totalFormatted: 'R$ 0,00' }
      );
      finalSubject = tpl.subject;
      finalHtml = tpl.html;
    } else if (template === 'password_reset') {
      const tpl = passwordResetEmailTemplate(data || { resetCode: 'REC-0000', email: String(to) });
      finalSubject = tpl.subject;
      finalHtml = tpl.html;
    } else if (template === 'subscription_renewed') {
      const tpl = subscriptionRenewedEmailTemplate(
        data || {
          atelierName: 'Ateliê Sagrado',
          cycleLabel: 'Mensal',
          amountFormatted: 'R$ 49,90',
          nextRenewalDate: '--/--/----',
        }
      );
      finalSubject = tpl.subject;
      finalHtml = tpl.html;
    }

    if (!finalSubject || !finalHtml) {
      return Response.json(
        { success: false, error: 'Informe um template válido ou subject + html.' },
        { status: 400 }
      );
    }

    const result = await sendTransactionalEmail({
      to,
      subject: finalSubject,
      html: finalHtml,
    });

    return Response.json(result, { status: result.success ? 200 : 500 });
  } catch (error) {
    return Response.json(
      {
        success: false,
        error: error instanceof Error ? error.message : 'Erro ao processar envio de e-mail.',
      },
      { status: 500 }
    );
  }
}
