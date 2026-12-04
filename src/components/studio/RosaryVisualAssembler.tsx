'use client';

import React, { useMemo, useState } from 'react';
import { Move, Sparkles, Wand2 } from 'lucide-react';
import type {
  RosaryTemplate,
  StudioCatalogMaterial,
  StudioComponentRole,
  StudioRosarySlots,
} from '../../types/studio';
import { resolveCorsSafeImageUrl } from '../../lib/studio/imageProcessor';

interface RosaryVisualAssemblerProps {
  template: RosaryTemplate;
  slots: StudioRosarySlots;
  materials: StudioCatalogMaterial[];
  selectedSlotKey: string | null;
  onSelectSlot: (slotKey: string, role: StudioComponentRole) => void;
  onAssignMaterialToSlot: (slotKey: string, role: StudioComponentRole, materialId: string) => void;
  engravingText?: string;
}

interface PositionedNode {
  slotKey: string;
  role: StudioComponentRole;
  label: string;
  x: number;
  y: number;
  sizePx: number;
  material?: StudioCatalogMaterial;
}

export function RosaryVisualAssembler({
  template,
  slots,
  materials,
  selectedSlotKey,
  onSelectSlot,
  onAssignMaterialToSlot,
  engravingText,
}: RosaryVisualAssemblerProps) {
  const [dragTargetKey, setDragTargetKey] = useState<string | null>(null);

  const materialsMap = useMemo(() => {
    const map = new Map<string, StudioCatalogMaterial>();
    materials.forEach((m) => map.set(m.id, m));
    return map;
  }, [materials]);

  const getMat = (id?: string) => (id ? materialsMap.get(id) : undefined);

  const defaultAve = getMat(slots.aveMaria?.materialId);
  const defaultPai = getMat(slots.paiNosso?.materialId) || defaultAve;
  const entremeio = getMat(slots.entremeio?.materialId);
  const crucifix = getMat(slots.crucifixo?.materialId);
  const spacer = slots.separador?.materialId ? getMat(slots.separador.materialId) : undefined;
  const cord = getMat(slots.fioCorrente?.materialId);

  const { nodes, loopPath, stemPath } = useMemo(() => {
    const items: PositionedNode[] = [];
    const cx = 300;
    const isSingle = template.decadesCount === 1;
    const cy = isSingle ? 210 : 215;
    const rx = isSingle ? 128 : 195;
    const ry = isSingle ? 128 : 185;

    interface SeqBead {
      slotKey: string;
      role: StudioComponentRole;
      label: string;
      mat?: StudioCatalogMaterial;
      sizePx: number;
    }

    const seq: SeqBead[] = [];
    for (let d = 0; d < template.decadesCount; d++) {
      const ov = slots.decadeOverrides?.[d];
      const paiDefaultId = ov?.paiNossoMaterialId || slots.paiNosso?.materialId;
      const aveDefaultId = ov?.aveMariaMaterialId || slots.aveMaria?.materialId;

      for (let b = 0; b < template.avePerDecade; b++) {
        const key = `decade-${d}-ave-${b}`;
        const mat = getMat(slots.customBeadOverrides?.[key] || aveDefaultId) || defaultAve;
        seq.push({
          slotKey: key,
          role: 'ave_maria',
          label: `${d + 1}ª Dezena · Ave-Maria ${b + 1}`,
          mat,
          sizePx: Math.max(14, Math.min(24, Math.round((mat?.beadSizeMm || 8) * 1.9 * (slots.aveMaria?.scale || 1)))),
        });
      }

      if (d < template.decadesCount - 1) {
        if (template.includeSpacers && spacer) {
          seq.push({
            slotKey: 'separador',
            role: 'separador',
            label: 'Separador / Tulipa',
            mat: spacer,
            sizePx: 12,
          });
        }
        const paiKey = `decade-${d}-pai`;
        const paiMat = getMat(slots.customBeadOverrides?.[paiKey] || paiDefaultId) || defaultPai;
        seq.push({
          slotKey: paiKey,
          role: 'pai_nosso',
          label: `${d + 1}º Mistério (Pai-Nosso)`,
          mat: paiMat,
          sizePx: Math.max(19, Math.min(30, Math.round((paiMat?.beadSizeMm || 10) * 2.1 * (slots.paiNosso?.scale || 1)))),
        });
        if (template.includeSpacers && spacer) {
          seq.push({
            slotKey: 'separador',
            role: 'separador',
            label: 'Separador / Tulipa',
            mat: spacer,
            sizePx: 12,
          });
        }
      }
    }

    const count = seq.length;
    const loopCoords: Array<{ x: number; y: number }> = [];
    seq.forEach((entry, idx) => {
      const t = count <= 1 ? 0.5 : idx / (count - 1);
      const angle = Math.PI * 0.42 - t * Math.PI * 1.84;
      const pinch = 1 - 0.14 * Math.pow(Math.max(0, Math.sin(angle)), 1.5);
      const x = cx + Math.cos(angle) * rx * pinch;
      const y = cy + Math.sin(angle) * ry;
      loopCoords.push({ x, y });
      items.push({
        ...entry,
        x,
        y,
      });
    });

    const entY = cy + ry + 34;
    items.push({
      slotKey: 'entremeio',
      role: 'entremeio',
      label: 'Entremeio / Medalha Central',
      x: cx,
      y: entY,
      sizePx: 48,
      material: entremeio,
    });

    const stemStartY = entY + 42;
    const stemNodes: Array<{ slotKey: string; role: StudioComponentRole; label: string; mat?: StudioCatalogMaterial; sizePx: number }> = [];
    if (template.stemPaiCount >= 1) {
      const mat = getMat(slots.customBeadOverrides?.['stem-pai-0']) || defaultPai;
      stemNodes.push({
        slotKey: 'stem-pai-0',
        role: 'pai_nosso',
        label: 'Pai-Nosso Inicial',
        mat,
        sizePx: 23,
      });
    }
    for (let i = 0; i < template.stemAveCount; i++) {
      const k = `stem-ave-${i}`;
      const mat = getMat(slots.customBeadOverrides?.[k]) || defaultAve;
      stemNodes.push({
        slotKey: k,
        role: 'ave_maria',
        label: `Ave-Maria da Haste (${i + 1}/3)`,
        mat,
        sizePx: 17,
      });
    }
    if (template.stemPaiCount >= 2) {
      const mat = getMat(slots.customBeadOverrides?.['stem-pai-1']) || defaultPai;
      stemNodes.push({
        slotKey: 'stem-pai-1',
        role: 'pai_nosso',
        label: 'Pai-Nosso da Haste',
        mat,
        sizePx: 23,
      });
    }

    const stemSpacing = isSingle ? 32 : 28;
    stemNodes.forEach((sNode, idx) => {
      items.push({
        ...sNode,
        x: cx,
        y: stemStartY + idx * stemSpacing,
      });
    });

    const cruzY = stemStartY + stemNodes.length * stemSpacing + 34;
    items.push({
      slotKey: 'crucifixo',
      role: 'crucifixo',
      label: 'Crucifixo',
      x: cx,
      y: cruzY,
      sizePx: 64,
      material: crucifix,
    });

    const lp = `M ${cx - 18} ${entY - 12} ` + loopCoords.map((p) => `L ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ') + ` L ${cx + 18} ${entY - 12}`;
    const sp = `M ${cx} ${entY + 18} L ${cx} ${cruzY - 10}`;

    return { nodes: items, loopPath: lp, stemPath: sp };
  }, [template, slots, materialsMap, defaultAve, defaultPai, entremeio, crucifix, spacer]);

  const cordColor = cord?.hexColor || '#C8A86B';

  return (
    <div className="relative w-full h-full min-h-[540px] lg:min-h-[600px] rounded-2xl bg-[#FAF7F2] border border-[#E6DFD3] flex flex-col overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 bg-white border-b border-[#E6DFD3]">
        <div className="flex items-center gap-2 text-xs text-[#6B6258]">
          <Move className="w-4 h-4 text-[#B8862A]" />
          <span>
            Arraste materiais do catálogo diretamente sobre qualquer conta, entremeio ou crucifixo
          </span>
        </div>
        {cord && (
          <button
            type="button"
            onClick={() => onSelectSlot('fio_corrente', 'fio_corrente')}
            className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
              selectedSlotKey === 'fio_corrente'
                ? 'border-[#D4A039] bg-[#FDF8EC] text-[#2A2420]'
                : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#6B6258]'
            }`}
          >
            <span
              className="w-3 h-3 rounded-full border border-black/15"
              style={{ backgroundColor: cordColor }}
            />
            <span>Base: {cord.displayName}</span>
          </button>
        )}
      </div>

      <div className="relative flex-1 p-3 sm:p-4 overflow-auto">
        <div className="relative w-[600px] h-[640px] mx-auto shrink-0 select-none">
          <svg
            viewBox="0 0 600 640"
            className="absolute inset-0 w-full h-full pointer-events-none"
          >
            <path
              d={loopPath}
              fill="none"
              stroke={cordColor}
              strokeWidth={cord?.finish === 'corrente' ? 2.5 : 3.5}
              strokeDasharray={cord?.finish === 'corrente' ? '4 3' : undefined}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <path
              d={stemPath}
              fill="none"
              stroke={cordColor}
              strokeWidth={cord?.finish === 'corrente' ? 2.5 : 3.5}
              strokeDasharray={cord?.finish === 'corrente' ? '4 3' : undefined}
              strokeLinecap="round"
            />
          </svg>

          {nodes.map((node) => {
            const isSelected = selectedSlotKey === node.slotKey;
            const isDragTarget = dragTargetKey === node.slotKey;
            const imgUrl = node.material?.cutoutDataUrl || resolveCorsSafeImageUrl(node.material?.imageUrl || '');
            const isMedalOrCross = node.role === 'entremeio' || node.role === 'crucifixo';

            return (
              <button
                key={`${node.slotKey}-${node.x.toFixed(0)}-${node.y.toFixed(0)}`}
                type="button"
                title={node.label + (node.material ? ` — ${node.material.displayName}` : '')}
                onClick={() => onSelectSlot(node.slotKey, node.role)}
                onDragOver={(e) => {
                  if (e.dataTransfer.types.includes('text/studio-material-id')) {
                    e.preventDefault();
                    setDragTargetKey(node.slotKey);
                  }
                }}
                onDragLeave={() => setDragTargetKey(null)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragTargetKey(null);
                  const matId = e.dataTransfer.getData('text/studio-material-id');
                  if (matId) {
                    onAssignMaterialToSlot(node.slotKey, node.role, matId);
                  }
                }}
                style={{
                  left: `${node.x}px`,
                  top: `${node.y}px`,
                  width: `${node.sizePx}px`,
                  height: `${node.role === 'crucifixo' ? Math.round(node.sizePx * 1.25) : node.sizePx}px`,
                  transform: 'translate(-50%, -50%)',
                }}
                className={`absolute flex items-center justify-center transition-transform ${
                  isMedalOrCross ? 'rounded-xl' : 'rounded-full'
                } ${
                  isSelected || isDragTarget
                    ? 'ring-2 ring-[#D4A039] ring-offset-2 ring-offset-[#FAF7F2] scale-110 z-20'
                    : 'hover:scale-110 z-10'
                }`}
              >
                {imgUrl ? (
                  <img
                    src={imgUrl}
                    alt={node.material?.displayName || node.label}
                    draggable={false}
                    className={`w-full h-full ${
                      isMedalOrCross ? 'object-contain drop-shadow-sm' : 'object-cover rounded-full shadow-sm border border-black/15'
                    }`}
                  />
                ) : (
                  <span
                    className={`w-full h-full flex items-center justify-center shadow-sm border border-black/15 ${
                      isMedalOrCross ? 'rounded-lg bg-white text-[10px] font-semibold text-[#6B6258]' : 'rounded-full'
                    }`}
                    style={{
                      backgroundColor: node.material?.hexColor || (node.role === 'pai_nosso' ? '#D4A039' : '#F4EFE4'),
                    }}
                  >
                    {node.role === 'crucifixo' ? '✝' : node.role === 'entremeio' ? '✦' : ''}
                  </span>
                )}
              </button>
            );
          })}

          {engravingText && (
            <div className="absolute bottom-3 left-1/2 -translate-x-1/2 px-3 py-1 rounded-lg bg-white border border-[#E6DFD3] text-[11px] font-medium text-[#8A6E43] shadow-xs whitespace-nowrap">
              <Sparkles className="w-3 h-3 inline mr-1 text-[#D4A039]" />
              Identificação: &ldquo;{engravingText}&rdquo;
            </div>
          )}
        </div>
      </div>

      <div className="px-4 py-2.5 bg-white border-t border-[#E6DFD3] flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#6B6258]">
        <span className="inline-flex items-center gap-1.5">
          <Wand2 className="w-3.5 h-3.5 text-[#D4A039]" />
          Representação proporcional gerada com fotografias e recortes do estoque real
        </span>
        <span>
          {template.decadesCount} {template.decadesCount === 1 ? 'dezena' : 'dezenas'} ·{' '}
          {template.decadesCount * template.avePerDecade + template.stemAveCount} Ave-Marias ·{' '}
          {Math.max(0, template.decadesCount - 1) + template.stemPaiCount} Pai-Nossos
        </span>
      </div>
    </div>
  );
}
