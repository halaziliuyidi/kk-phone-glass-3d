import { KeynoteAudioEngine } from './audioEngine';
import { createPromoOverlay } from './promoOverlay';
import { BEAT_SEC, PROMO_CAPTIONS, PROMO_DURATION, PROMO_SHOTS } from './timeline';
import type { ArtStudioId } from './artStudio';

/** 导演控制的 3D 场景适配器契约（依赖倒置） */
export interface PromoSceneAdapter {
  setArtStudio: (id: ArtStudioId) => void;
  setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => void;
  setDarkHomeText: (dark: boolean) => void;
  setOSLanguage: (lang: 'zh' | 'en') => void;
  setForceHomeApp: () => void;
  setPhoneRotation: (rx: number, ry: number, rz: number) => void;
  setGlassParams: (roughness: number, thickness: number, iridescence: number) => void;
  setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
  setOrbitEnabled: (enabled: boolean) => void;
  setAutoRotate: (enabled: boolean) => void;
  onFilmExit: () => void;
}

export interface KeynoteDirector {
  start: () => void;
  stop: () => void;
  isPlaying: () => boolean;
  /** 离线视频导出：进入纯净电影模式并定格在指定时间戳 t (秒) */
  seekForExport: (t: number) => void;
  /** 离线视频导出：生成完整 27.43 秒 48kHz 立体声 WAV 音轨 Base64 */
  exportAudioWavBase64: () => Promise<string>;
  dispose: () => void;
}

/** 快出缓动：切镜瞬间爆发到位，彻底消除拖沓感 */
function easeOutQuart(t: number): number {
  return 1 - Math.pow(1 - t, 4);
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpVec3(
  a: [number, number, number],
  b: [number, number, number],
  t: number,
): [number, number, number] {
  return [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
}

/**
 * 27.43 秒纯英文 Apple Keynote 风格快闪总导演
 * 协调运镜插值、场景瞬切、玻璃光学变化、屏幕应用切换与 Web Audio 节拍合成
 */
export function createKeynoteDirector(
  container: HTMLElement,
  adapter: PromoSceneAdapter,
): KeynoteDirector {
  const audio = new KeynoteAudioEngine();
  let playing = false;
  let startTime = 0;
  let rafId = 0;
  let lastShotId = '';
  let finaleChordPlayed = false;

  const overlay = createPromoOverlay(container, {
    onToggleMute: () => {
      const next = !audio.isMuted();
      audio.setMuted(next);
      return next;
    },
    onExit: () => stop(),
    onReplay: () => start(),
  });

  const applyTimelineAt = (t: number, instantCaption: boolean) => {
    overlay.setProgress(t);

    const shot =
      PROMO_SHOTS.find((s) => t >= s.start && t < s.end) ?? PROMO_SHOTS[PROMO_SHOTS.length - 1];
    const shotLocal = Math.max(
      0,
      Math.min(1, (t - shot.start) / Math.max(shot.end - shot.start, 0.01)),
    );
    const eased = easeOutQuart(shotLocal);

    if (shot.id !== lastShotId) {
      lastShotId = shot.id;
      const showUI = shot.showUI !== false;
      adapter.setArtStudio(shot.studio);
      adapter.setDarkHomeText(shot.studio === 'alabaster');
      // 前 8 拍纯玻璃工业设计开场显示正面内雕 KK；第 8 拍后正面亮起手机主界面，背面全程保留内雕 KK！
      adapter.setPromoFaces(showUI, !showUI, true);
      if (!instantCaption && shot.impact) audio.triggerImpact(0.75);
      if (!instantCaption && shot.tick) audio.triggerTick();
    }

    // 丝滑驱动相机构图与机身多轴 3D 旋转动画！
    adapter.setCameraPose(
      lerpVec3(shot.camFrom, shot.camTo, eased),
      lerpVec3(shot.targetFrom, shot.targetTo, eased),
    );
    const rot = lerpVec3(shot.rotFrom, shot.rotTo, eased);
    adapter.setPhoneRotation(rot[0], rot[1], rot[2]);
    adapter.setGlassParams(
      lerp(shot.roughnessFrom, shot.roughnessTo, eased),
      lerp(shot.thicknessFrom, shot.thicknessTo, eased),
      lerp(shot.iridescenceFrom, shot.iridescenceTo, eased),
    );

    const finaleStart = 56 * BEAT_SEC;
    const timeSinceShot = t - shot.start;
    // 彻底消除刺眼全屏白闪炫光，改为极克制柔和的电影暗场/微光衔接
    if (t < 0.45) {
      overlay.setFlash('dark', 1 - t / 0.45);
    } else if (shot.id === 'finale' && timeSinceShot < 0.22) {
      overlay.setFlash('dark', (1 - timeSinceShot / 0.22) * 0.75);
    } else if (shot.flash === 'white' && timeSinceShot < 0.07) {
      overlay.setFlash('dark', (1 - timeSinceShot / 0.07) * 0.18);
    } else if (t > finaleStart) {
      const d = Math.min(1, (t - finaleStart) / 1.4);
      overlay.setFlash('dark', 0.22 * d);
    } else {
      overlay.setFlash('dark', 0);
    }

    const caption =
      PROMO_CAPTIONS.find((c) => t >= c.start && (t < c.end || c.end >= PROMO_DURATION)) ?? null;
    if (instantCaption) {
      overlay.setCaptionInstant(caption, caption ? t - caption.start : 0);
    } else {
      overlay.setCaption(caption);
    }
  };

  const frame = (nowMs: number) => {
    if (!playing) return;
    const elapsed = (nowMs - startTime) / 1000;
    const t = Math.min(elapsed, PROMO_DURATION);

    audio.tick(t);
    applyTimelineAt(t, false);

    if (t >= 56 * BEAT_SEC && !finaleChordPlayed) {
      finaleChordPlayed = true;
      audio.triggerFinaleChord();
    }

    if (elapsed >= PROMO_DURATION) {
      overlay.setEnded(true);
      audio.stop();
      playing = false;
      return;
    }

    rafId = requestAnimationFrame(frame);
  };

  const start = () => {
    cancelAnimationFrame(rafId);
    playing = true;
    lastShotId = '';
    finaleChordPlayed = false;
    startTime = performance.now();

    adapter.setOrbitEnabled(false);
    adapter.setOSLanguage('en');
    adapter.setForceHomeApp();
    adapter.setAutoRotate(false);
    overlay.show();
    overlay.setMutedLabel(audio.isMuted());
    overlay.setEnded(false);
    audio.start();

    rafId = requestAnimationFrame(frame);
  };

  const stop = () => {
    cancelAnimationFrame(rafId);
    playing = false;
    lastShotId = '';
    audio.stop();
    overlay.hide();
    adapter.setOrbitEnabled(true);
    adapter.setPromoFaces(true, false, false);
    adapter.setDarkHomeText(false);
    adapter.setOSLanguage('zh');
    adapter.setPhoneRotation(0, 0, 0);
    adapter.onFilmExit();
  };

  const seekForExport = (t: number) => {
    cancelAnimationFrame(rafId);
    playing = false;
    document.body.classList.add('export-mode');
    adapter.setOrbitEnabled(false);
    adapter.setOSLanguage('en');
    adapter.setForceHomeApp();
    adapter.setAutoRotate(false);
    overlay.show();
    overlay.setEnded(false);
    applyTimelineAt(Math.max(0, Math.min(PROMO_DURATION, t)), true);
  };

  const exportAudioWavBase64 = async (): Promise<string> => {
    const ab = await audio.renderOfflineWav(PROMO_DURATION, PROMO_SHOTS);
    const bytes = new Uint8Array(ab);
    const chunk = 0x8000;
    let bin = '';
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode(...bytes.subarray(i, i + chunk));
    }
    return btoa(bin);
  };

  return {
    start,
    stop,
    isPlaying: () => playing,
    seekForExport,
    exportAudioWavBase64,
    dispose: () => {
      cancelAnimationFrame(rafId);
      audio.dispose();
      overlay.dispose();
    },
  };
}
