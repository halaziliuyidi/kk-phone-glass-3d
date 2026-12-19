import './style.css';
import { createReelDirector } from './promo/capyDirector';
import { REEL_DURATION } from './promo/capyTimeline';
import { createKeynoteDirector } from './promo/keynoteDirector';
import { PROMO_DURATION } from './promo/timeline';
import { createGlassPhoneScene } from './scene/createScene';
import {
  DEFAULT_CONFIG,
  type BackdropId,
  type CameraViewId,
  type GlassPhoneConfig,
  type PhoneAppId,
} from './types/config';
import { createControlsUI } from './ui/controls';

function bootstrap(): void {
  const appRoot = document.getElementById('app');
  const canvasHost = document.getElementById('canvas-host');
  if (!appRoot || !canvasHost) {
    throw new Error('缺少必要的页面挂载节点');
  }

  let currentConfig: GlassPhoneConfig = { ...DEFAULT_CONFIG };
  let uiHandle: ReturnType<typeof createControlsUI>;

  const sceneCtrl = createGlassPhoneScene(canvasHost, currentConfig, (app: PhoneAppId) => {
    currentConfig = { ...currentConfig, activeApp: app };
    uiHandle.syncApp(app);
  });

  const restoreUserState = () => {
    sceneCtrl.setBackdrop(currentConfig.backdrop);
    sceneCtrl.setGlassParams(
      currentConfig.roughness,
      currentConfig.thickness,
      currentConfig.iridescence,
    );
    sceneCtrl.setActiveApp(currentConfig.activeApp);
    sceneCtrl.setAutoRotate(currentConfig.autoRotate);
    sceneCtrl.flyToView('front');
    uiHandle.syncAll(currentConfig);
  };

  const director = createKeynoteDirector(appRoot, {
    setArtStudio: (id) => sceneCtrl.setArtStudio(id),
    setPromoFaces: (ui, fLogo, bLogo) => sceneCtrl.setPromoFaces(ui, fLogo, bLogo),
    setDarkHomeText: (dark) => sceneCtrl.setDarkHomeText(dark),
    setOSLanguage: (lang) => sceneCtrl.setOSLanguage(lang),
    setForceHomeApp: () => sceneCtrl.setActiveApp('home'),
    setPhoneRotation: (rx, ry, rz) => sceneCtrl.setPhoneRotation(rx, ry, rz),
    setGlassParams: (r: number, t: number, i: number) => sceneCtrl.setGlassParams(r, t, i),
    setCameraPose: (pos, target) => sceneCtrl.setCameraPose(pos, target),
    setOrbitEnabled: (enabled) => sceneCtrl.setOrbitEnabled(enabled),
    setAutoRotate: (enabled) => sceneCtrl.setAutoRotate(enabled),
    onFilmExit: restoreUserState,
  });

  const reelDirector = createReelDirector(appRoot, {
    setArtStudio: (id) => sceneCtrl.setArtStudio(id),
    setPromoFaces: (ui, fLogo, bLogo) => sceneCtrl.setPromoFaces(ui, fLogo, bLogo),
    setDarkHomeText: (dark) => sceneCtrl.setDarkHomeText(dark),
    setOSLanguage: (lang) => sceneCtrl.setOSLanguage(lang),
    setActiveApp: (app) => sceneCtrl.setActiveApp(app),
    setGalleryPreview: (idx) => sceneCtrl.setAppState('gallery', idx),
    setCallState: (sec) => sceneCtrl.setCallState(sec),
    setLaunchTransition: (tx) => sceneCtrl.setLaunchTransition(tx),
    setIncomingBanner: (b) => sceneCtrl.setIncomingBanner(b),
    setPhoneRotation: (rx, ry, rz) => sceneCtrl.setPhoneRotation(rx, ry, rz),
    setGlassParams: (r, t, i) => sceneCtrl.setGlassParams(r, t, i),
    setCameraPose: (pos, target) => sceneCtrl.setCameraPose(pos, target),
    setOrbitEnabled: (enabled) => sceneCtrl.setOrbitEnabled(enabled),
    setAutoRotate: (enabled) => sceneCtrl.setAutoRotate(enabled),
    onFilmExit: restoreUserState,
  });

  uiHandle = createControlsUI(appRoot, currentConfig, {
    onBackdropChange: (id: BackdropId) => {
      currentConfig = { ...currentConfig, backdrop: id };
      sceneCtrl.setBackdrop(id);
    },
    onGlassChange: (roughness: number, thickness: number, iridescence: number) => {
      currentConfig = { ...currentConfig, roughness, thickness, iridescence };
      sceneCtrl.setGlassParams(roughness, thickness, iridescence);
    },
    onAppChange: (app: PhoneAppId) => {
      currentConfig = { ...currentConfig, activeApp: app };
      sceneCtrl.setActiveApp(app);
    },
    onAutoRotateChange: (enabled: boolean) => {
      currentConfig = { ...currentConfig, autoRotate: enabled };
      sceneCtrl.setAutoRotate(enabled);
    },
    onPlayPromo: () => director.start(),
    onPlayReel: () => reelDirector.start(),
    onViewSelect: (view: CameraViewId) => sceneCtrl.flyToView(view),
    onReset: () => {
      currentConfig = { ...DEFAULT_CONFIG };
      restoreUserState();
    },
  });

  const win = window as unknown as Record<string, unknown>;
  win.__PROMO_EXPORT__ = {
    duration: PROMO_DURATION,
    prepare: () => sceneCtrl.waitAssetsReady(),
    seek: (t: number) => {
      director.seekForExport(t);
      sceneCtrl.renderNow();
    },
    renderAudioWavBase64: () => director.exportAudioWavBase64(),
  };

  win.__REEL_EXPORT__ = {
    duration: REEL_DURATION,
    prepare: () => sceneCtrl.waitAssetsReady(),
    seek: (t: number) => {
      reelDirector.seekForExport(t);
      sceneCtrl.renderNow();
    },
    renderAudioWavBase64: () => reelDirector.exportAudioWavBase64(),
  };

  window.addEventListener('beforeunload', () => {
    reelDirector.dispose();
    director.dispose();
    sceneCtrl.dispose();
  });
}

bootstrap();
