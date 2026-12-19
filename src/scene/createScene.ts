import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { BackdropId, CameraViewId, GlassPhoneConfig, PhoneAppId } from '../types/config';
import { disposeArtStudios, getArtStudio, preloadArtStudios, type ArtStudioId } from '../promo/artStudio';
import {
  disposeBackdropCache,
  loadBackdropEnvironment,
  preloadAllBackdrops,
  type LoadedBackdrop,
} from './backdrop';
import { buildGlassPhone } from './buildGlassPhone';
import { createPhoneOS, type CallUIState, type IncomingBannerState, type OSLaunchTransition } from './phoneOS';

const CAMERA_VIEWS: Record<
  CameraViewId,
  { pos: [number, number, number]; target: [number, number, number] }
> = {
  front: { pos: [1.65, 0.2, 29.8], target: [1.65, -0.35, 0] },
  hero: { pos: [-11.8, 2.6, 25.8], target: [1.2, -0.3, 0] },
  side: { pos: [25.5, 0.8, 5.5], target: [0, -0.3, 0] },
  back: { pos: [-1.65, 0.2, -29.8], target: [-1.65, -0.35, 0] },
};

export interface GlassSceneController {
  setBackdrop: (id: BackdropId) => void;
  setBackdropImmediate: (id: BackdropId) => void;
  setArtStudio: (id: ArtStudioId) => void;
  setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => void;
  setPhoneRotation: (rx: number, ry: number, rz: number) => void;
  setDarkHomeText: (dark: boolean) => void;
  setCallState: (state: number | CallUIState) => void;
  setLaunchTransition: (tx: OSLaunchTransition | null) => void;
  setIncomingBanner: (banner: IncomingBannerState | null) => void;
  setGlassParams: (roughness: number, thickness: number, iridescence: number) => void;
  setActiveApp: (app: PhoneAppId) => void;
  setAppState: (app: PhoneAppId, galleryPreview?: number | null, appDetail?: string | null) => void;
  setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
  setOrbitEnabled: (enabled: boolean) => void;
  setOSLanguage: (lang: 'zh' | 'en') => void;
  setAutoRotate: (enabled: boolean) => void;
  flyToView: (view: CameraViewId) => void;
  waitAssetsReady: () => Promise<void>;
  renderNow: () => void;
  dispose: () => void;
}

/** 初始化全透明水晶玻璃概念 iPhone 场景 */
export function createGlassPhoneScene(
  container: HTMLElement,
  initialConfig: GlassPhoneConfig,
  onAppChangeFromScreen: (app: PhoneAppId) => void,
): GlassSceneController {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.clientWidth, container.clientHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    38,
    container.clientWidth / Math.max(container.clientHeight, 1),
    0.1,
    120,
  );
  camera.position.set(...CAMERA_VIEWS.front.pos);

  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 6.5;
  controls.maxDistance = 56;
  controls.autoRotate = initialConfig.autoRotate;
  controls.autoRotateSpeed = 0.9;
  controls.target.set(...CAMERA_VIEWS.front.target);
  controls.update();

  // 全景 4K 真实摄影 360° 背景缓存池（保障宣传片快闪 0ms 瞬切）
  const loadedMap = new Map<BackdropId, LoadedBackdrop>();
  let backdropReqSeq = 0;

  const commitBackdrop = (loaded: LoadedBackdrop) => {
    scene.background = loaded.backgroundTexture;
    scene.environment = loaded.envMap;
    scene.backgroundRotation.set(0, loaded.rotationY, 0);
    scene.environmentRotation.set(0, loaded.rotationY, 0);
    renderer.toneMappingExposure = loaded.exposure;
  };

  const applyBackdrop = (id: BackdropId) => {
    const cached = loadedMap.get(id);
    if (cached) {
      commitBackdrop(cached);
      return;
    }
    const seq = ++backdropReqSeq;
    loadBackdropEnvironment(renderer, id)
      .then((loaded) => {
        loadedMap.set(id, loaded);
        if (seq !== backdropReqSeq) return;
        commitBackdrop(loaded);
      })
      .catch((err) => {
        console.error('加载全景实景背景失败:', err);
      });
  };
  applyBackdrop(initialConfig.backdrop);
  // 后台静默预加载其余实景图与 5 套纯色艺术影棚
  const backdropsReady = preloadAllBackdrops(renderer)
    .then((items) => {
      items.forEach((item) => loadedMap.set(item.id, item));
    })
    .catch(() => {});
  preloadArtStudios(renderer);

  const ambient = new THREE.AmbientLight('#ffffff', 0.4);
  scene.add(ambient);

  const keyLight = new THREE.DirectionalLight('#f8fbff', 1.05);
  keyLight.position.set(10, 14, 14);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight('#d4eafc', 0.85);
  rimLight.position.set(-12, 8, -14);
  scene.add(rimLight);

  const phoneOS = createPhoneOS(initialConfig.activeApp, (nextApp) => {
    if (!directorControlled) {
      onAppChangeFromScreen(nextApp);
    }
  });

  const glassPhone = buildGlassPhone(
    phoneOS.texture,
    initialConfig.roughness,
    initialConfig.thickness,
    initialConfig.iridescence,
  );
  scene.add(glassPhone.root);

  let lerpActive = false;
  let directorControlled = false;
  const lerpPos = new THREE.Vector3(...CAMERA_VIEWS.front.pos);
  const lerpTarget = new THREE.Vector3(...CAMERA_VIEWS.front.target);
  const onControlStart = () => {
    lerpActive = false;
  };
  controls.addEventListener('start', onControlStart);

  // 直接点击 / 悬停 3D 透明玻璃屏幕上的图标、Apps 卡片与 Home 条
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let downX = 0;
  let downY = 0;

  const projectScreenUV = (e: PointerEvent): THREE.Vector2 | null => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(glassPhone.uiPlane, false);
    if (hits.length === 0 || !hits[0].uv) return null;
    return hits[0].uv;
  };

  const onPointerDown = (e: PointerEvent) => {
    downX = e.clientX;
    downY = e.clientY;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (directorControlled) return;
    if (Math.hypot(e.clientX - downX, e.clientY - downY) > 6) return;
    const uv = projectScreenUV(e);
    if (uv) {
      phoneOS.hitTest(uv.x, uv.y, true);
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (directorControlled) return;
    const uv = projectScreenUV(e);
    if (uv && phoneOS.hitTest(uv.x, uv.y, false)) {
      renderer.domElement.style.cursor = 'pointer';
    } else {
      renderer.domElement.style.cursor = 'grab';
    }
  };

  renderer.domElement.addEventListener('pointerdown', onPointerDown);
  renderer.domElement.addEventListener('pointerup', onPointerUp);
  renderer.domElement.addEventListener('pointermove', onPointerMove);

  const onResize = () => {
    const w = container.clientWidth;
    const h = Math.max(container.clientHeight, 1);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
  };
  window.addEventListener('resize', onResize);

  const clockTimer = window.setInterval(() => {
    phoneOS.updateClock();
  }, 20000);

  const clock = new THREE.Clock();
  let animId = 0;

  const animate = () => {
    animId = requestAnimationFrame(animate);
    const elapsed = clock.getElapsedTime();

    glassPhone.root.position.y = directorControlled ? 0 : Math.sin(elapsed * 0.85) * 0.14;

    if (!directorControlled && lerpActive) {
      camera.position.lerp(lerpPos, 0.085);
      controls.target.lerp(lerpTarget, 0.085);
      if (camera.position.distanceTo(lerpPos) < 0.05 && controls.target.distanceTo(lerpTarget) < 0.05) {
        lerpActive = false;
      }
    }

    if (!directorControlled) {
      controls.update();
    } else {
      camera.lookAt(controls.target);
    }
    renderer.render(scene, camera);
  };
  animate();

  return {
    setBackdrop: (id: BackdropId) => applyBackdrop(id),
    setBackdropImmediate: (id: BackdropId) => applyBackdrop(id),
    setArtStudio: (id: ArtStudioId) => {
      const studio = getArtStudio(renderer, id);
      scene.background = studio.backgroundTexture;
      scene.environment = studio.envMap;
      scene.backgroundRotation.set(0, 0, 0);
      scene.environmentRotation.set(0, 0, 0);
      renderer.toneMappingExposure = studio.exposure;
    },
    setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => {
      glassPhone.setPromoFaces(showHomeUI, showFrontLogo, showBackLogo);
    },
    setPhoneRotation: (rx: number, ry: number, rz: number) => {
      glassPhone.setRotation(rx, ry, rz);
    },
    setDarkHomeText: (dark: boolean) => {
      phoneOS.setDarkHomeText(dark);
    },
    setCallState: (state: number | CallUIState) => {
      phoneOS.setCallState(state);
    },
    setLaunchTransition: (tx: OSLaunchTransition | null) => {
      phoneOS.setLaunchTransition(tx);
    },
    setIncomingBanner: (banner: IncomingBannerState | null) => {
      phoneOS.setIncomingBanner(banner);
    },
    setGlassParams: (roughness: number, thickness: number, iridescence: number) => {
      glassPhone.setGlassParams(roughness, thickness, iridescence);
    },
    setActiveApp: (app: PhoneAppId) => {
      phoneOS.setApp(app);
    },
    setAppState: (app: PhoneAppId, galleryPreview?: number | null, appDetail?: string | null) => {
      if (app === 'gallery') {
        phoneOS.setGalleryPreview(galleryPreview ?? null);
      } else if (app === 'apps' && appDetail !== undefined) {
        phoneOS.setFictionalAppDetail(appDetail);
      } else {
        phoneOS.setApp(app);
      }
    },
    setCameraPose: (pos: [number, number, number], target: [number, number, number]) => {
      camera.position.set(...pos);
      controls.target.set(...target);
      camera.lookAt(controls.target);
    },
    setOrbitEnabled: (enabled: boolean) => {
      directorControlled = !enabled;
      controls.enabled = enabled;
      if (!enabled) lerpActive = false;
    },
    setOSLanguage: (lang: 'zh' | 'en') => {
      phoneOS.setLanguage(lang);
    },
    setAutoRotate: (enabled: boolean) => {
      controls.autoRotate = enabled;
    },
    flyToView: (view: CameraViewId) => {
      const v = CAMERA_VIEWS[view];
      lerpPos.set(...v.pos);
      lerpTarget.set(...v.target);
      lerpActive = true;
    },
    waitAssetsReady: async () => {
      await backdropsReady;
      await new Promise((r) => setTimeout(r, 400));
    },
    renderNow: () => {
      camera.lookAt(controls.target);
      renderer.render(scene, camera);
    },
    dispose: () => {
      cancelAnimationFrame(animId);
      clearInterval(clockTimer);
      window.removeEventListener('resize', onResize);
      controls.removeEventListener('start', onControlStart);
      renderer.domElement.removeEventListener('pointerdown', onPointerDown);
      renderer.domElement.removeEventListener('pointerup', onPointerUp);
      renderer.domElement.removeEventListener('pointermove', onPointerMove);
      controls.dispose();
      glassPhone.dispose();
      phoneOS.dispose();
      disposeBackdropCache();
      disposeArtStudios();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
