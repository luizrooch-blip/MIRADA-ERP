function wrapLayout(title: string, bodyHtml: string): string {
  return `
  <!doctype html>
  <html lang="pt-BR">
    <body style="margin:0;padding:24px;background-color:#FAF7F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#2A2420;">
      <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border-radius:16px;border:1px solid rgba(42,36,32,0.08);overflow:hidden;">
        <tr>
          <td style="padding:24px 28px;background:#0D111A;color:#FAF7F2;">
            <div style="font-size:11px;letter-spacing:0.16em;text-transform:uppercase;color:#F0C76B;font-weight:700;">Ateliê Sagrado ERP</div>
            <h1 style="margin:6px 0 0;font-size:20px;font-family:Georgia,serif;color:#FFFFFF;">${title}</h1>
          </td>
        </tr>
        <tr>
          <td style="padding:28px;font-size:14px;line-height:1.6;color:#2A2420;">
            ${bodyHtml}
          </td>
        </tr>
        <tr>
          <td style="padding:16px 28px;background:#FAF8F5;border-top:1px solid rgba(42,36,32,0.06);font-size:11px;color:#6B6258;">
            Ateliê Sagrado ERP • Gestão artesanal de alta precisão
          </td>
        </tr>
      </table>
    </body>
  </html>`;
}

export function welcomeEmailTemplate(params: { name: string; atelierName: string }) {
  return {
    subject: `Bem-vindo ao Ateliê Sagrado ERP, ${params.name}`,
    html: wrapLayout(
      'Sua oficina digital está pronta',
      `<p>Olá <strong>${params.name}</strong>,</p>
       <p>O ambiente do ateliê <strong>${params.atelierName}</strong> foi provisionado com sucesso.</p>
       <p>Agora você pode gerenciar insumos, ficha técnica de peças sacras, orçamentos, chão de fábrica e fluxo financeiro em um só lugar.</p>`
    ),
  };
}

export function orderConfirmationEmailTemplate(params: {
  clientName: string;
  orderNumber: string;
  totalFormatted: string;
  dueDate?: string;
}) {
  return {
    subject: `Confirmação do Pedido #${params.orderNumber} — Ateliê Sagrado`,
    html: wrapLayout(
      `Pedido #${params.orderNumber} Confirmado`,
      `<p>Olá <strong>${params.clientName}</strong>,</p>
       <p>Recebemos e confirmamos o seu pedido <strong>#${params.orderNumber}</strong> no valor total de <strong>${params.totalFormatted}</strong>.</p>
       ${params.dueDate ? `<p>Previsão de entrega artesanal: <strong>${params.dueDate}</strong>.</p>` : ''}
       <p>Cada etapa de montagem e acabamento é acompanhada com cuidado pela nossa bancada.</p>`
    ),
  };
}

export function passwordResetEmailTemplate(params: { resetCode: string; email: string }) {
  return {
    subject: 'Recuperação de Senha — Ateliê Sagrado ERP',
    html: wrapLayout(
      'Código de Recuperação de Senha',
      `<p>Recebemos uma solicitação de redefinição de senha para <strong>${params.email}</strong>.</p>
       <div style="margin:20px 0;padding:16px;background:#FAF3E7;border:1px solid #DFCBB0;border-radius:12px;text-align:center;font-family:monospace;font-size:22px;font-weight:700;letter-spacing:0.15em;color:#8F651B;">
         ${params.resetCode}
       </div>
       <p style="font-size:12px;color:#6B6258;">Este código expira em 15 minutos. Se você não solicitou, ignore este e-mail.</p>`
    ),
  };
}

export function subscriptionRenewedEmailTemplate(params: {
  atelierName: string;
  cycleLabel: string;
  amountFormatted: string;
  nextRenewalDate: string;
}) {
  return {
    subject: 'Assinatura Confirmada — Ateliê Sagrado ERP',
    html: wrapLayout(
      'Assinatura Ativa e Renovada',
      `<p>Olá <strong>${params.atelierName}</strong>,</p>
       <p>Confirmamos o pagamento da sua assinatura no ciclo <strong>${params.cycleLabel}</strong> (${params.amountFormatted}).</p>
       <p>Próxima renovação prevista: <strong>${params.nextRenewalDate}</strong>.</p>`
    ),
  };
}
