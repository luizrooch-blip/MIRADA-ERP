import { GoogleGenAI } from '@google/genai';
import { authenticateRequest, checkRole, writeAuditLog } from '../../../../lib/server/erp-backend';
import { getTodayLocalIso } from '../../../../utils/date';

function extractBase64Payload(input: string): { mimeType: string; data: string } {
  const dataUriMatch = input.match(/^data:([a-zA-Z0-9/+.-]+);base64,(.+)$/s);
  if (dataUriMatch) {
    return {
      mimeType: dataUriMatch[1].toLowerCase(),
      data: dataUriMatch[2].trim(),
    };
  }
  return {
    mimeType: 'image/jpeg',
    data: input.trim(),
  };
}

export async function POST(request: Request) {
  const { user, tenantId, db, errorResponse } = authenticateRequest(request);
  if (errorResponse) return errorResponse;
  const roleError = checkRole(user, ['VENDEDOR', 'ADMIN']);
  if (roleError) return roleError;

  const { imageBase64 } = await request.json().catch(() => ({}));
  if (!imageBase64 || typeof imageBase64 !== 'string') {
    return Response.json(
      { error: 'Bad Request', message: 'Nenhuma imagem ou PDF em formato base64 fornecida.' },
      { status: 400 }
    );
  }

  const { mimeType, data: rawBase64 } = extractBase64Payload(imageBase64);

  const geminiKey = process.env.GEMINI_API_KEY;
  if (!geminiKey) {
    await new Promise((resolve) => setTimeout(resolve, 1200));
    const fallbackOCR = {
      vendorName: 'Beads & Cristais Importações',
      date: getTodayLocalIso(),
      totalAmount: 145.8,
      category: 'materiais',
      items: [
        { name: 'Pérola de Vidro Branca 8mm (pote 250g)', quantity: 2, unit: 'unidade', unitPrice: 35.0, totalPrice: 70.0 },
        { name: 'Contra-pino folheado a ouro 3cm (pct 100un)', quantity: 1, unit: 'unidade', unitPrice: 42.5, totalPrice: 42.5 },
        { name: 'Crucifixo Barroco banhado a Ouro', quantity: 1, unit: 'unidade', unitPrice: 33.3, totalPrice: 33.3 },
      ],
    };

    return Response.json({
      success: true,
      data: fallbackOCR,
      note: 'Modo de Demonstração (Simulado pela IA local). Configure GEMINI_API_KEY nos segredos para utilizar a inteligência ao vivo!',
    });
  }

  try {
    const ai = new GoogleGenAI({
      apiKey: geminiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: [
        {
          inlineData: {
            mimeType,
            data: rawBase64,
          },
        },
        'Analise esta foto de nota fiscal, recibo ou cupom de compra de materiais ou produtos para o nosso Ateliê. Extraia em formato JSON legível os dados com a seguinte estrutura de chaves exatas:\n' +
          '{\n' +
          '  "vendorName": "Nome do estabelecimento/fornecedor (string)",\n' +
          '  "date": "Data da compra em formato YYYY-MM-DD (string)",\n' +
          '  "totalAmount": Valor total pago (number),\n' +
          '  "category": "Uma das quatro categorias: \'materiais\', \'embalagens\', \'ferramentas\' ou \'indireto\' (string)",\n' +
          '  "items": [\n' +
          '    {\n' +
          '      "name": "Nome do item/material (string)",\n' +
          '      "quantity": Quantidade (number),\n' +
          '      "unit": "unidade" ou "grama" ou "pacote" (string),\n' +
          '      "unitPrice": Valor unitário (number),\n' +
          '      "totalPrice": Valor total do item (number)\n' +
          '    }\n' +
          '  ]\n' +
          '}\n' +
          'Retorne exclusivamente o JSON, sem markdown ou caracteres extras.',
      ],
      config: { responseMimeType: 'application/json' },
    });

    const jsonText = response.text || '';
    const cleanJson = jsonText.trim().replace(/^```json/, '').replace(/```$/, '').trim();
    const parsedData = JSON.parse(cleanJson);

    writeAuditLog(
      db,
      user.email,
      'OCR Recibo Efetuado',
      `Lido comprovante de ${parsedData.vendorName} no valor de R$ ${parsedData.totalAmount}`,
      tenantId
    );
    return Response.json({ success: true, data: parsedData });
  } catch (error: any) {
    return Response.json(
      {
        error: 'AI_OCR_ERROR',
        message: 'Falha ao processar o recibo via Inteligência Artificial. Verifique a nitidez da imagem.',
        details: error?.message,
      },
      { status: 500 }
    );
  }
}
