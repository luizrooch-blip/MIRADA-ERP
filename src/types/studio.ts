export type StudioComponentRole =
  | 'ave_maria'
  | 'pai_nosso'
  | 'entremeio'
  | 'crucifixo'
  | 'separador'
  | 'fio_corrente'
  | 'embalagem';

export type StudioMaterialFinish =
  | 'perola'
  | 'cristal'
  | 'metal_dourado'
  | 'metal_prata'
  | 'metal_envelhecido'
  | 'madeira'
  | 'pedra_natural'
  | 'resina'
  | 'cordao'
  | 'corrente';

export type StudioBeadShape =
  | 'sphere'
  | 'faceted'
  | 'baroque'
  | 'oval'
  | 'cylinder'
  | 'cross'
  | 'medal'
  | 'rondelle'
  | 'cord';

export interface StudioMaterialConfig {
  inventoryId: string;
  enabled: boolean;
  role: StudioComponentRole;
  displayName?: string;
  colorName?: string;
  hexColor?: string;
  finish: StudioMaterialFinish;
  beadSizeMm?: number;
  shape?: StudioBeadShape;
  cutoutDataUrl?: string;
  useOriginalPhoto?: boolean;
  sortOrder?: number;
  updatedAt: string;
}

export interface StudioCatalogMaterial {
  id: string;
  code: string;
  name: string;
  displayName: string;
  category: string;
  role: StudioComponentRole;
  finish: StudioMaterialFinish;
  shape: StudioBeadShape;
  beadSizeMm: number;
  hexColor: string;
  colorName: string;
  materialType: string;
  dimensions: string;
  description: string;
  imageUrl: string;
  cutoutDataUrl?: string;
  useOriginalPhoto?: boolean;
  unit: string;
  stockUnit: string;
  consumptionUnit: string;
  conversionFactor: number;
  weightG: number;
  availableStock: number;
  stockStatus: 'available' | 'low' | 'out_of_stock';
  estimatedUnitPrice?: number;
}

export interface RosaryTemplate {
  id: string;
  name: string;
  subtitle: string;
  description: string;
  decadesCount: number;
  avePerDecade: number;
  stemAveCount: number;
  stemPaiCount: number;
  includeSpacers: boolean;
  cordMetersPerUnit: number;
  estimatedMinutes: number;
  enabled: boolean;
}

export interface StudioRulesConfig {
  enabled: boolean;
  showPrices: boolean;
  allowCustomEngraving: boolean;
  maxEngravingChars: number;
  allowPerDecadeCustomization: boolean;
  allowCustomSizeOverride: boolean;
  minBeadMm: number;
  maxBeadMm: number;
  defaultMarginPercent: number;
  defaultLaborHourlyRate: number;
  atelierWelcomeMessage: string;
  requireLoginToSave: boolean;
}

export interface StudioSlotSelection {
  materialId: string;
  scale?: number;
  rotationDeg?: number;
}

export interface StudioRosarySlots {
  crucifixo?: StudioSlotSelection;
  entremeio?: StudioSlotSelection;
  paiNosso?: StudioSlotSelection;
  aveMaria?: StudioSlotSelection;
  separador?: StudioSlotSelection | null;
  fioCorrente?: StudioSlotSelection;
  embalagem?: StudioSlotSelection | null;
  decadeOverrides?: Record<
    number,
    {
      aveMariaMaterialId?: string;
      paiNossoMaterialId?: string;
    }
  >;
  customBeadOverrides?: Record<string, string>;
}

export interface StudioPersonalization {
  engravingText?: string;
  dedicationNote?: string;
  occasion?: string;
  finishTone?: string;
}

export interface StudioBomItem {
  materialId: string;
  name: string;
  code: string;
  role: StudioComponentRole;
  quantity: number;
  unit: string;
  unitPrice?: number;
  totalPrice?: number;
  imageUrl?: string;
  cutoutUrl?: string;
  availableStock?: number;
  isStockSufficient?: boolean;
}

export interface StudioCreation {
  id: string;
  tenantId: string;
  shareSlug: string;
  clientId?: string;
  erpClientId?: string;
  clientName?: string;
  clientEmail?: string;
  name: string;
  templateId: string;
  templateName: string;
  slots: StudioRosarySlots;
  personalization: StudioPersonalization;
  previewImageUrl?: string;
  bomSummary: StudioBomItem[];
  estimatedPrice?: number;
  estimatedWeightG: number;
  compositionDescription: string;
  status: 'saved' | 'quote_requested' | 'quoted' | 'converted';
  quoteId?: string;
  orderId?: string;
  createdAt: string;
  updatedAt: string;
}

export interface StudioClientAccount {
  id: string;
  tenantId: string;
  erpClientId?: string;
  name: string;
  email: string;
  phone: string;
  password?: string;
  createdAt: string;
  lastLoginAt?: string;
}

export interface StudioAtelierPublicInfo {
  tenantId: string;
  companyName: string;
  logo: string;
  slogan: string;
  primaryColor: string;
  phone: string;
  whatsapp: string;
  email: string;
  address: string;
}

export interface StudioTenantConfig {
  materials: Record<string, StudioMaterialConfig>;
  templates: RosaryTemplate[];
  rules: StudioRulesConfig;
}
