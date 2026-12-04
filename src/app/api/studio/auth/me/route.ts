import { authenticateStudioClient } from '../../../../../lib/server/erp-backend';

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const tenantParam = searchParams.get('tenantId') || undefined;
  const { client, tenantId, db, errorResponse } = authenticateStudioClient(request, tenantParam);
  if (errorResponse || !client) return errorResponse!;

  const { password: _removed, ...safeClient } = client;
  const creations = db.studioCreations
    .filter(
      (c) =>
        c.tenantId === tenantId &&
        (c.clientId === client.id ||
          (client.email && c.clientEmail?.toLowerCase() === client.email.toLowerCase()))
    )
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());

  return Response.json({ client: safeClient, creations });
}
