import { authenticateRequest, checkRole, matchesTenant } from '../../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { searchParams } = new URL(request.url);
  const type = searchParams.get('type') || 'transactions';
  const tenantName = db.tenants.find((t) => t.id === tenantId)?.name || 'atelie';
  const sanitizedTenant = tenantName.toLowerCase().replace(/[^a-z0-9]/g, '_');
  const dateStr = new Date().toISOString().split('T')[0];

  let csvContent = '\uFEFF';
  let filename = `extrato-financeiro-${sanitizedTenant}-${dateStr}.csv`;

  if (type === 'payables') {
    const list = db.payables.filter((p) => matchesTenant(p, tenantId));
    csvContent += 'ID;Descrição;Fornecedor;Categoria;Data Emissão;Data Vencimento;Valor (R$);Valor Pago (R$);Parcela;Status;Data Pagamento;Método;Observações\r\n';
    list.forEach((p) => {
      csvContent += `"${p.id}";"${String(p.description || '').replace(/"/g, '""')}";"${String(p.supplierName || '').replace(/"/g, '""')}";"${p.category}";"${p.issueDate}";"${p.dueDate}";${Number(p.amount).toFixed(2).replace('.', ',')};${Number(p.paidAmount || 0).toFixed(2).replace('.', ',')};"${p.installmentNumber}/${p.totalInstallments}";"${p.status}";"${p.paymentDate || ''}";"${p.paymentMethod || ''}";"${String(p.notes || '').replace(/"/g, '""')}"\r\n`;
    });
    filename = `contas-a-pagar-${sanitizedTenant}-${dateStr}.csv`;
  } else if (type === 'receivables') {
    const list = db.receivables.filter((r) => matchesTenant(r, tenantId));
    csvContent += 'ID;Descrição;Cliente;Pedido Ref;Categoria;Data Emissão;Data Vencimento;Valor (R$);Valor Recebido (R$);Parcela;Status;Data Recebimento;Método;Link Pagamento\r\n';
    list.forEach((r) => {
      csvContent += `"${r.id}";"${String(r.description || '').replace(/"/g, '""')}";"${String(r.clientName || '').replace(/"/g, '""')}";"${r.orderNumber || ''}";"${r.category}";"${r.issueDate}";"${r.dueDate}";${Number(r.amount).toFixed(2).replace('.', ',')};${Number(r.receivedAmount || 0).toFixed(2).replace('.', ',')};"${r.installmentNumber}/${r.totalInstallments}";"${r.status}";"${r.receiptDate || ''}";"${r.paymentMethod || ''}";"${r.paymentLink || ''}"\r\n`;
    });
    filename = `contas-a-receber-${sanitizedTenant}-${dateStr}.csv`;
  } else {
    const list = db.transactions.filter((t) => matchesTenant(t, tenantId));
    csvContent += 'ID;Tipo;Categoria;Contato / Cliente / Fornecedor;Valor (R$);Data;Método de Pagamento;Observações;Status Conciliação;Data Registro\r\n';
    list.forEach((t) => {
      csvContent += `"${t.id}";"${t.type === 'income' ? 'Entrada / Receita' : 'Saída / Despesa'}";"${t.category}";"${String(t.contactName || '').replace(/"/g, '""')}";${Number(t.value).toFixed(2).replace('.', ',')};"${t.date}";"${t.paymentMethod}";"${String(t.notes || '').replace(/"/g, '""')}";"${t.reconciled ? 'Conciliado' : 'Pendente'}";"${t.createdAt || ''}"\r\n`;
    });
  }

  return new Response(csvContent, {
    status: 200,
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${filename}"`,
    },
  });
}
