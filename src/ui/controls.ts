import {
  BACKDROP_OPTIONS,
  type BackdropId,
  type CameraViewId,
  type GlassPhoneConfig,
  type PhoneAppId,
} from '../types/config';

export interface ControlsCallbacks {
  onBackdropChange: (id: BackdropId) => void;
  onGlassChange: (roughness: number, thickness: number, iridescence: number) => void;
  onAppChange: (app: PhoneAppId) => void;
  onAutoRotateChange: (enabled: boolean) => void;
  onPlayPromo: () => void;
  onPlayReel: () => void;
  onViewSelect: (view: CameraViewId) => void;
  onReset: () => void;
}

export interface ControlsHandle {
  syncApp: (app: PhoneAppId) => void;
  syncAll: (config: GlassPhoneConfig) => void;
}

const APP_SHORTCUTS: Array<{ id: PhoneAppId; label: string }> = [
  { id: 'home', label: '透明桌面' },
  { id: 'call', label: '通话界面' },
  { id: 'apps', label: 'Apps' },
  { id: 'gallery', label: '相册' },
  { id: 'camera', label: '相机' },
  { id: 'settings', label: '设置' },
];

/** 极简毛玻璃控制面板（已去除丝带光效） */
export function createControlsUI(
  container: HTMLElement,
  initial: GlassPhoneConfig,
  callbacks: ControlsCallbacks,
): ControlsHandle {
  const panel = document.createElement('aside');
  panel.className = 'glass-panel';

  panel.innerHTML = `
    <div class="panel-header">
      <div>
        <div class="panel-eyebrow">CONCEPT GLASS</div>
        <h1 class="panel-title">KK Phone 透明概念机</h1>
      </div>
      <button class="collapse-btn" id="btn-collapse" title="折叠/展开面板">−</button>
    </div>

    <button class="promo-launch-btn" id="btn-play-promo">▶ Watch KK Phone Film (27s)</button>
    <button class="reel-launch-btn" id="btn-play-reel">⚡ Showcase · Design &amp; 3 Apps (18s)</button>

    <div class="panel-body" id="panel-body">
      <section class="section">
        <div class="section-label">实景背景切换</div>
        <div class="grid-3" id="backdrop-grid"></div>
      </section>

      <section class="section">
        <div class="section-label">屏幕应用（也可直接点击手机图标）</div>
        <div class="grid-3" id="app-grid"></div>
      </section>

      <section class="section">
        <div class="slider-row">
          <div class="slider-head">
            <span>玻璃折射厚度</span>
            <span class="slider-val" id="val-thickness">${initial.thickness.toFixed(2)}</span>
          </div>
          <input type="range" id="range-thickness" min="0.1" max="1.4" step="0.02" value="${initial.thickness}" />
        </div>

        <div class="slider-row">
          <div class="slider-head">
            <span>边缘磨砂雾感</span>
            <span class="slider-val" id="val-roughness">${initial.roughness.toFixed(2)}</span>
          </div>
          <input type="range" id="range-roughness" min="0" max="0.24" step="0.005" value="${initial.roughness}" />
        </div>

        <div class="slider-row">
          <div class="slider-head">
            <span>虹彩干涉光泽</span>
            <span class="slider-val" id="val-iridescence">${Math.round(initial.iridescence * 100)}%</span>
          </div>
          <input type="range" id="range-iridescence" min="0" max="1" step="0.02" value="${initial.iridescence}" />
        </div>
      </section>

      <section class="section">
        <button class="chip-btn full ${initial.autoRotate ? 'active' : ''}" id="btn-rotate">缓慢自动旋转</button>
      </section>
    </div>
  `;

  const viewDock = document.createElement('nav');
  viewDock.className = 'view-dock';
  viewDock.innerHTML = `
    <button class="dock-btn" data-view="front">正面全透</button>
    <button class="dock-btn" data-view="hero">斜角折射</button>
    <button class="dock-btn" data-view="side">超薄侧边</button>
    <button class="dock-btn" data-view="back">背面</button>
    <span class="dock-divider"></span>
    <button class="dock-btn accent" id="btn-reset">重置</button>
  `;

  const hint = document.createElement('div');
  hint.className = 'interaction-hint';
  hint.textContent = '拖拽 360° 旋转 · 滚轮缩放 · 点击手机图标打开 Gallery 或 Apps 列表';

  container.append(panel, viewDock, hint);

  // 背景场景按钮
  const backdropGrid = panel.querySelector('#backdrop-grid') as HTMLElement;
  BACKDROP_OPTIONS.forEach((opt) => {
    const btn = document.createElement('button');
    btn.className = `chip-btn ${initial.backdrop === opt.id ? 'active' : ''}`;
    btn.dataset.backdrop = opt.id;
    btn.textContent = opt.label;
    btn.addEventListener('click', () => {
      backdropGrid.querySelectorAll('.chip-btn').forEach((el) => el.classList.remove('active'));
      btn.classList.add('active');
      callbacks.onBackdropChange(opt.id);
    });
    backdropGrid.appendChild(btn);
  });

  // 应用快捷按钮
  const appGrid = panel.querySelector('#app-grid') as HTMLElement;
  APP_SHORTCUTS.forEach((app) => {
    const btn = document.createElement('button');
    btn.className = `chip-btn ${initial.activeApp === app.id ? 'active' : ''}`;
    btn.dataset.app = app.id;
    btn.textContent = app.label;
    btn.addEventListener('click', () => {
      callbacks.onAppChange(app.id);
      syncApp(app.id);
    });
    appGrid.appendChild(btn);
  });

  const collapseBtn = panel.querySelector('#btn-collapse') as HTMLButtonElement;
  const panelBody = panel.querySelector('#panel-body') as HTMLElement;
  collapseBtn.addEventListener('click', () => {
    const collapsed = panelBody.classList.toggle('collapsed');
    collapseBtn.textContent = collapsed ? '+' : '−';
  });

  const rangeThick = panel.querySelector('#range-thickness') as HTMLInputElement;
  const valThick = panel.querySelector('#val-thickness') as HTMLElement;
  const rangeRough = panel.querySelector('#range-roughness') as HTMLInputElement;
  const valRough = panel.querySelector('#val-roughness') as HTMLElement;
  const rangeIri = panel.querySelector('#range-iridescence') as HTMLInputElement;
  const valIri = panel.querySelector('#val-iridescence') as HTMLElement;

  const emitGlass = () => {
    const r = parseFloat(rangeRough.value);
    const t = parseFloat(rangeThick.value);
    const i = parseFloat(rangeIri.value);
    valRough.textContent = r.toFixed(2);
    valThick.textContent = t.toFixed(2);
    valIri.textContent = `${Math.round(i * 100)}%`;
    callbacks.onGlassChange(r, t, i);
  };
  rangeThick.addEventListener('input', emitGlass);
  rangeRough.addEventListener('input', emitGlass);
  rangeIri.addEventListener('input', emitGlass);

  const btnPlayPromo = panel.querySelector('#btn-play-promo') as HTMLButtonElement;
  btnPlayPromo.addEventListener('click', () => {
    callbacks.onPlayPromo();
  });

  const btnPlayReel = panel.querySelector('#btn-play-reel') as HTMLButtonElement;
  btnPlayReel.addEventListener('click', () => {
    callbacks.onPlayReel();
  });

  const btnRotate = panel.querySelector('#btn-rotate') as HTMLButtonElement;
  let autoRotate = initial.autoRotate;
  btnRotate.addEventListener('click', () => {
    autoRotate = !autoRotate;
    btnRotate.classList.toggle('active', autoRotate);
    callbacks.onAutoRotateChange(autoRotate);
  });

  viewDock.querySelectorAll('[data-view]').forEach((el) => {
    el.addEventListener('click', () => {
      callbacks.onViewSelect((el as HTMLElement).dataset.view as CameraViewId);
    });
  });
  (viewDock.querySelector('#btn-reset') as HTMLButtonElement).addEventListener('click', () => {
    callbacks.onReset();
  });

  const syncApp = (app: PhoneAppId) => {
    appGrid.querySelectorAll('.chip-btn').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.app === app);
    });
  };

  const syncAll = (cfg: GlassPhoneConfig) => {
    rangeThick.value = String(cfg.thickness);
    valThick.textContent = cfg.thickness.toFixed(2);
    rangeRough.value = String(cfg.roughness);
    valRough.textContent = cfg.roughness.toFixed(2);
    rangeIri.value = String(cfg.iridescence);
    valIri.textContent = `${Math.round(cfg.iridescence * 100)}%`;
    autoRotate = cfg.autoRotate;
    btnRotate.classList.toggle('active', autoRotate);
    backdropGrid.querySelectorAll('.chip-btn').forEach((el) => {
      el.classList.toggle('active', (el as HTMLElement).dataset.backdrop === cfg.backdrop);
    });
    syncApp(cfg.activeApp);
  };

  return { syncApp, syncAll };
}
