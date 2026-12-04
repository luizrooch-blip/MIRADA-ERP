import * as THREE from 'three';
import type {
  RosaryTemplate,
  StudioBeadShape,
  StudioCatalogMaterial,
  StudioMaterialFinish,
  StudioRosarySlots,
} from '../../types/studio';

export interface BuildRosaryResult {
  rootGroup: THREE.Group;
  slotMeshMap: Map<string, THREE.Object3D[]>;
}

export interface RosaryPolishOptions {
  roughnessOverride?: number;
  clearcoatOverride?: number;
  transmissionBoost?: number;
}

export function createPhysicalMaterial(
  matSpec: StudioCatalogMaterial | undefined,
  fallbackHex: string,
  fallbackFinish: StudioMaterialFinish,
  photoTexture: THREE.Texture | null,
  isSoftwareGl: boolean,
  polish?: RosaryPolishOptions
): THREE.MeshPhysicalMaterial {
  const finish = matSpec?.finish || fallbackFinish;
  const color = new THREE.Color(photoTexture ? '#FFFFFF' : matSpec?.hexColor || fallbackHex);

  const clamp01 = (v: number) => Math.max(0.02, Math.min(1, v));
  const applyPolish = (params: THREE.MeshPhysicalMaterialParameters): THREE.MeshPhysicalMaterialParameters => {
    const out = { ...params };
    if (polish?.roughnessOverride !== undefined) {
      // Blend material's natural roughness with the studio polish target
      out.roughness = clamp01(
        typeof out.roughness === 'number'
          ? out.roughness * 0.35 + polish.roughnessOverride * 0.65
          : polish.roughnessOverride
      );
    }
    if (polish?.clearcoatOverride !== undefined) {
      out.clearcoat = clamp01(polish.clearcoatOverride);
    }
    if (polish?.transmissionBoost && !isSoftwareGl && finish !== 'metal_dourado' && finish !== 'metal_prata' && finish !== 'metal_envelhecido') {
      out.transmission = Math.min(0.85, (out.transmission || 0) + polish.transmissionBoost);
      if (out.transmission > 0.05) {
        out.ior = out.ior || 1.54;
        out.thickness = out.thickness || 0.35;
      }
    }
    return out;
  };

  const baseParams: THREE.MeshPhysicalMaterialParameters = {
    color,
    map: photoTexture || null,
    roughness: 0.35,
    metalness: 0.05,
    clearcoat: 0.25,
    clearcoatRoughness: 0.2,
  };

  switch (finish) {
    case 'perola':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: photoTexture ? new THREE.Color('#FAF7F2') : color,
        roughness: 0.16,
        metalness: 0.04,
        clearcoat: 0.92,
        clearcoatRoughness: 0.12,
        iridescence: isSoftwareGl ? 0 : 0.72,
        iridescenceIOR: 1.38,
        sheen: 0.45,
        sheenColor: new THREE.Color('#FFF8EC'),
        sheenRoughness: 0.35,
      }));

    case 'cristal':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        roughness: 0.06,
        metalness: 0.02,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04,
        ior: 1.62,
        reflectivity: 0.95,
        transparent: true,
        opacity: isSoftwareGl ? 0.86 : 0.9,
        transmission: isSoftwareGl ? 0 : 0.48,
        thickness: isSoftwareGl ? 0 : 0.45,
      }));

    case 'metal_dourado':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: photoTexture ? new THREE.Color('#FFEAC0') : new THREE.Color(matSpec?.hexColor || '#D4A039'),
        roughness: 0.2,
        metalness: 0.94,
        clearcoat: 0.4,
        clearcoatRoughness: 0.12,
        anisotropy: 0.75,
      }));

    case 'metal_prata':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: photoTexture ? new THREE.Color('#F3F6FA') : new THREE.Color(matSpec?.hexColor || '#C9CFD6'),
        roughness: 0.16,
        metalness: 0.95,
        clearcoat: 0.35,
        clearcoatRoughness: 0.12,
        anisotropy: 0.75,
      }));

    case 'metal_envelhecido':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: photoTexture ? new THREE.Color('#E3D5BD') : new THREE.Color(matSpec?.hexColor || '#8A6E43'),
        roughness: 0.44,
        metalness: 0.84,
        clearcoat: 0.15,
      }));

    case 'madeira':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        roughness: 0.62,
        metalness: 0.0,
        clearcoat: 0.22,
        clearcoatRoughness: 0.38,
      }));

    case 'pedra_natural':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        roughness: 0.24,
        metalness: 0.04,
        clearcoat: 0.68,
        clearcoatRoughness: 0.16,
      }));

    case 'corrente':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: new THREE.Color(matSpec?.hexColor || '#D4A039'),
        roughness: 0.22,
        metalness: 0.92,
      }));

    case 'cordao':
      return new THREE.MeshPhysicalMaterial(applyPolish({
        ...baseParams,
        color: new THREE.Color(matSpec?.hexColor || '#DFD4C0'),
        roughness: 0.82,
        metalness: 0.0,
        sheen: 0.5,
      }));

    default:
      return new THREE.MeshPhysicalMaterial(applyPolish(baseParams));
  }
}

export function buildBeadGeometry(shape: StudioBeadShape, radius: number): THREE.BufferGeometry {
  switch (shape) {
    case 'faceted':
      return new THREE.OctahedronGeometry(radius, 1);
    case 'oval': {
      const geo = new THREE.SphereGeometry(radius, 24, 18);
      geo.scale(0.84, 1.24, 0.84);
      return geo;
    }
    case 'cylinder':
      return new THREE.CylinderGeometry(radius * 0.78, radius * 0.78, radius * 1.65, 20);
    case 'baroque': {
      const geo = new THREE.IcosahedronGeometry(radius, 2);
      const pos = geo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const vx = pos.getX(i);
        const vy = pos.getY(i);
        const vz = pos.getZ(i);
        const ripple = 1 + 0.09 * Math.sin(vx * 22 + vy * 15) * Math.cos(vz * 19);
        pos.setXYZ(i, vx * ripple, vy * ripple * 1.08, vz * ripple);
      }
      geo.computeVertexNormals();
      return geo;
    }
    default:
      return new THREE.SphereGeometry(radius, 24, 18);
  }
}

function buildCrucifixGroup(
  metalMat: THREE.MeshPhysicalMaterial,
  accentMat: THREE.MeshPhysicalMaterial,
  photoTexture: THREE.Texture | null,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();

  // If the inventory item has a real photo cutout, mount front & back relief plates on a slim metallic core
  if (photoTexture) {
    const coreGeo = new THREE.BoxGeometry(0.42 * scale, 1.05 * scale, 0.04 * scale);
    const coreMesh = new THREE.Mesh(coreGeo, accentMat);
    coreMesh.castShadow = true;
    group.add(coreMesh);

    const planeGeo = new THREE.PlaneGeometry(0.95 * scale, 1.42 * scale);
    const photoMat = new THREE.MeshPhysicalMaterial({
      map: photoTexture,
      transparent: true,
      alphaTest: 0.15,
      roughness: 0.18,
      metalness: 0.25,
      clearcoat: 0.85,
      side: THREE.FrontSide,
    });
    const frontPhoto = new THREE.Mesh(planeGeo, photoMat);
    frontPhoto.position.z = 0.026 * scale;
    frontPhoto.castShadow = true;

    const backPhoto = new THREE.Mesh(planeGeo, photoMat);
    backPhoto.position.z = -0.026 * scale;
    backPhoto.rotation.y = Math.PI;
    group.add(frontPhoto, backPhoto);

    const bailGeo = new THREE.TorusGeometry(0.08 * scale, 0.022 * scale, 10, 20);
    const bail = new THREE.Mesh(bailGeo, accentMat);
    bail.position.y = 0.72 * scale;
    group.add(bail);
    return group;
  }

  // Sculpted beveled 3D Cross + Corpus medallion
  const crossShape = new THREE.Shape();
  const w = 0.11 * scale;
  const armW = 0.42 * scale;
  const topH = 0.36 * scale;
  const botH = 0.78 * scale;

  crossShape.moveTo(-w, topH);
  crossShape.lineTo(w, topH);
  crossShape.lineTo(w, w);
  crossShape.lineTo(armW, w);
  crossShape.lineTo(armW, -w);
  crossShape.lineTo(w, -w);
  crossShape.lineTo(w, -botH);
  crossShape.lineTo(-w, -botH);
  crossShape.lineTo(-w, -w);
  crossShape.lineTo(-armW, -w);
  crossShape.lineTo(-armW, w);
  crossShape.lineTo(-w, w);
  crossShape.closePath();

  const extrudeGeo = new THREE.ExtrudeGeometry(crossShape, {
    depth: 0.07 * scale,
    bevelEnabled: true,
    bevelThickness: 0.022 * scale,
    bevelSize: 0.018 * scale,
    bevelSegments: 3,
  });
  extrudeGeo.center();
  const crossMesh = new THREE.Mesh(extrudeGeo, metalMat);
  crossMesh.castShadow = true;
  crossMesh.receiveShadow = true;
  group.add(crossMesh);

  const centerMedalGeo = new THREE.CylinderGeometry(0.11 * scale, 0.11 * scale, 0.11 * scale, 20);
  centerMedalGeo.rotateX(Math.PI / 2);
  const centerMedal = new THREE.Mesh(centerMedalGeo, accentMat);
  centerMedal.position.set(0, 0.12 * scale, 0.02 * scale);
  group.add(centerMedal);

  const bailGeo = new THREE.TorusGeometry(0.085 * scale, 0.024 * scale, 10, 20);
  const bail = new THREE.Mesh(bailGeo, accentMat);
  bail.position.set(0, topH + 0.25 * scale, 0);
  group.add(bail);

  return group;
}

function buildEntremeioGroup(
  metalMat: THREE.MeshPhysicalMaterial,
  photoTexture: THREE.Texture | null,
  scale = 1
): THREE.Group {
  const group = new THREE.Group();
  const radius = 0.32 * scale;

  // Beveled oval medal body
  const bezelGeo = new THREE.CylinderGeometry(radius, radius * 1.04, 0.075 * scale, 32);
  bezelGeo.rotateX(Math.PI / 2);
  bezelGeo.scale(0.88, 1.15, 1);
  const bezel = new THREE.Mesh(bezelGeo, metalMat);
  bezel.castShadow = true;
  bezel.receiveShadow = true;
  group.add(bezel);

  // Decorative outer rope rim
  const rimGeo = new THREE.TorusGeometry(radius * 0.96, 0.024 * scale, 12, 36);
  rimGeo.scale(0.88, 1.15, 1);
  const rim = new THREE.Mesh(rimGeo, metalMat);
  rim.castShadow = true;
  group.add(rim);

  if (photoTexture) {
    const discGeo = new THREE.CircleGeometry(radius * 0.84, 32);
    discGeo.scale(0.88, 1.15, 1);
    const frontMat = new THREE.MeshStandardMaterial({
      map: photoTexture,
      transparent: true,
      alphaTest: 0.1,
      roughness: 0.25,
      metalness: 0.2,
    });
    const frontDisc = new THREE.Mesh(discGeo, frontMat);
    frontDisc.position.z = 0.042 * scale;
    const backDisc = new THREE.Mesh(discGeo, frontMat);
    backDisc.position.z = -0.042 * scale;
    backDisc.rotation.y = Math.PI;
    group.add(frontDisc, backDisc);
  }

  // Three connector rings (top-left, top-right, bottom)
  const ringGeo = new THREE.TorusGeometry(0.052 * scale, 0.015 * scale, 8, 16);
  const leftRing = new THREE.Mesh(ringGeo, metalMat);
  leftRing.position.set(-0.22 * scale, 0.31 * scale, 0);
  const rightRing = new THREE.Mesh(ringGeo, metalMat);
  rightRing.position.set(0.22 * scale, 0.31 * scale, 0);
  const bottomRing = new THREE.Mesh(ringGeo, metalMat);
  bottomRing.position.set(0, -0.39 * scale, 0);
  group.add(leftRing, rightRing, bottomRing);

  return group;
}

function buildSpacerGroup(mat: THREE.MeshPhysicalMaterial, radius: number): THREE.Group {
  const group = new THREE.Group();
  const ringGeo = new THREE.TorusGeometry(radius * 0.95, radius * 0.35, 10, 20);
  const ring = new THREE.Mesh(ringGeo, mat);
  ring.castShadow = true;
  group.add(ring);

  const collarGeo = new THREE.CylinderGeometry(radius * 0.72, radius * 0.72, radius * 0.45, 16);
  collarGeo.rotateX(Math.PI / 2);
  const collar = new THREE.Mesh(collarGeo, mat);
  group.add(collar);
  return group;
}

export function buildRosary3DScene(params: {
  template: RosaryTemplate;
  slots: StudioRosarySlots;
  materialsMap: Map<string, StudioCatalogMaterial>;
  texturesMap: Map<string, THREE.Texture | null>;
  isSoftwareGl: boolean;
  explodedFactor?: number;
  selectedSlotKey?: string | null;
  polishOptions?: RosaryPolishOptions;
  customGlbGroups?: Partial<Record<'crucifixo' | 'entremeio', THREE.Group | null>>;
}): BuildRosaryResult {
  const {
    template,
    slots,
    materialsMap,
    texturesMap,
    isSoftwareGl,
    explodedFactor = 0,
    selectedSlotKey,
    polishOptions,
    customGlbGroups,
  } = params;

  const rootGroup = new THREE.Group();
  const slotMeshMap = new Map<string, THREE.Object3D[]>();

  const registerSlotObject = (slotKey: string, obj: THREE.Object3D) => {
    const arr = slotMeshMap.get(slotKey) || [];
    arr.push(obj);
    slotMeshMap.set(slotKey, arr);
  };

  const tagSlot = (obj: THREE.Object3D, slotKey: string, slotRole: string) => {
    obj.traverse((child) => {
      child.userData.slotKey = slotKey;
      child.userData.slotRole = slotRole;
    });
    registerSlotObject(slotKey, obj);

    if (selectedSlotKey && selectedSlotKey === slotKey) {
      obj.scale.multiplyScalar(1.18);
    }
  };

  const getMat = (id?: string) => (id ? materialsMap.get(id) : undefined);

  const defaultAveMat = getMat(slots.aveMaria?.materialId);
  const defaultPaiMat = getMat(slots.paiNosso?.materialId) || defaultAveMat;
  const entremeioMat = getMat(slots.entremeio?.materialId);
  const crucifixMat = getMat(slots.crucifixo?.materialId);
  const spacerMat = slots.separador?.materialId ? getMat(slots.separador.materialId) : undefined;
  const cordMat = getMat(slots.fioCorrente?.materialId);

  const metalAccent = createPhysicalMaterial(
    entremeioMat || crucifixMat,
    '#D4A039',
    'metal_dourado',
    null,
    isSoftwareGl,
    polishOptions
  );

  const cordThreeMat = createPhysicalMaterial(
    cordMat,
    cordMat?.finish === 'corrente' ? '#D4A039' : '#DFD4C0',
    cordMat?.finish || 'corrente',
    null,
    isSoftwareGl,
    polishOptions
  );

  interface SequenceEntry {
    slotKey: string;
    role: 'ave_maria' | 'pai_nosso' | 'separador';
    mat?: StudioCatalogMaterial;
    radius: number;
  }

  const loopSequence: SequenceEntry[] = [];
  const scaleRadius = (mm: number | undefined, fallbackMm: number) =>
    Math.max(0.06, Math.min(0.24, ((mm || fallbackMm) / 8) * 0.135));

  for (let d = 0; d < template.decadesCount; d++) {
    const decadeOv = slots.decadeOverrides?.[d];
    const decPaiId = decadeOv?.paiNossoMaterialId || slots.paiNosso?.materialId;
    const decAveId = decadeOv?.aveMariaMaterialId || slots.aveMaria?.materialId;

    for (let b = 0; b < template.avePerDecade; b++) {
      const slotKey = `decade-${d}-ave-${b}`;
      const matId = slots.customBeadOverrides?.[slotKey] || decAveId;
      const mat = getMat(matId) || defaultAveMat;
      const sizeScale = slots.aveMaria?.scale || 1;
      loopSequence.push({
        slotKey,
        role: 'ave_maria',
        mat,
        radius: scaleRadius(mat?.beadSizeMm, 8) * sizeScale,
      });
    }

    if (d < template.decadesCount - 1) {
      if (template.includeSpacers && spacerMat) {
        loopSequence.push({
          slotKey: `separador`,
          role: 'separador',
          mat: spacerMat,
          radius: scaleRadius(spacerMat.beadSizeMm, 5) * 0.72,
        });
      }
      const paiKey = `decade-${d}-pai`;
      const paiMatId = slots.customBeadOverrides?.[paiKey] || decPaiId;
      const paiMat = getMat(paiMatId) || defaultPaiMat;
      const paiScale = slots.paiNosso?.scale || 1;
      loopSequence.push({
        slotKey: paiKey,
        role: 'pai_nosso',
        mat: paiMat,
        radius: scaleRadius(paiMat?.beadSizeMm, 10) * paiScale,
      });
      if (template.includeSpacers && spacerMat) {
        loopSequence.push({
          slotKey: `separador`,
          role: 'separador',
          mat: spacerMat,
          radius: scaleRadius(spacerMat.beadSizeMm, 5) * 0.72,
        });
      }
    }
  }

  const isSingleDecade = template.decadesCount === 1;
  const loopRadiusX = isSingleDecade ? 1.55 : 2.95;
  const loopRadiusY = isSingleDecade ? 1.65 : 3.25;
  const loopCenterY = isSingleDecade ? 0.65 : 1.55;
  const entremeioPos = new THREE.Vector3(0, loopCenterY - loopRadiusY - 0.15, 0.08 * explodedFactor);

  const loopPoints: THREE.Vector3[] = [];
  const curveSteps = 96;
  for (let i = 0; i <= curveSteps; i++) {
    const t = i / curveSteps;
    const angle = -Math.PI * 0.44 + t * Math.PI * 1.88;
    const teardropPinch = 1 - 0.14 * Math.pow(Math.max(0, -Math.sin(angle)), 1.6);
    const x = Math.cos(angle) * loopRadiusX * teardropPinch;
    const y = loopCenterY + Math.sin(angle) * loopRadiusY;
    const z = Math.sin(angle * 2) * 0.12 - explodedFactor * 0.35;
    loopPoints.push(new THREE.Vector3(x, y, z));
  }

  const loopCurve = new THREE.CatmullRomCurve3(loopPoints, false);

  const cordRadius = cordMat?.finish === 'corrente' ? 0.022 : 0.028;
  const loopTubeGeo = new THREE.TubeGeometry(loopCurve, 140, cordRadius, 8, false);
  const loopTube = new THREE.Mesh(loopTubeGeo, cordThreeMat);
  loopTube.castShadow = true;
  tagSlot(loopTube, 'fio_corrente', 'fio_corrente');
  rootGroup.add(loopTube);

  const beadMatCache = new Map<string, THREE.MeshPhysicalMaterial>();
  const getBeadThreeMaterial = (mat: StudioCatalogMaterial | undefined, fallbackHex: string, fallbackFinish: StudioMaterialFinish) => {
    const key = mat?.id || `${fallbackHex}_${fallbackFinish}`;
    const existing = beadMatCache.get(key);
    if (existing) return existing;
    const tex = mat ? texturesMap.get(mat.id) ?? null : null;
    const created = createPhysicalMaterial(mat, fallbackHex, fallbackFinish, tex, isSoftwareGl, polishOptions);
    beadMatCache.set(key, created);
    return created;
  };

  const loopCount = loopSequence.length;
  loopSequence.forEach((entry, idx) => {
    const t = loopCount <= 1 ? 0.5 : 0.055 + (idx / (loopCount - 1)) * 0.89;
    const pos = loopCurve.getPointAt(t);
    const tangent = loopCurve.getTangentAt(t);

    if (explodedFactor > 0) {
      const outward = new THREE.Vector3(pos.x, pos.y - loopCenterY, 0).normalize();
      pos.addScaledVector(outward, explodedFactor * (entry.role === 'pai_nosso' ? 0.45 : 0.2));
    }

    if (entry.role === 'separador') {
      const spacerGrp = buildSpacerGroup(metalAccent, entry.radius);
      spacerGrp.position.copy(pos);
      spacerGrp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), tangent);
      tagSlot(spacerGrp, entry.slotKey, entry.role);
      rootGroup.add(spacerGrp);
      return;
    }

    const shape: StudioBeadShape = entry.mat?.shape || 'sphere';
    const geo = buildBeadGeometry(shape, entry.radius);
    const mat = getBeadThreeMaterial(
      entry.mat,
      entry.role === 'pai_nosso' ? '#D4A039' : '#F4EFE4',
      entry.role === 'pai_nosso' ? 'metal_dourado' : 'perola'
    );
    const beadGroup = new THREE.Group();
    const beadMesh = new THREE.Mesh(geo, mat);
    beadMesh.castShadow = true;
    beadMesh.receiveShadow = true;
    beadGroup.add(beadMesh);

    if (entry.role === 'pai_nosso') {
      const capGeo = new THREE.ConeGeometry(entry.radius * 0.55, entry.radius * 0.35, 14, 1, true);
      const topCap = new THREE.Mesh(capGeo, metalAccent);
      topCap.position.y = entry.radius * 0.88;
      topCap.rotation.x = Math.PI;
      const botCap = new THREE.Mesh(capGeo, metalAccent);
      botCap.position.y = -entry.radius * 0.88;
      beadGroup.add(topCap, botCap);
    }

    beadGroup.position.copy(pos);
    beadGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
    tagSlot(beadGroup, entry.slotKey, entry.role);
    rootGroup.add(beadGroup);
  });

  const entremeioTex = entremeioMat ? texturesMap.get(entremeioMat.id) ?? null : null;
  const entremeioThreeMat = createPhysicalMaterial(
    entremeioMat,
    '#D4A039',
    'metal_dourado',
    null,
    isSoftwareGl,
    polishOptions
  );
  let entremeioGroup: THREE.Group;
  if (customGlbGroups?.entremeio) {
    entremeioGroup = customGlbGroups.entremeio.clone();
    const b = new THREE.Box3().setFromObject(entremeioGroup);
    const sz = new THREE.Vector3();
    b.getSize(sz);
    const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
    entremeioGroup.scale.setScalar((0.72 * (slots.entremeio?.scale || 1)) / maxDim);
  } else {
    entremeioGroup = buildEntremeioGroup(
      entremeioThreeMat,
      entremeioTex,
      slots.entremeio?.scale || 1
    );
  }
  entremeioGroup.position.copy(entremeioPos);
  tagSlot(entremeioGroup, 'entremeio', 'entremeio');
  rootGroup.add(entremeioGroup);

  const stemLength = isSingleDecade ? 1.35 : 2.35;
  const stemStart = new THREE.Vector3(0, entremeioPos.y - 0.38, entremeioPos.z);
  const stemEnd = new THREE.Vector3(0, entremeioPos.y - stemLength, entremeioPos.z);
  const stemCurve = new THREE.LineCurve3(stemStart, stemEnd);
  const stemTubeGeo = new THREE.TubeGeometry(stemCurve, 20, cordRadius, 8, false);
  const stemTube = new THREE.Mesh(stemTubeGeo, cordThreeMat);
  stemTube.castShadow = true;
  tagSlot(stemTube, 'fio_corrente', 'fio_corrente');
  rootGroup.add(stemTube);

  const stemEntries: SequenceEntry[] = [];
  if (template.stemPaiCount >= 1) {
    const key = 'stem-pai-0';
    const mat = getMat(slots.customBeadOverrides?.[key]) || defaultPaiMat;
    stemEntries.push({
      slotKey: key,
      role: 'pai_nosso',
      mat,
      radius: scaleRadius(mat?.beadSizeMm, 10) * (slots.paiNosso?.scale || 1),
    });
  }
  for (let sa = 0; sa < template.stemAveCount; sa++) {
    const key = `stem-ave-${sa}`;
    const mat = getMat(slots.customBeadOverrides?.[key]) || defaultAveMat;
    stemEntries.push({
      slotKey: key,
      role: 'ave_maria',
      mat,
      radius: scaleRadius(mat?.beadSizeMm, 8) * (slots.aveMaria?.scale || 1),
    });
  }
  if (template.stemPaiCount >= 2) {
    const key = 'stem-pai-1';
    const mat = getMat(slots.customBeadOverrides?.[key]) || defaultPaiMat;
    stemEntries.push({
      slotKey: key,
      role: 'pai_nosso',
      mat,
      radius: scaleRadius(mat?.beadSizeMm, 10) * (slots.paiNosso?.scale || 1),
    });
  }

  stemEntries.forEach((entry, idx) => {
    const t = stemEntries.length === 1 ? 0.5 : 0.16 + (idx / (stemEntries.length - 1)) * 0.68;
    const pos = stemCurve.getPointAt(t);
    pos.z += explodedFactor * 0.25;
    const geo = buildBeadGeometry(entry.mat?.shape || 'sphere', entry.radius);
    const mat = getBeadThreeMaterial(
      entry.mat,
      entry.role === 'pai_nosso' ? '#D4A039' : '#F4EFE4',
      entry.role === 'pai_nosso' ? 'metal_dourado' : 'perola'
    );
    const beadGroup = new THREE.Group();
    const beadMesh = new THREE.Mesh(geo, mat);
    beadMesh.castShadow = true;
    beadMesh.receiveShadow = true;
    beadGroup.add(beadMesh);

    if (entry.role === 'pai_nosso') {
      const capGeo = new THREE.ConeGeometry(entry.radius * 0.55, entry.radius * 0.35, 14, 1, true);
      const topCap = new THREE.Mesh(capGeo, metalAccent);
      topCap.position.y = entry.radius * 0.88;
      topCap.rotation.x = Math.PI;
      const botCap = new THREE.Mesh(capGeo, metalAccent);
      botCap.position.y = -entry.radius * 0.88;
      beadGroup.add(topCap, botCap);
    }

    beadGroup.position.copy(pos);
    tagSlot(beadGroup, entry.slotKey, entry.role);
    rootGroup.add(beadGroup);
  });

  const crucifixTex = crucifixMat ? texturesMap.get(crucifixMat.id) ?? null : null;
  const crucifixThreeMat = createPhysicalMaterial(
    crucifixMat,
    '#D4A039',
    'metal_dourado',
    null,
    isSoftwareGl,
    polishOptions
  );
  let crucifixGroup: THREE.Group;
  if (customGlbGroups?.crucifixo) {
    crucifixGroup = customGlbGroups.crucifixo.clone();
    const b = new THREE.Box3().setFromObject(crucifixGroup);
    const sz = new THREE.Vector3();
    b.getSize(sz);
    const maxDim = Math.max(sz.x, sz.y, sz.z, 0.001);
    crucifixGroup.scale.setScalar((1.45 * (slots.crucifixo?.scale || 1)) / maxDim);
  } else {
    crucifixGroup = buildCrucifixGroup(
      crucifixThreeMat,
      metalAccent,
      crucifixTex,
      slots.crucifixo?.scale || 1
    );
  }
  crucifixGroup.position.set(0, stemEnd.y - 0.92 - explodedFactor * 0.35, explodedFactor * 0.35);
  tagSlot(crucifixGroup, 'crucifixo', 'crucifixo');
  rootGroup.add(crucifixGroup);

  const box = new THREE.Box3().setFromObject(rootGroup);
  const center = new THREE.Vector3();
  box.getCenter(center);
  rootGroup.position.sub(center);

  return { rootGroup, slotMeshMap };
}

export function disposeObject3D(root: THREE.Object3D): void {
  root.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.geometry?.dispose();
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (!m) return;
        m.dispose();
      });
    }
  });
}
