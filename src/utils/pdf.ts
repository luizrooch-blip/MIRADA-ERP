import { jsPDF } from 'jspdf';
import type { DocumentSnapshot, SystemSettings } from '../types/erp';
import { getPdfThemeColors } from './theme';

export type PdfThemeColors = ReturnType<typeof getPdfThemeColors>;

export interface LoadedImageAsset {
  dataUrl: string;
  width: number;
  height: number;
  format: 'PNG' | 'JPEG';
}

export interface PdfBranding {
  companyName: string;
  razaoSocial?: string;
  tagline: string;
  cnpj?: string;
  inscricaoEstadual?: string;
  address?: string;
  phone?: string;
  whatsapp?: string;
  email?: string;
  website?: string;
  socialMedia?: string;
  logoUrl?: string;
  docHeader?: string;
  docFooter?: string;
  docFinalMessage?: string;
  docSignature?: string;
  docNotes?: string;
  phrases?: string;
  theme: PdfThemeColors;
}

export interface EditorialHeaderMeta {
  documentTypeLabel: string;
  documentCode: string;
  issueDate: string;
  secondaryDateLabel?: string;
  secondaryDateValue?: string;
  statusLabel?: string;
  statusTone?: 'primary' | 'accent' | 'warning' | 'danger' | 'neutral';
  subtitle?: string;
}

export interface EditorialInfoCard {
  kicker: string;
  heading: string;
  lines: string[];
}

export interface EditorialTableColumn {
  header: string;
  width: number;
  align?: 'left' | 'center' | 'right';
  bold?: boolean;
}

export interface EditorialSummaryLine {
  label: string;
  value: string;
  tone?: 'default' | 'discount' | 'addition';
}

const TRANSPARENT_PIXEL =
  'data:image/png;base64,iVBOR0KGgoAAAANSUhEUgAAAAEAAAABCAAAAAA6fptVAAAACklEQVR42mP8DwABAQEAWk1vMwAAAABJRU5ErkJggg==';

export const PDF_MARGIN_X = 15;
export const PDF_PAGE_WIDTH = 210;
export const PDF_CONTENT_WIDTH = 180; // 210 - 15 - 15
export const PDF_RIGHT_X = 195;
export const PDF_FOOTER_LINE_Y = 283;
export const PDF_MAX_BODY_Y = 274;

/**
 * Formatação monetária padrão brasileiro (R$ 1.234,56)
 */
export function formatCurrencyBR(value: number | undefined | null): string {
  const safe = typeof value === 'number' && Number.isFinite(value) ? value : 0;
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(safe);
}

/**
 * Extrai iniciais de até 2 letras para monograma institucional quando não houver logo em imagem
 */
export function getBrandInitials(companyName: string): string {
  const words = (companyName || 'AS')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0 && !['de', 'da', 'do', 'dos', 'das', 'e'].includes(w.toLowerCase()));
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  return (companyName || 'AS').replace(/\s+/g, '').slice(0, 2).toUpperCase();
}

/**
 * Resolve a identidade visual e institucional para PDFs, refletindo automaticamente
 * todas as personalizações salvas nas Configurações do ERP.
 */
export function resolvePdfBranding(
  settings?: Partial<SystemSettings> | null,
  snapshot?: Partial<DocumentSnapshot> | null
): PdfBranding {
  const companyName =
    settings?.nomeFantasia?.trim() ||
    settings?.companyName?.trim() ||
    snapshot?.companyName?.trim() ||
    'Ateliê Sagrado';

  const tagline =
    settings?.systemTagline?.trim() ||
    settings?.slogan?.trim() ||
    snapshot?.tagline?.trim() ||
    'Gestão & Criação Artesanal';

  const primaryColor = settings?.primaryColor || snapshot?.primaryColor;
  const secondaryColor = settings?.secondaryColor || snapshot?.secondaryColor;
  const accentColor = settings?.accentColor || snapshot?.accentColor;

  return {
    companyName,
    razaoSocial: settings?.razaoSocial?.trim() || undefined,
    tagline,
    cnpj: settings?.cnpj?.trim() || snapshot?.cnpj?.trim() || undefined,
    inscricaoEstadual: settings?.inscricaoEstadual?.trim() || undefined,
    address: settings?.address?.trim() || snapshot?.address?.trim() || undefined,
    phone: settings?.phone?.trim() || snapshot?.phone?.trim() || undefined,
    whatsapp: settings?.whatsapp?.trim() || undefined,
    email: settings?.email?.trim() || snapshot?.email?.trim() || undefined,
    website: settings?.website?.trim() || undefined,
    socialMedia: settings?.socialMedia?.trim() || undefined,
    logoUrl: settings?.docLogo?.trim() || settings?.logo?.trim() || snapshot?.logo?.trim() || undefined,
    docHeader: settings?.docHeader?.trim() || undefined,
    docFooter: settings?.docFooter?.trim() || undefined,
    docFinalMessage: settings?.docFinalMessage?.trim() || undefined,
    docSignature: settings?.docSignature?.trim() || undefined,
    docNotes: settings?.docNotes?.trim() || undefined,
    phrases: settings?.phrases?.trim() || undefined,
    theme: getPdfThemeColors(primaryColor, secondaryColor, accentColor),
  };
}

/**
 * Carrega imagem/logotipo com dimensões naturais para renderização proporcional sem distorção.
 */
export const loadLogoWithDimensions = (logoUrl?: string): Promise<LoadedImageAsset | null> => {
  return new Promise((resolve) => {
    if (!logoUrl || logoUrl.trim() === '' || logoUrl === '📿') {
      resolve(null);
      return;
    }

    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(null);
      }
    }, 3000);

    const img = new Image();
    if (!logoUrl.startsWith('data:')) {
      img.crossOrigin = 'Anonymous';
    }
    img.onload = () => {
      if (resolved) return;
      clearTimeout(timeout);
      resolved = true;
      const w = img.naturalWidth || img.width || 100;
      const h = img.naturalHeight || img.height || 100;
      if (w <= 1 || h <= 1) {
        resolve(null);
        return;
      }
      if (logoUrl.startsWith('data:image/')) {
        const format: 'PNG' | 'JPEG' = logoUrl.startsWith('data:image/jpeg') || logoUrl.startsWith('data:image/jpg')
          ? 'JPEG'
          : 'PNG';
        resolve({ dataUrl: logoUrl, width: w, height: h, format });
        return;
      }
      try {
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve({
            dataUrl: canvas.toDataURL('image/png'),
            width: w,
            height: h,
            format: 'PNG',
          });
          return;
        }
      } catch (e) {
        console.warn('Canvas logo conversion failed', e);
      }
      resolve(null);
    };
    img.onerror = () => {
      if (resolved) return;
      clearTimeout(timeout);
      resolved = true;
      resolve(null);
    };
    img.src = logoUrl;
  });
};

/**
 * Mantido para retrocompatibilidade com chamadas existentes:
 * Converte a URL ou imagem do logo do ateliê em Base64 válido para jsPDF.
 */
export const loadLogoBase64 = async (logoUrl?: string): Promise<string> => {
  const asset = await loadLogoWithDimensions(logoUrl);
  return asset ? asset.dataUrl : TRANSPARENT_PIXEL;
};

/**
 * Converte uma URL de foto de insumo em Base64 para jsPDF com timeout e fallback visual elegante.
 */
export const loadItemImageBase64 = (imageUrl?: string, placeholderLabel = 'PEÇA'): Promise<string> => {
  return new Promise((resolve) => {
    const generateFallback = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = 160;
        canvas.height = 160;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.fillStyle = '#F8FAFC';
          ctx.fillRect(0, 0, 160, 160);

          ctx.strokeStyle = '#E2E8F0';
          ctx.lineWidth = 2;
          ctx.strokeRect(1, 1, 158, 158);

          ctx.fillStyle = '#F1F5F9';
          ctx.beginPath();
          ctx.arc(80, 68, 36, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#64748B';
          ctx.font = 'bold 28px Helvetica, Arial, sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          const initials = getBrandInitials(placeholderLabel || 'PC');
          ctx.fillText(initials, 80, 68);

          ctx.font = 'bold 11px Helvetica, Arial, sans-serif';
          ctx.fillStyle = '#94A3B8';
          ctx.fillText('SEM FOTO', 80, 124);

          return canvas.toDataURL('image/png');
        }
      } catch {
        // ignore
      }
      return TRANSPARENT_PIXEL;
    };

    if (!imageUrl || imageUrl.trim() === '' || imageUrl === '📿') {
      resolve(generateFallback());
      return;
    }

    if (imageUrl.startsWith('data:image/')) {
      resolve(imageUrl);
      return;
    }

    let resolved = false;
    const timeout = setTimeout(() => {
      if (!resolved) {
        resolved = true;
        resolve(generateFallback());
      }
    }, 2500);

    const img = new Image();
    img.crossOrigin = 'Anonymous';
    img.onload = function () {
      if (resolved) return;
      clearTimeout(timeout);
      resolved = true;
      try {
        const canvas = document.createElement('canvas');
        canvas.width = img.naturalWidth || img.width || 160;
        canvas.height = img.naturalHeight || img.height || 160;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          resolve(canvas.toDataURL('image/jpeg', 0.88));
          return;
        }
      } catch (e) {
        console.warn('Canvas conversion failed for item image', e);
      }
      resolve(generateFallback());
    };
    img.onerror = function () {
      if (resolved) return;
      clearTimeout(timeout);
      resolved = true;
      resolve(generateFallback());
    };
    img.src = imageUrl;
  });
};

/**
 * Desenha cabeçalho editorial institucional completo (identidade visual, logo/monograma,
 * dados fiscais/contato e bloco de identificação documental).
 */
export function drawEditorialHeader(
  doc: jsPDF,
  branding: PdfBranding,
  meta: EditorialHeaderMeta,
  logoAsset?: LoadedImageAsset | null,
  compact = false
): number {
  const { primaryRgb, secondaryRgb, accentRgb, lightRgb, titleRgb } = branding.theme;

  // Faixa superior dupla de assinatura visual
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.rect(PDF_MARGIN_X, 11, PDF_CONTENT_WIDTH, 1.8, 'F');
  doc.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
  doc.rect(PDF_MARGIN_X, 13.1, PDF_CONTENT_WIDTH, 0.5, 'F');

  const topY = 17.5;

  // Bloco esquerdo: Logotipo proporcional ou monograma vetorial + Dados do Ateliê
  let textStartX = PDF_MARGIN_X;
  const maxLogoW = compact ? 13 : 18;
  const maxLogoH = compact ? 13 : 17;

  if (logoAsset && logoAsset.dataUrl) {
    const ratio = Math.min(maxLogoW / logoAsset.width, maxLogoH / logoAsset.height);
    const drawW = Math.max(6, logoAsset.width * ratio);
    const drawH = Math.max(6, logoAsset.height * ratio);
    const boxY = topY + (maxLogoH - drawH) / 2;
    try {
      doc.addImage(logoAsset.dataUrl, logoAsset.format, PDF_MARGIN_X, boxY, drawW, drawH);
      textStartX = PDF_MARGIN_X + drawW + 4.5;
    } catch {
      textStartX = PDF_MARGIN_X;
    }
  } else {
    const badgeSize = compact ? 11.5 : 14;
    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.roundedRect(PDF_MARGIN_X, topY, badgeSize, badgeSize, 2.5, 2.5, 'F');
    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(compact ? 9 : 11);
    doc.text(getBrandInitials(branding.companyName), PDF_MARGIN_X + badgeSize / 2, topY + badgeSize / 2 + 1.2, {
      align: 'center',
    });
    textStartX = PDF_MARGIN_X + badgeSize + 4;
  }

  const rightBoxW = 64;
  const rightBoxX = PDF_RIGHT_X - rightBoxW;
  const leftMaxW = Math.max(55, rightBoxX - textStartX - 5);

  let leftY = topY + 4;
  doc.setTextColor(15, 23, 42);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(compact ? 12.5 : 15);
  const nameLines = doc.splitTextToSize(branding.companyName, leftMaxW);
  doc.text(nameLines.slice(0, 2), textStartX, leftY);
  leftY += (Math.min(nameLines.length, 2) - 1) * (compact ? 4.5 : 5.5) + 4;

  // Tagline / Kicker institucional
  const subtitleLine = branding.docHeader || branding.tagline;
  if (subtitleLine) {
    doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.5);
    const tagLines = doc.splitTextToSize(subtitleLine.toUpperCase(), leftMaxW);
    doc.text(tagLines[0] || '', textStartX, leftY);
    leftY += 3.8;
  }

  if (!compact) {
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.6);
    doc.setTextColor(71, 85, 105);

    const docIds: string[] = [];
    if (branding.cnpj) docIds.push(`CNPJ: ${branding.cnpj}`);
    if (branding.inscricaoEstadual) docIds.push(`IE: ${branding.inscricaoEstadual}`);
    if (docIds.length > 0) {
      doc.text(docIds.join('  •  '), textStartX, leftY);
      leftY += 3.6;
    }

    if (branding.address) {
      const addrLines = doc.splitTextToSize(branding.address, leftMaxW);
      doc.text(addrLines.slice(0, 2), textStartX, leftY);
      leftY += Math.min(addrLines.length, 2) * 3.5;
    }

    const contacts: string[] = [];
    if (branding.phone) contacts.push(`Tel: ${branding.phone}`);
    if (branding.whatsapp && branding.whatsapp !== branding.phone) contacts.push(`WhatsApp: ${branding.whatsapp}`);
    if (branding.email) contacts.push(branding.email);
    if (branding.website) contacts.push(branding.website);

    if (contacts.length > 0) {
      const contactLines = doc.splitTextToSize(contacts.join('  •  '), leftMaxW);
      doc.setTextColor(100, 116, 139);
      doc.text(contactLines.slice(0, 2), textStartX, leftY);
      leftY += Math.min(contactLines.length, 2) * 3.5;
    }
  }

  // Bloco direito: Card editorial de identificação do documento
  let rightBoxH = compact ? 15 : 22;
  if (!compact && (meta.secondaryDateValue || meta.statusLabel)) rightBoxH += 4.5;
  if (!compact && meta.secondaryDateValue && meta.statusLabel) rightBoxH += 4;

  doc.setFillColor(248, 250, 252);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(rightBoxX, topY, rightBoxW, rightBoxH, 2, 2, 'FD');

  // Barra lateral colorida no box do documento
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.rect(rightBoxX, topY, 1.4, rightBoxH, 'F');

  let rY = topY + 4.4;
  doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(6.8);
  doc.text(meta.documentTypeLabel.toUpperCase(), PDF_RIGHT_X - 3.5, rY, { align: 'right' });

  rY += 5.2;
  doc.setTextColor(15, 23, 42);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(meta.documentCode, PDF_RIGHT_X - 3.5, rY, { align: 'right' });

  rY += 4.4;
  doc.setFont('Helvetica', 'normal');
  doc.setFontSize(7.5);
  doc.setTextColor(100, 116, 139);
  doc.text(`Emissão: ${meta.issueDate}`, PDF_RIGHT_X - 3.5, rY, { align: 'right' });

  if (!compact && meta.secondaryDateLabel && meta.secondaryDateValue) {
    rY += 3.9;
    doc.text(`${meta.secondaryDateLabel}: ${meta.secondaryDateValue}`, PDF_RIGHT_X - 3.5, rY, { align: 'right' });
  }

  if (!compact && meta.statusLabel) {
    rY += 4.2;
    const tone = meta.statusTone || 'accent';
    if (tone === 'danger') {
      doc.setTextColor(190, 18, 60);
    } else if (tone === 'warning') {
      doc.setTextColor(180, 83, 9);
    } else if (tone === 'primary') {
      doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
    } else if (tone === 'neutral') {
      doc.setTextColor(71, 85, 105);
    } else {
      doc.setTextColor(accentRgb[0], accentRgb[1], accentRgb[2]);
    }
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.4);
    doc.text(meta.statusLabel.toUpperCase(), PDF_RIGHT_X - 3.5, rY, { align: 'right' });
  }

  if (compact && meta.subtitle) {
    doc.setTextColor(100, 116, 139);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.3);
    doc.text(meta.subtitle, textStartX, leftY);
  }

  const bottomY = Math.max(leftY + 2, topY + rightBoxH + 3);
  doc.setDrawColor(lightRgb[0], lightRgb[1], lightRgb[2]);
  doc.setLineWidth(0.5);
  doc.line(PDF_MARGIN_X, bottomY, PDF_RIGHT_X, bottomY);

  return bottomY + 5;
}

/**
 * Renderiza grade com 1 ou 2 blocos de informações (Destinatário / Condições Comerciais / Entrega).
 */
export function drawPartyInfoGrid(
  doc: jsPDF,
  theme: PdfThemeColors,
  leftCard: EditorialInfoCard,
  rightCard: EditorialInfoCard | null,
  startY: number
): number {
  const { titleRgb } = theme;
  const gap = 5;
  const cardW = rightCard ? (PDF_CONTENT_WIDTH - gap) / 2 : PDF_CONTENT_WIDTH;

  const measureCard = (card: EditorialInfoCard, w: number) => {
    const innerW = w - 8;
    const headLines = doc.splitTextToSize(card.heading || '-', innerW);
    const wrappedDetails: string[] = [];
    card.lines.forEach((line) => {
      if (line && line.trim()) {
        wrappedDetails.push(...doc.splitTextToSize(line, innerW));
      }
    });
    const height = 10 + Math.min(headLines.length, 2) * 4.5 + wrappedDetails.length * 4 + 3;
    return { headLines: headLines.slice(0, 2), wrappedDetails, height };
  };

  const leftMeasured = measureCard(leftCard, cardW);
  const rightMeasured = rightCard ? measureCard(rightCard, cardW) : null;
  const boxH = Math.max(leftMeasured.height, rightMeasured?.height ?? 0, 22);

  const renderBox = (
    card: EditorialInfoCard,
    measured: { headLines: string[]; wrappedDetails: string[] },
    x: number,
    w: number
  ) => {
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(x, startY, w, boxH, 2, 2, 'FD');

    let cy = startY + 5;
    doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(card.kicker.toUpperCase(), x + 4, cy);

    cy += 4.8;
    doc.setTextColor(15, 23, 42);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(10);
    doc.text(measured.headLines, x + 4, cy);
    cy += measured.headLines.length * 4.4 + 0.8;

    doc.setTextColor(71, 85, 105);
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.2);
    measured.wrappedDetails.forEach((line) => {
      doc.text(line, x + 4, cy);
      cy += 4;
    });
  };

  renderBox(leftCard, leftMeasured, PDF_MARGIN_X, cardW);
  if (rightCard && rightMeasured) {
    renderBox(rightCard, rightMeasured, PDF_MARGIN_X + cardW + gap, cardW);
  }

  return startY + boxH + 6;
}

/**
 * Desenha tabela comercial profissional com quebra automática de página e repetição de cabeçalho.
 */
export function drawEditorialTable(
  doc: jsPDF,
  branding: PdfBranding,
  columns: EditorialTableColumn[],
  rows: string[][],
  startY: number,
  onNewPage: () => number
): number {
  const { primaryRgb, secondaryRgb } = branding.theme;
  let y = startY;

  const drawColumnHeader = (headerY: number) => {
    doc.setFillColor(secondaryRgb[0], secondaryRgb[1], secondaryRgb[2]);
    doc.roundedRect(PDF_MARGIN_X, headerY, PDF_CONTENT_WIDTH, 7.5, 1.5, 1.5, 'F');
    // Filete inferior primário para identidade do ateliê
    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.rect(PDF_MARGIN_X, headerY + 6.9, PDF_CONTENT_WIDTH, 0.7, 'F');

    doc.setTextColor(255, 255, 255);
    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.6);

    let colX = PDF_MARGIN_X;
    columns.forEach((col) => {
      const pad = 2.5;
      if (col.align === 'right') {
        doc.text(col.header.toUpperCase(), colX + col.width - pad, headerY + 4.9, { align: 'right' });
      } else if (col.align === 'center') {
        doc.text(col.header.toUpperCase(), colX + col.width / 2, headerY + 4.9, { align: 'center' });
      } else {
        doc.text(col.header.toUpperCase(), colX + pad, headerY + 4.9);
      }
      colX += col.width;
    });

    return headerY + 8.5;
  };

  y = drawColumnHeader(y);

  rows.forEach((row, rowIdx) => {
    const wrappedCells = columns.map((col, ci) => {
      const val = row[ci] ?? '';
      return doc.splitTextToSize(val, Math.max(10, col.width - 5));
    });
    const maxLines = Math.max(1, ...wrappedCells.map((lines) => lines.length));
    const rowH = Math.max(7.8, maxLines * 4 + 3.4);

    if (y + rowH > PDF_MAX_BODY_Y) {
      doc.addPage();
      y = onNewPage();
      y = drawColumnHeader(y);
    }

    if (rowIdx % 2 === 1) {
      doc.setFillColor(248, 250, 252);
      doc.rect(PDF_MARGIN_X, y, PDF_CONTENT_WIDTH, rowH, 'F');
    }

    let colX = PDF_MARGIN_X;
    columns.forEach((col, ci) => {
      const lines = wrappedCells[ci];
      const pad = 2.5;
      doc.setFont('Helvetica', col.bold ? 'bold' : 'normal');
      doc.setFontSize(8.4);
      doc.setTextColor(col.bold ? 15 : 51, col.bold ? 23 : 65, col.bold ? 42 : 85);

      const textY = y + 4.8;
      if (col.align === 'right') {
        doc.text(lines[0] || '', colX + col.width - pad, textY, { align: 'right' });
      } else if (col.align === 'center') {
        doc.text(lines[0] || '', colX + col.width / 2, textY, { align: 'center' });
      } else {
        doc.text(lines, colX + pad, textY);
      }
      colX += col.width;
    });

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.2);
    doc.line(PDF_MARGIN_X, y + rowH, PDF_RIGHT_X, y + rowH);

    y += rowH;
  });

  return y + 5;
}

/**
 * Desenha quadro financeiro de totais alinhado à direita com destaque para valor líquido.
 */
export function drawFinancialSummaryBox(
  doc: jsPDF,
  branding: PdfBranding,
  lines: EditorialSummaryLine[],
  grandTotalLabel: string,
  grandTotalValue: string,
  startY: number,
  onNewPage?: () => number,
  leftNote?: { title: string; text: string }
): number {
  const { primaryRgb, lightRgb, titleRgb } = branding.theme;
  const boxW = 82;
  const boxX = PDF_RIGHT_X - boxW;
  const estimatedH = lines.length * 6 + 16;

  let y = startY;
  if (y + estimatedH > PDF_MAX_BODY_Y && onNewPage) {
    doc.addPage();
    y = onNewPage();
  }

  // Card opcional à esquerda (ex.: condições comerciais ou prazo)
  if (leftNote && leftNote.text.trim()) {
    const leftW = PDF_CONTENT_WIDTH - boxW - 8;
    const noteLines = doc.splitTextToSize(leftNote.text, leftW - 8);
    const noteH = Math.max(estimatedH, 10 + noteLines.length * 4);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(PDF_MARGIN_X, y, leftW, noteH, 2, 2, 'FD');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7);
    doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
    doc.text(leftNote.title.toUpperCase(), PDF_MARGIN_X + 4, y + 5);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(noteLines, PDF_MARGIN_X + 4, y + 9.8);
  }

  doc.setFillColor(255, 255, 255);
  doc.setDrawColor(226, 232, 240);
  doc.setLineWidth(0.25);
  doc.roundedRect(boxX, y, boxW, estimatedH, 2, 2, 'FD');

  let curY = y + 5.8;
  lines.forEach((line) => {
    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8.5);
    if (line.tone === 'discount') {
      doc.setTextColor(190, 18, 60);
    } else if (line.tone === 'addition') {
      doc.setTextColor(5, 150, 105);
    } else {
      doc.setTextColor(100, 116, 139);
    }
    doc.text(line.label, boxX + 4, curY);
    doc.setFont('Helvetica', 'bold');
    doc.text(line.value, PDF_RIGHT_X - 4, curY, { align: 'right' });
    curY += 6;
  });

  // Faixa de Total Geral com cor do tema
  const totalBarY = y + lines.length * 6 + 2.5;
  doc.setFillColor(lightRgb[0], lightRgb[1], lightRgb[2]);
  doc.rect(boxX + 0.5, totalBarY, boxW - 1, 12.5, 'F');
  doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
  doc.rect(boxX + 0.5, totalBarY, boxW - 1, 0.8, 'F');

  doc.setTextColor(titleRgb[0], titleRgb[1], titleRgb[2]);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8.5);
  doc.text(grandTotalLabel.toUpperCase(), boxX + 4, totalBarY + 7.6);

  doc.setTextColor(15, 23, 42);
  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(grandTotalValue, PDF_RIGHT_X - 4, totalBarY + 7.8, { align: 'right' });

  return y + estimatedH + 8;
}

/**
 * Desenha observações, mensagem institucional de encerramento e linha formal de assinatura.
 */
export function drawEditorialNotesAndSignature(
  doc: jsPDF,
  branding: PdfBranding,
  startY: number,
  options?: {
    extraNotes?: string;
    defaultFinalMessage?: string;
    defaultSignatureLabel?: string;
  },
  onNewPage?: () => number
): number {
  let y = startY;
  const notesParts = [branding.docNotes, options?.extraNotes].filter((v) => Boolean(v && v.trim()));
  const combinedNotes = notesParts.join('\n');

  if (combinedNotes) {
    const wrappedNotes = doc.splitTextToSize(combinedNotes, PDF_CONTENT_WIDTH - 8);
    const notesH = 9 + wrappedNotes.length * 4 + 3;
    if (y + notesH > PDF_MAX_BODY_Y && onNewPage) {
      doc.addPage();
      y = onNewPage();
    }

    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.25);
    doc.roundedRect(PDF_MARGIN_X, y, PDF_CONTENT_WIDTH, notesH, 2, 2, 'FD');

    doc.setFont('Helvetica', 'bold');
    doc.setFontSize(7.2);
    doc.setTextColor(branding.theme.titleRgb[0], branding.theme.titleRgb[1], branding.theme.titleRgb[2]);
    doc.text('OBSERVAÇÕES E CONDIÇÕES GERAIS', PDF_MARGIN_X + 4, y + 5.2);

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(wrappedNotes, PDF_MARGIN_X + 4, y + 9.8);
    y += notesH + 6;
  }

  const finalMsg = branding.docFinalMessage || branding.phrases || options?.defaultFinalMessage;
  const sigBlockHeight = (finalMsg ? 12 : 0) + 22;
  if (y + sigBlockHeight > PDF_MAX_BODY_Y && onNewPage) {
    doc.addPage();
    y = onNewPage();
  }

  if (finalMsg) {
    doc.setFont('Helvetica', 'italic');
    doc.setFontSize(8.8);
    doc.setTextColor(71, 85, 105);
    const msgLines = doc.splitTextToSize(`"${finalMsg}"`, 160);
    doc.text(msgLines, PDF_PAGE_WIDTH / 2, y + 2, { align: 'center' });
    y += msgLines.length * 4.2 + 6;
  }

  y += 10;
  doc.setDrawColor(148, 163, 184);
  doc.setLineWidth(0.3);
  doc.line(68, y, 142, y);

  doc.setFont('Helvetica', 'bold');
  doc.setFontSize(8);
  doc.setTextColor(51, 65, 85);
  doc.text(
    branding.docSignature || options?.defaultSignatureLabel || `${branding.companyName} — Responsável`,
    PDF_PAGE_WIDTH / 2,
    y + 4.5,
    { align: 'center' }
  );

  return y + 10;
}

/**
 * Aplica rodapé institucional padronizado e paginação ("Página X de Y") em todas as páginas do documento.
 */
export function finalizeEditorialPdf(
  doc: jsPDF,
  branding: PdfBranding,
  documentCode?: string
): void {
  const totalPages = doc.getNumberOfPages();
  const { primaryRgb } = branding.theme;
  const footerLeft =
    branding.docFooter ||
    `${branding.companyName}${branding.cnpj ? ` · CNPJ ${branding.cnpj}` : ''} · Documento comercial emitido eletronicamente`;

  for (let p = 1; p <= totalPages; p++) {
    doc.setPage(p);

    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.3);
    doc.line(PDF_MARGIN_X, PDF_FOOTER_LINE_Y, PDF_RIGHT_X, PDF_FOOTER_LINE_Y);

    doc.setFillColor(primaryRgb[0], primaryRgb[1], primaryRgb[2]);
    doc.rect(PDF_MARGIN_X, PDF_FOOTER_LINE_Y - 0.3, 18, 0.7, 'F');

    doc.setFont('Helvetica', 'normal');
    doc.setFontSize(7.2);
    doc.setTextColor(100, 116, 139);
    const leftTruncated = doc.splitTextToSize(footerLeft, 132)[0] || '';
    doc.text(leftTruncated, PDF_MARGIN_X, 288.2);

    const rightText = documentCode
      ? `${documentCode}  •  Página ${p} de ${totalPages}`
      : `Página ${p} de ${totalPages}`;
    doc.setFont('Helvetica', 'bold');
    doc.setTextColor(71, 85, 105);
    doc.text(rightText, PDF_RIGHT_X, 288.2, { align: 'right' });
  }
}
