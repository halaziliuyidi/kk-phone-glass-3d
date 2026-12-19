import './capyStyle.css';
import { ReelAudioEngine } from './capyAudio';
import { REEL_DURATION, REEL_MARKS, REEL_TYPEWRITER_TEXT } from './capyTimeline';
import type { ArtStudioId } from './artStudio';
import type { CallUIState, IncomingBannerState, OSLaunchTransition } from '../scene/phoneOS';
import type { PhoneAppId } from '../types/config';

export interface ReelSceneAdapter {
  setArtStudio: (id: ArtStudioId) => void;
  setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => void;
  setDarkHomeText: (dark: boolean) => void;
  setOSLanguage: (lang: 'zh' | 'en') => void;
  setActiveApp: (app: PhoneAppId) => void;
  setGalleryPreview: (index: number | null) => void;
  setCallState: (state: number | CallUIState) => void;
  setLaunchTransition: (tx: OSLaunchTransition | null) => void;
  setIncomingBanner: (banner: IncomingBannerState | null) => void;
  setPhoneRotation: (rx: number, ry: number, rz: number) => void;
  setGlassParams: (roughness: number, thickness: number, iridescence: number) => void;
  setCameraPose: (pos: [number, number, number], target: [number, number, number]) => void;
  setOrbitEnabled: (enabled: boolean) => void;
  setAutoRotate: (enabled: boolean) => void;
  onFilmExit: () => void;
}

export interface ReelDirector {
  start: () => void;
  stop: () => void;
  seekForExport: (t: number) => void;
  exportAudioWavBase64: () => Promise<string>;
  dispose: () => void;
}

const PI = Math.PI;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - clamp01(t), 3);
}

function easeInOutCubic(t: number): number {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/**
 * KK Phone 18s 精悍两幕式旗舰宣传片导演
 * - Act I (0–12s)：纯净工业设计 → 纯白滚屏 KK PHONE + 巨幅英文 NEXT-GEN | PHONE（点亮透明主界面）
 * - Act II (12–16.29s)：三大 App 直接打开态顺序切换（相册网格 → 短信列表 → 顶部状态栏弹出来电通知并接听 → 全屏通话中）
 * - Finale (16.29–18s)：纯炭黑打字机收尾 "Meet KK Phone."
 */
export function createReelDirector(container: HTMLElement, adapter: ReelSceneAdapter): ReelDirector {
  const audio = new ReelAudioEngine();
  let playing = false;
  let startTime = 0;
  let rafId = 0;
  let lastApp: PhoneAppId | '' = '';
  let lastStudio: ArtStudioId | '' = '';
  let lastCallPaintKey = '';
  let lastBannerKey = '';

  const root = document.createElement('div');
  root.className = 'reel-overlay';
  root.innerHTML = `
    <div class="reel-solid-bg" id="reel-solid"></div>

    <div class="reel-marquee-layer" id="reel-marquee">
      <div class="reel-marquee-row" id="reel-mq-top">KK PHONE  KK PHONE  KK PHONE  KK PHONE  </div>
      <div class="reel-marquee-row" id="reel-mq-bot">KK PHONE  KK PHONE  KK PHONE  KK PHONE  </div>
    </div>

    <div class="reel-hero-split" id="reel-hero-split">
      <div class="reel-hero-word left" id="reel-hw-left">NEXT-GEN</div>
      <div class="reel-hero-word right" id="reel-hw-right">PHONE</div>
    </div>

    <div class="reel-chapter-pill light" id="reel-chapter">01 · INDUSTRIAL DESIGN</div>

    <div class="reel-copy-tag pos-left theme-light" id="reel-copy">
      <div class="eyebrow" id="reel-copy-eye"></div>
      <div class="title" id="reel-copy-title"></div>
      <div class="sub" id="reel-copy-sub"></div>
    </div>

    <div class="reel-badge" id="reel-badge">KK</div>

    <div class="reel-typewriter" id="reel-tw">
      <div class="reel-tw-row">
        <div class="reel-tw-mark">KK</div>
        <div class="reel-tw-text"><span id="reel-tw-chars"></span><span class="reel-tw-cursor" id="reel-tw-cur"></span></div>
      </div>
      <div class="reel-tw-sub" id="reel-tw-sub">Pure Glass · Next-Gen OS</div>
    </div>

    <div class="reel-hud">
      <button class="promo-pill-btn" id="reel-mute">Sound On</button>
      <button class="promo-pill-btn" id="reel-exit">Exit Showcase</button>
    </div>

    <div class="reel-end-actions" id="reel-end">
      <button class="promo-end-btn primary" id="reel-replay">Replay Showcase</button>
      <button class="promo-end-btn secondary" id="reel-explore">Explore 3D</button>
    </div>
  `;
  container.appendChild(root);

  const solidEl = root.querySelector('#reel-solid') as HTMLElement;
  const marqueeEl = root.querySelector('#reel-marquee') as HTMLElement;
  const mqTop = root.querySelector('#reel-mq-top') as HTMLElement;
  const mqBot = root.querySelector('#reel-mq-bot') as HTMLElement;
  const heroSplitEl = root.querySelector('#reel-hero-split') as HTMLElement;
  const hwLeft = root.querySelector('#reel-hw-left') as HTMLElement;
  const hwRight = root.querySelector('#reel-hw-right') as HTMLElement;
  const chapterEl = root.querySelector('#reel-chapter') as HTMLElement;
  const copyEl = root.querySelector('#reel-copy') as HTMLElement;
  const copyEye = root.querySelector('#reel-copy-eye') as HTMLElement;
  const copyTitle = root.querySelector('#reel-copy-title') as HTMLElement;
  const copySub = root.querySelector('#reel-copy-sub') as HTMLElement;
  const badgeEl = root.querySelector('#reel-badge') as HTMLElement;
  const twEl = root.querySelector('#reel-tw') as HTMLElement;
  const twChars = root.querySelector('#reel-tw-chars') as HTMLElement;
  const twCur = root.querySelector('#reel-tw-cur') as HTMLElement;
  const twSub = root.querySelector('#reel-tw-sub') as HTMLElement;
  const muteBtn = root.querySelector('#reel-mute') as HTMLButtonElement;
  const exitBtn = root.querySelector('#reel-exit') as HTMLButtonElement;
  const endEl = root.querySelector('#reel-end') as HTMLElement;
  const replayBtn = root.querySelector('#reel-replay') as HTMLButtonElement;
  const exploreBtn = root.querySelector('#reel-explore') as HTMLButtonElement;

  muteBtn.addEventListener('click', () => {
    const m = !audio.isMuted();
    audio.setMuted(m);
    muteBtn.textContent = m ? 'Muted' : 'Sound On';
  });
  exitBtn.addEventListener('click', () => stop());
  replayBtn.addEventListener('click', () => start());
  exploreBtn.addEventListener('click', () => stop());

  const ensureStudio = (s: ArtStudioId) => {
    if (lastStudio !== s) {
      lastStudio = s;
      adapter.setArtStudio(s);
    }
  };
  const ensureApp = (a: PhoneAppId) => {
    if (lastApp !== a) {
      lastApp = a;
      adapter.setActiveApp(a);
    }
  };
  const setBanner = (banner: IncomingBannerState | null) => {
    const key = banner
      ? `${banner.slideProgress.toFixed(2)}|${(banner.acceptTap ?? 0).toFixed(2)}`
      : 'null';
    if (key === lastBannerKey) return;
    lastBannerKey = key;
    adapter.setIncomingBanner(banner);
  };
  const paintCall = (state: CallUIState) => {
    const key = `${state.mode}|${state.elapsedSec.toFixed(2)}|${state.speakerOn ? 1 : 0}`;
    if (key === lastCallPaintKey) return;
    lastCallPaintKey = key;
    adapter.setCallState(state);
  };

  const setChapter = (text: string, dark: boolean, opacity = 1) => {
    chapterEl.textContent = text;
    chapterEl.className = `reel-chapter-pill ${dark ? 'dark' : 'light'}`;
    chapterEl.style.opacity = String(opacity);
  };

  const setCopy = (
    pos: 'left' | 'right' | 'top-left' | 'bottom-left',
    dark: boolean,
    eye: string,
    title: string,
    sub: string,
    opacity: number,
  ) => {
    copyEl.className = `reel-copy-tag pos-${pos} theme-${dark ? 'dark' : 'light'}`;
    copyEye.textContent = eye;
    copyTitle.textContent = title;
    copySub.textContent = sub;
    copySub.style.display = sub ? 'block' : 'none';
    copyEl.style.opacity = String(clamp01(opacity));
  };

  const applyAt = (t: number) => {
    solidEl.style.opacity = '0';
    marqueeEl.style.opacity = '0';
    heroSplitEl.style.opacity = '0';
    badgeEl.style.opacity = '0';
    twEl.style.opacity = '0';
    copyEl.style.opacity = '0';
    chapterEl.style.opacity = '0';

    // ==================== ACT I · 工业设计（0.00s – 12.00s） ====================
    if (t < REEL_MARKS.idOpenEnd) {
      const p = easeOutCubic(t / REEL_MARKS.idOpenEnd);
      ensureStudio('obsidian');
      setBanner(null);
      ensureApp('home');
      adapter.setPromoFaces(false, true, true);
      adapter.setDarkHomeText(false);
      adapter.setGlassParams(0.004, 0.96, 0.52);
      adapter.setCameraPose([0, 0.2, lerp(34.8, 32.8, p)], [0, 0, 0]);
      adapter.setPhoneRotation(lerp(0.24, 0.04, p), lerp(-0.62, -0.14, p), lerp(-0.18, -0.02, p));
      setChapter('01 · INDUSTRIAL DESIGN', false, Math.min(1, p * 2.2));
      setCopy('left', false, 'CONCEPT 2027', 'KK Phone', 'Sculpted from solid crystal.', p > 0.28 ? (p - 0.28) / 0.35 : 0);
      badgeEl.style.opacity = t < 0.72 ? String(clamp01(1 - t / 0.72)) : '0';
      return;
    }

    if (t < REEL_MARKS.idEdgeEnd) {
      const local = (t - REEL_MARKS.idOpenEnd) / (REEL_MARKS.idEdgeEnd - REEL_MARKS.idOpenEnd);
      const p = easeInOutCubic(local);
      ensureStudio('alabaster');
      adapter.setPromoFaces(false, true, true);
      adapter.setGlassParams(0.004, 1.08, 0.65);
      adapter.setCameraPose([0, 0.1, lerp(34.2, 32.0, p)], [2.8, 0, 0]);
      adapter.setPhoneRotation(lerp(0.06, -0.02, p), lerp(0.75, PI * 0.5 - 0.16, p), lerp(0.04, -0.02, p));
      setChapter('01 · INDUSTRIAL DESIGN', true, 1);
      setCopy('right', true, 'FORM FACTOR', 'Thin as\nlight.', 'Dual CNC diamond-cut bevels.', clamp01(local * 4));
      return;
    }

    if (t < REEL_MARKS.idPortEnd) {
      const local = (t - REEL_MARKS.idEdgeEnd) / (REEL_MARKS.idPortEnd - REEL_MARKS.idEdgeEnd);
      const p = easeInOutCubic(local);
      ensureStudio('cobalt');
      adapter.setPromoFaces(false, true, true);
      adapter.setGlassParams(0.004, 1.05, 0.68);
      adapter.setCameraPose([0, 0, lerp(19.0, 17.2, p)], [0, 0.35, 0]);
      adapter.setPhoneRotation(lerp(-1.49, -1.57, p), lerp(-0.18, 0.14, p), 0.015);
      setChapter('01 · INDUSTRIAL DESIGN', false, 1);
      setCopy('top-left', false, 'UNIBODY CRAFT', 'Seamless\nacoustics.', 'Milled USB-C & micro-ports.', clamp01(local * 4));
      return;
    }

    if (t < REEL_MARKS.idOpticsEnd) {
      const local = (t - REEL_MARKS.idPortEnd) / (REEL_MARKS.idOpticsEnd - REEL_MARKS.idPortEnd);
      const p = easeInOutCubic(local);
      ensureStudio('crimson');
      adapter.setPromoFaces(false, true, true);
      adapter.setGlassParams(0.004, 0.96, 0.72);
      adapter.setCameraPose([0, 0.4, lerp(15.6, 22.8, p)], [2.0, lerp(3.4, 1.2, p), 0]);
      adapter.setPhoneRotation(lerp(0.42, 0.1, p), lerp(-0.3, 0.2, p), lerp(-0.04, 0.03, p));
      setChapter('01 · INDUSTRIAL DESIGN', false, 1);
      setCopy('right', false, 'SAPPHIRE OPTICS', 'Laser-etched\nwithin.', 'Zero bezels. Zero seams.', clamp01(local * 4));
      return;
    }

    if (t < REEL_MARKS.idBackEnd) {
      const local = (t - REEL_MARKS.idOpticsEnd) / (REEL_MARKS.idBackEnd - REEL_MARKS.idOpticsEnd);
      const p = easeInOutCubic(local);
      ensureStudio('emerald');
      adapter.setPromoFaces(false, true, true);
      adapter.setGlassParams(0.004, 1.1, 0.62);
      adapter.setCameraPose([0, 0.2, 33.4], [-3.4, 0, 0]);
      adapter.setPhoneRotation(lerp(0.08, -0.06, p), lerp(PI * 0.22, PI * 1.06, p), lerp(0.06, -0.03, p));
      setChapter('01 · INDUSTRIAL DESIGN', false, 1);
      setCopy('bottom-left', false, 'DISPERSION', '1.52 IOR\ncrystal.', 'Pure optical refraction.', clamp01(local * 4));
      return;
    }

    if (t < REEL_MARKS.idSpinEnd) {
      const local = (t - REEL_MARKS.idBackEnd) / (REEL_MARKS.idSpinEnd - REEL_MARKS.idBackEnd);
      const p = easeInOutCubic(local);
      ensureStudio('obsidian');
      adapter.setPromoFaces(false, true, true);
      adapter.setGlassParams(0.004, 0.96, 0.56);
      adapter.setCameraPose([0, 0.3, lerp(34.2, 33.2, p)], [0, 0, 0]);
      adapter.setPhoneRotation(lerp(0.28, -0.22, p), lerp(-0.45, PI * 1.65, p), lerp(-0.22, 0.18, p));
      setChapter('01 · INDUSTRIAL DESIGN', false, 0.72);
      return;
    }

    if (t < REEL_MARKS.marqueeEnd) {
      const local = (t - REEL_MARKS.idSpinEnd) / (REEL_MARKS.marqueeEnd - REEL_MARKS.idSpinEnd);
      ensureStudio('cobalt');
      setBanner(null);
      ensureApp('home');
      const lightUI = local >= 0.45;
      adapter.setPromoFaces(lightUI, !lightUI, true);
      adapter.setDarkHomeText(false);
      adapter.setGlassParams(0.004, 0.86, 0.36);
      adapter.setCameraPose([0, 0, 33.5], [0, 0, 0]);
      adapter.setPhoneRotation(0.06 * (1 - local), lerp(-0.34, 0.24, local), lerp(-0.04, 0.04, local));

      marqueeEl.style.opacity = '0.96';
      const shift = local * 620;
      mqTop.style.transform = `translateX(${-shift}px)`;
      mqBot.style.transform = `translateX(${-620 + shift}px)`;

      const enter = easeOutCubic(Math.min(1, local * 4.2));
      heroSplitEl.style.opacity = String(enter);
      hwLeft.style.transform = `translateX(${lerp(-64, 0, enter)}px)`;
      hwRight.style.transform = `translateX(${lerp(64, 0, enter)}px)`;
      return;
    }

    // ==================== ACT II · 三大 App 直切 + 顶部来电横幅接听通话（12.00s – 16.29s） ====================
    if (t < REEL_MARKS.galleryEnd) {
      // ① 相册直接打开（仅 24 格照片墙，不点开大图预览）
      const local = (t - REEL_MARKS.marqueeEnd) / (REEL_MARKS.galleryEnd - REEL_MARKS.marqueeEnd);
      ensureStudio('obsidian');
      setBanner(null);
      ensureApp('gallery');
      adapter.setGalleryPreview(null);
      adapter.setPromoFaces(true, false, true);
      adapter.setDarkHomeText(false);
      adapter.setGlassParams(0.004, 0.78, 0.28);
      adapter.setCameraPose([0, 0, 30.6 - easeOutCubic(Math.min(1, local * 3)) * 1.0], [-3.6, 0, 0]);
      adapter.setPhoneRotation(0.02 * (1 - local), lerp(-0.22, -0.06, easeInOutCubic(local)), 0);
      setChapter('02 · KK GLASS OS', false, 1);
      setCopy('left', false, 'GALLERY', 'Real photos.\nPure glass.', 'Crisp 24-tile library.', clamp01(local * 6));
      return;
    }

    if (t < REEL_MARKS.messagesEnd) {
      // ② 短信直接打开（仅会话列表）
      const local = (t - REEL_MARKS.galleryEnd) / (REEL_MARKS.messagesEnd - REEL_MARKS.galleryEnd);
      ensureStudio('cobalt');
      setBanner(null);
      ensureApp('messages');
      adapter.setPromoFaces(true, false, true);
      adapter.setDarkHomeText(false);
      adapter.setGlassParams(0.004, 0.78, 0.28);
      adapter.setCameraPose([0, 0, 30.6 - easeOutCubic(Math.min(1, local * 3)) * 1.0], [3.6, 0, 0]);
      adapter.setPhoneRotation(0.02 * (1 - local), lerp(0.22, 0.06, easeInOutCubic(local)), 0);
      setChapter('02 · KK GLASS OS', false, 1);
      setCopy('right', false, 'MESSAGES', 'Instant.\nClean.', 'Live threads on glass.', clamp01(local * 6));
      return;
    }

    if (t < REEL_MARKS.bannerEnd) {
      // ③ 停留在短信列表，顶部状态栏滑出超写实来电通知横幅 → 轻触绿色接听按钮！
      const local = (t - REEL_MARKS.messagesEnd) / (REEL_MARKS.bannerEnd - REEL_MARKS.messagesEnd);
      const slideP = clamp01(local / 0.34);
      const tapP = t >= REEL_MARKS.bannerTapAt ? clamp01((t - REEL_MARKS.bannerTapAt) / 0.28) : 0;

      ensureStudio('cobalt');
      ensureApp('messages');
      setBanner({
        callerName: 'Alex Chen',
        subtitle: 'mobile · HD Voice',
        slideProgress: slideP,
        acceptTap: tapP,
      });
      adapter.setPromoFaces(true, false, true);
      adapter.setGlassParams(0.004, 0.76, 0.26);
      adapter.setCameraPose([0, 0, 29.6], [3.6, 0, 0]);
      // 轻柔震动提醒来电，点击接听后立刻稳住
      const buzz = tapP > 0 ? 0 : Math.sin(local * 38) * 0.006;
      adapter.setPhoneRotation(0.01, 0.06, buzz);
      setChapter('02 · KK GLASS OS', false, 1);
      setCopy(
        'right',
        false,
        'INCOMING CALL',
        'Tap to\nanswer.',
        tapP > 0 ? 'Connecting…' : 'Alex Chen · Live banner.',
        1,
      );
      return;
    }

    if (t < REEL_MARKS.phoneEnd) {
      // ④ 接听切入全屏动态通话中界面（00:00→00:01 + 跃动声波 + Speaker 高亮）
      const local = (t - REEL_MARKS.bannerEnd) / (REEL_MARKS.phoneEnd - REEL_MARKS.bannerEnd);
      setBanner(null);
      ensureStudio('alabaster');
      ensureApp('call');
      paintCall({
        mode: 'active',
        elapsedSec: Math.max(0, t - REEL_MARKS.bannerEnd),
        speakerOn: true,
        muteOn: false,
        tapTarget: null,
        tapProgress: 0,
        callerName: 'Alex Chen',
      });
      adapter.setPromoFaces(true, false, true);
      adapter.setGlassParams(0.004, 0.74, 0.25);
      adapter.setCameraPose([0, 0, 30.2 - easeOutCubic(Math.min(1, local * 3)) * 0.8], [-3.6, 0, 0]);
      adapter.setPhoneRotation(0.015, lerp(-0.18, -0.06, easeInOutCubic(local)), 0);
      setChapter('02 · KK GLASS OS', true, 1);
      setCopy('left', true, 'PHONE · HD VOICE', 'Real calls.\nZero clutter.', 'Spatial audio · Active.', clamp01(local * 6));
      return;
    }

    setBanner(null);

    // ==================== 干净利落黑底打字机收尾（16.29s – 18.00s） ====================
    twEl.style.opacity = '1';
    const sinceTw = t - REEL_MARKS.phoneEnd;
    const typedLen =
      sinceTw < 0.12
        ? 0
        : Math.min(REEL_TYPEWRITER_TEXT.length, Math.floor(((sinceTw - 0.12) / 0.8) * REEL_TYPEWRITER_TEXT.length));
    twChars.textContent = REEL_TYPEWRITER_TEXT.slice(0, typedLen);
    const nearEnd = t >= REEL_DURATION - 0.45;
    const blink = Math.floor(sinceTw * 3.5) % 2 === 0;
    twCur.style.opacity = typedLen < REEL_TYPEWRITER_TEXT.length || nearEnd || blink ? '1' : '0';
    twSub.style.opacity = typedLen >= REEL_TYPEWRITER_TEXT.length ? String(clamp01((sinceTw - 0.92) / 0.24)) : '0';
  };

  const frame = (nowMs: number) => {
    if (!playing) return;
    const elapsed = (nowMs - startTime) / 1000;
    const t = Math.min(elapsed, REEL_DURATION);
    audio.tick(t);
    applyAt(t);
    if (elapsed >= REEL_DURATION) {
      endEl.classList.add('show');
      audio.stop();
      playing = false;
      return;
    }
    rafId = requestAnimationFrame(frame);
  };

  const start = () => {
    cancelAnimationFrame(rafId);
    playing = true;
    lastApp = '';
    lastStudio = '';
    lastCallPaintKey = '';
    lastBannerKey = '';
    startTime = performance.now();
    document.body.classList.add('reel-active');
    root.classList.add('active');
    endEl.classList.remove('show');
    adapter.setLaunchTransition(null);
    adapter.setIncomingBanner(null);
    adapter.setOrbitEnabled(false);
    adapter.setAutoRotate(false);
    adapter.setOSLanguage('en');
    audio.start();
    rafId = requestAnimationFrame(frame);
  };

  const stop = () => {
    cancelAnimationFrame(rafId);
    playing = false;
    audio.stop();
    document.body.classList.remove('reel-active');
    root.classList.remove('active');
    endEl.classList.remove('show');
    adapter.setLaunchTransition(null);
    adapter.setIncomingBanner(null);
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
    document.body.classList.add('reel-active', 'reel-export');
    root.classList.add('active');
    endEl.classList.remove('show');
    adapter.setLaunchTransition(null);
    adapter.setOrbitEnabled(false);
    adapter.setAutoRotate(false);
    adapter.setOSLanguage('en');
    applyAt(Math.max(0, Math.min(REEL_DURATION, t)));
  };

  const exportAudioWavBase64 = async (): Promise<string> => {
    const ab = await audio.renderOfflineWav(REEL_DURATION);
    const bytes = new Uint8Array(ab);
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    }
    return btoa(bin);
  };

  return {
    start,
    stop,
    seekForExport,
    exportAudioWavBase64,
    dispose: () => {
      cancelAnimationFrame(rafId);
      audio.dispose();
      document.body.classList.remove('reel-active', 'reel-export');
      root.remove();
    },
  };
}
