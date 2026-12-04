'use client';

import React, {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RectAreaLightUniformsLib } from 'three/examples/jsm/lights/RectAreaLightUniformsLib.js';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Download,
  FileCode2,
  Layers,
  Pause,
  Play,
  RotateCcw,
  Sliders,
  Sparkles,
  Sun,
  Wand2,
} from 'lucide-react';
import type {
  RosaryTemplate,
  StudioCatalogMaterial,
  StudioRosarySlots,
} from '../../types/studio';
import { loadThreeTextureFromSource } from '../../lib/studio/imageProcessor';
import {
  buildRosary3DScene,
  disposeObject3D,
  type RosaryPolishOptions,
} from '../../lib/studio/rosary3dGeometry';
import {
  createContactShadowTexture,
  createShowroomPedestalTexture,
  STUDIO_HDRI_PRESETS,
  STUDIO_LIGHTING_RIGS,
  STUDIO_POLISH_PRESETS,
  type StudioCameraModeId,
  type StudioHdriPresetId,
  type StudioLightingRigPresetId,
  type StudioPolishPresetId,
} from '../../lib/studio/studioEnvironments';
import {
  buildStandaloneThreeJsHtmlViewer,
  exportObject3DToGlbBuffer,
  sanitizeExportFilename,
  triggerBlobDownload,
} from '../../lib/studio/threejsExporter';

export interface Rosary3DViewportHandle {
  captureSnapshot: () => string | null;
  exportGlb: (filename?: string) => Promise<void>;
  exportHtml: (filename?: string) => Promise<void>;
  resetCamera: () => void;
}

interface Rosary3DViewportProps {
  template: RosaryTemplate;
  slots: StudioRosarySlots;
  materials: StudioCatalogMaterial[];
  selectedSlotKey: string | null;
  onSelectSlot: (slotKey: string, role: string) => void;
  onDropMaterial?: (materialId: string) => void;
  engravingText?: string;
  customGlbGroups?: Partial<Record<'crucifixo' | 'entremeio', THREE.Group | null>>;
  onOpenPhotoTo3D?: () => void;
  hasCustom3d?: boolean;
}

type DockTabId = 'camera' | 'studio' | 'polish';

// Module-scope reusable scratch objects (zero per-frame GC allocation)
const _camGoal = new THREE.Vector3(0, 0.4, 12.2);
const _targetGoal = new THREE.Vector3(0, 0, 0);
const _spherical = new THREE.Spherical();
const _offsetVec = new THREE.Vector3();

function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export const Rosary3DViewport = forwardRef<Rosary3DViewportHandle, Rosary3DViewportProps>(
  function Rosary3DViewport(
    {
      template,
      slots,
      materials,
      selectedSlotKey,
      onSelectSlot,
      onDropMaterial,
      engravingText,
      customGlbGroups,
      onOpenPhotoTo3D,
      hasCustom3d,
    },
    ref
  ) {
    const containerRef = useRef<HTMLDivElement | null>(null);
    const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
    const sceneRef = useRef<THREE.Scene | null>(null);
    const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
    const controlsRef = useRef<OrbitControls | null>(null);
    const rosaryGroupRef = useRef<THREE.Group | null>(null);
    const needsRenderRef = useRef<boolean>(true);
    const isSoftwareGlRef = useRef<boolean>(false);
    const maxAnisotropyRef = useRef<number>(4);

    // Light & stage refs
    const hemiLightRef = useRef<THREE.HemisphereLight | null>(null);
    const keyLightRef = useRef<THREE.DirectionalLight | null>(null);
    const fillLightRef = useRef<THREE.DirectionalLight | null>(null);
    const rimLightRef = useRef<THREE.DirectionalLight | null>(null);
    const bounceLightRef = useRef<THREE.DirectionalLight | null>(null);
    const softboxTopRef = useRef<THREE.RectAreaLight | null>(null);
    const softboxSideRef = useRef<THREE.RectAreaLight | null>(null);
    const pedestalMeshRef = useRef<THREE.Mesh | null>(null);
    const shadowMeshRef = useRef<THREE.Mesh | null>(null);
    const pedestalTexRef = useRef<THREE.CanvasTexture | null>(null);

    // Camera animation & glide refs
    const isTransitioningRef = useRef<boolean>(false);
    const cameraModeRef = useRef<StudioCameraModeId>('turntable');
    const animClockStartRef = useRef<number>(0);

    // UI State
    const [dockExpanded, setDockExpanded] = useState(true);
    const [activeDockTab, setActiveDockTab] = useState<DockTabId>('camera');
    const [explodedFactor, setExplodedFactor] = useState(0);

    // Studio & Polyhaven environment controls
    const [hdriPreset, setHdriPreset] = useState<StudioHdriPresetId>('studio_small_09');
    const [lightingRig, setLightingRig] = useState<StudioLightingRigPresetId>('studio');
    const [envRotationDeg, setEnvRotationDeg] = useState(25);
    const [exposure, setExposure] = useState(1.08);
    const [showPedestal, setShowPedestal] = useState(true);

    // Camera loop mode (Turntable | Dolly+Rotate | Dynamic Full Loop | Manual)
    const [cameraMode, setCameraMode] = useState<StudioCameraModeId>('turntable');

    // Blender Product Polish controls
    const [polishPreset, setPolishPreset] = useState<StudioPolishPresetId>('glossy');
    const [roughnessOverride, setRoughnessOverride] = useState(
      STUDIO_POLISH_PRESETS.glossy.roughness
    );
    const [clearcoatOverride, setClearcoatOverride] = useState(
      STUDIO_POLISH_PRESETS.glossy.clearcoat
    );
    const [transmissionBoost, setTransmissionBoost] = useState(
      STUDIO_POLISH_PRESETS.glossy.transmissionBoost
    );

    const [isDragOver, setIsDragOver] = useState(false);
    const [exportingGlb, setExportingGlb] = useState(false);
    const [exportingHtml, setExportingHtml] = useState(false);
    const [texturesVersion, setTexturesVersion] = useState(0);
    const texturesMapRef = useRef<Map<string, THREE.Texture | null>>(new Map());

    const materialsMap = useMemo(() => {
      const m = new Map<string, StudioCatalogMaterial>();
      materials.forEach((mat) => m.set(mat.id, mat));
      return m;
    }, [materials]);

    const polishOptions: RosaryPolishOptions = useMemo(
      () => ({
        roughnessOverride,
        clearcoatOverride,
        transmissionBoost,
      }),
      [roughnessOverride, clearcoatOverride, transmissionBoost]
    );

    const requestRender = useCallback(() => {
      needsRenderRef.current = true;
    }, []);

    // Load material photo textures with renderer's real maxAnisotropy
    useEffect(() => {
      let cancelled = false;
      const idsToLoad = new Set<string>();
      if (slots.aveMaria?.materialId) idsToLoad.add(slots.aveMaria.materialId);
      if (slots.paiNosso?.materialId) idsToLoad.add(slots.paiNosso.materialId);
      if (slots.entremeio?.materialId) idsToLoad.add(slots.entremeio.materialId);
      if (slots.crucifixo?.materialId) idsToLoad.add(slots.crucifixo.materialId);
      if (slots.separador?.materialId) idsToLoad.add(slots.separador.materialId);
      if (slots.fioCorrente?.materialId) idsToLoad.add(slots.fioCorrente.materialId);
      if (slots.decadeOverrides) {
        Object.values(slots.decadeOverrides).forEach((ov) => {
          if (ov.aveMariaMaterialId) idsToLoad.add(ov.aveMariaMaterialId);
          if (ov.paiNossoMaterialId) idsToLoad.add(ov.paiNossoMaterialId);
        });
      }
      if (slots.customBeadOverrides) {
        Object.values(slots.customBeadOverrides).forEach((id) => idsToLoad.add(id));
      }

      const loadAll = async () => {
        let changed = false;
        const aniso = maxAnisotropyRef.current;
        for (const id of Array.from(idsToLoad)) {
          const mat = materialsMap.get(id);
          if (!mat) continue;
          const imgSrc = mat.cutoutDataUrl || mat.imageUrl;
          if (!imgSrc) continue;
          if (!texturesMapRef.current.has(id)) {
            const tex = await loadThreeTextureFromSource(imgSrc, aniso);
            if (!cancelled) {
              texturesMapRef.current.set(id, tex);
              changed = true;
            }
          }
        }
        if (changed && !cancelled) {
          setTexturesVersion((v) => v + 1);
        }
      };
      loadAll();
      return () => {
        cancelled = true;
      };
    }, [slots, materialsMap]);

    // Initialize WebGL Scene, RoomEnvironment IBL, 4-point Rig + Softboxes, Pedestal & Animation Loop
    useEffect(() => {
      const container = containerRef.current;
      if (!container) return;

      const width = Math.max(320, container.clientWidth);
      const height = Math.max(320, container.clientHeight);

      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });

      const gl = renderer.getContext();
      const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
      const glRendererName = debugInfo
        ? String(gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) || '')
        : '';
      const isSw = /SwiftShader|llvmpipe|Software/i.test(glRendererName);
      isSoftwareGlRef.current = isSw;
      maxAnisotropyRef.current = isSw
        ? 4
        : Math.min(8, renderer.capabilities.getMaxAnisotropy() || 4);

      if (isSw) {
        cameraModeRef.current = 'manual';
        setCameraMode('manual');
      }

      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isSw ? 1.25 : 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.shadowMap.enabled = !isSw;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      container.appendChild(renderer.domElement);
      rendererRef.current = renderer;

      const scene = new THREE.Scene();
      const initPreset = STUDIO_HDRI_PRESETS.studio_small_09;
      scene.background = new THREE.Color(initPreset.bgHex);
      scene.fog = new THREE.Fog(initPreset.fogHex, 16, 36);
      sceneRef.current = scene;

      const pmremGenerator = new THREE.PMREMGenerator(renderer);
      const envScene = new RoomEnvironment();
      const envTarget = pmremGenerator.fromScene(envScene, 0.04);
      scene.environment = envTarget.texture;
      envScene.dispose();
      pmremGenerator.dispose();

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.1, 100);
      camera.position.set(0, 0.4, 12.2);
      cameraRef.current = camera;

      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSw;
      controls.dampingFactor = 0.06;
      controls.minDistance = 3.0;
      controls.maxDistance = 20;
      controls.maxPolarAngle = Math.PI * 0.88;
      controls.minPolarAngle = Math.PI * 0.1;
      controls.autoRotate = !isSw;
      controls.autoRotateSpeed = 0.9;
      controls.addEventListener('change', requestRender);
      controls.addEventListener('start', () => {
        isTransitioningRef.current = false;
        if (
          cameraModeRef.current === 'dolly_rotate' ||
          cameraModeRef.current === 'dynamic_full_loop'
        ) {
          cameraModeRef.current = 'manual';
          setCameraMode('manual');
        }
      });
      controlsRef.current = controls;

      // 4-Point Studio Rig
      const hemi = new THREE.HemisphereLight(
        initPreset.hemiSky,
        initPreset.hemiGround,
        initPreset.hemiIntensity
      );
      scene.add(hemi);
      hemiLightRef.current = hemi;

      const keyLight = new THREE.DirectionalLight('#FFF8EC', 1.85);
      keyLight.position.set(6, 9, 8);
      if (!isSw) {
        keyLight.castShadow = true;
        keyLight.shadow.mapSize.set(1024, 1024);
        keyLight.shadow.bias = -0.0005;
        keyLight.shadow.camera.near = 1;
        keyLight.shadow.camera.far = 28;
        keyLight.shadow.camera.left = -6;
        keyLight.shadow.camera.right = 6;
        keyLight.shadow.camera.top = 7;
        keyLight.shadow.camera.bottom = -7;
      }
      scene.add(keyLight);
      keyLightRef.current = keyLight;

      const fillLight = new THREE.DirectionalLight('#E9F0FA', 0.75);
      fillLight.position.set(-7, 3, 6);
      scene.add(fillLight);
      fillLightRef.current = fillLight;

      const rimLight = new THREE.DirectionalLight('#E8C57B', 1.1);
      rimLight.position.set(-6, 5, -7);
      scene.add(rimLight);
      rimLightRef.current = rimLight;

      const bounceLight = new THREE.DirectionalLight('#FFF3DA', 0.45);
      bounceLight.position.set(0, -6, 4);
      scene.add(bounceLight);
      bounceLightRef.current = bounceLight;

      // Studio Softboxes (RectAreaLight on real GPU)
      let softboxTop: THREE.RectAreaLight | null = null;
      let softboxSide: THREE.RectAreaLight | null = null;
      if (!isSw) {
        RectAreaLightUniformsLib.init();
        softboxTop = new THREE.RectAreaLight('#FFFBF2', 2.4, 7, 3.5);
        softboxTop.position.set(0, 7.5, 2.5);
        softboxTop.lookAt(0, 0, 0);
        scene.add(softboxTop);
        softboxTopRef.current = softboxTop;

        softboxSide = new THREE.RectAreaLight('#FFEBD2', 2.0, 4.5, 6);
        softboxSide.position.set(7.5, 1.5, 4);
        softboxSide.lookAt(0, -0.5, 0);
        scene.add(softboxSide);
        softboxSideRef.current = softboxSide;
      }

      // Showroom Pedestal + Contact Shadow (clean Y separation prevents Z-fighting)
      const pedestalTex = createShowroomPedestalTexture(
        initPreset.floorHex,
        initPreset.floorAccentHex,
        maxAnisotropyRef.current
      );
      pedestalTexRef.current = pedestalTex;

      const pedestalGeo = new THREE.CircleGeometry(7.2, 64);
      const pedestalMat = new THREE.MeshStandardMaterial({
        map: pedestalTex,
        roughness: 0.72,
        metalness: 0.05,
      });
      const pedestalMesh = new THREE.Mesh(pedestalGeo, pedestalMat);
      pedestalMesh.rotation.x = -Math.PI / 2;
      pedestalMesh.position.y = -5.78;
      pedestalMesh.receiveShadow = true;
      scene.add(pedestalMesh);
      pedestalMeshRef.current = pedestalMesh;

      const contactTex = createContactShadowTexture();
      const shadowGeo = new THREE.PlaneGeometry(5.6, 5.6);
      const shadowMat = new THREE.MeshBasicMaterial({
        map: contactTex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const shadowMesh = new THREE.Mesh(shadowGeo, shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = -5.74;
      scene.add(shadowMesh);
      shadowMeshRef.current = shadowMesh;

      if (!isSw) {
        renderer.compile(scene, camera);
      }

      const handleResize = () => {
        if (!container || !rendererRef.current || !cameraRef.current) return;
        const w = Math.max(300, container.clientWidth);
        const h = Math.max(300, container.clientHeight);
        cameraRef.current.aspect = w / h;
        cameraRef.current.updateProjectionMatrix();
        rendererRef.current.setSize(w, h);
        requestRender();
      };
      window.addEventListener('resize', handleResize);

      // Raycasting slot selection
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let pointerDownPos = { x: 0, y: 0 };

      const onPointerDown = (e: PointerEvent) => {
        pointerDownPos = { x: e.clientX, y: e.clientY };
      };
      const onPointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
        if (dist > 6) return;
        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);
        if (!rosaryGroupRef.current) return;
        const hits = raycaster.intersectObjects(rosaryGroupRef.current.children, true);
        if (hits.length > 0) {
          const hitObj = hits[0].object;
          const slotKey = hitObj.userData?.slotKey;
          const slotRole = hitObj.userData?.slotRole;
          if (slotKey && slotRole) {
            onSelectSlot(String(slotKey), String(slotRole));
          }
        }
      };

      renderer.domElement.addEventListener('pointerdown', onPointerDown);
      renderer.domElement.addEventListener('pointerup', onPointerUp);

      let disposed = false;
      let animId = 0;
      let prevTime = performance.now();
      animClockStartRef.current = prevTime;

      const afterDraw = (cb: () => void) => {
        if ('fenceSync' in gl && typeof gl.fenceSync === 'function') {
          const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
          if (sync) {
            gl.flush();
            const poll = () => {
              if (disposed) {
                gl.deleteSync(sync);
                return;
              }
              const status = gl.clientWaitSync(sync, 0, 0);
              if (
                status === gl.ALREADY_SIGNALED ||
                status === gl.CONDITION_SATISFIED ||
                status === gl.WAIT_FAILED
              ) {
                gl.deleteSync(sync);
                cb();
              } else {
                setTimeout(poll, 10);
              }
            };
            setTimeout(poll, 16);
            return;
          }
        }
        setTimeout(cb, 80);
      };

      const tickFrame = (now: number) => {
        const dt = Math.min(0.05, Math.max(0.001, (now - prevTime) / 1000));
        prevTime = now;
        const mode = cameraModeRef.current;

        // Smooth damped camera preset glide
        if (isTransitioningRef.current) {
          camera.position.x = THREE.MathUtils.damp(camera.position.x, _camGoal.x, 7, dt);
          camera.position.y = THREE.MathUtils.damp(camera.position.y, _camGoal.y, 7, dt);
          camera.position.z = THREE.MathUtils.damp(camera.position.z, _camGoal.z, 7, dt);
          controls.target.x = THREE.MathUtils.damp(controls.target.x, _targetGoal.x, 7, dt);
          controls.target.y = THREE.MathUtils.damp(controls.target.y, _targetGoal.y, 7, dt);
          controls.target.z = THREE.MathUtils.damp(controls.target.z, _targetGoal.z, 7, dt);
          needsRenderRef.current = true;
          if (
            camera.position.distanceTo(_camGoal) < 0.02 &&
            controls.target.distanceTo(_targetGoal) < 0.02
          ) {
            isTransitioningRef.current = false;
          }
        } else if (mode === 'dolly_rotate') {
          // Dolly + 90 deg Rotate + subtle focal length zoom (smooth ping-pong loop)
          const cycleSec = 7.0;
          const rawT = ((now - animClockStartRef.current) / 1000) % (cycleSec * 2);
          const pingPong = rawT <= cycleSec ? rawT / cycleSec : 2 - rawT / cycleSec;
          const eased = easeInOutCubic(pingPong);

          const radius = THREE.MathUtils.lerp(12.4, 7.6, eased);
          const theta = THREE.MathUtils.lerp(-0.22, Math.PI * 0.42, eased);
          const phi = THREE.MathUtils.lerp(Math.PI * 0.48, Math.PI * 0.41, eased);
          _spherical.set(radius, phi, theta);
          _offsetVec.setFromSpherical(_spherical);
          controls.target.set(0, THREE.MathUtils.lerp(0.1, -0.5, eased), 0);
          camera.position.copy(controls.target).add(_offsetVec);
          const targetFov = THREE.MathUtils.lerp(36, 28, eased);
          if (Math.abs(camera.fov - targetFov) > 0.05) {
            camera.fov = targetFov;
            camera.updateProjectionMatrix();
          }
          needsRenderRef.current = true;
        } else if (mode === 'dynamic_full_loop') {
          // Speed-ramping 360° orbit + subtle over/under tilt (slow reveal on front & back, brisk whip between)
          const cycleSec = 9.0;
          const t = (((now - animClockStartRef.current) / 1000) % cycleSec) / cycleSec;
          const theta = t * Math.PI * 2 + 0.38 * Math.sin(t * Math.PI * 4);
          const phi = Math.PI * 0.48 + 0.24 * Math.sin(t * Math.PI * 2);
          const radius = 11.4 + 0.9 * Math.cos(t * Math.PI * 2);
          _spherical.set(radius, phi, theta);
          _offsetVec.setFromSpherical(_spherical);
          controls.target.set(0, -0.15, 0);
          camera.position.copy(controls.target).add(_offsetVec);
          if (Math.abs(camera.fov - 36) > 0.1) {
            camera.fov = 36;
            camera.updateProjectionMatrix();
          }
          needsRenderRef.current = true;
        } else if (Math.abs(camera.fov - 36) > 0.1) {
          camera.fov = THREE.MathUtils.damp(camera.fov, 36, 6, dt);
          camera.updateProjectionMatrix();
          needsRenderRef.current = true;
        }

        controls.update();
        if (controls.autoRotate || needsRenderRef.current) {
          renderer.render(scene, camera);
          needsRenderRef.current = false;
        }
      };

      const scheduleNext = () => {
        if (disposed) return;
        if (isSw) {
          afterDraw(() => {
            if (disposed) return;
            tickFrame(performance.now());
            animId = requestAnimationFrame(scheduleNext);
          });
        } else {
          animId = requestAnimationFrame((now) => {
            if (disposed) return;
            tickFrame(now);
            scheduleNext();
          });
        }
      };

      tickFrame(performance.now());
      scheduleNext();

      return () => {
        disposed = true;
        cancelAnimationFrame(animId);
        window.removeEventListener('resize', handleResize);
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        controls.dispose();
        if (rosaryGroupRef.current) {
          scene.remove(rosaryGroupRef.current);
          disposeObject3D(rosaryGroupRef.current);
        }
        pedestalGeo.dispose();
        pedestalMat.dispose();
        pedestalTex.dispose();
        shadowGeo.dispose();
        shadowMat.dispose();
        contactTex.dispose();
        if (softboxTop) scene.remove(softboxTop);
        if (softboxSide) scene.remove(softboxSide);
        envTarget.dispose();
        renderer.dispose();
        if (renderer.domElement.parentNode === container) {
          container.removeChild(renderer.domElement);
        }
      };
    }, [onSelectSlot, requestRender]);

    // Sync Polyhaven HDRI mood, 4-point rig, environment rotation, exposure & pedestal visibility
    useEffect(() => {
      const scene = sceneRef.current;
      const renderer = rendererRef.current;
      const hemi = hemiLightRef.current;
      const key = keyLightRef.current;
      const fill = fillLightRef.current;
      const rim = rimLightRef.current;
      const bounce = bounceLightRef.current;
      const pedestalMesh = pedestalMeshRef.current;
      const shadowMesh = shadowMeshRef.current;
      if (!scene || !renderer || !hemi || !key || !fill || !rim || !bounce) return;

      const env = STUDIO_HDRI_PRESETS[hdriPreset];
      const rig = STUDIO_LIGHTING_RIGS[lightingRig];

      scene.background = new THREE.Color(env.bgHex);
      scene.fog = showPedestal ? new THREE.Fog(env.fogHex, 16, 36) : null;
      if ('environmentRotation' in scene && scene.environmentRotation) {
        scene.environmentRotation.y = THREE.MathUtils.degToRad(envRotationDeg);
      }
      renderer.toneMappingExposure = exposure;

      hemi.color.set(env.hemiSky);
      hemi.groundColor.set(env.hemiGround);
      hemi.intensity = env.hemiIntensity;

      key.color.set(rig.keyColor);
      key.intensity = rig.keyIntensity;
      fill.color.set(rig.fillColor);
      fill.intensity = rig.fillIntensity;
      rim.color.set(rig.rimColor);
      rim.intensity = rig.rimIntensity;
      bounce.color.set(rig.bounceColor);
      bounce.intensity = rig.bounceIntensity;

      if (softboxTopRef.current) softboxTopRef.current.intensity = rig.softboxIntensity;
      if (softboxSideRef.current) softboxSideRef.current.intensity = rig.softboxIntensity * 0.82;

      if (pedestalMesh && shadowMesh) {
        pedestalMesh.visible = showPedestal;
        shadowMesh.visible = showPedestal;
        if (showPedestal) {
          const nextTex = createShowroomPedestalTexture(
            env.floorHex,
            env.floorAccentHex,
            maxAnisotropyRef.current
          );
          const mat = pedestalMesh.material as THREE.MeshStandardMaterial;
          if (pedestalTexRef.current) pedestalTexRef.current.dispose();
          pedestalTexRef.current = nextTex;
          mat.map = nextTex;
          mat.needsUpdate = true;
        }
      }

      requestRender();
    }, [hdriPreset, lightingRig, envRotationDeg, exposure, showPedestal, requestRender]);

    // Sync camera loop mode
    useEffect(() => {
      cameraModeRef.current = cameraMode;
      animClockStartRef.current = performance.now();
      if (controlsRef.current) {
        controlsRef.current.autoRotate = cameraMode === 'turntable';
      }
      requestRender();
    }, [cameraMode, requestRender]);

    // Build / Rebuild 3D Rosary Geometry with Polish & Custom Photo->3D Models
    useEffect(() => {
      const scene = sceneRef.current;
      if (!scene) return;

      if (rosaryGroupRef.current) {
        scene.remove(rosaryGroupRef.current);
        disposeObject3D(rosaryGroupRef.current);
        rosaryGroupRef.current = null;
      }

      const { rootGroup } = buildRosary3DScene({
        template,
        slots,
        materialsMap,
        texturesMap: texturesMapRef.current,
        isSoftwareGl: isSoftwareGlRef.current,
        explodedFactor,
        selectedSlotKey,
        polishOptions,
        customGlbGroups,
      });

      scene.add(rootGroup);
      rosaryGroupRef.current = rootGroup;
      requestRender();
    }, [
      template,
      slots,
      materialsMap,
      explodedFactor,
      selectedSlotKey,
      texturesVersion,
      polishOptions,
      customGlbGroups,
      requestRender,
    ]);

    const focusCamera = useCallback(
      (preset: 'front' | 'entremeio' | 'crucifix') => {
        if (!cameraRef.current || !controlsRef.current) return;
        if (cameraModeRef.current === 'dolly_rotate' || cameraModeRef.current === 'dynamic_full_loop') {
          setCameraMode('manual');
        }
        if (preset === 'front') {
          _camGoal.set(0, 0.4, 12.2);
          _targetGoal.set(0, 0, 0);
        } else if (preset === 'entremeio') {
          _camGoal.set(0, -1.2, 4.4);
          _targetGoal.set(0, -1.35, 0);
        } else {
          _camGoal.set(0.45, -3.7, 4.2);
          _targetGoal.set(0, -3.7, 0);
        }
        isTransitioningRef.current = true;
        requestRender();
      },
      [requestRender]
    );

    const captureSnapshot = useCallback((): string | null => {
      const renderer = rendererRef.current;
      const scene = sceneRef.current;
      const camera = cameraRef.current;
      if (!renderer || !scene || !camera) return null;
      renderer.render(scene, camera);
      try {
        return renderer.domElement.toDataURL('image/png');
      } catch {
        return null;
      }
    }, []);

    const exportGlb = useCallback(async (filename = 'terco-studio-virtual.glb') => {
      if (!rosaryGroupRef.current) return;
      setExportingGlb(true);
      try {
        const buffer = await exportObject3DToGlbBuffer(rosaryGroupRef.current);
        const blob = new Blob([buffer], { type: 'model/gltf-binary' });
        triggerBlobDownload(blob, sanitizeExportFilename(filename.replace(/\.glb$/i, ''), 'glb'));
      } finally {
        setExportingGlb(false);
      }
    }, []);

    const exportHtml = useCallback(
      async (filename = 'terco-studio-virtual') => {
        if (!rosaryGroupRef.current) return;
        setExportingHtml(true);
        try {
          const glbBuffer = await exportObject3DToGlbBuffer(rosaryGroupRef.current);
          const env = STUDIO_HDRI_PRESETS[hdriPreset];
          const html = buildStandaloneThreeJsHtmlViewer({
            title: filename,
            glbBuffer,
            bgHex: env.bgHex,
            autoRotate: cameraMode !== 'manual',
          });
          const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
          triggerBlobDownload(blob, sanitizeExportFilename(filename, 'html'));
        } finally {
          setExportingHtml(false);
        }
      },
      [hdriPreset, cameraMode]
    );

    useImperativeHandle(
      ref,
      () => ({
        captureSnapshot,
        exportGlb,
        exportHtml,
        resetCamera: () => focusCamera('front'),
      }),
      [captureSnapshot, exportGlb, exportHtml, focusCamera]
    );

    const envMeta = STUDIO_HDRI_PRESETS[hdriPreset];
    const isDarkBg = envMeta.isDark;

    return (
      <div
        className={`relative w-full h-full min-h-[500px] lg:min-h-[620px] rounded-2xl overflow-hidden border transition-colors ${
          isDragOver
            ? 'border-[#D4A039] ring-2 ring-[#D4A039]/30'
            : 'border-[#E6DFD3]'
        }`}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes('text/studio-material-id')) {
            e.preventDefault();
            setIsDragOver(true);
          }
        }}
        onDragLeave={() => setIsDragOver(false)}
        onDrop={(e) => {
          setIsDragOver(false);
          const matId = e.dataTransfer.getData('text/studio-material-id');
          if (matId && onDropMaterial) {
            e.preventDefault();
            onDropMaterial(matId);
          }
        }}
      >
        <div
          ref={containerRef}
          className="w-full h-full min-h-[500px] lg:min-h-[620px] cursor-grab active:cursor-grabbing"
        />

        {/* Compact top-left identification HUD (zero backdrop-blur, unobstructed center) */}
        <div
          className={`pointer-events-none absolute top-3.5 left-3.5 flex flex-col gap-0.5 px-3 py-2 rounded-xl border text-xs ${
            isDarkBg
              ? 'bg-[#25211D] border-[#3D352E] text-[#FAF7F2]'
              : 'bg-white border-[#E6DFD3] text-[#2A2420]'
          }`}
        >
          <span className="font-semibold tracking-tight">{template.name}</span>
          <span className={isDarkBg ? 'text-[#C8BFA8]' : 'text-[#6B6258]'}>
            Arraste para girar · Clique em qualquer peça
          </span>
          {engravingText ? (
            <span className="text-[11px] font-medium text-[#B8862A] mt-0.5">
              Gravação: &ldquo;{engravingText}&rdquo;
            </span>
          ) : null}
        </div>

        {/* Single Collapsible Bottom Control Dock */}
        <div className="absolute bottom-3 left-3 right-3 flex flex-col items-stretch">
          <div className="flex justify-end mb-1.5">
            <button
              type="button"
              onClick={() => setDockExpanded((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-[11px] font-semibold shadow-xs ${
                isDarkBg
                  ? 'bg-[#25211D] border-[#3D352E] text-[#FAF7F2] hover:bg-[#312B25]'
                  : 'bg-white border-[#E6DFD3] text-[#2A2420] hover:bg-[#FAF7F2]'
              }`}
            >
              <Sliders className="w-3.5 h-3.5 text-[#D4A039]" />
              <span>{dockExpanded ? 'Ocultar Controles' : 'Controles 3D'}</span>
              {dockExpanded ? (
                <ChevronDown className="w-3.5 h-3.5" />
              ) : (
                <ChevronUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {dockExpanded && (
            <div
              className={`rounded-xl border p-2.5 space-y-2.5 shadow-sm ${
                isDarkBg
                  ? 'bg-[#221E1A] border-[#3D352E] text-[#FAF7F2]'
                  : 'bg-white border-[#E6DFD3] text-[#2A2420]'
              }`}
            >
              {/* Dock Tabs + Quick Action Strip */}
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-black/10">
                <div className="flex items-center gap-1 flex-wrap">
                  {(
                    [
                      { id: 'camera', label: 'Câmera & Loop', icon: Camera },
                      { id: 'studio', label: 'Estúdio & Luz', icon: Sun },
                      { id: 'polish', label: 'Polimento & 3D', icon: Sparkles },
                    ] as const
                  ).map((tab) => {
                    const Icon = tab.icon;
                    const active = activeDockTab === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        onClick={() => setActiveDockTab(tab.id)}
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-semibold transition-colors ${
                          active
                            ? 'bg-[#D4A039] text-white'
                            : isDarkBg
                            ? 'bg-[#2E2823] text-[#D7CEBF] hover:text-white'
                            : 'bg-[#FAF7F2] text-[#6B6258] hover:text-[#2A2420]'
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        {tab.label}
                      </button>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 flex-wrap">
                  <button
                    type="button"
                    onClick={() =>
                      setCameraMode((prev) => (prev === 'manual' ? 'turntable' : 'manual'))
                    }
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-medium ${
                      isDarkBg
                        ? 'bg-[#2E2823] border-[#3D352E] text-[#FAF7F2]'
                        : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                    }`}
                  >
                    {cameraMode === 'manual' ? (
                      <Play className="w-3 h-3 text-[#D4A039]" />
                    ) : (
                      <Pause className="w-3 h-3 text-[#D4A039]" />
                    )}
                    <span>{cameraMode === 'manual' ? 'Girar' : 'Pausar'}</span>
                  </button>

                  {onOpenPhotoTo3D && (
                    <button
                      type="button"
                      onClick={onOpenPhotoTo3D}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-[11px] font-semibold ${
                        hasCustom3d
                          ? 'bg-emerald-50 border-emerald-300 text-emerald-800'
                          : isDarkBg
                          ? 'bg-[#2E2823] border-[#D4A039]/60 text-[#F4D58D]'
                          : 'bg-[#FDF8EC] border-[#D4A039]/60 text-[#8A6216]'
                      }`}
                    >
                      <Wand2 className="w-3 h-3" />
                      <span>Foto → 3D</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => exportGlb()}
                    disabled={exportingGlb}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                      isDarkBg
                        ? 'bg-[#2E2823] border-[#3D352E] text-[#FAF7F2]'
                        : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                    }`}
                  >
                    <Download className="w-3 h-3 text-[#B8862A]" />
                    <span>{exportingGlb ? '...' : '.GLB'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => exportHtml()}
                    disabled={exportingHtml}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold ${
                      isDarkBg
                        ? 'bg-[#2E2823] border-[#3D352E] text-[#FAF7F2]'
                        : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                    }`}
                  >
                    <FileCode2 className="w-3 h-3 text-[#B8862A]" />
                    <span>{exportingHtml ? '...' : '.HTML 3D'}</span>
                  </button>
                </div>
              </div>

              {/* Tab 1: Camera Presets, Dolly+Rotate & Dynamic Full Loop + Exploded View */}
              {activeDockTab === 'camera' && (
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold opacity-75">Enquadrar:</span>
                    {(
                      [
                        { id: 'front', label: 'Terço Completo' },
                        { id: 'entremeio', label: 'Entremeio' },
                        { id: 'crucifix', label: 'Crucifixo' },
                      ] as const
                    ).map((p) => (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => focusCamera(p.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-medium border ${
                          isDarkBg
                            ? 'bg-[#2E2823] border-[#3D352E] hover:border-[#D4A039]'
                            : 'bg-[#FAF7F2] border-[#E6DFD3] hover:border-[#D4A039]'
                        }`}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold opacity-75">Movimento:</span>
                    {(
                      [
                        { id: 'manual', label: 'Manual' },
                        { id: 'turntable', label: 'Turntable' },
                        { id: 'dolly_rotate', label: 'Dolly + Rotate' },
                        { id: 'dynamic_full_loop', label: 'Full Loop 360°' },
                      ] as Array<{ id: StudioCameraModeId; label: string }>
                    ).map((m) => (
                      <button
                        key={m.id}
                        type="button"
                        onClick={() => setCameraMode(m.id)}
                        className={`px-2 py-1 rounded-md text-[11px] font-semibold border ${
                          cameraMode === m.id
                            ? 'bg-[#2A2420] text-white border-[#D4A039]'
                            : isDarkBg
                            ? 'bg-[#2E2823] border-[#3D352E] text-[#D7CEBF]'
                            : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                        }`}
                      >
                        {m.label}
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    <label className="inline-flex items-center gap-1.5 text-[11px] font-medium whitespace-nowrap">
                      <Layers className="w-3.5 h-3.5 text-[#B8862A]" />
                      <span>Explodida</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={explodedFactor}
                        onChange={(e) => setExplodedFactor(parseFloat(e.target.value))}
                        className="w-20 accent-[#D4A039]"
                      />
                    </label>
                    {explodedFactor > 0 && (
                      <button
                        type="button"
                        onClick={() => setExplodedFactor(0)}
                        title="Reagrupar"
                        className="p-1 rounded hover:bg-[#FAF7F2] text-[#B8862A]"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Tab 2: Polyhaven HDRI Studio Environments & 4-Point Lighting Rig */}
              {activeDockTab === 'studio' && (
                <div className="space-y-2 text-xs">
                  <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
                    {(Object.keys(STUDIO_HDRI_PRESETS) as StudioHdriPresetId[]).map((id) => {
                      const preset = STUDIO_HDRI_PRESETS[id];
                      const active = hdriPreset === id;
                      return (
                        <button
                          key={id}
                          type="button"
                          onClick={() => setHdriPreset(id)}
                          className={`shrink-0 px-2.5 py-1 rounded-lg border text-[11px] font-semibold flex items-center gap-1.5 ${
                            active
                              ? 'border-[#D4A039] bg-[#FDF8EC] text-[#2A2420]'
                              : isDarkBg
                              ? 'border-[#3D352E] bg-[#2E2823] text-[#D7CEBF]'
                              : 'border-[#E6DFD3] bg-[#FAF7F2] text-[#2A2420]'
                          }`}
                        >
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-black/20"
                            style={{ backgroundColor: preset.bgHex }}
                          />
                          {preset.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="text-[11px] font-semibold opacity-75">Iluminação:</span>
                      {(Object.keys(STUDIO_LIGHTING_RIGS) as StudioLightingRigPresetId[]).map(
                        (rigId) => (
                          <button
                            key={rigId}
                            type="button"
                            onClick={() => setLightingRig(rigId)}
                            className={`px-2 py-1 rounded-md border text-[11px] font-medium ${
                              lightingRig === rigId
                                ? 'bg-[#2A2420] text-white border-[#D4A039]'
                                : isDarkBg
                                ? 'bg-[#2E2823] border-[#3D352E] text-[#D7CEBF]'
                                : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                            }`}
                          >
                            {STUDIO_LIGHTING_RIGS[rigId].label}
                          </button>
                        )
                      )}
                    </div>

                    <div className="flex items-center gap-3 flex-wrap text-[11px]">
                      <label className="inline-flex items-center gap-1.5">
                        <span className="opacity-80">Ângulo Luz</span>
                        <input
                          type="range"
                          min={0}
                          max={360}
                          step={5}
                          value={envRotationDeg}
                          onChange={(e) => setEnvRotationDeg(parseInt(e.target.value, 10))}
                          className="w-16 accent-[#D4A039]"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5">
                        <span className="opacity-80">Exposição</span>
                        <input
                          type="range"
                          min={0.75}
                          max={1.45}
                          step={0.05}
                          value={exposure}
                          onChange={(e) => setExposure(parseFloat(e.target.value))}
                          className="w-16 accent-[#D4A039]"
                        />
                      </label>
                      <label className="inline-flex items-center gap-1.5 cursor-pointer">
                        <input
                          type="checkbox"
                          checked={showPedestal}
                          onChange={(e) => setShowPedestal(e.target.checked)}
                          className="accent-[#D4A039]"
                        />
                        <span>Pedestal</span>
                      </label>
                    </div>
                  </div>
                </div>
              )}

              {/* Tab 3: Blender Product Polish & Multi-View Photo->3D */}
              {activeDockTab === 'polish' && (
                <div className="flex flex-wrap items-center justify-between gap-3 text-xs">
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] font-semibold opacity-75">Acabamento:</span>
                    {(Object.keys(STUDIO_POLISH_PRESETS) as StudioPolishPresetId[]).map((pid) => {
                      const spec = STUDIO_POLISH_PRESETS[pid];
                      return (
                        <button
                          key={pid}
                          type="button"
                          onClick={() => {
                            setPolishPreset(pid);
                            setRoughnessOverride(spec.roughness);
                            setClearcoatOverride(spec.clearcoat);
                            setTransmissionBoost(spec.transmissionBoost);
                          }}
                          className={`px-2.5 py-1 rounded-md border text-[11px] font-medium ${
                            polishPreset === pid
                              ? 'bg-[#2A2420] text-white border-[#D4A039]'
                              : isDarkBg
                              ? 'bg-[#2E2823] border-[#3D352E] text-[#D7CEBF]'
                              : 'bg-[#FAF7F2] border-[#E6DFD3] text-[#2A2420]'
                          }`}
                        >
                          {spec.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-3 flex-wrap text-[11px]">
                    <label className="inline-flex items-center gap-1.5">
                      <span className="opacity-80">Rugosidade</span>
                      <input
                        type="range"
                        min={0.02}
                        max={0.75}
                        step={0.02}
                        value={roughnessOverride}
                        onChange={(e) => setRoughnessOverride(parseFloat(e.target.value))}
                        className="w-16 accent-[#D4A039]"
                      />
                    </label>
                    <label className="inline-flex items-center gap-1.5">
                      <span className="opacity-80">Clearcoat</span>
                      <input
                        type="range"
                        min={0}
                        max={1}
                        step={0.05}
                        value={clearcoatOverride}
                        onChange={(e) => setClearcoatOverride(parseFloat(e.target.value))}
                        className="w-16 accent-[#D4A039]"
                      />
                    </label>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        {isDragOver && (
          <div className="pointer-events-none absolute inset-0 bg-[#D4A039]/10 flex items-center justify-center">
            <div className="px-4 py-2.5 rounded-xl bg-white border border-[#D4A039] shadow-lg text-sm font-semibold text-[#2A2420] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D4A039]" />
              Solte aqui para aplicar o componente ao terço 3D
            </div>
          </div>
        )}
      </div>
    );
  }
);
