import { InventoryItem, SystemSettings } from '../../types/erp';
import {
  RosaryTemplate,
  StudioBeadShape,
  StudioBomItem,
  StudioCatalogMaterial,
  StudioComponentRole,
  StudioMaterialConfig,
  StudioMaterialFinish,
  StudioPersonalization,
  StudioRosarySlots,
  StudioRulesConfig,
} from '../../types/studio';
import { calculateOfficialProductPrice } from '../../utils/costing';
import { getExactMathematicalFactor } from '../../utils/units';

export const DEFAULT_ROSARY_TEMPLATES: RosaryTemplate[] = [
  {
    id: 'tpl_mariano_tradicional',
    name: 'Terço Mariano Tradicional',
    subtitle: '5 Mistérios · 59 Contas',
    description:
      'Estrutura clássica completa com 5 dezenas de Ave-Marias, 6 contas de Pai-Nosso, entremeio central e crucifixo.',
    decadesCount: 5,
    avePerDecade: 10,
    stemAveCount: 3,
    stemPaiCount: 2,
    includeSpacers: false,
    cordMetersPerUnit: 1.8,
    estimatedMinutes: 45,
    enabled: true,
  },
  {
    id: 'tpl_noiva_luxo',
    name: 'Terço de Noiva & Gala',
    subtitle: '5 Mistérios · Com Separadores',
    description:
      'Composição refinada com tulipas ou separadores decorativos ladeando cada conta dos mistérios para destaque cerimonial.',
    decadesCount: 5,
    avePerDecade: 10,
    stemAveCount: 3,
    stemPaiCount: 2,
    includeSpacers: true,
    cordMetersPerUnit: 2.2,
    estimatedMinutes: 65,
    enabled: true,
  },
  {
    id: 'tpl_dezena_mao',
    name: 'Dezena / Terço de Mão',
    subtitle: '1 Mistério · 11 Contas',
    description:
      'Modelo compacto com uma dezena completa, entremeio ou medalha e crucifixo para uso diário ou lembrança sacra.',
    decadesCount: 1,
    avePerDecade: 10,
    stemAveCount: 0,
    stemPaiCount: 1,
    includeSpacers: false,
    cordMetersPerUnit: 0.6,
    estimatedMinutes: 20,
    enabled: true,
  },
  {
    id: 'tpl_sacerdotal',
    name: 'Terço Sacerdotal / Franciscano',
    subtitle: '5 Mistérios · Estrutura Robusta',
    description:
      'Proporção reforçada para contas maiores (8–12 mm), cordão ou corrente resistente e crucifixo de destaque.',
    decadesCount: 5,
    avePerDecade: 10,
    stemAveCount: 3,
    stemPaiCount: 2,
    includeSpacers: true,
    cordMetersPerUnit: 2.0,
    estimatedMinutes: 55,
    enabled: true,
  },
];

export const DEFAULT_STUDIO_RULES: StudioRulesConfig = {
  enabled: true,
  showPrices: true,
  allowCustomEngraving: true,
  maxEngravingChars: 36,
  allowPerDecadeCustomization: true,
  allowCustomSizeOverride: true,
  minBeadMm: 4,
  maxBeadMm: 14,
  defaultMarginPercent: 55,
  defaultLaborHourlyRate: 30,
  atelierWelcomeMessage:
    'Idealize seu terço exclusivo escolhendo contas, entremeios, crucifixos e acabamentos reais disponíveis em nosso ateliê.',
  requireLoginToSave: false,
};

export function inferComponentRole(item: InventoryItem): StudioComponentRole {
  const haystack = `${item.category || ''} ${item.name || ''} ${item.materialType || ''} ${item.description || ''}`.toLowerCase();
  if (haystack.includes('crucifix') || haystack.includes('cruz')) return 'crucifixo';
  if (haystack.includes('entremeio') || haystack.includes('medalha') || haystack.includes('passador')) return 'entremeio';
  if (haystack.includes('separador') || haystack.includes('tulipa') || haystack.includes('rondel') || haystack.includes('strass'))
    return 'separador';
  if (
    haystack.includes('fio') ||
    haystack.includes('cord') ||
    haystack.includes('corrente') ||
    haystack.includes('elo') ||
    haystack.includes('nylon') ||
    haystack.includes('poliamida') ||
    item.stockUnit === 'metro' ||
    item.unit === 'metro'
  ) {
    return 'fio_corrente';
  }
  if (haystack.includes('embalag') || haystack.includes('estojo') || haystack.includes('caixa') || haystack.includes('saquinho'))
    return 'embalagem';
  if (haystack.includes('pai nosso') || haystack.includes('pai-nosso') || haystack.includes('mistério') || haystack.includes('misterio') || haystack.includes('10 mm') || haystack.includes('10mm') || haystack.includes('12 mm') || haystack.includes('12mm'))
    return 'pai_nosso';
  return 'ave_maria';
}

export function inferMaterialFinish(item: InventoryItem, role: StudioComponentRole): StudioMaterialFinish {
  const haystack = `${item.name || ''} ${item.materialType || ''} ${item.description || ''}`.toLowerCase();
  if (haystack.includes('pérola') || haystack.includes('perola') || haystack.includes('abs')) return 'perola';
  if (haystack.includes('cristal') || haystack.includes('vidro') || haystack.includes('tcheco') || haystack.includes('checo'))
    return 'cristal';
  if (haystack.includes('ouro velho') || haystack.includes('envelhecid') || haystack.includes('bronze') || haystack.includes('antigo'))
    return 'metal_envelhecido';
  if (haystack.includes('prata') || haystack.includes('níquel') || haystack.includes('niquel') || haystack.includes('inox') || haystack.includes('aço'))
    return 'metal_prata';
  if (haystack.includes('ouro') || haystack.includes('dourad') || haystack.includes('folhead') || haystack.includes('latão'))
    return 'metal_dourado';
  if (haystack.includes('madeira') || haystack.includes('imbuia') || haystack.includes('oliveira') || haystack.includes('jacarand'))
    return 'madeira';
  if (haystack.includes('hematita') || haystack.includes('pedra') || haystack.includes('ônix') || haystack.includes('onix') || haystack.includes('ágata') || haystack.includes('agata') || haystack.includes('quartzo'))
    return 'pedra_natural';
  if (role === 'fio_corrente') {
    return haystack.includes('corrente') || haystack.includes('elo') ? 'corrente' : 'cordao';
  }
  if (role === 'crucifixo' || role === 'entremeio' || role === 'separador') return 'metal_dourado';
  return 'resina';
}

export function inferBeadShape(item: InventoryItem, role: StudioComponentRole): StudioBeadShape {
  const haystack = `${item.name || ''} ${item.description || ''} ${item.materialType || ''}`.toLowerCase();
  if (role === 'crucifixo') return 'cross';
  if (role === 'entremeio') return 'medal';
  if (role === 'separador') return 'rondelle';
  if (role === 'fio_corrente') return 'cord';
  if (haystack.includes('facetad') || haystack.includes('cristal')) return 'faceted';
  if (haystack.includes('barroc')) return 'baroque';
  if (haystack.includes('oval') || haystack.includes('arroz')) return 'oval';
  if (haystack.includes('cilindr') || haystack.includes('tubo')) return 'cylinder';
  return 'sphere';
}

export function inferBeadSizeMm(item: InventoryItem, role: StudioComponentRole): number {
  const match = `${item.dimensions || ''} ${item.name || ''}`.match(/(\d+(?:[.,]\d+)?)\s*mm/i);
  if (match) {
    const val = parseFloat(match[1].replace(',', '.'));
    if (!Number.isNaN(val) && val > 0 && val <= 80) return val;
  }
  if (role === 'pai_nosso') return 10;
  if (role === 'ave_maria') return 8;
  if (role === 'separador') return 5;
  if (role === 'crucifixo') return 45;
  if (role === 'entremeio') return 22;
  return 8;
}

export function inferColorInfo(item: InventoryItem, finish: StudioMaterialFinish): { hexColor: string; colorName: string } {
  const haystack = `${item.name || ''} ${item.description || ''} ${item.materialType || ''}`.toLowerCase();
  const colorRules: Array<{ keys: string[]; hex: string; label: string }> = [
    { keys: ['branc', 'leitoso', 'marfim', 'off-white'], hex: '#F6F3EC', label: 'Branco Pérola' },
    { keys: ['creme', 'champanhe', 'bege', 'nude'], hex: '#E8D9C0', label: 'Champanhe' },
    { keys: ['rosa', 'rosé', 'rose'], hex: '#E6A8B8', label: 'Rosé' },
    { keys: ['azul', 'safira', 'celeste', 'marinho'], hex: '#3B6E9C', label: 'Azul Sacro' },
    { keys: ['verde', 'esmeralda', 'oliva'], hex: '#357A58', label: 'Verde Esmeralda' },
    { keys: ['vermelh', 'rubi', 'vinho', 'bordô', 'terracota'], hex: '#9E3B33', label: 'Rubi / Bordô' },
    { keys: ['roxo', 'ametista', 'lilás', 'violeta'], hex: '#6E4A8E', label: 'Ametista' },
    { keys: ['preto', 'ônix', 'onix', 'grafite', 'hematita'], hex: '#2B2B30', label: 'Ônix / Grafite' },
    { keys: ['marrom', 'imbuia', 'café', 'madeira', 'castanho'], hex: '#6E472B', label: 'Imbuia' },
    { keys: ['prata', 'pratead', 'níquel', 'niquel', 'inox'], hex: '#C7CDD4', label: 'Prata' },
    { keys: ['envelhecid', 'bronze', 'antigo'], hex: '#8E7144', label: 'Ouro Envelhecido' },
    { keys: ['ouro', 'dourad', 'âmbar', 'ambar'], hex: '#D4A039', label: 'Dourado' },
    { keys: ['cristal', 'transparente', 'aurora'], hex: '#EEF4F9', label: 'Cristal' },
  ];
  for (const rule of colorRules) {
    if (rule.keys.some((k) => haystack.includes(k))) {
      return { hexColor: rule.hex, colorName: rule.label };
    }
  }
  switch (finish) {
    case 'perola':
      return { hexColor: '#F5F0E6', colorName: 'Pérola Natural' };
    case 'cristal':
      return { hexColor: '#E9F2FA', colorName: 'Cristal Translúcido' };
    case 'metal_dourado':
      return { hexColor: '#D4A039', colorName: 'Ouro 18k' };
    case 'metal_prata':
      return { hexColor: '#C9CFD6', colorName: 'Prata' };
    case 'metal_envelhecido':
      return { hexColor: '#8A6E43', colorName: 'Ouro Velho' };
    case 'madeira':
      return { hexColor: '#724B2D', colorName: 'Madeira Nobre' };
    case 'pedra_natural':
      return { hexColor: '#3D4249', colorName: 'Pedra Natural' };
    default:
      return { hexColor: '#D4A039', colorName: 'Clássico' };
  }
}

export function buildStudioCatalogMaterial(
  item: InventoryItem,
  config: StudioMaterialConfig | undefined,
  availableStock: number,
  rules: StudioRulesConfig,
  settings?: Partial<SystemSettings>
): StudioCatalogMaterial {
  const role = config?.role || inferComponentRole(item);
  const finish = config?.finish || inferMaterialFinish(item, role);
  const shape = config?.shape || inferBeadShape(item, role);
  const beadSizeMm = config?.beadSizeMm || inferBeadSizeMm(item, role);
  const inferredColor = inferColorInfo(item, finish);

  const stockStatus: StudioCatalogMaterial['stockStatus'] =
    availableStock <= 0
      ? 'out_of_stock'
      : availableStock <= Math.max(1, item.minQuantity || 5)
      ? 'low'
      : 'available';

  let estimatedUnitPrice: number | undefined;
  if (rules.showPrices) {
    const margin = rules.defaultMarginPercent ?? settings?.defaultMarginPercent ?? 55;
    const tax = settings?.taxPercent ?? 6;
    const pricing = calculateOfficialProductPrice({
      manufacturingCost: item.unitValue || 0,
      allocatedFixedCosts: 0,
      variableTaxesPercent: tax,
      targetMarginPercent: Math.min(80, Math.max(10, margin)),
    });
    estimatedUnitPrice = pricing.suggestedPrice;
  }

  return {
    id: item.id,
    code: item.code,
    name: item.name,
    displayName: config?.displayName?.trim() || item.name,
    category: item.category,
    role,
    finish,
    shape,
    beadSizeMm,
    hexColor: config?.hexColor || inferredColor.hexColor,
    colorName: config?.colorName || inferredColor.colorName,
    materialType: item.materialType || finish,
    dimensions: item.dimensions || `${beadSizeMm} mm`,
    description: item.description || '',
    imageUrl: item.imageUrl || '',
    cutoutDataUrl: config?.cutoutDataUrl,
    useOriginalPhoto: config?.useOriginalPhoto,
    unit: item.unit || 'unidade',
    stockUnit: item.stockUnit || item.unit || 'unidade',
    consumptionUnit: item.consumptionUnit || item.unit || 'unidade',
    conversionFactor: item.conversionFactor || 1,
    weightG: item.weightG || 0,
    availableStock,
    stockStatus,
    estimatedUnitPrice,
  };
}

export function convertConsumptionToStockUnit(
  consumptionQty: number,
  item: { stockUnit?: string; unit?: string; consumptionUnit?: string; conversionFactor?: number }
): number {
  const stockU = (item.stockUnit || item.unit || 'unidade').toLowerCase();
  const consU = (item.consumptionUnit || item.unit || 'unidade').toLowerCase();
  if (stockU === consU) return consumptionQty;
  const factor = getExactMathematicalFactor(consU, stockU);
  if (factor !== null) {
    return Number((consumptionQty * factor).toFixed(4));
  }
  return consumptionQty;
}

export function calculateCreationBom(
  template: RosaryTemplate,
  slots: StudioRosarySlots,
  inventoryMap: Map<string, InventoryItem>,
  availableMap: Map<string, number>,
  materialConfigMap: Record<string, StudioMaterialConfig> | undefined,
  rules: StudioRulesConfig,
  settings?: Partial<SystemSettings>
): {
  bom: StudioBomItem[];
  allStockSufficient: boolean;
  missingMaterials: Array<{ name: string; required: number; available: number; unit: string }>;
  estimatedPrice: number | undefined;
  estimatedWeightG: number;
  compositionDescription: string;
} {
  const counts = new Map<string, { qty: number; role: StudioComponentRole }>();

  const addMat = (materialId: string | undefined, qty: number, role: StudioComponentRole) => {
    if (!materialId || qty <= 0) return;
    const prev = counts.get(materialId);
    if (prev) {
      prev.qty += qty;
    } else {
      counts.set(materialId, { qty, role });
    }
  };

  addMat(slots.crucifixo?.materialId, 1, 'crucifixo');
  addMat(slots.entremeio?.materialId, 1, 'entremeio');

  for (let d = 0; d < template.decadesCount; d++) {
    const decadeOv = slots.decadeOverrides?.[d];
    const defaultPaiId = decadeOv?.paiNossoMaterialId || slots.paiNosso?.materialId;
    const defaultAveId = decadeOv?.aveMariaMaterialId || slots.aveMaria?.materialId;

    const paiSlotKey = `decade-${d}-pai`;
    const paiMatId = slots.customBeadOverrides?.[paiSlotKey] || defaultPaiId;
    addMat(paiMatId, 1, 'pai_nosso');

    if (template.includeSpacers && slots.separador?.materialId) {
      addMat(slots.separador.materialId, 2, 'separador');
    }

    for (let b = 0; b < template.avePerDecade; b++) {
      const aveSlotKey = `decade-${d}-ave-${b}`;
      const aveMatId = slots.customBeadOverrides?.[aveSlotKey] || defaultAveId;
      addMat(aveMatId, 1, 'ave_maria');
    }
  }

  for (let sp = 0; sp < template.stemPaiCount; sp++) {
    const key = `stem-pai-${sp}`;
    const matId = slots.customBeadOverrides?.[key] || slots.paiNosso?.materialId;
    addMat(matId, 1, 'pai_nosso');
    if (template.includeSpacers && slots.separador?.materialId) {
      addMat(slots.separador.materialId, 2, 'separador');
    }
  }

  for (let sa = 0; sa < template.stemAveCount; sa++) {
    const key = `stem-ave-${sa}`;
    const matId = slots.customBeadOverrides?.[key] || slots.aveMaria?.materialId;
    addMat(matId, 1, 'ave_maria');
  }

  if (slots.fioCorrente?.materialId) {
    const cordItem = inventoryMap.get(slots.fioCorrente.materialId);
    let cordQty = template.cordMetersPerUnit;
    if (cordItem) {
      const stockU = (cordItem.stockUnit || cordItem.unit || 'metro').toLowerCase();
      if (stockU === 'cm' || stockU === 'centimetro') {
        cordQty = Math.round(template.cordMetersPerUnit * 100);
      } else if (stockU === 'unidade') {
        cordQty = 1;
      }
    }
    addMat(slots.fioCorrente.materialId, cordQty, 'fio_corrente');
  }

  if (slots.embalagem?.materialId) {
    addMat(slots.embalagem.materialId, 1, 'embalagem');
  }

  const bom: StudioBomItem[] = [];
  const missingMaterials: Array<{ name: string; required: number; available: number; unit: string }> = [];
  let rawMaterialsCost = 0;
  let totalWeightG = 0;

  counts.forEach(({ qty, role }, materialId) => {
    const item = inventoryMap.get(materialId);
    if (!item) return;
    const cfg = materialConfigMap?.[materialId];
    const available = availableMap.get(materialId) ?? Math.max(0, item.quantity - (item.reserved || 0));
    const stockQtyNeeded = convertConsumptionToStockUnit(qty, item);
    const isSufficient = available >= stockQtyNeeded;

    const unitCost = item.unitValue || 0;
    const lineCost = Number((stockQtyNeeded * unitCost).toFixed(2));
    rawMaterialsCost += lineCost;
    totalWeightG += (item.weightG || 0) * stockQtyNeeded;

    if (!isSufficient) {
      missingMaterials.push({
        name: cfg?.displayName || item.name,
        required: Number(stockQtyNeeded.toFixed(2)),
        available: Number(available.toFixed(2)),
        unit: item.stockUnit || item.unit || 'unidade',
      });
    }

    bom.push({
      materialId: item.id,
      name: cfg?.displayName || item.name,
      code: item.code,
      role,
      quantity: Number(stockQtyNeeded.toFixed(2)),
      unit: item.stockUnit || item.unit || 'unidade',
      imageUrl: item.imageUrl || '',
      cutoutUrl: cfg?.cutoutDataUrl,
      availableStock: Number(available.toFixed(2)),
      isStockSufficient: isSufficient,
    });
  });

  const lossCost = rawMaterialsCost * 0.03;
  const laborRate = rules.defaultLaborHourlyRate || settings?.laborHourlyRate || 30;
  const laborCost = (template.estimatedMinutes / 60) * laborRate;
  const indirectCosts = settings?.indirectCosts ?? 5.5;
  const manufacturingCost = rawMaterialsCost + lossCost + laborCost;

  const pricing = calculateOfficialProductPrice({
    manufacturingCost,
    allocatedFixedCosts: indirectCosts,
    variableTaxesPercent: settings?.taxPercent ?? 6,
    targetMarginPercent: Math.min(80, Math.max(10, rules.defaultMarginPercent ?? settings?.defaultMarginPercent ?? 55)),
  });

  const estimatedPrice = rules.showPrices ? pricing.suggestedPrice : undefined;

  if (rules.showPrices && pricing.suggestedPrice > 0 && rawMaterialsCost > 0) {
    const ratio = pricing.suggestedPrice / Math.max(0.01, rawMaterialsCost);
    bom.forEach((b) => {
      const item = inventoryMap.get(b.materialId);
      const baseCost = (item?.unitValue || 0) * b.quantity;
      const retailLine = Number((baseCost * ratio).toFixed(2));
      b.totalPrice = retailLine;
      b.unitPrice = b.quantity > 0 ? Number((retailLine / b.quantity).toFixed(2)) : 0;
    });
  }

  const descParts: string[] = [`Modelo ${template.name}`];
  const aveItem = slots.aveMaria?.materialId ? inventoryMap.get(slots.aveMaria.materialId) : null;
  const paiItem = slots.paiNosso?.materialId ? inventoryMap.get(slots.paiNosso.materialId) : null;
  const entItem = slots.entremeio?.materialId ? inventoryMap.get(slots.entremeio.materialId) : null;
  const cruzItem = slots.crucifixo?.materialId ? inventoryMap.get(slots.crucifixo.materialId) : null;
  if (aveItem) descParts.push(`Ave-Marias em ${materialConfigMap?.[aveItem.id]?.displayName || aveItem.name}`);
  if (paiItem) descParts.push(`Mistérios em ${materialConfigMap?.[paiItem.id]?.displayName || paiItem.name}`);
  if (entItem) descParts.push(`Entremeio ${materialConfigMap?.[entItem.id]?.displayName || entItem.name}`);
  if (cruzItem) descParts.push(`Crucifixo ${materialConfigMap?.[cruzItem.id]?.displayName || cruzItem.name}`);

  return {
    bom,
    allStockSufficient: missingMaterials.length === 0,
    missingMaterials,
    estimatedPrice,
    estimatedWeightG: Number(totalWeightG.toFixed(1)),
    compositionDescription: descParts.join(' · '),
  };
}

export function buildCompositionNote(
  creationName: string,
  templateName: string,
  bom: StudioBomItem[],
  personalization: StudioPersonalization
): string {
  const lines = [
    `Criação Personalizada (Studio Virtual): ${creationName}`,
    `Estrutura: ${templateName}`,
    'Componentes:',
    ...bom.map((b) => `- ${b.quantity} ${b.unit} x ${b.name} (${b.code})`),
  ];
  if (personalization.engravingText) {
    lines.push(`Gravação / Identificação: "${personalization.engravingText}"`);
  }
  if (personalization.occasion) {
    lines.push(`Ocasião / Intenção: ${personalization.occasion}`);
  }
  if (personalization.dedicationNote) {
    lines.push(`Observações do Cliente: ${personalization.dedicationNote}`);
  }
  return lines.join('\n');
}
