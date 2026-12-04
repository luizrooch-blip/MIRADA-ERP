import { NextRequest } from 'next/server';

export const dynamic = 'force-dynamic';

function isAllowedMeshyUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    return (
      parsed.hostname === 'assets.meshy.ai' ||
      parsed.hostname.endsWith('.meshy.ai')
    );
  } catch {
    return false;
  }
}

export async function POST(request: NextRequest) {
  const apiKey = process.env.MESHY_API_KEY;
  if (!apiKey) {
    return Response.json(
      {
        configured: false,
        mode: 'procedural_pbr',
        message: 'MESHY_API_KEY não configurada no servidor; utilizando conversor PBR local de fotografias.',
      },
      { status: 200 }
    );
  }

  const body = await request.json().catch(() => ({}));
  const rawImages: string[] = Array.isArray(body.imageUrls)
    ? body.imageUrls.filter((u: unknown) => typeof u === 'string' && u.trim().length > 0).slice(0, 4)
    : typeof body.imageUrl === 'string' && body.imageUrl.trim()
    ? [body.imageUrl.trim()]
    : [];

  if (rawImages.length === 0) {
    return Response.json(
      { error: 'Validação', message: 'Envie de 1 a 4 imagens para conversão 3D.' },
      { status: 400 }
    );
  }

  const isMulti = rawImages.length > 1;
  const endpoint = isMulti
    ? 'https://api.meshy.ai/openapi/v1/multi-image-to-3d'
    : 'https://api.meshy.ai/openapi/v1/image-to-3d';

  const payload = isMulti
    ? {
        image_urls: rawImages,
        ai_model: 'meshy-6',
        enable_pbr: true,
        should_texture: true,
        remove_lighting: true,
        image_enhancement: true,
        target_formats: ['glb'],
      }
    : {
        image_url: rawImages[0],
        ai_model: 'meshy-6',
        enable_pbr: true,
        should_remesh: true,
        should_texture: true,
        topology: 'quad',
        target_polycount: 30000,
        remove_lighting: true,
        target_formats: ['glb'],
      };

  try {
    const upstream = await fetch(endpoint, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    const data = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      return Response.json(
        {
          configured: true,
          error: 'Meshy API',
          status: upstream.status,
          message: data?.message || 'Erro ao iniciar conversão 3D na Meshy AI.',
        },
        { status: upstream.status }
      );
    }

    return Response.json({
      configured: true,
      mode: isMulti ? 'multi' : 'single',
      taskId: data.result,
    });
  } catch {
    return Response.json(
      { error: 'Conexão', message: 'Falha ao conectar com serviço Meshy 3D.' },
      { status: 502 }
    );
  }
}

export async function GET(request: NextRequest) {
  const apiKey = process.env.MESHY_API_KEY;
  const { searchParams } = new URL(request.url);
  const downloadUrl = searchParams.get('downloadUrl');

  if (downloadUrl) {
    if (!isAllowedMeshyUrl(downloadUrl)) {
      return Response.json({ error: 'URL não autorizada' }, { status: 403 });
    }
    try {
      const upstream = await fetch(downloadUrl);
      if (!upstream.ok) {
        return Response.json({ error: 'Falha ao baixar GLB' }, { status: 502 });
      }
      const buf = await upstream.arrayBuffer();
      return new Response(buf, {
        status: 200,
        headers: {
          'Content-Type': 'model/gltf-binary',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    } catch {
      return Response.json({ error: 'Erro no download do GLB' }, { status: 502 });
    }
  }

  if (!apiKey) {
    return Response.json({ configured: false, mode: 'procedural_pbr' });
  }

  const taskId = searchParams.get('taskId') || '';
  const mode = searchParams.get('mode') === 'multi' ? 'multi-image-to-3d' : 'image-to-3d';
  if (!taskId) {
    return Response.json({ configured: true, mode: 'meshy' });
  }

  try {
    const res = await fetch(`https://api.meshy.ai/openapi/v1/${mode}/${encodeURIComponent(taskId)}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
    });
    const data = await res.json().catch(() => ({}));
    return Response.json({
      configured: true,
      status: data.status,
      progress: data.progress ?? 0,
      glbUrl: data.model_urls?.glb || null,
      error: data.task_error?.message || null,
    });
  } catch {
    return Response.json({ error: 'Erro ao consultar status Meshy' }, { status: 502 });
  }
}
