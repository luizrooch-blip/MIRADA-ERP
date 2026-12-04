'use client';

import React, { useCallback, useEffect, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  FileText,
  Layers,
  Package,
  Plus,
  RefreshCw,
  Scissors,
  Settings,
  Sparkles,
  Wand2,
} from 'lucide-react';
import { useDb } from '../context/DbContext';
import { safeStorage } from '../utils/storage';
import type {
  RosaryTemplate,
  StudioBeadShape,
  StudioComponentRole,
  StudioCreation,
  StudioMaterialConfig,
  StudioMaterialFinish,
  StudioRulesConfig,
  StudioTenantConfig,
} from '../types/studio';
import {
  DEFAULT_ROSARY_TEMPLATES,
  DEFAULT_STUDIO_RULES,
} from '../lib/studio/catalogHelpers';
import { processInventoryImage, resolveCorsSafeImageUrl } from '../lib/studio/imageProcessor';
import { toast } from './Toast';
import { MotionReveal } from './ui/MotionPrimitives';
import { Card, Button, Badge, EmptyState } from './ui';

const ROLES: Array<{ id: StudioComponentRole; label: string }> = [
  { id: 'ave_maria', label: 'Conta Ave-Maria' },
  { id: 'pai_nosso', label: 'Conta Pai-Nosso' },
  { id: 'entremeio', label: 'Entremeio / Medalha' },
  { id: 'crucifixo', label: 'Crucifixo / Cruz' },
  { id: 'separador', label: 'Separador / Tulipa' },
  { id: 'fio_corrente', label: 'Fio / Corrente' },
  { id: 'embalagem', label: 'Embalagem' },
];

const FINISHES: Array<{ id: StudioMaterialFinish; label: string }> = [
  { id: 'perola', label: 'Pérola' },
  { id: 'cristal', label: 'Cristal' },
  { id: 'metal_dourado', label: 'Metal Dourado / Ouro 18k' },
  { id: 'metal_prata', label: 'Metal Prata / Níquel' },
  { id: 'metal_envelhecido', label: 'Ouro Velho / Bronze' },
  { id: 'madeira', label: 'Madeira Nobre' },
  { id: 'pedra_natural', label: 'Pedra Natural' },
  { id: 'resina', label: 'Resina' },
  { id: 'cordao', label: 'Cordão / Fio' },
  { id: 'corrente', label: 'Corrente Metálica' },
];

const SHAPES: Array<{ id: StudioBeadShape; label: string }> = [
  { id: 'sphere', label: 'Esfera Lisa' },
  { id: 'faceted', label: 'Facetada' },
  { id: 'baroque', label: 'Barroca' },
  { id: 'oval', label: 'Oval / Arroz' },
  { id: 'cylinder', label: 'Cilíndrica' },
  { id: 'rondelle', label: 'Rondel / Tulipa' },
  { id: 'medal', label: 'Medalha / Entremeio' },
  { id: 'cross', label: 'Crucifixo' },
  { id: 'cord', label: 'Fio / Corrente' },
];

interface AdminInventoryRow {
  id: string;
  code: string;
  name: string;
  category: string;
  quantity: number;
  available: number;
  unit: string;
  status: string;
  imageUrl?: string;
  studioConfig: StudioMaterialConfig;
}

const inputCompactClass =
  'w-full px-2.5 py-1.5 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

const inputStandardClass =
  'w-full px-3 py-2 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-[var(--fg)] text-xs focus:outline-hidden focus:ring-2 focus:ring-[var(--focus-ring)] focus:border-[var(--primary)] transition-colors';

export function StudioAdminView({ onNavigate }: { onNavigate?: (view: string) => void }) {
  const { currentTenant, quotes, convertToOrder, inventory, settings } = useDb();
  const currentTenantId = currentTenant?.id || 'tenant_atelie_sagrado';

  const [tab, setTab] = useState<'materials' | 'templates' | 'rules' | 'creations' | 'share'>('materials');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [processingBatch, setProcessingBatch] = useState(false);

  const [config, setConfig] = useState<StudioTenantConfig>({
    materials: {},
    templates: DEFAULT_ROSARY_TEMPLATES,
    rules: DEFAULT_STUDIO_RULES,
  });
  const [adminInventory, setAdminInventory] = useState<AdminInventoryRow[]>([]);
  const [creations, setCreations] = useState<StudioCreation[]>([]);
  const [studioQuotes, setStudioQuotes] = useState<any[]>([]);
  const [copiedLink, setCopiedLink] = useState(false);

  const getHeaders = useCallback(() => {
    const token = safeStorage.getItem('as_jwt') || safeStorage.getItem('as_access_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      'x-tenant-id': currentTenantId || 'tenant_atelie_sagrado',
    };
    if (token) headers.Authorization = `Bearer ${token}`;
    return headers;
  }, [currentTenantId]);

  const loadAdminData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/studio/admin', {
        headers: getHeaders(),
        cache: 'no-store',
      });
      if (res.ok) {
        const data = await res.json();
        setConfig(
          data.config || {
            materials: {},
            templates: DEFAULT_ROSARY_TEMPLATES,
            rules: DEFAULT_STUDIO_RULES,
          }
        );
        setAdminInventory(Array.isArray(data.inventory) ? data.inventory : []);
        setCreations(Array.isArray(data.creations) ? data.creations : []);
        setStudioQuotes(Array.isArray(data.quotes) ? data.quotes : []);
      }
    } catch {
      // fallback gracefully
    } finally {
      setLoading(false);
    }
  }, [getHeaders]);

  useEffect(() => {
    loadAdminData();
  }, [loadAdminData, inventory.length]);

  const handleUpdateMaterial = async (row: AdminInventoryRow, patch: Partial<StudioMaterialConfig>) => {
    const updatedCfg: StudioMaterialConfig = {
      ...row.studioConfig,
      ...patch,
      inventoryId: row.id,
      updatedAt: new Date().toISOString(),
    };

    setAdminInventory((prev) =>
      prev.map((item) => (item.id === row.id ? { ...item, studioConfig: updatedCfg } : item))
    );

    try {
      const res = await fetch('/api/studio/admin', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ materialUpdate: updatedCfg }),
      });
      if (res.ok) {
        toast.success('Material atualizado', `${row.name} sincronizado no Studio Virtual.`);
      }
    } catch {
      toast.error('Erro', 'Não foi possível salvar configuração do material.');
    }
  };

  const handleGenerateCutout = async (row: AdminInventoryRow) => {
    if (!row.imageUrl) {
      toast.warning('Sem fotografia', 'Cadastre uma fotografia no Estoque para gerar o recorte.');
      return;
    }
    try {
      const res = await processInventoryImage(row.imageUrl, { maxSize: 360 });
      await handleUpdateMaterial(row, {
        cutoutDataUrl: res.cutoutDataUrl,
        hexColor: row.studioConfig.hexColor || res.dominantHex,
      });
    } catch {
      toast.error('Erro no recorte', 'Não foi possível processar a imagem deste insumo.');
    }
  };

  const handleBatchCutouts = async () => {
    const targets = adminInventory.filter((r) => r.imageUrl && !r.studioConfig.cutoutDataUrl);
    if (targets.length === 0) {
      toast.info('Tudo atualizado', 'Todos os insumos com fotografia já possuem recorte PNG.');
      return;
    }
    setProcessingBatch(true);
    let okCount = 0;
    for (const row of targets) {
      try {
        const res = await processInventoryImage(row.imageUrl!, { maxSize: 360 });
        await handleUpdateMaterial(row, {
          cutoutDataUrl: res.cutoutDataUrl,
          hexColor: row.studioConfig.hexColor || res.dominantHex,
        });
        okCount++;
      } catch {
        // continue
      }
    }
    setProcessingBatch(false);
    toast.success('Recortes gerados', `${okCount} fotografia(s) convertida(s) para o Studio Virtual.`);
  };

  const handleSaveRulesAndTemplates = async (
    nextTemplates: RosaryTemplate[],
    nextRules: StudioRulesConfig
  ) => {
    setSaving(true);
    try {
      const res = await fetch('/api/studio/admin', {
        method: 'PATCH',
        headers: getHeaders(),
        body: JSON.stringify({ templates: nextTemplates, rules: nextRules }),
      });
      if (res.ok) {
        const data = await res.json();
        setConfig(data.config);
        toast.success('Configurações salvas', 'Parâmetros do Studio Virtual atualizados.');
      }
    } catch {
      toast.error('Erro', 'Não foi possível salvar configurações do Studio.');
    } finally {
      setSaving(false);
    }
  };

  const studioUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}/studio?tenant=${encodeURIComponent(currentTenantId || 'tenant_atelie_sagrado')}`
      : `/studio?tenant=${encodeURIComponent(currentTenantId || 'tenant_atelie_sagrado')}`;

  const mergedQuotes =
    studioQuotes.length > 0
      ? studioQuotes
      : quotes.filter((q) => !q.isDeleted && q.source === 'studio_virtual');

  return (
    <div className="space-y-6 pb-12 font-sans">
      {/* Header Banner */}
      <MotionReveal>
        <Card padding="lg" className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1 min-w-0">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-xl bg-[var(--primary-soft)] border border-[var(--primary-soft-border)] text-[var(--primary)] flex items-center justify-center shrink-0">
                <Wand2 className="w-4 h-4" />
              </div>
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[var(--fg)]">
                Studio Virtual · Gestão do Ateliê Digital
              </h1>
            </div>
            <p className="text-xs text-[var(--fg-muted)]">
              Controle materiais habilitados, recortes de fotografias reais, modelos estruturais, visibilidade de preços e orçamentos dos clientes.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
            <Button
              type="button"
              variant="outline"
              onClick={loadAdminData}
              leftIcon={<RefreshCw className="w-3.5 h-3.5" />}
            >
              Atualizar
            </Button>
            <a
              href={`/studio?tenant=${encodeURIComponent(currentTenantId || 'tenant_atelie_sagrado')}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center justify-center gap-1.5 min-h-[40px] px-4 py-2 rounded-xl bg-[var(--primary)] hover:bg-[var(--primary-hover)] text-[var(--primary-foreground)] text-xs font-semibold shadow-xs transition-all whitespace-nowrap shrink-0"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              Abrir Studio do Cliente
            </a>
          </div>
        </Card>
      </MotionReveal>

      {/* Tabs */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar bg-[var(--surface-subtle)] border border-[var(--border)] p-1.5 rounded-2xl">
        {[
          { id: 'materials', label: 'Materiais & Recortes', icon: Package },
          { id: 'templates', label: 'Modelos Estruturais', icon: Layers },
          { id: 'rules', label: 'Regras & Precificação', icon: Settings },
          { id: 'creations', label: `Criações & Orçamentos (${creations.length + mergedQuotes.length})`, icon: FileText },
          { id: 'share', label: 'Link Externo do Cliente', icon: ExternalLink },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id as typeof tab)}
              className={`shrink-0 whitespace-nowrap min-h-[36px] inline-flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                active
                  ? 'bg-[var(--primary)] text-[var(--primary-foreground)] shadow-xs'
                  : 'text-[var(--fg-muted)] hover:text-[var(--fg)] hover:bg-[var(--surface-hover)]'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {loading ? (
        <Card padding="lg" className="p-12 text-center text-xs text-[var(--fg-muted)]">
          Carregando configurações do Studio...
        </Card>
      ) : tab === 'materials' ? (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
            <div className="text-xs text-[var(--fg-muted)]">
              <strong className="text-[var(--fg)] font-mono tabular-nums">{adminInventory.length}</strong> insumos
              sincronizados diretamente do Almoxarifado (estoque único).
            </div>
            <Button
              type="button"
              variant="subtle"
              size="sm"
              onClick={handleBatchCutouts}
              disabled={processingBatch}
              isLoading={processingBatch}
              leftIcon={<Scissors className="w-3.5 h-3.5 text-[var(--primary)]" />}
            >
              {processingBatch ? 'Recortando fotos...' : 'Recortar Todas as Fotos Automaticamente'}
            </Button>
          </Card>

          {adminInventory.length === 0 ? (
            <EmptyState
              icon={<Package size={28} />}
              title="Nenhum insumo cadastrado no estoque"
              description="Cadastre contas, crucifixos, entremeios e fios no módulo Estoque para configurá-los aqui."
            />
          ) : (
            <div className="grid grid-cols-1 gap-3">
              {adminInventory.map((row) => {
                const cfg = row.studioConfig;
                const thumb = cfg.cutoutDataUrl || resolveCorsSafeImageUrl(row.imageUrl || '');
                return (
                  <Card
                    key={row.id}
                    hoverable
                    padding="sm"
                    className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center"
                  >
                    <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                      <div className="w-14 h-14 rounded-xl bg-[var(--surface-subtle)] border border-[var(--border)] shrink-0 flex items-center justify-center overflow-hidden p-1">
                        {thumb ? (
                          <img
                            src={thumb}
                            alt={row.name}
                            referrerPolicy="no-referrer"
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <span
                            className="w-8 h-8 rounded-full border border-[var(--border-strong)]"
                            style={{ backgroundColor: cfg.hexColor || '#B8862A' }}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--fg)] truncate">{row.name}</p>
                        <p className="text-[11px] text-[var(--fg-muted)]">
                          <span className="font-mono">{row.code}</span> · Disp:{' '}
                          <strong className="font-mono tabular-nums text-[var(--fg)]">
                            {row.available} {row.unit}
                          </strong>
                        </p>
                        <div className="flex items-center gap-3 mt-1">
                          <label className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[var(--fg-secondary)] cursor-pointer">
                            <input
                              type="checkbox"
                              checked={cfg.enabled !== false}
                              onChange={(e) => handleUpdateMaterial(row, { enabled: e.target.checked })}
                              className="rounded border-[var(--input-border)]"
                            />
                            Ativo no Studio
                          </label>
                          {row.imageUrl && (
                            <button
                              type="button"
                              onClick={() => handleGenerateCutout(row)}
                              className="inline-flex items-center gap-1 text-[10px] font-bold text-[var(--primary)] hover:underline cursor-pointer"
                            >
                              <Scissors className="w-3 h-3" />
                              {cfg.cutoutDataUrl ? 'Re-recortar' : 'Recortar PNG'}
                            </button>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-5 gap-2 text-xs">
                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                          Papel
                        </label>
                        <select
                          value={cfg.role}
                          onChange={(e) =>
                            handleUpdateMaterial(row, { role: e.target.value as StudioComponentRole })
                          }
                          className={inputCompactClass}
                        >
                          {ROLES.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                          Acabamento
                        </label>
                        <select
                          value={cfg.finish}
                          onChange={(e) =>
                            handleUpdateMaterial(row, { finish: e.target.value as StudioMaterialFinish })
                          }
                          className={inputCompactClass}
                        >
                          {FINISHES.map((f) => (
                            <option key={f.id} value={f.id}>
                              {f.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                          Formato 3D
                        </label>
                        <select
                          value={cfg.shape || 'sphere'}
                          onChange={(e) =>
                            handleUpdateMaterial(row, { shape: e.target.value as StudioBeadShape })
                          }
                          className={inputCompactClass}
                        >
                          {SHAPES.map((s) => (
                            <option key={s.id} value={s.id}>
                              {s.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                          Diâmetro (mm)
                        </label>
                        <input
                          type="number"
                          min={2}
                          max={80}
                          value={cfg.beadSizeMm || 8}
                          onChange={(e) =>
                            handleUpdateMaterial(row, { beadSizeMm: Number(e.target.value) || 8 })
                          }
                          className={`${inputCompactClass} font-mono tabular-nums`}
                        />
                      </div>

                      <div>
                        <label className="block text-[10px] font-semibold text-[var(--fg-muted)] mb-0.5">
                          Cor Base
                        </label>
                        <div className="flex items-center gap-1.5">
                          <input
                            type="color"
                            value={cfg.hexColor || '#B8862A'}
                            onChange={(e) => handleUpdateMaterial(row, { hexColor: e.target.value })}
                            className="w-8 h-7 rounded border border-[var(--input-border)] bg-[var(--input-bg)] cursor-pointer shrink-0"
                          />
                          <input
                            type="text"
                            value={cfg.colorName || ''}
                            onChange={(e) => handleUpdateMaterial(row, { colorName: e.target.value })}
                            placeholder="Cor"
                            className={inputCompactClass}
                          />
                        </div>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      ) : tab === 'templates' ? (
        <div className="space-y-4">
          <Card padding="sm" className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <p className="text-xs text-[var(--fg-muted)]">
              Estruturas disponíveis como ponto de partida no Studio Virtual.
            </p>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                const customTpl: RosaryTemplate = {
                  id: 'tpl_' + Date.now(),
                  name: 'Modelo Personalizado',
                  subtitle: '5 Mistérios · Sob Medida',
                  description: 'Nova estrutura personalizada do ateliê.',
                  decadesCount: 5,
                  avePerDecade: 10,
                  stemAveCount: 3,
                  stemPaiCount: 2,
                  includeSpacers: false,
                  cordMetersPerUnit: 1.8,
                  estimatedMinutes: 45,
                  enabled: true,
                };
                const next = [...config.templates, customTpl];
                setConfig((prev) => ({ ...prev, templates: next }));
                handleSaveRulesAndTemplates(next, config.rules);
              }}
              leftIcon={<Plus className="w-3.5 h-3.5" />}
              className="w-full sm:w-auto"
            >
              Novo Modelo
            </Button>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {config.templates.map((tpl) => (
              <Card key={tpl.id} hoverable padding="md" className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <input
                    type="text"
                    value={tpl.name}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        templates: prev.templates.map((t) =>
                          t.id === tpl.id ? { ...t, name: e.target.value } : t
                        ),
                      }))
                    }
                    className="font-bold tracking-tight text-base text-[var(--fg)] bg-transparent border-b border-transparent focus:border-[var(--primary)] focus:outline-none flex-1 mr-2"
                  />
                  <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--fg-secondary)] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={tpl.enabled !== false}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          templates: prev.templates.map((t) =>
                            t.id === tpl.id ? { ...t, enabled: e.target.checked } : t
                          ),
                        }))
                      }
                      className="rounded border-[var(--input-border)]"
                    />
                    Ativo
                  </label>
                </div>

                <div className="grid grid-cols-3 gap-2 text-xs">
                  <div>
                    <label className="block text-[10px] text-[var(--fg-muted)] mb-1">Dezenas</label>
                    <input
                      type="number"
                      min={1}
                      max={20}
                      value={tpl.decadesCount}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          templates: prev.templates.map((t) =>
                            t.id === tpl.id ? { ...t, decadesCount: Number(e.target.value) || 5 } : t
                          ),
                        }))
                      }
                      className={`${inputCompactClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--fg-muted)] mb-1">Fio (m)</label>
                    <input
                      type="number"
                      step={0.1}
                      min={0.2}
                      value={tpl.cordMetersPerUnit}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          templates: prev.templates.map((t) =>
                            t.id === tpl.id
                              ? { ...t, cordMetersPerUnit: Number(e.target.value) || 1.8 }
                              : t
                          ),
                        }))
                      }
                      className={`${inputCompactClass} font-mono tabular-nums`}
                    />
                  </div>
                  <div>
                    <label className="block text-[10px] text-[var(--fg-muted)] mb-1">Tempo (min)</label>
                    <input
                      type="number"
                      min={5}
                      value={tpl.estimatedMinutes}
                      onChange={(e) =>
                        setConfig((prev) => ({
                          ...prev,
                          templates: prev.templates.map((t) =>
                            t.id === tpl.id
                              ? { ...t, estimatedMinutes: Number(e.target.value) || 45 }
                              : t
                          ),
                        }))
                      }
                      className={`${inputCompactClass} font-mono tabular-nums`}
                    />
                  </div>
                </div>

                <label className="inline-flex items-center gap-2 text-xs text-[var(--fg-secondary)] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={tpl.includeSpacers}
                    onChange={(e) =>
                      setConfig((prev) => ({
                        ...prev,
                        templates: prev.templates.map((t) =>
                          t.id === tpl.id ? { ...t, includeSpacers: e.target.checked } : t
                        ),
                      }))
                    }
                    className="rounded border-[var(--input-border)]"
                  />
                  Incluir tulipas / separadores nos mistérios
                </label>
              </Card>
            ))}
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="primary"
              disabled={saving}
              isLoading={saving}
              onClick={() => handleSaveRulesAndTemplates(config.templates, config.rules)}
              className="w-full sm:w-auto min-h-[42px]"
            >
              Salvar Modelos Estruturais
            </Button>
          </div>
        </div>
      ) : tab === 'rules' ? (
        <Card padding="lg" className="space-y-5 max-w-3xl">
          <h2 className="text-lg font-bold tracking-tight text-[var(--fg)]">
            Regras de Personalização & Visibilidade de Preço
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
            {[
              { key: 'enabled', label: 'Studio Virtual habilitado para clientes externos' },
              { key: 'showPrices', label: 'Exibir preço estimado calculado pelo motor do ERP' },
              { key: 'allowCustomEngraving', label: 'Permitir gravação / nome personalizado' },
              {
                key: 'allowPerDecadeCustomization',
                label: 'Permitir personalizar contas ou dezenas individuais',
              },
              { key: 'requireLoginToSave', label: 'Exigir cadastro/login do cliente para salvar criação' },
            ].map((item) => (
              <label
                key={item.key}
                className="flex items-center gap-2.5 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] cursor-pointer hover:bg-[var(--surface-hover)] transition-colors"
              >
                <input
                  type="checkbox"
                  checked={Boolean((config.rules as Record<string, unknown>)[item.key])}
                  onChange={(e) =>
                    setConfig((prev) => ({
                      ...prev,
                      rules: { ...prev.rules, [item.key]: e.target.checked },
                    }))
                  }
                  className="rounded border-[var(--input-border)]"
                />
                <span className="font-medium text-[var(--fg-secondary)]">{item.label}</span>
              </label>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
            <div>
              <label className="block font-bold text-[var(--fg-secondary)] mb-1">Margem padrão (%)</label>
              <input
                type="number"
                min={10}
                max={80}
                value={config.rules.defaultMarginPercent}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    rules: { ...prev.rules, defaultMarginPercent: Number(e.target.value) || 55 },
                  }))
                }
                className={`${inputStandardClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--fg-secondary)] mb-1">Valor Hora Artesanal (R$)</label>
              <input
                type="number"
                min={1}
                value={config.rules.defaultLaborHourlyRate}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    rules: {
                      ...prev.rules,
                      defaultLaborHourlyRate: Number(e.target.value) || settings.laborHourlyRate || 30,
                    },
                  }))
                }
                className={`${inputStandardClass} font-mono tabular-nums`}
              />
            </div>
            <div>
              <label className="block font-bold text-[var(--fg-secondary)] mb-1">
                Máx. caracteres na gravação
              </label>
              <input
                type="number"
                min={5}
                max={100}
                value={config.rules.maxEngravingChars}
                onChange={(e) =>
                  setConfig((prev) => ({
                    ...prev,
                    rules: { ...prev.rules, maxEngravingChars: Number(e.target.value) || 36 },
                  }))
                }
                className={`${inputStandardClass} font-mono tabular-nums`}
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--fg-secondary)] mb-1">
              Mensagem de boas-vindas no Studio Virtual
            </label>
            <textarea
              rows={2}
              value={config.rules.atelierWelcomeMessage}
              onChange={(e) =>
                setConfig((prev) => ({
                  ...prev,
                  rules: { ...prev.rules, atelierWelcomeMessage: e.target.value },
                }))
              }
              className={inputStandardClass}
            />
          </div>

          <Button
            type="button"
            variant="primary"
            disabled={saving}
            isLoading={saving}
            onClick={() => handleSaveRulesAndTemplates(config.templates, config.rules)}
            className="w-full sm:w-auto min-h-[42px]"
          >
            Salvar Regras do Studio
          </Button>
        </Card>
      ) : tab === 'creations' ? (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <Card padding="md" className="space-y-3">
            <h3 className="text-base font-bold tracking-tight text-[var(--fg)]">
              Criações dos Clientes ({creations.length})
            </h3>
            {creations.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">Nenhuma criação salva pelos clientes ainda.</p>
            ) : (
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
                {creations.map((cr) => (
                  <div
                    key={cr.id}
                    className="flex items-center gap-3 p-3 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)]"
                  >
                    <div className="w-14 h-14 rounded-xl bg-[var(--surface)] border border-[var(--border)] shrink-0 overflow-hidden flex items-center justify-center">
                      {cr.previewImageUrl ? (
                        <img
                          src={cr.previewImageUrl}
                          alt={cr.name}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-contain"
                        />
                      ) : (
                        <Sparkles className="w-4 h-4 text-[var(--primary)]" />
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-[var(--fg)] truncate">{cr.name}</p>
                      <p className="text-[11px] text-[var(--fg-muted)] truncate">
                        {cr.clientName || 'Visitante'} · {cr.templateName}
                      </p>
                      <div className="flex items-center gap-2.5 mt-1 text-[11px]">
                        <a
                          href={`/studio?share=${encodeURIComponent(cr.shareSlug)}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-semibold text-[var(--primary)] hover:underline inline-flex items-center gap-1"
                        >
                          Ver Vitrine <ExternalLink className="w-3 h-3" />
                        </a>
                        {cr.estimatedPrice !== undefined && (
                          <span className="font-mono text-[var(--fg-secondary)] tabular-nums">
                            {cr.estimatedPrice.toLocaleString('pt-BR', {
                              style: 'currency',
                              currency: 'BRL',
                            })}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>

          <Card padding="md" className="space-y-3">
            <h3 className="text-base font-bold tracking-tight text-[var(--fg)]">
              Solicitações de Orçamento via Studio ({mergedQuotes.length})
            </h3>
            {mergedQuotes.length === 0 ? (
              <p className="text-xs text-[var(--fg-muted)]">
                Nenhum orçamento originado pelo Studio Virtual ainda.
              </p>
            ) : (
              <div className="space-y-2.5 max-h-[480px] overflow-y-auto">
                {mergedQuotes.map((q) => (
                  <div
                    key={q.id}
                    className="p-3.5 rounded-xl border border-[var(--border)] bg-[var(--surface-subtle)] space-y-2"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[var(--fg)] truncate">{q.clientName}</p>
                        <div className="flex items-center gap-1.5 mt-0.5 text-[11px] text-[var(--fg-muted)]">
                          <span className="font-mono">{q.quoteNumber || q.id}</span>
                          <span aria-hidden="true">·</span>
                          <Badge variant={q.status === 'converted' ? 'success' : 'neutral'} size="xs">
                            {q.status}
                          </Badge>
                        </div>
                      </div>
                      <span className="text-xs font-mono font-bold text-[var(--fg)] tabular-nums shrink-0">
                        {Number(q.total || 0).toLocaleString('pt-BR', {
                          style: 'currency',
                          currency: 'BRL',
                        })}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {q.status !== 'converted' && (
                        <Button
                          type="button"
                          size="xs"
                          variant="success"
                          onClick={() => {
                            const res = convertToOrder(q.id);
                            if (res.success) {
                              toast.success(
                                'Convertido em Pedido',
                                'Pedido gerado e insumos deduzidos do estoque.'
                              );
                              loadAdminData();
                            } else {
                              toast.error('Falha na conversão', res.error || 'Verifique estoque no ERP.');
                            }
                          }}
                          leftIcon={<CheckCircle2 className="w-3 h-3" />}
                        >
                          Converter em Pedido
                        </Button>
                      )}
                      {onNavigate && (
                        <Button
                          type="button"
                          size="xs"
                          variant="outline"
                          onClick={() => onNavigate('quotes')}
                        >
                          Abrir em Orçamentos
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      ) : (
        <Card padding="lg" className="max-w-2xl space-y-4">
          <h2 className="text-lg font-bold tracking-tight text-[var(--fg)]">
            Link Exclusivo para Clientes Externos
          </h2>
          <p className="text-xs text-[var(--fg-muted)] leading-relaxed">
            Compartilhe este endereço no Instagram, WhatsApp ou site do ateliê. Os clientes montam seus terços em 2D/3D usando o acervo real do seu estoque e solicitam orçamento sem acessar nenhum dado administrativo do ERP.
          </p>
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <input
              type="text"
              readOnly
              value={studioUrl}
              className="w-full sm:flex-1 sm:min-w-0 px-3.5 py-2.5 rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] text-xs font-mono text-[var(--fg)]"
            />
            <Button
              type="button"
              variant="primary"
              onClick={async () => {
                await navigator.clipboard.writeText(studioUrl).catch(() => {});
                setCopiedLink(true);
                setTimeout(() => setCopiedLink(false), 2000);
              }}
              leftIcon={copiedLink ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              className="w-full sm:w-auto"
            >
              {copiedLink ? 'Copiado' : 'Copiar Link'}
            </Button>
          </div>
        </Card>
      )}
    </div>
  );
}
