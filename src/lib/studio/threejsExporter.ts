import * as THREE from 'three';
import { GLTFExporter } from 'three/examples/jsm/exporters/GLTFExporter.js';
import type { RosaryTemplate, StudioCatalogMaterial, StudioRosarySlots } from '../../types/studio';
import { buildRosary3DScene, disposeObject3D } from './rosary3dGeometry';
import { STUDIO_HDRI_PRESETS, type StudioHdriPresetId } from './studioEnvironments';

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

export function sanitizeExportFilename(name: string, ext: 'glb' | 'html'): string {
  const base = (name || 'terco-studio-virtual')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9-_]+/gi, '-')
    .replace(/^-+|-+$/g, '') || 'terco-studio-virtual';
  return `${base}.${ext}`;
}

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export async function exportObject3DToGlbBuffer(root: THREE.Object3D): Promise<ArrayBuffer> {
  const exporter = new GLTFExporter();
  return new Promise<ArrayBuffer>((resolve, reject) => {
    exporter.parse(
      root,
      (res) => {
        if (res instanceof ArrayBuffer) resolve(res);
        else reject(new Error('Formato GLB binário inválido'));
      },
      (err) => reject(err),
      { binary: true }
    );
  });
}

export async function exportRosaryGlbFromConfig(params: {
  template: RosaryTemplate;
  slots: StudioRosarySlots;
  materials: StudioCatalogMaterial[];
  filename?: string;
  polishOptions?: import('./rosary3dGeometry').RosaryPolishOptions;
  customGlbGroups?: Partial<Record<'crucifixo' | 'entremeio', THREE.Group | null>>;
}): Promise<void> {
  const matMap = new Map<string, StudioCatalogMaterial>();
  params.materials.forEach((m) => matMap.set(m.id, m));

  const { rootGroup } = buildRosary3DScene({
    template: params.template,
    slots: params.slots,
    materialsMap: matMap,
    texturesMap: new Map(),
    isSoftwareGl: false,
    explodedFactor: 0,
    polishOptions: params.polishOptions,
    customGlbGroups: params.customGlbGroups,
  });

  try {
    const buffer = await exportObject3DToGlbBuffer(rootGroup);
    const blob = new Blob([buffer], { type: 'model/gltf-binary' });
    triggerBlobDownload(blob, sanitizeExportFilename(params.filename || 'terco-studio-virtual', 'glb'));
  } finally {
    disposeObject3D(rootGroup);
  }
}

/**
 * Generates a standalone, zero-build-step interactive Three.js HTML viewer
 * with base64-embedded GLB, OrbitControls, RoomEnvironment IBL, and 4-point studio lighting
 * (inspired by blender-threejs-export skill).
 */
export function buildStandaloneThreeJsHtmlViewer(params: {
  title: string;
  glbBuffer: ArrayBuffer;
  bgHex?: string;
  autoRotate?: boolean;
}): string {
  const base64Glb = arrayBufferToBase64(params.glbBuffer);
  const bgHex = params.bgHex || '#FAF7F2';
  const isDark = bgHex.toLowerCase().startsWith('#1') || bgHex.toLowerCase().startsWith('#0');
  const textColor = isDark ? '#FAF7F2' : '#2A2420';
  const safeTitle = params.title
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${safeTitle} — Visor 3D Interativo</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    html, body { width: 100%; height: 100%; overflow: hidden; background: ${bgHex}; color: ${textColor}; font-family: system-ui, -apple-system, sans-serif; }
    #viewer { width: 100%; height: 100%; display: block; }
    .hud { position: fixed; top: 16px; left: 16px; padding: 10px 14px; border-radius: 12px; background: ${isDark ? 'rgba(28,24,21,0.88)' : 'rgba(255,255,255,0.92)'}; border: 1px solid ${isDark ? '#3D352E' : '#E6DFD3'}; font-size: 12px; pointer-events: none; }
    .hud strong { display: block; font-size: 14px; margin-bottom: 2px; }
    .controls { position: fixed; bottom: 18px; left: 50%; transform: translateX(-50%); display: flex; gap: 8px; padding: 8px 12px; border-radius: 14px; background: ${isDark ? 'rgba(28,24,21,0.9)' : 'rgba(255,255,255,0.94)'}; border: 1px solid ${isDark ? '#3D352E' : '#E6DFD3'}; }
    button { border: 1px solid ${isDark ? '#4A4037' : '#E6DFD3'}; background: transparent; color: ${textColor}; padding: 6px 12px; border-radius: 8px; font-size: 12px; font-weight: 600; cursor: pointer; }
    button:hover { border-color: #D4A039; }
  </style>
  <script type="importmap">
  {
    "imports": {
      "three": "https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js",
      "three/addons/": "https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/"
    }
  }
  </script>
</head>
<body>
  <div id="viewer"></div>
  <div class="hud">
    <strong>${safeTitle}</strong>
    <span>Arraste para girar · Scroll para aproximar</span>
  </div>
  <div class="controls">
    <button id="toggleRotate">${params.autoRotate !== false ? 'Pausar Rotação' : 'Girar'}</button>
    <button id="resetCam">Enquadrar Peça</button>
  </div>
  <script type="module">
    import * as THREE from 'three';
    import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
    import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
    import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

    const container = document.getElementById('viewer');
    const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    scene.background = new THREE.Color('${bgHex}');
    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const camera = new THREE.PerspectiveCamera(36, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0.4, 12);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = ${params.autoRotate !== false ? 'true' : 'false'};
    controls.autoRotateSpeed = 0.85;

    scene.add(new THREE.HemisphereLight('#FFFDF8', '#D8CEBE', 0.65));
    const key = new THREE.DirectionalLight('#FFF8EC', 1.85);
    key.position.set(6, 9, 8);
    scene.add(key);
    const fill = new THREE.DirectionalLight('#E9F0FA', 0.75);
    fill.position.set(-6, 3, 5);
    scene.add(fill);
    const rim = new THREE.DirectionalLight('#E8C57B', 1.05);
    rim.position.set(-7, 4, -6);
    scene.add(rim);

    const b64 = "${base64Glb}";
    const raw = atob(b64);
    const bytes = new Uint8Array(raw.length);
    for (let i = 0; i < raw.length; i++) bytes[i] = raw.charCodeAt(i);

    new GLTFLoader().parse(bytes.buffer, '', (gltf) => {
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const center = box.getCenter(new THREE.Vector3());
      gltf.scene.position.sub(center);
      scene.add(gltf.scene);
    });

    document.getElementById('toggleRotate').addEventListener('click', (e) => {
      controls.autoRotate = !controls.autoRotate;
      e.target.textContent = controls.autoRotate ? 'Pausar Rotação' : 'Girar';
    });
    document.getElementById('resetCam').addEventListener('click', () => {
      camera.position.set(0, 0.4, 12);
      controls.target.set(0, 0, 0);
      controls.update();
    });
    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });
    function animate() {
      requestAnimationFrame(animate);
      controls.update();
      renderer.render(scene, camera);
    }
    animate();
  </script>
</body>
</html>`;
}

export async function exportRosaryStandaloneHtmlFromConfig(params: {
  title: string;
  template: RosaryTemplate;
  slots: StudioRosarySlots;
  materials: StudioCatalogMaterial[];
  hdriPreset?: StudioHdriPresetId;
  polishOptions?: import('./rosary3dGeometry').RosaryPolishOptions;
  customGlbGroups?: Partial<Record<'crucifixo' | 'entremeio', THREE.Group | null>>;
}): Promise<void> {
  const matMap = new Map<string, StudioCatalogMaterial>();
  params.materials.forEach((m) => matMap.set(m.id, m));

  const { rootGroup } = buildRosary3DScene({
    template: params.template,
    slots: params.slots,
    materialsMap: matMap,
    texturesMap: new Map(),
    isSoftwareGl: false,
    explodedFactor: 0,
    polishOptions: params.polishOptions,
    customGlbGroups: params.customGlbGroups,
  });

  try {
    const glbBuffer = await exportObject3DToGlbBuffer(rootGroup);
    const bgHex = STUDIO_HDRI_PRESETS[params.hdriPreset || 'studio_small_09']?.bgHex || '#FAF7F2';
    const html = buildStandaloneThreeJsHtmlViewer({
      title: params.title,
      glbBuffer,
      bgHex,
      autoRotate: true,
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    triggerBlobDownload(blob, sanitizeExportFilename(params.title || 'terco-studio-virtual', 'html'));
  } finally {
    disposeObject3D(rootGroup);
  }
}
