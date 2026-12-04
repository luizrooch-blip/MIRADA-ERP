'use client';

import React, { useEffect, useState } from 'react';
import * as THREE from 'three';
import {
  Camera,
  CheckCircle2,
  Download,
  ImagePlus,
  Loader2,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  convertPhotosTo3dGlb,
  parseGlbBufferToGroup,
} from '../../lib/studio/photoTo3dEngine';
import { sanitizeExportFilename, triggerBlobDownload } from '../../lib/studio/threejsExporter';

export type PhotoTo3DTargetRole = 'crucifixo' | 'entremeio';

interface PhotoTo3DModalProps {
  open: boolean;
  onClose: () => void;
  defaultRole?: PhotoTo3DTargetRole;
  activeMaterialImageByRole?: Partial<Record<PhotoTo3DTargetRole, string>>;
  activeMaterialNameByRole?: Partial<Record<PhotoTo3DTargetRole, string>>;
  hasCustom3dByRole?: Partial<Record<PhotoTo3DTargetRole, boolean>>;
  onApply3DModel: (role: PhotoTo3DTargetRole, group: THREE.Group, glbBuffer: ArrayBuffer) => void;
  onClear3DModel: (role: PhotoTo3DTargetRole) => void;
}

const ANGLE_LABELS = [
  { idx: 0, label: 'Frente (Principal)' },
  { idx: 1, label: 'Verso (Opcional)' },
  { idx: 2, label: 'Lateral (Opcional)' },
  { idx: 3, label: 'Detalhe (Opcional)' },
];

export function PhotoTo3DModal({
  open,
  onClose,
  defaultRole = 'crucifixo',
  activeMaterialImageByRole,
  activeMaterialNameByRole,
  hasCustom3dByRole,
  onApply3DModel,
  onClear3DModel,
}: PhotoTo3DModalProps) {
  const [role, setRole] = useState<PhotoTo3DTargetRole>(defaultRole);
  const [images, setImages] = useState<string[]>(['', '', '', '']);
  const [roughness, setRoughness] = useState(0.08);
  const [clearcoat, setClearcoat] = useState(1.0);
  const [stripNoisyMaps, setStripNoisyMaps] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [progressLabel, setProgressLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [resultBuffer, setResultBuffer] = useState<ArrayBuffer | null>(null);
  const [resultPreview, setResultPreview] = useState<string>('');
  const [resultEngineLabel, setResultEngineLabel] = useState<string>('');

  useEffect(() => {
    if (!open) return;
    setRole(defaultRole);
    const defaultImg = activeMaterialImageByRole?.[defaultRole] || '';
    setImages([defaultImg, '', '', '']);
    setErrorMsg('');
    setResultBuffer(null);
    setResultPreview(defaultImg);
    setResultEngineLabel('');
  }, [open, defaultRole, activeMaterialImageByRole]);

  const handleRoleSwitch = (nextRole: PhotoTo3DTargetRole) => {
    setRole(nextRole);
    const defaultImg = activeMaterialImageByRole?.[nextRole] || '';
    setImages([defaultImg, '', '', '']);
    setResultBuffer(null);
    setResultPreview(defaultImg);
    setErrorMsg('');
  };

  const handleFileUpload = (slotIdx: number, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImages((prev) => {
          const next = [...prev];
          next[slotIdx] = reader.result as string;
          return next;
        });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerate = async () => {
    const validUrls = images.map((u) => u.trim()).filter(Boolean).slice(0, 4);
    if (validUrls.length === 0) {
      setErrorMsg('Adicione ao menos a fotografia frontal do componente.');
      return;
    }

    setProcessing(true);
    setErrorMsg('');
    setProgressLabel('Analisando fotografias e removendo fundo...');

    try {
      let finalGlbBuffer: ArrayBuffer | null = null;
      let engineUsed = 'Conversor PBR Local (Recorte + Relevo)';
      let previewUrl = validUrls[0];

      // Try server-side image-to-3d (uses Meshy AI if MESHY_API_KEY is configured, otherwise graceful procedural_pbr signal)
      try {
        const startRes = await fetch('/api/studio/image-to-3d', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ imageUrls: validUrls }),
        });
        const startData = await startRes.json();

        if (startRes.ok && startData.configured && startData.taskId) {
          const taskId = String(startData.taskId);
          const mode = startData.mode === 'multi' ? 'multi' : 'single';
          engineUsed =
            mode === 'multi'
              ? 'Escultura Neural 3D Multi-Ângulo (Meshy PBR)'
              : 'Escultura Neural 3D (Meshy PBR)';

          for (let attempt = 0; attempt < 40; attempt++) {
            setProgressLabel(
              `Gerando malha 3D PBR (${attempt * 3}s)...`
            );
            await new Promise((r) => setTimeout(r, 3000));
            const pollRes = await fetch(
              `/api/studio/image-to-3d?taskId=${encodeURIComponent(taskId)}&mode=${mode}`
            );
            const pollData = await pollRes.json();
            if (pollData.status === 'SUCCEEDED' && pollData.glbUrl) {
              setProgressLabel('Baixando modelo .GLB e aplicando polimento de estúdio...');
              const dlRes = await fetch(
                `/api/studio/image-to-3d?downloadUrl=${encodeURIComponent(pollData.glbUrl)}`
              );
              if (dlRes.ok) {
                finalGlbBuffer = await dlRes.arrayBuffer();
              }
              break;
            }
            if (pollData.status === 'FAILED' || pollData.status === 'EXPIRED') {
              break;
            }
          }
        }
      } catch {
        // Silently fall back to procedural PBR multi-view generator
      }

      if (!finalGlbBuffer) {
        setProgressLabel('Construindo geometria 3D chanfrada com mapas PBR das fotografias...');
        const localRes = await convertPhotosTo3dGlb({
          imageUrls: validUrls,
          roleHint: role,
          roughness,
          clearcoat,
        });
        finalGlbBuffer = localRes.glbBuffer;
        previewUrl = localRes.previewCutoutUrl;
      }

      setProgressLabel('Polindo materiais PBR (clearcoat & IOR)...');
      const parsedGroup = await parseGlbBufferToGroup(finalGlbBuffer, {
        roughness,
        clearcoat,
        stripNoisyMaps,
      });

      setResultBuffer(finalGlbBuffer);
      setResultPreview(previewUrl);
      setResultEngineLabel(engineUsed);
      onApply3DModel(role, parsedGroup, finalGlbBuffer);
    } catch (err: any) {
      setErrorMsg(err?.message || 'Não foi possível converter as fotografias em 3D.');
    } finally {
      setProcessing(false);
      setProgressLabel('');
    }
  };

  if (!open) return null;

  const filledCount = images.filter((i) => i.trim().length > 0).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white border border-[#E6DFD3] shadow-xl overflow-hidden max-h-[92vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E6DFD3] bg-[#FAF7F2]">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[#FDF8EC] border border-[#D4A039]/40 flex items-center justify-center">
              <Camera className="w-4 h-4 text-[#B8862A]" />
            </div>
            <div>
              <h2 className="font-serif text-base font-bold text-[#2A2420]">
                Conversor Foto → Peça 3D Polida
              </h2>
              <p className="text-[11px] text-[#6B6258]">
                Gere um modelo 3D PBR a partir de 1 a 4 fotografias reais do insumo
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-[#6B6258] hover:bg-white hover:text-[#2A2420]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {/* Role selector */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="inline-flex p-1 rounded-xl bg-[#FAF7F2] border border-[#E6DFD3]">
              {(['crucifixo', 'entremeio'] as PhotoTo3DTargetRole[]).map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => handleRoleSwitch(r)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    role === r
                      ? 'bg-[#2A2420] text-white'
                      : 'text-[#6B6258] hover:text-[#2A2420]'
                  }`}
                >
                  {r === 'crucifixo' ? 'Crucifixo' : 'Entremeio / Medalha'}
                </button>
              ))}
            </div>

            {hasCustom3dByRole?.[role] && (
              <button
                type="button"
                onClick={() => onClear3DModel(role)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-red-200 bg-red-50 text-red-700 text-xs font-semibold hover:bg-red-100"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Restaurar Peça Padrão
              </button>
            )}
          </div>

          {activeMaterialNameByRole?.[role] && (
            <div className="text-xs text-[#6B6258] bg-[#FAF7F2] px-3 py-2 rounded-xl border border-[#E6DFD3]">
              Componente ativo no terço:{' '}
              <strong className="text-[#2A2420]">{activeMaterialNameByRole[role]}</strong>
            </div>
          )}

          {/* 4 Photo Angle Slots */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {ANGLE_LABELS.map(({ idx, label }) => {
              const src = images[idx];
              return (
                <div
                  key={idx}
                  className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-2.5 flex flex-col gap-2"
                >
                  <span className="text-[11px] font-semibold text-[#2A2420] truncate">
                    {label}
                  </span>
                  <label className="relative aspect-square rounded-lg bg-white border border-dashed border-[#D8CEBE] hover:border-[#D4A039] cursor-pointer flex flex-col items-center justify-center overflow-hidden p-1.5 text-center">
                    {src ? (
                      <img
                        src={src}
                        alt={label}
                        className="w-full h-full object-contain"
                      />
                    ) : (
                      <>
                        <ImagePlus className="w-5 h-5 text-[#B8862A] mb-1" />
                        <span className="text-[10px] text-[#6B6258]">Enviar foto</span>
                      </>
                    )}
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => handleFileUpload(idx, e.target.files?.[0])}
                    />
                  </label>
                  {src && (
                    <button
                      type="button"
                      onClick={() =>
                        setImages((prev) => {
                          const next = [...prev];
                          next[idx] = '';
                          return next;
                        })
                      }
                      className="text-[10px] text-red-600 hover:underline self-end"
                    >
                      Remover
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Product Polish Controls */}
          <div className="rounded-xl border border-[#E6DFD3] bg-[#FAF7F2] p-3.5 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#2A2420] flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4A039]" />
                Polimento PBR de Estúdio
              </span>
              <span className="text-[11px] text-[#6B6258] tabular-nums">
                {filledCount} {filledCount === 1 ? 'foto' : 'fotos'} selecionadas
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#6B6258]">Rugosidade (Brilho)</span>
                  <span className="font-semibold tabular-nums">{roughness.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0.02}
                  max={0.65}
                  step={0.02}
                  value={roughness}
                  onChange={(e) => setRoughness(parseFloat(e.target.value))}
                  className="w-full accent-[#D4A039]"
                />
              </label>

              <label className="space-y-1">
                <div className="flex justify-between">
                  <span className="text-[#6B6258]">Verniz Clearcoat</span>
                  <span className="font-semibold tabular-nums">{clearcoat.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={clearcoat}
                  onChange={(e) => setClearcoat(parseFloat(e.target.value))}
                  className="w-full accent-[#D4A039]"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-[#2A2420] cursor-pointer">
              <input
                type="checkbox"
                checked={stripNoisyMaps}
                onChange={(e) => setStripNoisyMaps(e.target.checked)}
                className="accent-[#D4A039]"
              />
              Remover mapas ruidosos e aplicar acabamento de joia lisa (Product Polish)
            </label>
          </div>

          {errorMsg && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700">
              {errorMsg}
            </div>
          )}

          {resultBuffer && (
            <div className="flex items-center justify-between gap-3 p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-900">
              <div className="flex items-center gap-3 min-w-0">
                {resultPreview && (
                  <img
                    src={resultPreview}
                    alt="Preview 3D"
                    className="w-10 h-10 rounded-lg bg-white border border-emerald-200 object-contain p-0.5 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-bold">
                    <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                    Peça 3D aplicada ao terço!
                  </div>
                  <p className="text-[11px] text-emerald-800 truncate">{resultEngineLabel}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  const blob = new Blob([resultBuffer], { type: 'model/gltf-binary' });
                  triggerBlobDownload(blob, sanitizeExportFilename(`peca-${role}-3d`, 'glb'));
                }}
                className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-semibold text-emerald-900 hover:bg-emerald-100"
              >
                <Download className="w-3.5 h-3.5" />
                Baixar .GLB
              </button>
            </div>
          )}
        </div>

        <div className="px-5 py-3.5 border-t border-[#E6DFD3] bg-[#FAF7F2] flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-[#6B6258]">
            {processing ? progressLabel : 'A peça convertida substitui o slot no estúdio 3D em tempo real.'}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-xl bg-white border border-[#E6DFD3] text-xs font-semibold text-[#2A2420]"
            >
              Fechar
            </button>
            <button
              type="button"
              onClick={handleGenerate}
              disabled={processing || filledCount === 0}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D4A039] hover:bg-[#B8862A] text-white text-xs font-semibold disabled:opacity-50"
            >
              {processing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Convertendo...
                </>
              ) : (
                <>
                  <Sparkles className="w-3.5 h-3.5" />
                  Gerar & Aplicar no Terço 3D
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
