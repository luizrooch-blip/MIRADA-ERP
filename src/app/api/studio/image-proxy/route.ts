function isBlockedHost(hostname: string): boolean {
  const lower = hostname.toLowerCase();
  if (
    lower === 'localhost' ||
    lower === '127.0.0.1' ||
    lower === '::1' ||
    lower === '0.0.0.0' ||
    lower.endsWith('.local') ||
    lower.endsWith('.internal')
  ) {
    return true;
  }

  const ipv4Match = lower.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);
  if (ipv4Match) {
    const [, a, b] = ipv4Match.map(Number);
    if (a === 10 || a === 127 || a === 0) return true;
    if (a === 169 && b === 254) return true;
    if (a === 192 && b === 168) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
  }

  return false;
}

export const dynamic = 'force-dynamic';

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get('url') || '';

  if (!rawUrl) {
    return Response.json({ error: 'URL obrigatória' }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return Response.json({ error: 'URL inválida' }, { status: 400 });
  }

  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    return Response.json({ error: 'Protocolo não permitido' }, { status: 400 });
  }

  if (isBlockedHost(parsed.hostname)) {
    return Response.json({ error: 'Host não permitido' }, { status: 403 });
  }

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    const upstream = await fetch(parsed.toString(), {
      signal: controller.signal,
      headers: {
        'User-Agent': 'AtelieSagrado-StudioImageProcessor/1.0',
        Accept: 'image/*,*/*;q=0.8',
      },
    });
    clearTimeout(timer);

    if (!upstream.ok) {
      return Response.json({ error: 'Falha ao carregar imagem remota' }, { status: 502 });
    }

    const contentType = upstream.headers.get('content-type') || 'image/png';
    if (!contentType.startsWith('image/') && !contentType.includes('octet-stream')) {
      return Response.json({ error: 'Recurso remoto não é uma imagem válida' }, { status: 400 });
    }

    const arrayBuffer = await upstream.arrayBuffer();
    if (arrayBuffer.byteLength > 8 * 1024 * 1024) {
      return Response.json({ error: 'Imagem excede o limite de 8MB' }, { status: 413 });
    }

    return new Response(arrayBuffer, {
      status: 200,
      headers: {
        'Content-Type': contentType.startsWith('image/') ? contentType : 'image/png',
        'Cache-Control': 'public, max-age=3600',
        'Access-Control-Allow-Origin': '*',
      },
    });
  } catch {
    return Response.json({ error: 'Erro ao buscar imagem remota' }, { status: 502 });
  }
}
