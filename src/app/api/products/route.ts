import { authenticateRequest, checkRole, matchesTenant, saveDb, writeAuditLog } from '../../../lib/server/erp-backend';

export async function GET(request: Request) {
  const { tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;

  const { searchParams } = new URL(request.url);
  const search = searchParams.get('search') || '';
  const category = searchParams.get('category') || '';

  let list = db.products.filter((p) => matchesTenant(p, tenantId));
  if (search) {
    const q = search.toLowerCase();
    list = list.filter((p) => (p.name || '').toLowerCase().includes(q) || (p.sku || '').toLowerCase().includes(q));
  }
  if (category) list = list.filter((p) => p.category === category);

  return Response.json(list);
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['ADMIN']);
  if (roleError) return roleError;

  const body = await request.json().catch(() => ({}));
  const { name, category, sku, description, image, productionTimeMin, finalWeightG, sellingPrice, composition, status } = body;
  if (!name || !sku || sellingPrice === undefined) {
    return Response.json({ error: 'Validation', message: 'Nome, SKU e preço de venda são obrigatórios.' }, { status: 400 });
  }

  const newProduct = {
    id: 'p' + Date.now(),
    tenantId,
    name,
    category: category || 'Geral',
    sku,
    description: description || '',
    image: image || 'https://images.unsplash.com/photo-1544816155-12df9643f363?q=80&w=300&auto=format&fit=crop',
    productionTimeMin: Number(productionTimeMin) || 0,
    finalWeightG: Number(finalWeightG) || 0,
    sellingPrice: Number(sellingPrice) || 0,
    composition: composition || [],
    status: status || 'active',
    createdAt: new Date().toISOString(),
  };

  db.products.push(newProduct);
  saveDb(db);
  writeAuditLog(db, user.email, 'Produto criado', `Adicionado produto ${name} na unidade ${tenantId}`);
  return Response.json(newProduct, { status: 201 });
}
