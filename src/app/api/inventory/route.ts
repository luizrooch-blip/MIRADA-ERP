import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const page = parseInt(searchParams.get('page') || '1', 10);
  const limit = parseInt(searchParams.get('limit') || '15', 10);
  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';

  let list = db.inventory.filter((i) => matchesTenant(i, tenantId));
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((i) => (i.name || '').toLowerCase().includes(q) || (i.code || '').toLowerCase().includes(q));
  }
  if (category) {
    list = list.filter((i) => i.category === category);
  }

  const total = list.length;
  const paginated = list.slice((page - 1) * limit, page * limit);
  return Response.json({ data: paginated, page, limit, total, totalPages: Math.ceil(total / limit) });
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const {
    id,
    name,
    category,
    code,
    description,
    supplier,
    unit,
    purchaseUnit,
    stockUnit,
    consumptionUnit,
    packageQty,
    packageWeightG,
    conversionFactor,
    weightG,
    quantity,
    minQuantity,
    unitValue,
    calcMethod,
    materialType,
    dimensions,
    imageUrl,
    purchaseUrl,
    notes,
    movements,
    status,
  } = body;
  if (!name || !code || unitValue === undefined || quantity === undefined) {
    return Response.json({ error: 'Validation', message: 'Nome, código, quantidade e preço unitário são obrigatórios.' }, { status: 400 });
  }

  const newItem = {
    id: id || 'm' + Date.now(),
    tenantId,
    name,
    category: category || 'Outros',
    code,
    description: description || '',
    supplier: supplier || '',
    unit: unit || stockUnit || 'unidade',
    purchaseUnit: purchaseUnit || unit || 'unidade',
    stockUnit: stockUnit || unit || 'unidade',
    consumptionUnit: consumptionUnit || unit || 'unidade',
    packageQty: Number(packageQty) || 1,
    packageWeightG: Number(packageWeightG) || 0,
    conversionFactor: Number(conversionFactor) || 1,
    weightG: Number(weightG) || 0,
    quantity: Number(quantity) || 0,
    minQuantity: Number(minQuantity) || 0,
    unitValue: Number(unitValue) || 0,
    calcMethod: calcMethod || 'fixed',
    materialType: materialType || '',
    dimensions: dimensions || '',
    imageUrl: imageUrl || '',
    purchaseUrl: purchaseUrl || '',
    notes: notes || '',
    movements: Array.isArray(movements) ? movements : [],
    status: status || 'active',
    createdAt: new Date().toISOString(),
  };

  db.inventory.push(newItem);
  saveDb(db);
  writeAuditLog(db, user.email, 'Insumo adicionado', `Registrado insumo ${name} (${code}) na unidade ${tenantId}`);
  return Response.json(newItem, { status: 201 });
}
