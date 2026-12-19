import type { PhoneAppId } from '../types/config';

/** 圆角矩形辅助绘制 */
export function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 桌面 8 个主图标定义 */
export interface DesktopIconDef {
  id: Exclude<PhoneAppId, 'home'>;
  label: string;
}

export const DESKTOP_ICONS: DesktopIconDef[] = [
  { id: 'camera', label: 'Camera' },
  { id: 'gallery', label: 'Gallery' },
  { id: 'settings', label: 'Settings' },
  { id: 'maps', label: 'Maps' },
  { id: 'messages', label: 'Messages' },
  { id: 'phone', label: 'Phone' },
  { id: 'internet', label: 'Internet' },
  { id: 'apps', label: 'Apps' },
];

/** 虚构 App 列表定义（用于 Apps 页面） */
export interface FictionalAppDef {
  id: string;
  name: string;
  subtitle: string;
  version: string;
  colorA: string;
  colorB: string;
  glyph: string;
  description: string;
}

export const FICTIONAL_APPS: FictionalAppDef[] = [
  {
    id: 'aeronotes',
    name: 'AeroNotes',
    subtitle: '空间悬浮笔记',
    version: 'v3.2',
    colorA: '#ffb703',
    colorB: '#fb5607',
    glyph: 'N',
    description: '将灵感卡片直接钉在透明空间中，支持多端云同步。',
  },
  {
    id: 'prismcut',
    name: 'PrismCut',
    subtitle: '全息光影剪辑',
    version: 'v2.8',
    colorA: '#ff006e',
    colorB: '#8338ec',
    glyph: 'P',
    description: '实时滤镜与景深分离剪辑，导出 4K 玻璃质感短片。',
  },
  {
    id: 'lumencast',
    name: 'LumenCast',
    subtitle: '沉浸空间播客',
    version: 'v1.9',
    colorA: '#7209b7',
    colorB: '#4361ee',
    glyph: 'L',
    description: '精选科技与设计对谈频道，附带实时声纹可视化。',
  },
  {
    id: 'pulsefit',
    name: 'PulseFit',
    subtitle: '生物节律追踪',
    version: 'v4.0',
    colorA: '#06d6a0',
    colorB: '#118ab2',
    glyph: 'H',
    description: '记录日常心率区间、呼吸练习与睡眠质量趋势。',
  },
  {
    id: 'skylens',
    name: 'SkyLens',
    subtitle: '星空 AR 识别',
    version: 'v2.4',
    colorA: '#0077b6',
    colorB: '#00e5ff',
    glyph: 'S',
    description: '透过玻璃机身对准夜空，实时叠加星座与卫星轨迹。',
  },
  {
    id: 'orbitmail',
    name: 'OrbitMail',
    subtitle: '极简流光邮箱',
    version: 'v3.5',
    colorA: '#3a86ff',
    colorB: '#00b4d8',
    glyph: 'M',
    description: '智能分类重要邮件，手势滑动一秒完成归档与回复。',
  },
  {
    id: 'vibefm',
    name: 'VibeFM',
    subtitle: '白噪音电台',
    version: 'v1.6',
    colorA: '#ff4d6d',
    colorB: '#ff9e00',
    glyph: 'V',
    description: '雨声、林风、咖啡厅与Lo-Fi律动混合调音台。',
  },
  {
    id: 'cloudink',
    name: 'CloudInk',
    subtitle: '矢量手绘白板',
    version: 'v2.1',
    colorA: '#4895ef',
    colorB: '#4cc9f0',
    glyph: 'C',
    description: '无边界透明画布，随时勾勒草图与架构流程图。',
  },
  {
    id: 'chronozen',
    name: 'ChronoZen',
    subtitle: '专注番茄计时',
    version: 'v2.0',
    colorA: '#2ec4b6',
    colorB: '#80ed99',
    glyph: 'Z',
    description: '极简呼吸光环倒计时，帮助你进入深度心流状态。',
  },
  {
    id: 'holoshop',
    name: 'HoloShop',
    subtitle: '概念设计商店',
    version: 'v1.4',
    colorA: '#b5179e',
    colorB: '#f72585',
    glyph: 'G',
    description: '探索全球独立创作者发布的 3D 主题与透明小组件。',
  },
];

/** 绘制高饱和立体光泽圆角桌面图标 */
export function drawAppIcon(
  ctx: CanvasRenderingContext2D,
  id: Exclude<PhoneAppId, 'home'>,
  x: number,
  y: number,
  size: number,
): void {
  const r = size * 0.25;
  const cx = x + size / 2;
  const cy = y + size / 2;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.34)';
  ctx.shadowBlur = 22;
  ctx.shadowOffsetY = 8;

  // 高饱和渐变底色
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  if (id === 'camera') {
    g.addColorStop(0, '#3a4254');
    g.addColorStop(1, '#141923');
  } else if (id === 'gallery') {
    g.addColorStop(0, '#ffffff');
    g.addColorStop(1, '#e8f4ff');
  } else if (id === 'settings') {
    g.addColorStop(0, '#607494');
    g.addColorStop(1, '#2a3446');
  } else if (id === 'maps') {
    g.addColorStop(0, '#e3ffef');
    g.addColorStop(1, '#cde7ff');
  } else if (id === 'messages') {
    g.addColorStop(0, '#39ff78');
    g.addColorStop(1, '#00b843');
  } else if (id === 'phone') {
    g.addColorStop(0, '#18f278');
    g.addColorStop(1, '#00a84a');
  } else if (id === 'internet') {
    g.addColorStop(0, '#1ad6ff');
    g.addColorStop(1, '#1748ff');
  } else {
    // Apps 高饱和蓝紫粉梦幻渐变
    g.addColorStop(0, '#ff45a2');
    g.addColorStop(0.5, '#7c3aed');
    g.addColorStop(1, '#2563eb');
  }

  ctx.fillStyle = g;
  roundRect(ctx, x, y, size, size, r);
  ctx.fill();
  ctx.restore();

  // 顶部微妙玻璃反光弧层 + 亮边框
  ctx.save();
  roundRect(ctx, x, y, size, size, r);
  ctx.clip();
  const sheen = ctx.createLinearGradient(0, y, 0, y + size * 0.55);
  sheen.addColorStop(0, 'rgba(255, 255, 255, 0.36)');
  sheen.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, size, size * 0.55);
  ctx.restore();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 2.5;
  roundRect(ctx, x + 1, y + 1, size - 2, size - 2, r);
  ctx.stroke();

  // 图标矢量图形
  ctx.save();
  if (id === 'camera') {
    ctx.fillStyle = '#0f131b';
    roundRect(ctx, cx - size * 0.28, cy - size * 0.19, size * 0.56, size * 0.39, 10);
    ctx.fill();
    ctx.fillStyle = '#4e5d78';
    roundRect(ctx, cx - size * 0.11, cy - size * 0.27, size * 0.22, size * 0.1, 4);
    ctx.fill();
    const lensG = ctx.createRadialGradient(cx - 5, cy - 5, 2, cx, cy, size * 0.16);
    lensG.addColorStop(0, '#5ce1ff');
    lensG.addColorStop(0.5, '#1d4ed8');
    lensG.addColorStop(1, '#090f24');
    ctx.fillStyle = lensG;
    ctx.beginPath();
    ctx.arc(cx, cy + 1, size * 0.135, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#e5edf7';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = '#ff3b5c';
    ctx.beginPath();
    ctx.arc(cx + size * 0.19, cy - size * 0.1, 5.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'gallery') {
    const petals = ['#ff2e63', '#ff7b00', '#ffd000', '#00e676', '#00c8ff', '#4d5bff', '#b517ff', '#ff4da6'];
    for (let i = 0; i < petals.length; i++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate((i * Math.PI * 2) / petals.length);
      ctx.globalAlpha = 0.92;
      ctx.fillStyle = petals[i];
      ctx.beginPath();
      ctx.ellipse(0, -size * 0.175, size * 0.095, size * 0.185, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  } else if (id === 'settings') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.24, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#38bdf8';
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.11, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * size * 0.12, cy + Math.sin(a) * size * 0.12);
      ctx.lineTo(cx + Math.cos(a) * size * 0.32, cy + Math.sin(a) * size * 0.32);
      ctx.stroke();
    }
  } else if (id === 'maps') {
    // 地图色块底纹
    ctx.strokeStyle = '#26d07c';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(x + 14, y + size * 0.7);
    ctx.lineTo(x + size - 14, y + size * 0.35);
    ctx.stroke();
    // 高饱和图钉
    ctx.fillStyle = '#ff2a4b';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.06, size * 0.23, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.19, cy + size * 0.05);
    ctx.lineTo(cx, cy + size * 0.32);
    ctx.lineTo(cx + size * 0.19, cy + size * 0.05);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx, cy - size * 0.06, size * 0.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (id === 'messages') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(cx, cy - 3, size * 0.29, size * 0.23, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx - 12, cy + size * 0.14);
    ctx.lineTo(cx - 28, cy + size * 0.28);
    ctx.lineTo(cx + 6, cy + size * 0.18);
    ctx.closePath();
    ctx.fill();
  } else if (id === 'phone') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = size * 0.13;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx + size * 0.12, cy - size * 0.12, size * 0.34, Math.PI * 0.56, Math.PI * 0.94);
    ctx.stroke();
  } else if (id === 'internet') {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(cx, cy, size * 0.27, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(cx, cy, size * 0.125, size * 0.27, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(cx - size * 0.27, cy);
    ctx.lineTo(cx + size * 0.27, cy);
    ctx.stroke();
  } else if (id === 'apps') {
    ctx.fillStyle = '#ffffff';
    const gap = size * 0.2;
    const dot = size * 0.068;
    for (let rIdx = -1; rIdx <= 1; rIdx++) {
      for (let cIdx = -1; cIdx <= 1; cIdx++) {
        roundRect(ctx, cx + cIdx * gap - dot, cy + rIdx * gap - dot, dot * 2, dot * 2, 5);
        ctx.fill();
      }
    }
  }
  ctx.restore();
}

/** 绘制虚构 App 专属彩色圆角小图标 */
export function drawFictionalAppIcon(
  ctx: CanvasRenderingContext2D,
  app: FictionalAppDef,
  x: number,
  y: number,
  size: number,
): void {
  const r = size * 0.28;
  const g = ctx.createLinearGradient(x, y, x + size, y + size);
  g.addColorStop(0, app.colorA);
  g.addColorStop(1, app.colorB);
  ctx.save();
  ctx.fillStyle = g;
  roundRect(ctx, x, y, size, size, r);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.38)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${Math.round(size * 0.48)}px -apple-system, "SF Pro Display", "Segoe UI", sans-serif`;
  ctx.fillText(app.glyph, x + size / 2, y + size / 2 + 2);
  ctx.restore();
}

/** 为相册网格绘制程序化多彩艺术摄影缩略图 */
export function drawGalleryThumbnail(
  ctx: CanvasRenderingContext2D,
  index: number,
  x: number,
  y: number,
  w: number,
  h: number,
): void {
  const palettes: Array<[string, string, string]> = [
    ['#1d6eff', '#38d9a9', '#ffe066'],
    ['#ff4d6d', '#ff9e00', '#ffd166'],
    ['#0077b6', '#00e5ff', '#caf0f8'],
    ['#2b9348', '#80ed99', '#e9ff70'],
    ['#7209b7', '#f72585', '#4cc9f0'],
    ['#ff6b6b', '#5f27cd', '#48dbfb'],
    ['#2c3e50', '#3498db', '#ecf0f1'],
    ['#c33764', '#1d2671', '#f9a826'],
    ['#134e5e', '#71b280', '#e8f5e9'],
    ['#4a00e0', '#8e2de2', '#ff85a2'],
    ['#e65c00', '#f9d423', '#3b2f2f'],
    ['#3a7bd5', '#00d2ff', '#ffffff'],
  ];
  const [c1, c2, c3] = palettes[index % palettes.length];
  const mode = index % 4;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();

  const grad = ctx.createLinearGradient(x, y, x + w, y + h);
  grad.addColorStop(0, c1);
  grad.addColorStop(0.6, c2);
  grad.addColorStop(1, c3);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);

  if (mode === 0) {
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.arc(x + w * 0.65, y + h * 0.3, w * 0.14, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(18, 28, 42, 0.58)';
    ctx.beginPath();
    ctx.moveTo(x, y + h);
    ctx.lineTo(x + w * 0.32, y + h * 0.48);
    ctx.lineTo(x + w * 0.68, y + h * 0.72);
    ctx.lineTo(x + w, y + h * 0.44);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.fill();
  } else if (mode === 1) {
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    ctx.fillRect(x + w * 0.18, y + h * 0.25, w * 0.45, h * 0.75);
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.fillRect(x + w * 0.52, y + h * 0.12, w * 0.32, h * 0.88);
  } else if (mode === 2) {
    ctx.fillStyle = 'rgba(255,255,255,0.35)';
    ctx.beginPath();
    ctx.arc(x + w * 0.45, y + h * 0.42, w * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.beginPath();
    ctx.arc(x + w * 0.7, y + h * 0.75, w * 0.24, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.fillStyle = 'rgba(24, 20, 28, 0.56)';
    ctx.beginPath();
    ctx.arc(x + w * 0.5, y + h * 0.36, w * 0.16, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(x + w * 0.5, y + h * 0.88, w * 0.3, h * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}
