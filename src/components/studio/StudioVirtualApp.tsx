'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bookmark,
  Box,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FolderHeart,
  Layers,
  LogOut,
  Package,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  User,
  Wand2,
} from 'lucide-react';
import type {
  RosaryTemplate,
  StudioAtelierPublicInfo,
  StudioCatalogMaterial,
  StudioClientAccount,
  StudioComponentRole,
  StudioCreation,
  StudioPersonalization,
  StudioRosarySlots,
  StudioRulesConfig,
} from '../../types/studio';
import type { InventoryItem } from '../../types/erp';
import {
  calculateCreationBom,
  DEFAULT_ROSARY_TEMPLATES,
  DEFAULT_STUDIO_RULES,
} from '../../lib/studio/catalogHelpers';
import * as THREE from 'three';
import { processInventoryImage, resolveCorsSafeImageUrl } from '../../lib/studio/imageProcessor';
import { disposeObject3D } from '../../lib/studio/rosary3dGeometry';
import {
  exportRosaryGlbFromConfig,
  exportRosaryStandaloneHtmlFromConfig,
} from '../../lib/studio/threejsExporter';
import { PhotoTo3DModal, type PhotoTo3DTargetRole } from './PhotoTo3DModal';
import { Rosary3DViewport, type Rosary3DViewportHandle } from './Rosary3DViewport';
import { RosaryVisualAssembler } from './RosaryVisualAssembler';
import { StudioClientAuthModal } from './StudioClientAuthModal';
import { StudioShowcaseView } from './StudioShowcaseView';

const ROLE_TABS: Array<{ id: StudioComponentRole; label: string; shortLabel: string }> = [
  { id: 'ave_maria', label: 'Contas Ave-Maria', shortLabel: 'Ave-Maria' },
  { id: 'pai_nosso', label: 'Contas Pai-Nosso', shortLabel: 'Pai-Nosso' },
  { id: 'entremeio', label: 'Entremeios & Medalhas', shortLabel: 'Entremeios' },
  { id: 'crucifixo', label: 'Crucifixos', shortLabel: 'Crucifixos' },
  { id: 'separador', label: 'Separadores', shortLabel: 'Separadores' },
  { id: 'fio_corrente', label: 'Fios & Correntes', shortLabel: 'Fios' },
  { id: 'embalagem', label: 'Embalagens', shortLabel: 'Embalagens' },
];

const CLIENT_TOKEN_KEY = 'as_studio_client_jwt';
const CLIENT_PROFILE_KEY = 'as_studio_client_profile';

function pickFirstByRole(
  list: StudioCatalogMaterial[],
  role: StudioComponentRole
): StudioCatalogMaterial | undefined {
  const inStock = list.filter((m) => m.role === role && m.availableStock > 0);
  if (inStock.length > 0) return inStock[0];
  return list.find((m) => m.role === role);
}

export function StudioVirtualApp({
  initialTenantId = 'tenant_atelie_sagrado',
  initialShareSlug = '',
}: {
  initialTenantId?: string;
  initialShareSlug?: string;
}) {
  const viewportRef = useRef<Rosary3DViewportHandle | null>(null);

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [atelier, setAtelier] = useState<StudioAtelierPublicInfo>({
    tenantId: initialTenantId,
    companyName: 'Ateliê Sagrado',
    logo: '📿',
    slogan: 'Arte Sacra & Terços Artesanais Sob Medida',
    primaryColor: '#D4A039',
    phone: '',
    whatsapp: '',
    email: '',
    address: '',
  });
  const [rules, setRules] = useState<StudioRulesConfig>(DEFAULT_STUDIO_RULES);
  const [templates, setTemplates] = useState<RosaryTemplate[]>(DEFAULT_ROSARY_TEMPLATES);
  const [rawMaterials, setRawMaterials] = useState<StudioCatalogMaterial[]>([]);
  const [processedCutouts, setProcessedCutouts] = useState<Record<string, string>>({});

  // Studio Client Authentication (isolated from ERP internal users)
  const [client, setClient] = useState<StudioClientAccount | null>(null);
  const [clientToken, setClientToken] = useState<string | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [myCreations, setMyCreations] = useState<StudioCreation[]>([]);
  const [showCreationsDrawer, setShowCreationsDrawer] = useState(false);

  // Assembler state
  const [selectedTemplateId, setSelectedTemplateId] = useState<string>(DEFAULT_ROSARY_TEMPLATES[0].id);
  const [slots, setSlots] = useState<StudioRosarySlots>({});
  const [creationName, setCreationName] = useState('Meu Terço Exclusivo');
  const [personalization, setPersonalization] = useState<StudioPersonalization>({
    engravingText: '',
    occasion: '',
    dedicationNote: '',
  });
  const [viewMode, setViewMode] = useState<'3d' | '2d'>('3d');
  const [activeRoleTab, setActiveRoleTab] = useState<StudioComponentRole>('ave_maria');
  const [selectedSlotKey, setSelectedSlotKey] = useState<string | null>('ave_maria');
  const [catalogSearch, setCatalogSearch] = useState('');

  // Showcase & Save state
  const [screenMode, setScreenMode] = useState<'studio' | 'showcase'>('studio');
  const [savedCreation, setSavedCreation] = useState<StudioCreation | null>(null);
  const [snapshotUrl, setSnapshotUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [feedbackBanner, setFeedbackBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [copiedSlug, setCopiedSlug] = useState(false);

  // Photo -> 3D GLB custom component state
  const [photo3dModalOpen, setPhoto3dModalOpen] = useState(false);
  const [photo3dDefaultRole, setPhoto3dDefaultRole] = useState<PhotoTo3DTargetRole>('crucifixo');
  const [customGlbGroups, setCustomGlbGroups] = useState<
    Partial<Record<PhotoTo3DTargetRole, THREE.Group | null>>
  >({});
  const customGlbGroupsRef = useRef(customGlbGroups);
  customGlbGroupsRef.current = customGlbGroups;

  useEffect(() => {
    return () => {
      Object.values(customGlbGroupsRef.current).forEach((grp) => {
        if (grp) disposeObject3D(grp);
      });
    };
  }, []);

  // Restore studio client session
  useEffect(() => {
    try {
      const tok = window.localStorage.getItem(CLIENT_TOKEN_KEY);
      const prof = window.localStorage.getItem(CLIENT_PROFILE_KEY);
      if (tok && prof) {
        setClientToken(tok);
        setClient(JSON.parse(prof));
      }
    } catch {
      // ignore
    }
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch(`/api/studio/catalog?tenantId=${encodeURIComponent(initialTenantId)}`, {
        cache: 'no-store',
      });
      const data = await res.json();
      if (!res.ok) {
        setLoadError(data.message || 'Não foi possível carregar o catálogo do ateliê.');
        return;
      }
      setAtelier(data.atelier);
      setRules(data.rules || DEFAULT_STUDIO_RULES);
      const loadedTemplates: RosaryTemplate[] =
        Array.isArray(data.templates) && data.templates.length > 0
          ? data.templates
          : DEFAULT_ROSARY_TEMPLATES;
      setTemplates(loadedTemplates);
      const mats: StudioCatalogMaterial[] = Array.isArray(data.materials) ? data.materials : [];
      setRawMaterials(mats);

      // Initialize default slots from real catalog materials
      setSlots((prev) => {
        if (prev.aveMaria?.materialId || prev.crucifixo?.materialId) return prev;
        const ave = pickFirstByRole(mats, 'ave_maria');
        const pai = pickFirstByRole(mats, 'pai_nosso') || ave;
        const ent = pickFirstByRole(mats, 'entremeio');
        const cruz = pickFirstByRole(mats, 'crucifixo');
        const sep = pickFirstByRole(mats, 'separador');
        const fio = pickFirstByRole(mats, 'fio_corrente');
        const emb = pickFirstByRole(mats, 'embalagem');
        return {
          aveMaria: ave ? { materialId: ave.id, scale: 1 } : undefined,
          paiNosso: pai ? { materialId: pai.id, scale: 1 } : undefined,
          entremeio: ent ? { materialId: ent.id, scale: 1 } : undefined,
          crucifixo: cruz ? { materialId: cruz.id, scale: 1 } : undefined,
          separador: sep ? { materialId: sep.id, scale: 1 } : null,
          fioCorrente: fio ? { materialId: fio.id } : undefined,
          embalagem: emb ? { materialId: emb.id } : null,
        };
      });

      if (loadedTemplates.length > 0) {
        setSelectedTemplateId((curr) =>
          loadedTemplates.some((t) => t.id === curr) ? curr : loadedTemplates[0].id
        );
      }
    } catch {
      setLoadError('Erro de conexão ao consultar o estoque do ateliê.');
    } finally {
      setLoading(false);
    }
  }, [initialTenantId]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // If ?share=<slug> was passed, load shared creation directly into Vitrine
  useEffect(() => {
    if (!initialShareSlug) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(`/api/studio/creations?share=${encodeURIComponent(initialShareSlug)}`);
        if (!res.ok) return;
        const data = await res.json();
        if (!cancelled && data.creation) {
          const cr: StudioCreation = data.creation;
          setSavedCreation(cr);
          setCreationName(cr.name);
          setSelectedTemplateId(cr.templateId);
          setSlots(cr.slots || {});
          setPersonalization(cr.personalization || {});
          setSnapshotUrl(cr.previewImageUrl || '');
          setScreenMode('showcase');
        }
      } catch {
        // ignore
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [initialShareSlug]);

  // Load client creations when signed in
  const fetchMyCreations = useCallback(async (tok: string) => {
    try {
      const res = await fetch('/api/studio/creations', {
        headers: { Authorization: `Bearer ${tok}` },
      });
      if (res.ok) {
        const data = await res.json();
        setMyCreations(Array.isArray(data.creations) ? data.creations : []);
      } else if (res.status === 401) {
        setClient(null);
        setClientToken(null);
        window.localStorage.removeItem(CLIENT_TOKEN_KEY);
        window.localStorage.removeItem(CLIENT_PROFILE_KEY);
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (clientToken) {
      fetchMyCreations(clientToken);
    } else {
      setMyCreations([]);
    }
  }, [clientToken, fetchMyCreations]);

  // On-demand cutout extraction for real inventory images without server-cached cutouts
  useEffect(() => {
    let cancelled = false;
    const pending = rawMaterials.filter(
      (m) => m.imageUrl && !m.cutoutDataUrl && !processedCutouts[m.id]
    );
    if (pending.length === 0) return;

    const run = async () => {
      for (const mat of pending.slice(0, 12)) {
        if (cancelled) break;
        try {
          const processed = await processInventoryImage(mat.imageUrl, { maxSize: 320 });
          if (!cancelled && processed.cutoutDataUrl) {
            setProcessedCutouts((prev) => ({ ...prev, [mat.id]: processed.cutoutDataUrl }));
          }
        } catch {
          // fallback cleanly to proxy image
        }
      }
    };
    run();
    return () => {
      cancelled = true;
    };
  }, [rawMaterials, processedCutouts]);

  const materials: StudioCatalogMaterial[] = useMemo(() => {
    return rawMaterials.map((m) => ({
      ...m,
      cutoutDataUrl: m.cutoutDataUrl || processedCutouts[m.id],
    }));
  }, [rawMaterials, processedCutouts]);

  const currentTemplate = useMemo(
    () => templates.find((t) => t.id === selectedTemplateId) || templates[0] || DEFAULT_ROSARY_TEMPLATES[0],
    [templates, selectedTemplateId]
  );

  // Build maps for real-time BOM & stock verification
  const { bomCalc, inventoryAvailableMap } = useMemo(() => {
    const invMap = new Map<string, InventoryItem>();
    const availMap = new Map<string, number>();
    const cfgMap: Record<string, any> = {};

    materials.forEach((m) => {
      availMap.set(m.id, m.availableStock);
      const unitCostApprox = m.estimatedUnitPrice ? m.estimatedUnitPrice * 0.4 : 0;
      invMap.set(m.id, {
        id: m.id,
        name: m.displayName,
        category: m.category,
        code: m.code,
        description: m.description,
        supplier: '',
        unit: m.unit,
        stockUnit: m.stockUnit,
        consumptionUnit: m.consumptionUnit,
        conversionFactor: m.conversionFactor,
        weightG: m.weightG,
        quantity: m.availableStock,
        minQuantity: 1,
        unitValue: unitCostApprox,
        calcMethod: 'fixed',
        notes: '',
        status: 'active',
        createdAt: '',
        imageUrl: m.imageUrl,
      });
      cfgMap[m.id] = {
        inventoryId: m.id,
        enabled: true,
        role: m.role,
        displayName: m.displayName,
        finish: m.finish,
        cutoutDataUrl: m.cutoutDataUrl,
        updatedAt: '',
      };
    });

    const calc = calculateCreationBom(
      currentTemplate,
      slots,
      invMap,
      availMap,
      cfgMap,
      rules,
      {
        defaultMarginPercent: rules.defaultMarginPercent,
        laborHourlyRate: rules.defaultLaborHourlyRate,
      }
    );

    return { bomCalc: calc, inventoryAvailableMap: availMap };
  }, [materials, currentTemplate, slots, rules]);

  const handleAssignMaterialToSlot = useCallback(
    (slotKey: string, role: StudioComponentRole, materialId: string) => {
      setSlots((prev) => {
        const next: StudioRosarySlots = {
          ...prev,
          decadeOverrides: { ...(prev.decadeOverrides || {}) },
          customBeadOverrides: { ...(prev.customBeadOverrides || {}) },
        };

        if (slotKey === 'crucifixo' || role === 'crucifixo') {
          next.crucifixo = { ...(prev.crucifixo || {}), materialId };
        } else if (slotKey === 'entremeio' || role === 'entremeio') {
          next.entremeio = { ...(prev.entremeio || {}), materialId };
        } else if (slotKey === 'separador' || role === 'separador') {
          next.separador = { ...(prev.separador || {}), materialId };
        } else if (slotKey === 'fio_corrente' || role === 'fio_corrente') {
          next.fioCorrente = { ...(prev.fioCorrente || {}), materialId };
        } else if (slotKey === 'embalagem' || role === 'embalagem') {
          next.embalagem = { ...(prev.embalagem || {}), materialId };
        } else if (slotKey === 'ave_maria') {
          next.aveMaria = { ...(prev.aveMaria || {}), materialId };
        } else if (slotKey === 'pai_nosso') {
          next.paiNosso = { ...(prev.paiNosso || {}), materialId };
        } else if (slotKey.startsWith('decade-') || slotKey.startsWith('stem-')) {
          if (rules.allowPerDecadeCustomization) {
            next.customBeadOverrides![slotKey] = materialId;
          } else if (role === 'pai_nosso') {
            next.paiNosso = { ...(prev.paiNosso || {}), materialId };
          } else {
            next.aveMaria = { ...(prev.aveMaria || {}), materialId };
          }
        }
        return next;
      });
    },
    [rules.allowPerDecadeCustomization]
  );

  const handleApplyMaterialQuick = (mat: StudioCatalogMaterial) => {
    // If user currently selected an individual bead slot of matching role, apply there; otherwise apply to the role's primary slot
    const targetKey =
      selectedSlotKey &&
      ((selectedSlotKey.includes('-ave-') && mat.role === 'ave_maria') ||
        ((selectedSlotKey.endsWith('-pai') || selectedSlotKey.startsWith('stem-pai')) &&
          mat.role === 'pai_nosso'))
        ? selectedSlotKey
        : mat.role;
    handleAssignMaterialToSlot(targetKey, mat.role, mat.id);
    setSelectedSlotKey(targetKey);
  };

  const handleSelectSlot = useCallback((slotKey: string, role: string) => {
    setSelectedSlotKey(slotKey);
    const validRoles: StudioComponentRole[] = [
      'ave_maria',
      'pai_nosso',
      'entremeio',
      'crucifixo',
      'separador',
      'fio_corrente',
      'embalagem',
    ];
    if (validRoles.includes(role as StudioComponentRole)) {
      setActiveRoleTab(role as StudioComponentRole);
    }
  }, []);

  const handleSaveCreation = async (openShowcaseAfter = false) => {
    setFeedbackBanner(null);
    if (rules.requireLoginToSave && !clientToken) {
      setAuthModalOpen(true);
      return;
    }

    const captured = viewportRef.current?.captureSnapshot() || snapshotUrl || '';
    if (captured) setSnapshotUrl(captured);

    setSaving(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (clientToken) headers.Authorization = `Bearer ${clientToken}`;

      const res = await fetch('/api/studio/creations', {
        method: 'POST',
        headers,
        body: JSON.stringify({
          tenantId: atelier.tenantId,
          name: creationName.trim() || 'Meu Terço Exclusivo',
          templateId: currentTemplate.id,
          slots,
          personalization,
          previewImageUrl: captured,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        if (res.status === 401) {
          setAuthModalOpen(true);
          return;
        }
        setFeedbackBanner({
          type: 'error',
          text: data.message || 'Não foi possível salvar a criação.',
        });
        return;
      }
      setSavedCreation(data.creation);
      if (clientToken) {
        fetchMyCreations(clientToken);
      }
      if (openShowcaseAfter) {
        setScreenMode('showcase');
      } else {
        setFeedbackBanner({
          type: 'success',
          text: 'Criação salva! Nenhum insumo foi consumido do estoque.',
        });
      }
    } catch {
      setFeedbackBanner({
        type: 'error',
        text: 'Erro de conexão ao salvar sua criação.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleOpenShowcase = async () => {
    const captured = viewportRef.current?.captureSnapshot() || '';
    if (captured) setSnapshotUrl(captured);

    if (!rules.requireLoginToSave || clientToken) {
      await handleSaveCreation(true);
    } else {
      setScreenMode('showcase');
    }
  };

  const handleDeleteCreation = async (id: string) => {
    if (!clientToken) return;
    try {
      const res = await fetch(`/api/studio/creations/${id}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${clientToken}` },
      });
      if (res.ok) {
        setMyCreations((prev) => prev.filter((c) => c.id !== id));
      }
    } catch {
      // ignore
    }
  };

  const handleLoadCreation = (cr: StudioCreation) => {
    setCreationName(cr.name);
    setSelectedTemplateId(cr.templateId);
    setSlots(cr.slots || {});
    setPersonalization(cr.personalization || {});
    setSavedCreation(cr);
    setSnapshotUrl(cr.previewImageUrl || '');
    setShowCreationsDrawer(false);
    setScreenMode('studio');
  };

  const filteredRoleMaterials = useMemo(() => {
    const q = catalogSearch.trim().toLowerCase();
    return materials.filter((m) => {
      if (m.role !== activeRoleTab) return false;
      if (!q) return true;
      return (
        m.displayName.toLowerCase().includes(q) ||
        m.colorName.toLowerCase().includes(q) ||
        m.materialType.toLowerCase().includes(q) ||
        m.code.toLowerCase().includes(q)
      );
    });
  }, [materials, activeRoleTab, catalogSearch]);

  const activeAssignedId = useMemo(() => {
    if (!selectedSlotKey) return undefined;
    if (selectedSlotKey === 'crucifixo') return slots.crucifixo?.materialId;
    if (selectedSlotKey === 'entremeio') return slots.entremeio?.materialId;
    if (selectedSlotKey === 'separador') return slots.separador?.materialId;
    if (selectedSlotKey === 'fio_corrente') return slots.fioCorrente?.materialId;
    if (selectedSlotKey === 'embalagem') return slots.embalagem?.materialId;
    if (selectedSlotKey === 'ave_maria') return slots.aveMaria?.materialId;
    if (selectedSlotKey === 'pai_nosso') return slots.paiNosso?.materialId;
    if (slots.customBeadOverrides?.[selectedSlotKey]) {
      return slots.customBeadOverrides[selectedSlotKey];
    }
    if (selectedSlotKey.endsWith('-pai') || selectedSlotKey.startsWith('stem-pai')) {
      return slots.paiNosso?.materialId;
    }
    return slots.aveMaria?.materialId;
  }, [selectedSlotKey, slots]);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex flex-col items-center justify-center p-6 text-center space-y-3">
        <div className="w-10 h-10 rounded-full border-4 border-[#D4A039] border-t-transparent animate-spin" />
        <p className="font-serif text-lg font-semibold text-[#2A2420]">
          Preparando o Studio Virtual...
        </p>
        <p className="text-xs text-[#6B6258]">
          Consultando catálogo e saldos reais no ateliê
        </p>
      </div>
    );
  }

  if (!rules.enabled) {
    return (
      <div className="min-h-screen bg-[#FAF7F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl bg-white border border-[#E6DFD3] p-8 text-center space-y-4 shadow-sm">
          <Sparkles className="w-10 h-10 text-[#D4A039] mx-auto" />
          <h1 className="font-serif text-2xl font-bold text-[#2A2420]">{atelier.companyName}</h1>
          <p className="text-sm text-[#6B6258]">
            O Studio Virtual está temporariamente em manutenção pela equipe do ateliê.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#FAF7F2] text-[#2A2420] flex flex-col">
      {/* Top Studio Header */}
      <header className="sticky top-0 z-30 bg-white border-b border-[#E6DFD3] px-4 sm:px-6 py-3">
        <div className="max-w-[1440px] mx-auto flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] flex items-center justify-center text-xl shrink-0">
              {atelier.logo && (atelier.logo.startsWith('http') || atelier.logo.startsWith('data:')) ? (
                <img src={atelier.logo} alt={atelier.companyName} className="w-8 h-8 object-contain rounded-lg" />
              ) : (
                <span>{atelier.logo || '📿'}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="font-serif font-bold text-base sm:text-lg text-[#2A2420] truncate">
                  {atelier.companyName}
                </span>
                <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B8862A] hidden sm:inline">
                  · Studio Virtual
                </span>
              </div>
              <p className="text-xs text-[#6B6258] truncate">{atelier.slogan}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {client ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowCreationsDrawer((v) => !v)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-xs font-semibold text-[#2A2420] hover:border-[#D4A039]"
                >
                  <FolderHeart className="w-3.5 h-3.5 text-[#B8862A]" />
                  <span>Minhas Criações ({myCreations.length})</span>
                </button>
                <div className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-xs">
                  <User className="w-3.5 h-3.5 text-[#B8862A]" />
                  <span className="font-medium max-w-[140px] truncate">{client.name}</span>
                  <button
                    type="button"
                    title="Sair da conta"
                    onClick={() => {
                      setClient(null);
                      setClientToken(null);
                      window.localStorage.removeItem(CLIENT_TOKEN_KEY);
                      window.localStorage.removeItem(CLIENT_PROFILE_KEY);
                    }}
                    className="text-[#6B6258] hover:text-red-600 ml-1"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                  </button>
                </div>
              </>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalOpen(true)}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-white border border-[#E6DFD3] text-xs font-semibold text-[#2A2420] hover:border-[#D4A039]"
              >
                <User className="w-3.5 h-3.5 text-[#B8862A]" />
                <span>Entrar / Salvar Conta</span>
              </button>
            )}

            {screenMode === 'studio' && (
              <>
                <button
                  type="button"
                  onClick={() => handleSaveCreation(false)}
                  disabled={saving || bomCalc.bom.length === 0}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-[#E6DFD3] text-xs font-semibold text-[#2A2420] hover:border-[#D4A039] disabled:opacity-50"
                >
                  <Bookmark className="w-3.5 h-3.5 text-[#B8862A]" />
                  <span>{saving ? 'Salvando...' : 'Salvar Criação'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleOpenShowcase}
                  disabled={saving || bomCalc.bom.length === 0}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A039] hover:bg-[#B8862A] text-white text-xs font-semibold transition-colors disabled:opacity-50"
                >
                  <span>Gerar Vitrine Digital</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Saved creations panel */}
      {showCreationsDrawer && client && (
        <div className="bg-white border-b border-[#E6DFD3] px-4 sm:px-6 py-4">
          <div className="max-w-[1440px] mx-auto space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-base font-bold text-[#2A2420]">
                Suas Criações Salvas ({myCreations.length})
              </h2>
              <button
                type="button"
                onClick={() => setShowCreationsDrawer(false)}
                className="text-xs font-medium text-[#6B6258] hover:text-[#2A2420]"
              >
                Fechar
              </button>
            </div>
            {myCreations.length === 0 ? (
              <p className="text-xs text-[#6B6258]">
                Você ainda não salvou nenhum terço nesta conta.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                {myCreations.map((cr) => (
                  <div
                    key={cr.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2]"
                  >
                    <div className="w-12 h-12 rounded-lg bg-white border border-[#E6DFD3] shrink-0 overflow-hidden flex items-center justify-center">
                      {cr.previewImageUrl ? (
                        <img src={cr.previewImageUrl} alt={cr.name} className="w-full h-full object-contain" />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[#D4A039]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[#2A2420] truncate">{cr.name}</p>
                      <p className="text-[11px] text-[#6B6258] truncate">{cr.templateName}</p>
                      <div className="flex items-center gap-2 mt-1">
                        <button
                          type="button"
                          onClick={() => handleLoadCreation(cr)}
                          className="text-[11px] font-semibold text-[#B8862A] hover:underline"
                        >
                          Abrir
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteCreation(cr.id)}
                          className="text-[11px] text-[#6B6258] hover:text-red-600"
                        >
                          <Trash2 className="w-3 h-3 inline" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {feedbackBanner && (
        <div className="max-w-[1440px] w-full mx-auto px-4 sm:px-6 pt-4">
          <div
            className={`px-4 py-2.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
              feedbackBanner.type === 'success'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                : 'bg-red-50 border-red-200 text-red-800'
            }`}
          >
            <span className="flex items-center gap-2">
              {feedbackBanner.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-red-600 shrink-0" />
              )}
              {feedbackBanner.text}
            </span>
            {savedCreation?.shareSlug && feedbackBanner.type === 'success' && (
              <button
                type="button"
                onClick={async () => {
                  const url = `${window.location.origin}/studio?share=${savedCreation.shareSlug}`;
                  await navigator.clipboard.writeText(url).catch(() => {});
                  setCopiedSlug(true);
                  setTimeout(() => setCopiedSlug(false), 2000);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-[11px] font-semibold"
              >
                {copiedSlug ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                {copiedSlug ? 'Link copiado' : 'Copiar link da vitrine'}
              </button>
            )}
          </div>
        </div>
      )}

      {loadError ? (
        <div className="max-w-lg mx-auto my-12 p-6 rounded-2xl bg-white border border-red-200 text-center space-y-3">
          <AlertTriangle className="w-8 h-8 text-red-600 mx-auto" />
          <p className="text-sm font-medium text-[#2A2420]">{loadError}</p>
          <button
            type="button"
            onClick={fetchCatalog}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A039] text-white text-xs font-semibold"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Tentar novamente
          </button>
        </div>
      ) : screenMode === 'showcase' ? (
        <StudioShowcaseView
          atelier={atelier}
          creationName={creationName}
          templateId={currentTemplate.id}
          templateName={currentTemplate.name}
          slots={slots}
          personalization={personalization}
          previewImageUrl={snapshotUrl}
          bom={bomCalc.bom}
          allStockSufficient={bomCalc.allStockSufficient}
          missingMaterials={bomCalc.missingMaterials}
          estimatedPrice={bomCalc.estimatedPrice}
          estimatedWeightG={bomCalc.estimatedWeightG}
          compositionDescription={bomCalc.compositionDescription}
          showPrices={rules.showPrices}
          savedCreation={savedCreation}
          client={client}
          clientToken={clientToken}
          onBackToEditor={() => setScreenMode('studio')}
          onExportGlb={async () => {
            if (viewportRef.current) {
              await viewportRef.current.exportGlb(`${creationName}.glb`);
            } else {
              await exportRosaryGlbFromConfig({
                template: currentTemplate,
                slots,
                materials,
                filename: creationName,
                customGlbGroups,
              });
            }
          }}
          onExportHtml={async () => {
            if (viewportRef.current) {
              await viewportRef.current.exportHtml(creationName);
            } else {
              await exportRosaryStandaloneHtmlFromConfig({
                title: creationName,
                template: currentTemplate,
                slots,
                materials,
                customGlbGroups,
              });
            }
          }}
          onQuoteCreated={(_quote, cr) => {
            setSavedCreation(cr);
            fetchCatalog();
          }}
        />
      ) : materials.length === 0 ? (
        <div className="max-w-2xl mx-auto my-12 p-8 rounded-2xl bg-white border border-[#E6DFD3] text-center space-y-4">
          <Package className="w-10 h-10 text-[#D4A039] mx-auto" />
          <h2 className="font-serif text-xl font-bold text-[#2A2420]">
            Catálogo de Materiais em Preparação
          </h2>
          <p className="text-sm text-[#6B6258] leading-relaxed">
            O Studio Virtual exibe exclusivamente insumos reais cadastrados e ativos no Almoxarifado deste ateliê.
            Assim que contas, entremeios, crucifixos ou fios estiverem ativos no estoque do ERP, eles ficarão disponíveis aqui automaticamente.
          </p>
          <a
            href="/"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] text-xs font-semibold text-[#2A2420] hover:border-[#D4A039]"
          >
            <ExternalLink className="w-3.5 h-3.5 text-[#B8862A]" />
            Acessar Painel do Ateliê (ERP)
          </a>
        </div>
      ) : (
        <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 space-y-5">
          {/* Welcome & Structural Model Strip */}
          <div className="rounded-2xl bg-white border border-[#E6DFD3] p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1 max-w-xl">
              <h1 className="font-serif text-lg sm:text-xl font-bold text-[#2A2420]">
                Ateliê Digital de Personalização
              </h1>
              <p className="text-xs text-[#6B6258]">{rules.atelierWelcomeMessage}</p>
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1 lg:pb-0">
              {templates.map((tpl) => {
                const active = tpl.id === currentTemplate.id;
                return (
                  <button
                    key={tpl.id}
                    type="button"
                    onClick={() => setSelectedTemplateId(tpl.id)}
                    className={`shrink-0 text-left px-3.5 py-2 rounded-xl border transition-all ${
                      active
                        ? 'border-[#D4A039] bg-[#FDF8EC] text-[#2A2420]'
                        : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#6B6258] hover:border-[#D4A039]/60'
                    }`}
                  >
                    <span className="block text-xs font-bold whitespace-nowrap">{tpl.name}</span>
                    <span className="block text-[10px] opacity-80 whitespace-nowrap">{tpl.subtitle}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* 3-Column Studio Workspace */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* LEFT: Materials Catalog */}
            <section className="lg:col-span-4 xl:col-span-3 rounded-2xl bg-white border border-[#E6DFD3] flex flex-col overflow-hidden">
              <div className="p-3.5 border-b border-[#E6DFD3] space-y-2.5">
                <div className="flex items-center justify-between">
                  <h2 className="font-serif text-sm font-bold text-[#2A2420]">
                    Materiais do Acervo
                  </h2>
                  <button
                    type="button"
                    onClick={fetchCatalog}
                    title="Atualizar saldo do estoque"
                    className="p-1.5 rounded-lg hover:bg-[#FAF7F2] text-[#6B6258]"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-[#6B6258] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={catalogSearch}
                    onChange={(e) => setCatalogSearch(e.target.value)}
                    placeholder="Buscar conta, cristal, cruz..."
                    className="w-full pl-8 pr-3 py-2 rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] text-xs focus:outline-none focus:border-[#D4A039]"
                  />
                </div>

                <div className="flex gap-1.5 overflow-x-auto pb-1">
                  {ROLE_TABS.map((tab) => {
                    const count = materials.filter((m) => m.role === tab.id).length;
                    const active = activeRoleTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => {
                          setActiveRoleTab(tab.id);
                          setSelectedSlotKey(tab.id);
                        }}
                        className={`shrink-0 px-2.5 py-1.5 rounded-lg text-[11px] font-semibold border transition-colors whitespace-nowrap ${
                          active
                            ? 'bg-[#2A2420] text-white border-[#2A2420]'
                            : 'bg-[#FAF7F2] text-[#6B6258] border-[#E6DFD3] hover:text-[#2A2420]'
                        }`}
                      >
                        {tab.shortLabel} ({count})
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 space-y-2 max-h-[540px] overflow-y-auto">
                {filteredRoleMaterials.length === 0 ? (
                  <p className="text-xs text-[#6B6258] text-center py-6">
                    Nenhum componente ativo nesta categoria.
                  </p>
                ) : (
                  filteredRoleMaterials.map((mat) => {
                    const isSelected = activeAssignedId === mat.id;
                    const thumb = mat.cutoutDataUrl || resolveCorsSafeImageUrl(mat.imageUrl);
                    const outOfStock = mat.availableStock <= 0;
                    return (
                      <div
                        key={mat.id}
                        draggable={!outOfStock}
                        onDragStart={(e) => {
                          e.dataTransfer.setData('text/studio-material-id', mat.id);
                        }}
                        onClick={() => !outOfStock && handleApplyMaterialQuick(mat)}
                        className={`group flex items-center gap-3 p-2.5 rounded-xl border transition-all ${
                          outOfStock
                            ? 'opacity-55 cursor-not-allowed border-[#E6DFD3] bg-[#FAF7F2]/50'
                            : isSelected
                            ? 'cursor-pointer border-[#D4A039] bg-[#FDF8EC] shadow-xs'
                            : 'cursor-pointer border-[#E6DFD3] bg-white hover:border-[#D4A039]'
                        }`}
                      >
                        <div className="w-12 h-12 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] shrink-0 flex items-center justify-center overflow-hidden p-1">
                          {thumb ? (
                            <img
                              src={thumb}
                              alt={mat.displayName}
                              draggable={false}
                              className="w-full h-full object-contain"
                            />
                          ) : (
                            <span
                              className="w-7 h-7 rounded-full border border-black/15"
                              style={{ backgroundColor: mat.hexColor }}
                            />
                          )}
                        </div>
                        <div className="min-w-0 flex-1">
                          <div className="flex items-start justify-between gap-1">
                            <p className="text-xs font-bold text-[#2A2420] truncate">
                              {mat.displayName}
                            </p>
                            {isSelected && (
                              <Check className="w-3.5 h-3.5 text-[#B8862A] shrink-0" />
                            )}
                          </div>
                          <p className="text-[11px] text-[#6B6258] truncate">
                            {mat.colorName} · {mat.dimensions}
                          </p>
                          <div className="flex items-center justify-between gap-2 mt-1 text-[10px]">
                            <span
                              className={`font-semibold tabular-nums ${
                                mat.stockStatus === 'out_of_stock'
                                  ? 'text-red-600'
                                  : mat.stockStatus === 'low'
                                  ? 'text-amber-700'
                                  : 'text-emerald-700'
                              }`}
                            >
                              {mat.stockStatus === 'out_of_stock'
                                ? 'Sem estoque'
                                : `${mat.availableStock} ${mat.stockUnit} disp.`}
                            </span>
                            {rules.showPrices && mat.estimatedUnitPrice !== undefined && (
                              <span className="font-semibold text-[#2A2420] tabular-nums">
                                {mat.estimatedUnitPrice.toLocaleString('pt-BR', {
                                  style: 'currency',
                                  currency: 'BRL',
                                })}
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            {/* CENTER: Interactive 3D & 2D Viewport */}
            <section className="lg:col-span-8 xl:col-span-6 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="inline-flex p-1 rounded-xl bg-white border border-[#E6DFD3]">
                  <button
                    type="button"
                    onClick={() => setViewMode('3d')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      viewMode === '3d'
                        ? 'bg-[#2A2420] text-white'
                        : 'text-[#6B6258] hover:text-[#2A2420]'
                    }`}
                  >
                    <Box className="w-3.5 h-3.5" />
                    Estúdio 3D Interativo
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('2d')}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      viewMode === '2d'
                        ? 'bg-[#2A2420] text-white'
                        : 'text-[#6B6258] hover:text-[#2A2420]'
                    }`}
                  >
                    <Layers className="w-3.5 h-3.5" />
                    Montador Estrutural 2D
                  </button>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto3dDefaultRole(
                        activeRoleTab === 'entremeio' ? 'entremeio' : 'crucifixo'
                      );
                      setPhoto3dModalOpen(true);
                    }}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-xs font-semibold transition-colors ${
                      customGlbGroups.crucifixo || customGlbGroups.entremeio
                        ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                        : 'bg-[#FDF8EC] border-[#D4A039]/60 text-[#8A6216] hover:border-[#D4A039]'
                    }`}
                  >
                    <Wand2 className="w-3.5 h-3.5" />
                    Foto → 3D
                  </button>
                  {selectedSlotKey && (
                    <span className="text-xs text-[#6B6258] bg-white px-3 py-1.5 rounded-xl border border-[#E6DFD3]">
                      Editando: <strong className="text-[#2A2420]">{selectedSlotKey}</strong>
                    </span>
                  )}
                </div>
              </div>

              {viewMode === '3d' ? (
                <Rosary3DViewport
                  ref={viewportRef}
                  template={currentTemplate}
                  slots={slots}
                  materials={materials}
                  selectedSlotKey={selectedSlotKey}
                  onSelectSlot={handleSelectSlot}
                  onDropMaterial={(matId) => {
                    const mat = materials.find((m) => m.id === matId);
                    if (mat) handleAssignMaterialToSlot(selectedSlotKey || mat.role, mat.role, mat.id);
                  }}
                  engravingText={personalization.engravingText}
                  customGlbGroups={customGlbGroups}
                  hasCustom3d={Boolean(customGlbGroups.crucifixo || customGlbGroups.entremeio)}
                  onOpenPhotoTo3D={() => {
                    setPhoto3dDefaultRole(
                      activeRoleTab === 'entremeio' ? 'entremeio' : 'crucifixo'
                    );
                    setPhoto3dModalOpen(true);
                  }}
                />
              ) : (
                <RosaryVisualAssembler
                  template={currentTemplate}
                  slots={slots}
                  materials={materials}
                  selectedSlotKey={selectedSlotKey}
                  onSelectSlot={handleSelectSlot}
                  onAssignMaterialToSlot={handleAssignMaterialToSlot}
                  engravingText={personalization.engravingText}
                />
              )}
            </section>

            {/* RIGHT: Personalization & Real-Time Stock/Summary */}
            <section className="lg:col-span-12 xl:col-span-3 space-y-4">
              <div className="rounded-2xl bg-white border border-[#E6DFD3] p-4 space-y-4">
                <h2 className="font-serif text-sm font-bold text-[#2A2420] flex items-center gap-2">
                  <Wand2 className="w-4 h-4 text-[#D4A039]" />
                  Personalização da Peça
                </h2>

                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-medium text-[#2A2420] mb-1">
                      Nome da sua criação
                    </label>
                    <input
                      type="text"
                      value={creationName}
                      onChange={(e) => setCreationName(e.target.value)}
                      maxLength={60}
                      placeholder="Ex: Terço Nossa Senhora das Graças"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] text-xs focus:outline-none focus:border-[#D4A039]"
                    />
                  </div>

                  {rules.allowCustomEngraving && (
                    <div>
                      <div className="flex justify-between mb-1">
                        <label className="text-xs font-medium text-[#2A2420]">
                          Gravação / Identificação
                        </label>
                        <span className="text-[10px] text-[#6B6258] tabular-nums">
                          {(personalization.engravingText || '').length}/{rules.maxEngravingChars}
                        </span>
                      </div>
                      <input
                        type="text"
                        value={personalization.engravingText || ''}
                        maxLength={rules.maxEngravingChars}
                        onChange={(e) =>
                          setPersonalization((p) => ({ ...p, engravingText: e.target.value }))
                        }
                        placeholder="Nome, iniciais ou data especial"
                        className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] text-xs focus:outline-none focus:border-[#D4A039]"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-xs font-medium text-[#2A2420] mb-1">
                      Ocasião / Intenção
                    </label>
                    <input
                      type="text"
                      value={personalization.occasion || ''}
                      onChange={(e) =>
                        setPersonalization((p) => ({ ...p, occasion: e.target.value }))
                      }
                      placeholder="Ex: Casamento, Batizado, Primeira Eucaristia"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] text-xs focus:outline-none focus:border-[#D4A039]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-medium text-[#2A2420] mb-1">
                      Observações ao Ateliê
                    </label>
                    <textarea
                      rows={2}
                      value={personalization.dedicationNote || ''}
                      onChange={(e) =>
                        setPersonalization((p) => ({ ...p, dedicationNote: e.target.value }))
                      }
                      placeholder="Detalhes sobre tamanho do nó, espaçamento ou embalagem"
                      className="w-full px-3 py-2 rounded-xl border border-[#E6DFD3] text-xs focus:outline-none focus:border-[#D4A039]"
                    />
                  </div>
                </div>
              </div>

              {/* Real-Time Stock & Price Card */}
              <div className="rounded-2xl bg-white border border-[#E6DFD3] p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-sm font-bold text-[#2A2420]">
                    Resumo & Estoque Real
                  </h3>
                  <span className="text-[11px] font-medium text-[#6B6258] tabular-nums">
                    {bomCalc.estimatedWeightG.toFixed(1)} g
                  </span>
                </div>

                {rules.showPrices && bomCalc.estimatedPrice !== undefined && (
                  <div className="p-3 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3] flex items-baseline justify-between">
                    <span className="text-xs text-[#6B6258]">Valor estimado</span>
                    <span className="font-serif text-xl font-bold text-[#2A2420] tabular-nums">
                      {bomCalc.estimatedPrice.toLocaleString('pt-BR', {
                        style: 'currency',
                        currency: 'BRL',
                      })}
                    </span>
                  </div>
                )}

                {!bomCalc.allStockSufficient && (
                  <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-[11px] text-red-800 space-y-1">
                    <div className="font-semibold flex items-center gap-1.5">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      Ajuste necessário no estoque
                    </div>
                    {bomCalc.missingMaterials.map((m) => (
                      <div key={m.name}>
                        • {m.name}: precisa {m.required}, disp. {m.available} {m.unit}
                      </div>
                    ))}
                  </div>
                )}

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {bomCalc.bom.map((b) => (
                    <div
                      key={`${b.materialId}-${b.role}`}
                      className="flex items-center justify-between gap-2 text-[11px] py-1 border-b border-[#FAF7F2]"
                    >
                      <span className="truncate text-[#2A2420] font-medium">{b.name}</span>
                      <span
                        className={`shrink-0 tabular-nums font-semibold ${
                          b.isStockSufficient ? 'text-[#6B6258]' : 'text-red-600'
                        }`}
                      >
                        {b.quantity} {b.unit} (disp: {inventoryAvailableMap.get(b.materialId) ?? b.availableStock ?? 0})
                      </span>
                    </div>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleOpenShowcase}
                  disabled={saving || bomCalc.bom.length === 0}
                  className="w-full py-2.5 rounded-xl bg-[#D4A039] hover:bg-[#B8862A] text-white text-xs font-semibold transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Finalizar & Ver Vitrine do Produto
                </button>
              </div>
            </section>
          </div>
        </main>
      )}

      <StudioClientAuthModal
        open={authModalOpen}
        tenantId={atelier.tenantId}
        atelierName={atelier.companyName}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={(token, cli) => {
          setClientToken(token);
          setClient(cli);
          try {
            window.localStorage.setItem(CLIENT_TOKEN_KEY, token);
            window.localStorage.setItem(CLIENT_PROFILE_KEY, JSON.stringify(cli));
          } catch {
            // ignore
          }
        }}
      />

      <PhotoTo3DModal
        open={photo3dModalOpen}
        onClose={() => setPhoto3dModalOpen(false)}
        defaultRole={photo3dDefaultRole}
        activeMaterialImageByRole={{
          crucifixo: materials.find((m) => m.id === slots.crucifixo?.materialId)?.cutoutDataUrl ||
            resolveCorsSafeImageUrl(materials.find((m) => m.id === slots.crucifixo?.materialId)?.imageUrl || ''),
          entremeio: materials.find((m) => m.id === slots.entremeio?.materialId)?.cutoutDataUrl ||
            resolveCorsSafeImageUrl(materials.find((m) => m.id === slots.entremeio?.materialId)?.imageUrl || ''),
        }}
        activeMaterialNameByRole={{
          crucifixo: materials.find((m) => m.id === slots.crucifixo?.materialId)?.displayName,
          entremeio: materials.find((m) => m.id === slots.entremeio?.materialId)?.displayName,
        }}
        hasCustom3dByRole={{
          crucifixo: Boolean(customGlbGroups.crucifixo),
          entremeio: Boolean(customGlbGroups.entremeio),
        }}
        onApply3DModel={(targetRole, group) => {
          setViewMode('3d');
          setCustomGlbGroups((prev) => {
            const old = prev[targetRole];
            if (old && old !== group) disposeObject3D(old);
            return {
              ...prev,
              [targetRole]: group,
            };
          });
        }}
        onClear3DModel={(targetRole) => {
          setCustomGlbGroups((prev) => {
            const old = prev[targetRole];
            if (old) disposeObject3D(old);
            return {
              ...prev,
              [targetRole]: null,
            };
          });
        }}
      />
    </div>
  );
}
