import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { exportObject3DToGlbBuffer } from './threejsExporter';
import { processInventoryImage } from './imageProcessor';

export interface PolishModelOptions {
  roughness?: number;
  clearcoat?: number;
  transmission?: number;
  metalness?: number;
  stripNoisyMaps?: boolean;
  isSoftwareGl?: boolean;
}

/**
 * Implements the blender-product-polish strategy directly on Three.js meshes:
 * strips noisy Meshy AI normal/roughness maps that cause dotty specular artifacts,
 * and applies clean glass/clearcoat jewelry PBR shading.
 */
export function polishImportedModel(
  root: THREE.Object3D,
  options: PolishModelOptions = {}
): THREE.Object3D {
  const {
    roughness = 0.08,
    clearcoat = 1.0,
    transmission = 0.05,
    metalness = 0.25,
    stripNoisyMaps = true,
    isSoftwareGl = false,
  } = options;

  root.traverse((obj) => {
    if (!(obj instanceof THREE.Mesh)) return;
    obj.castShadow = !isSoftwareGl;
    obj.receiveShadow = true;

    const srcMats = Array.isArray(obj.material) ? obj.material : [obj.material];
    const nextMats = srcMats.map((mat) => {
      const baseColor =
        mat && 'color' in mat && mat.color instanceof THREE.Color
          ? mat.color.clone()
          : new THREE.Color('#D4A039');
      const albedoMap = mat && 'map' in mat ? (mat.map as THREE.Texture | null) : null;
      if (albedoMap) {
        albedoMap.colorSpace = THREE.SRGBColorSpace;
      }

      const polished = new THREE.MeshPhysicalMaterial({
        color: baseColor,
        map: albedoMap || null,
        roughness,
        metalness,
        clearcoat,
        clearcoatRoughness: 0.04,
        ior: 1.55,
        reflectivity: 0.95,
        transmission: isSoftwareGl ? 0 : transmission,
        thickness: isSoftwareGl ? 0 : 0.4,
        side: THREE.DoubleSide,
      });

      if (!stripNoisyMaps && mat && 'normalMap' in mat && mat.normalMap) {
        polished.normalMap = mat.normalMap as THREE.Texture;
      }

      if (mat && typeof mat.dispose === 'function') {
        mat.dispose();
      }
      return polished;
    });

    obj.material = nextMats.length === 1 ? nextMats[0] : nextMats;
  });

  return root;
}

/**
 * Generates a procedural PBR 3D sculpted medallion/pendant GLB from 1-4 real photographs
 * (front, back, side angles), removing uniform backgrounds and building beveled relief geometry.
 */
export async function convertPhotosTo3dGlb(params: {
  imageUrls: string[];
  roleHint?: 'crucifixo' | 'entremeio' | 'ave_maria' | 'pai_nosso';
  roughness?: number;
  clearcoat?: number;
}): Promise<{
  glbBuffer: ArrayBuffer;
  dominantHex: string;
  previewCutoutUrl: string;
}> {
  const validUrls = params.imageUrls.filter((u) => Boolean(u && u.trim())).slice(0, 4);
  if (validUrls.length === 0) {
    throw new Error('Selecione ao menos 1 fotografia do componente.');
  }

  const processedList = await Promise.all(
    validUrls.map((u) => processInventoryImage(u, { maxSize: 384 }))
  );

  const front = processedList[0];
  const back = processedList[1] || front;
  const side = processedList[2] || front;

  const makeTex = async (dataUrl: string): Promise<THREE.Texture> => {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = dataUrl;
    });
    const tex = new THREE.Texture(img);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    return tex;
  };

  const [frontTex, backTex] = await Promise.all([
    makeTex(front.cutoutDataUrl),
    makeTex(back.cutoutDataUrl),
  ]);

  const group = new THREE.Group();
  group.name = 'StudioPhotoTo3DModel';

  const metalColor = new THREE.Color(side.secondaryHex || front.dominantHex || '#D4A039');
  const frameMat = new THREE.MeshPhysicalMaterial({
    color: metalColor,
    roughness: params.roughness ?? 0.14,
    metalness: 0.88,
    clearcoat: params.clearcoat ?? 1.0,
    clearcoatRoughness: 0.08,
  });

  const aspect = front.width / Math.max(1, front.height);
  const height = params.roleHint === 'crucifixo' ? 1.55 : 0.95;
  const width = Math.max(0.55, Math.min(1.5, height * aspect));

  if (params.roleHint === 'ave_maria' || params.roleHint === 'pai_nosso') {
    const beadGeo = new THREE.SphereGeometry(0.45, 32, 24);
    const beadMat = new THREE.MeshPhysicalMaterial({
      color: '#FFFFFF',
      map: frontTex,
      roughness: params.roughness ?? 0.12,
      metalness: 0.08,
      clearcoat: params.clearcoat ?? 1.0,
    });
    const bead = new THREE.Mesh(beadGeo, beadMat);
    group.add(bead);
  } else {
    // Beveled metallic bezel + front/back photo relief planes
    const coreGeo = new THREE.BoxGeometry(width * 0.92, height * 0.92, 0.06);
    const coreMesh = new THREE.Mesh(coreGeo, frameMat);
    group.add(coreMesh);

    const frontMat = new THREE.MeshPhysicalMaterial({
      map: frontTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: params.roughness ?? 0.18,
      metalness: 0.28,
      clearcoat: params.clearcoat ?? 0.9,
      side: THREE.FrontSide,
    });
    const frontPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), frontMat);
    frontPlane.position.z = 0.036;
    group.add(frontPlane);

    const backMat = new THREE.MeshPhysicalMaterial({
      map: backTex,
      transparent: true,
      alphaTest: 0.12,
      roughness: params.roughness ?? 0.18,
      metalness: 0.28,
      clearcoat: params.clearcoat ?? 0.9,
      side: THREE.FrontSide,
    });
    const backPlane = new THREE.Mesh(new THREE.PlaneGeometry(width, height), backMat);
    backPlane.position.z = -0.036;
    backPlane.rotation.y = Math.PI;
    group.add(backPlane);

    const bail = new THREE.Mesh(
      new THREE.TorusGeometry(0.085, 0.022, 12, 24),
      frameMat
    );
    bail.position.y = height * 0.5 + 0.05;
    group.add(bail);
  }

  const glbBuffer = await exportObject3DToGlbBuffer(group);

  // Clean up GPU/memory objects
  group.traverse((o) => {
    if (o instanceof THREE.Mesh) {
      o.geometry.dispose();
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => m.dispose());
    }
  });
  frontTex.dispose();
  backTex.dispose();

  return {
    glbBuffer,
    dominantHex: front.dominantHex,
    previewCutoutUrl: front.cutoutDataUrl,
  };
}

export async function parseGlbBufferToGroup(
  buffer: ArrayBuffer,
  polishOptions?: PolishModelOptions
): Promise<THREE.Group> {
  const loader = new GLTFLoader();
  const gltf = await new Promise<{ scene: THREE.Group }>((resolve, reject) => {
    loader.parse(buffer, '', resolve, reject);
  });
  const root = gltf.scene;
  polishImportedModel(root, polishOptions);
  return root;
}
