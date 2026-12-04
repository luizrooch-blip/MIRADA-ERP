import { authenticateRequest, checkRole, decryptField, encryptField, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '10', 10);
  const search = searchParams.get('search') || '';
  const type = searchParams.get('type') || '';
  const sortBy = searchParams.get('sortBy') || 'name';
  const sortOrder = searchParams.get('sortOrder') || 'asc';

  let list = db.clients.filter((c) => matchesTenant(c, tenantId)).map((c) => ({
    ...c,
    cpf: c.cpf ? decryptField(c.cpf) : '',
    cnpj: c.cnpj ? decryptField(c.cnpj) : '',
    phone: c.phone ? decryptField(c.phone) : '',
  }));

  if (search) {
    const q = search.toLowerCase();
    list = list.filter(
      (c) =>
        (c.name || '').toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.cpf && c.cpf.includes(q)) ||
        (c.cnpj && c.cnpj.includes(q))
    );
  }
  if (type) list = list.filter((c) => c.type === type);

  list.sort((a, b) => {
    let valA = a[sortBy] || '';
    let valB = b[sortBy] || '';
    if (typeof valA === 'string') valA = valA.toLowerCase();
    if (typeof valB === 'string') valB = valB.toLowerCase();
    if (valA < valB) return sortOrder === 'asc' ? -1 : 1;
    if (valA > valB) return sortOrder === 'asc' ? 1 : -1;
    return 0;
  });

  const total = list.length;
  const paginated = list.slice((page - 1) * limit, page * limit);
  return Response.json({ data: paginated, page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const { type, name, cpf, cnpj, email, phone, whatsapp, cep, street, number, complement, neighborhood, city, state, responsavel, nomeFantasia } = body;
  if (!name || !email) {
    return Response.json({ error: 'Validation', message: 'Nome e email do cliente são obrigatórios.' }, { status: 400 });
  }

  const newClient = {
    id: 'c' + Date.now(),
    tenantId,
    type: type || 'PF',
    name,
    cpf: cpf ? encryptField(cpf) : undefined,
    cnpj: cnpj ? encryptField(cnpj) : undefined,
    email,
    phone: phone ? encryptField(phone) : undefined,
    whatsapp: whatsapp || '',
    cep: cep || '',
    street: street || '',
    number: number || '',
    complement: complement || '',
    neighborhood: neighborhood || '',
    city: city || '',
    state: state || '',
    responsavel: responsavel || '',
    nomeFantasia: nomeFantasia || '',
    createdAt: new Date().toISOString(),
  };

  db.clients.push(newClient);
  saveDb(db);
  writeAuditLog(db, user.email, 'Cliente cadastrado', `Adicionado cliente ${name} na unidade ${tenantId}`);

  return Response.json({ ...newClient, cpf: cpf || '', cnpj: cnpj || '', phone: phone || '' }, { status: 201 });
}
