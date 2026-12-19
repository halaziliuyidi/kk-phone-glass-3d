import './promo.css';
import { PROMO_DURATION, type PromoCaption } from './timeline';

export interface PromoOverlayCallbacks {
  onToggleMute: () => boolean;
  onExit: () => void;
  onReplay: () => void;
}

export interface PromoOverlayHandle {
  show: () => void;
  hide: () => void;
  setProgress: (t: number) => void;
  setCaption: (caption: PromoCaption | null) => void;
  /** 编程式逐帧设置字幕爆发缩放（供离线视频导出） */
  setCaptionInstant: (caption: PromoCaption | null, elapsedSinceStart: number) => void;
  setFlash: (color: 'white' | 'dark', opacity: number) => void;
  setEnded: (ended: boolean) => void;
  setMutedLabel: (muted: boolean) => void;
  dispose: () => void;
}

/** 创建电影级纯英文快闪宣传片叠加 UI 层 */
export function createPromoOverlay(
  container: HTMLElement,
  callbacks: PromoOverlayCallbacks,
): PromoOverlayHandle {
  const root = document.createElement('div');
  root.className = 'promo-overlay';

  root.innerHTML = `
    <div class="promo-progress-track">
      <div class="promo-progress-fill" id="promo-progress-fill"></div>
    </div>
    <div class="promo-vignette"></div>
    <div class="promo-flash" id="promo-flash"></div>
    <div class="promo-bar top"></div>
    <div class="promo-bar bottom"></div>

    <div class="promo-stage">
      <div class="promo-caption" id="promo-caption">
        <div class="eyebrow" id="promo-eyebrow"></div>
        <div class="headline" id="promo-headline"></div>
        <div class="subline" id="promo-subline"></div>
      </div>
    </div>

    <div class="promo-hud">
      <span class="promo-time" id="promo-time">00:00 / 00:${Math.round(PROMO_DURATION)}</span>
      <button class="promo-pill-btn" id="promo-mute">Sound On</button>
      <button class="promo-pill-btn" id="promo-exit">Exit Film</button>
    </div>

    <div class="promo-end-actions" id="promo-end-actions">
      <button class="promo-end-btn primary" id="promo-replay">Replay Film</button>
      <button class="promo-end-btn secondary" id="promo-explore">Explore 3D</button>
    </div>
  `;

  container.appendChild(root);

  const progressFill = root.querySelector('#promo-progress-fill') as HTMLElement;
  const flashEl = root.querySelector('#promo-flash') as HTMLElement;
  const captionEl = root.querySelector('#promo-caption') as HTMLElement;
  const eyebrowEl = root.querySelector('#promo-eyebrow') as HTMLElement;
  const headlineEl = root.querySelector('#promo-headline') as HTMLElement;
  const sublineEl = root.querySelector('#promo-subline') as HTMLElement;
  const timeEl = root.querySelector('#promo-time') as HTMLElement;
  const muteBtn = root.querySelector('#promo-mute') as HTMLButtonElement;
  const exitBtn = root.querySelector('#promo-exit') as HTMLButtonElement;
  const endActions = root.querySelector('#promo-end-actions') as HTMLElement;
  const replayBtn = root.querySelector('#promo-replay') as HTMLButtonElement;
  const exploreBtn = root.querySelector('#promo-explore') as HTMLButtonElement;

  let activeCaptionId = '';

  muteBtn.addEventListener('click', () => {
    const isMuted = callbacks.onToggleMute();
    muteBtn.textContent = isMuted ? 'Muted' : 'Sound On';
  });
  exitBtn.addEventListener('click', () => callbacks.onExit());
  replayBtn.addEventListener('click', () => callbacks.onReplay());
  exploreBtn.addEventListener('click', () => callbacks.onExit());

  const fmt = (sec: number) => `00:${String(Math.floor(Math.max(0, sec))).padStart(2, '0')}`;

  return {
    show: () => {
      document.body.classList.add('promo-active');
      root.classList.add('active');
      endActions.classList.remove('show');
    },
    hide: () => {
      document.body.classList.remove('promo-active');
      root.classList.remove('active');
      endActions.classList.remove('show');
      flashEl.style.opacity = '0';
      activeCaptionId = '';
      captionEl.classList.remove('show');
    },
    setProgress: (t: number) => {
      const pct = Math.max(0, Math.min(100, (t / PROMO_DURATION) * 100));
      progressFill.style.width = `${pct.toFixed(2)}%`;
      timeEl.textContent = `${fmt(t)} / ${fmt(PROMO_DURATION)}`;
    },
    setCaption: (caption: PromoCaption | null) => {
      if (!caption) {
        if (activeCaptionId !== '') {
          activeCaptionId = '';
          captionEl.classList.remove('show');
        }
        return;
      }
      if (activeCaptionId === caption.id) return;
      activeCaptionId = caption.id;

      captionEl.className = `promo-caption variant-${caption.variant}${caption.darkText ? ' dark-text' : ''}`;
      eyebrowEl.textContent = caption.eyebrow ?? '';
      eyebrowEl.style.display = caption.eyebrow ? 'block' : 'none';
      headlineEl.textContent = caption.headline;
      sublineEl.textContent = caption.subline ?? '';
      sublineEl.style.display = caption.subline ? 'block' : 'none';

      // 强制触发重排以重新播放入场缩放动画
      void captionEl.offsetWidth;
      captionEl.classList.add('show');
    },
    setCaptionInstant: (caption: PromoCaption | null, elapsedSinceStart: number) => {
      if (!caption) {
        activeCaptionId = '';
        captionEl.style.opacity = '0';
        captionEl.classList.remove('show');
        return;
      }
      if (activeCaptionId !== caption.id) {
        activeCaptionId = caption.id;
        captionEl.className = `promo-caption variant-${caption.variant}${caption.darkText ? ' dark-text' : ''} show`;
        eyebrowEl.textContent = caption.eyebrow ?? '';
        eyebrowEl.style.display = caption.eyebrow ? 'block' : 'none';
        headlineEl.textContent = caption.headline;
        sublineEl.textContent = caption.subline ?? '';
        sublineEl.style.display = caption.subline ? 'block' : 'none';
      }
      const p = Math.max(0, Math.min(1, elapsedSinceStart / 0.18));
      const ease = 1 - Math.pow(1 - p, 3);
      captionEl.style.opacity = String(Math.min(1, elapsedSinceStart / 0.06));
      if (caption.variant === 'left' || caption.variant === 'right') {
        const dx = (caption.variant === 'left' ? -18 : 18) * (1 - ease);
        captionEl.style.transform = `translateY(-50%) translateX(${dx.toFixed(2)}px)`;
      } else if (caption.variant === 'finale') {
        const scale = 1.06 - 0.06 * ease;
        captionEl.style.transform = `translateY(-50%) scale(${scale.toFixed(4)})`;
      } else {
        const dy = (caption.variant === 'top-left' ? -10 : 10) * (1 - ease);
        captionEl.style.transform = `translateY(${dy.toFixed(2)}px)`;
      }
    },
    setFlash: (color: 'white' | 'dark', opacity: number) => {
      flashEl.style.background = color === 'white' ? '#ffffff' : '#000000';
      flashEl.style.opacity = String(Math.max(0, Math.min(1, opacity)).toFixed(3));
    },
    setEnded: (ended: boolean) => {
      endActions.classList.toggle('show', ended);
    },
    setMutedLabel: (muted: boolean) => {
      muteBtn.textContent = muted ? 'Muted' : 'Sound On';
    },
    dispose: () => {
      document.body.classList.remove('promo-active');
      root.remove();
    },
  };
}
