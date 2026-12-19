import type { ArtStudioId } from './artStudio';

export type CaptionVariant =
  | 'left'
  | 'right'
  | 'top-left'
  | 'bottom-left'
  | 'bottom-right'
  | 'finale';

export interface PromoCaption {
  id: string;
  start: number;
  end: number;
  variant: CaptionVariant;
  eyebrow?: string;
  headline: string;
  subline?: string;
  darkText?: boolean;
}

export interface PromoShot {
  id: string;
  start: number;
  end: number;
  studio: ArtStudioId;
  /** 是否显示手机透明主界面（前 8 拍纯玻璃悬念，第 8 拍 Hero Drop 正式点亮！） */
  showUI?: boolean;
  /** 相机位置（统一拉远保证整台手机 100% 完整入镜不裁切！） */
  camFrom: [number, number, number];
  camTo: [number, number, number];
  targetFrom: [number, number, number];
  targetTo: [number, number, number];
  /** 机身自身三轴旋转动画（弧度），展现雕塑级水晶玻璃多角度流光与折射！ */
  rotFrom: [number, number, number];
  rotTo: [number, number, number];
  roughnessFrom: number;
  roughnessTo: number;
  thicknessFrom: number;
  thicknessTo: number;
  iridescenceFrom: number;
  iridescenceTo: number;
  flash?: 'white' | 'dark' | 'none';
  impact?: boolean;
  tick?: boolean;
}

/** 140 BPM 极速卡点网格：1 拍 ≈ 0.42857s，64 拍 ≈ 27.43s */
export const PROMO_BPM = 140;
export const BEAT_SEC = 60 / PROMO_BPM;
const B = (beatIndex: number): number => beatIndex * BEAT_SEC;

export const PROMO_DURATION = B(64); // 27.4286s

const PI = Math.PI;

/**
 * KK Phone 纯净工业设计 140 BPM 快闪分镜
 * - 零 App 干扰：纯粹展示透明水晶玻璃机身、双层 CNC 棱边、侧边微棱按钮、蓝宝石镜孔与 KK 内雕徽标
 * - 炫酷 3D 旋转动画：倾斜翻滚、180° 翻转、垂直立旋、360° 甩旋扫光
 * - 杂志非对称排版：绝不挡住手机主体，并留出大量纯视觉无字欣赏段！
 */
export const PROMO_SHOTS: PromoShot[] = [
  // === BAR 1-2 (Beats 0-8): 极简纯水晶玻璃开场悬念（先无 UI，展现纯玻璃材质） ===
  {
    id: 'open-spin-1',
    start: B(0),
    end: B(4),
    studio: 'obsidian',
    showUI: false,
    camFrom: [0, 0.5, 34],
    camTo: [0, 0.2, 33],
    targetFrom: [0, 0, 0],
    targetTo: [0, 0, 0],
    rotFrom: [0.22, -PI * 0.42, -0.14],
    rotTo: [-0.08, PI * 0.14, 0.06],
    roughnessFrom: 0.008,
    roughnessTo: 0.004,
    thicknessFrom: 1.05,
    thicknessTo: 0.85,
    iridescenceFrom: 0.65,
    iridescenceTo: 0.4,
    flash: 'dark',
  },
  {
    id: 'open-spin-2',
    start: B(4),
    end: B(8),
    studio: 'cobalt',
    showUI: false,
    camFrom: [0, 0.4, 34.5],
    camTo: [0, 0, 33.5],
    targetFrom: [4.2, 0, 0], // 手机偏左，右侧留给标题
    targetTo: [4.2, 0, 0],
    rotFrom: [0.1, -PI * 0.18, 0.12],
    rotTo: [-0.06, PI * 0.34, -0.05],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 0.9,
    thicknessTo: 0.78,
    iridescenceFrom: 0.45,
    iridescenceTo: 0.65,
    flash: 'white',
    tick: true,
  },

  // === BAR 3-4 (Beats 8-16): Hero Drop — KK Phone 惊艳登场（右置手机，左置标题） ===
  {
    id: 'hero-drop',
    start: B(8),
    end: B(12),
    studio: 'obsidian',
    camFrom: [0, 0.6, 34.5],
    camTo: [0, 0.2, 33.5],
    targetFrom: [-4.4, 0, 0], // 手机偏右，左三分之一留白
    targetTo: [-4.4, 0, 0],
    rotFrom: [0.14, -PI * 0.55, 0.08],
    rotTo: [-0.04, -PI * 0.16, -0.04],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 0.95,
    thicknessTo: 0.85,
    iridescenceFrom: 0.55,
    iridescenceTo: 0.35,
    flash: 'white',
    impact: true,
  },
  {
    id: 'hero-alabaster',
    start: B(12),
    end: B(16),
    studio: 'alabaster',
    camFrom: [0, 0, 35.0],
    camTo: [0, 0, 33.8],
    targetFrom: [0, 0, 0],
    targetTo: [0, 0, 0],
    // 180° 丝滑优雅水平翻转展示双面晶莹玻璃与 KK 内雕徽标（纯视觉无字！）
    rotFrom: [0.06, -PI * 0.28, -0.06],
    rotTo: [-0.06, PI * 0.72, 0.06],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 0.88,
    thicknessTo: 1.05,
    iridescenceFrom: 0.45,
    iridescenceTo: 0.6,
    flash: 'white',
    impact: true,
  },

  // === BAR 5-6 (Beats 16-24): 工业设计细节旋转（刀锋侧边 + 绯红 + 翡翠） ===
  {
    id: 'edge-sweep',
    start: B(16),
    end: B(19),
    studio: 'cobalt',
    camFrom: [0, 0, 32.5],
    camTo: [0, 0, 33.5],
    targetFrom: [0, 0, 0],
    targetTo: [0, 0, 0],
    // 从正侧边垂直刀锋旋转斜倾，炫耀双层 CNC 钻石抛光棱与侧边按钮！
    rotFrom: [0.0, PI * 0.5, 0.08],
    rotTo: [-0.14, PI * 0.16, -0.08],
    roughnessFrom: 0.004,
    roughnessTo: 0.006,
    thicknessFrom: 1.15,
    thicknessTo: 0.9,
    iridescenceFrom: 0.85,
    iridescenceTo: 0.48,
    flash: 'white',
    impact: true,
  },
  {
    id: 'crimson-tilt',
    start: B(19),
    end: B(21),
    studio: 'crimson',
    camFrom: [0, 0, 34.0],
    camTo: [0, 0, 33.0],
    targetFrom: [-4.0, 0, 0],
    targetTo: [-4.0, 0, 0],
    rotFrom: [-0.24, -PI * 0.35, -0.18],
    rotTo: [0.12, PI * 0.12, 0.08],
    roughnessFrom: 0.004,
    roughnessTo: 0.006,
    thicknessFrom: 1.2,
    thicknessTo: 0.88,
    iridescenceFrom: 0.9,
    iridescenceTo: 0.55,
    flash: 'white',
    tick: true,
  },
  {
    id: 'emerald-flip',
    start: B(21),
    end: B(24),
    studio: 'emerald',
    camFrom: [0, 0, 34.0],
    camTo: [0, 0, 33.0],
    targetFrom: [3.8, 0, 0],
    targetTo: [3.8, 0, 0],
    rotFrom: [0.18, PI * 0.25, 0.12],
    rotTo: [-0.08, PI * 1.12, -0.06],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 1.0,
    thicknessTo: 0.82,
    iridescenceFrom: 0.65,
    iridescenceTo: 0.38,
    flash: 'white',
    tick: true,
  },

  // === BAR 7-8 (Beats 24-32): 纯视觉 360° 炫技旋转赏析（极致克制，只留角落小标！） ===
  {
    id: 'sculpt-spin-1',
    start: B(24),
    end: B(28),
    studio: 'obsidian',
    camFrom: [0, 0.8, 34.5],
    camTo: [0, -0.5, 33.5],
    targetFrom: [0, 0, 0],
    targetTo: [0, 0, 0],
    // 完整 360° 丝滑斜轴环绕扫光，折射背后锐利倾斜光刃！
    rotFrom: [0.22, -PI * 0.15, -0.26],
    rotTo: [-0.22, PI * 1.85, 0.22],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 1.05,
    thicknessTo: 0.9,
    iridescenceFrom: 0.72,
    iridescenceTo: 0.45,
    flash: 'white',
    impact: true,
  },
  {
    id: 'sculpt-spin-2',
    start: B(28),
    end: B(32),
    studio: 'alabaster',
    camFrom: [0, 0, 35.0],
    camTo: [0, 0, 33.6],
    targetFrom: [0, 0, 0],
    targetTo: [0, 0, 0],
    rotFrom: [-0.15, PI * 0.38, 0.14],
    rotTo: [0.16, -PI * 0.62, -0.14],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 1.1,
    thicknessTo: 0.9,
    iridescenceFrom: 0.6,
    iridescenceTo: 0.85,
    flash: 'white',
    impact: true,
  },

  // === BAR 9-10 (Beats 32-40): 高级呼吸慢旋（展现双层切面与淡翡翠色散） ===
  {
    id: 'breathe-cobalt',
    start: B(32),
    end: B(36),
    studio: 'cobalt',
    camFrom: [0, 0, 35.2],
    camTo: [0, 0, 33.8],
    targetFrom: [4.2, 0, 0],
    targetTo: [4.2, 0, 0],
    rotFrom: [0.14, PI * 0.85, -0.08],
    rotTo: [-0.08, PI * 1.15, 0.05],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 1.12,
    thicknessTo: 0.88,
    iridescenceFrom: 0.78,
    iridescenceTo: 0.42,
    flash: 'none',
  },
  {
    id: 'breathe-crimson',
    start: B(36),
    end: B(40),
    studio: 'crimson',
    camFrom: [0, 0, 34.8],
    camTo: [0, 0, 33.8],
    targetFrom: [-4.2, 0, 0],
    targetTo: [-4.2, 0, 0],
    rotFrom: [-0.12, -PI * 0.25, 0.14],
    rotTo: [0.1, PI * 0.22, -0.08],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 1.0,
    thicknessTo: 1.15,
    iridescenceFrom: 0.5,
    iridescenceTo: 0.88,
    flash: 'none',
    tick: true,
  },

  // === BAR 11-12 (Beats 40-48): Riser 蓄力加速 1 拍一翻（五色轮转，几乎无字纯看爆燃旋转！） ===
  { id: 'rise-1', start: B(40), end: B(41), studio: 'obsidian', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.1, -PI * 0.2, -0.1], rotTo: [-0.05, PI * 0.25, 0.05], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 0.95, thicknessTo: 0.95, iridescenceFrom: 0.7, iridescenceTo: 0.7, flash: 'white', tick: true },
  { id: 'rise-2', start: B(41), end: B(42), studio: 'alabaster', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.15, PI * 0.35, 0.12], rotTo: [0.05, PI * 0.75, -0.05], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.0, thicknessTo: 1.0, iridescenceFrom: 0.8, iridescenceTo: 0.8, flash: 'white', tick: true },
  { id: 'rise-3', start: B(42), end: B(43), studio: 'emerald', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.22, -PI * 0.5, -0.18], rotTo: [0.0, -PI * 0.1, 0.05], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.1, thicknessTo: 1.1, iridescenceFrom: 0.85, iridescenceTo: 0.85, flash: 'none', tick: true },
  { id: 'rise-4', start: B(43), end: B(44), studio: 'cobalt', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.2, PI * 0.8, 0.15], rotTo: [0.1, PI * 1.25, -0.05], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.0, thicknessTo: 1.0, iridescenceFrom: 0.75, iridescenceTo: 0.75, flash: 'white', tick: true },
  { id: 'rise-5', start: B(44), end: B(45), studio: 'crimson', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.1, PI * 0.45, -0.25], rotTo: [-0.1, PI * 0.1, 0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'none', tick: true },
  { id: 'rise-6', start: B(45), end: B(46), studio: 'alabaster', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.1, -PI * 0.35, 0.2], rotTo: [0.1, PI * 0.2, -0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.0, thicknessTo: 1.0, iridescenceFrom: 0.75, iridescenceTo: 0.75, flash: 'white', tick: true },
  { id: 'rise-7', start: B(46), end: B(47), studio: 'obsidian', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.0, PI * 0.5, 0.32], rotTo: [0.0, PI * 0.1, -0.22], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.2, thicknessTo: 1.2, iridescenceFrom: 0.95, iridescenceTo: 0.95, flash: 'white', tick: true },
  { id: 'rise-8', start: B(47), end: B(48), studio: 'emerald', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.8], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.25, -PI * 0.4, -0.35], rotTo: [0.05, PI * 0.2, 0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.1, thicknessTo: 1.1, iridescenceFrom: 0.85, iridescenceTo: 0.85, flash: 'white', tick: true },

  // === BAR 13-14 (Beats 48-56): 140 BPM 终极旋转快闪（纯视觉无字爆闪！） ===
  { id: 'blitz-1', start: B(48), end: B(49), studio: 'cobalt', camFrom: [0, 0, 33], camTo: [0, 0, 32.2], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.1, -PI * 0.3, -0.25], rotTo: [-0.1, PI * 0.25, 0.1], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.85, iridescenceTo: 0.85, flash: 'white', impact: true },
  { id: 'blitz-2', start: B(49), end: B(50), studio: 'crimson', camFrom: [0, 0, 33], camTo: [0, 0, 32.2], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.18, PI * 0.4, 0.25], rotTo: [0.12, -PI * 0.1, -0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.1, thicknessTo: 1.1, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'white', tick: true },
  { id: 'blitz-3', start: B(50), end: B(51), studio: 'alabaster', camFrom: [0, 0, 33.5], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.22, PI * 0.85, -0.2], rotTo: [-0.15, PI * 1.25, 0.2], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.0, thicknessTo: 1.0, iridescenceFrom: 0.8, iridescenceTo: 0.8, flash: 'white', impact: true },
  { id: 'blitz-4', start: B(51), end: B(52), studio: 'emerald', camFrom: [0, 0, 33], camTo: [0, 0, 32.2], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.1, -PI * 0.5, 0.3], rotTo: [0.15, 0.0, -0.1], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.2, thicknessTo: 1.2, iridescenceFrom: 0.95, iridescenceTo: 0.95, flash: 'white', tick: true },
  // 0.214s 半拍甩旋 8 连击
  { id: 'blitz-5a', start: B(52), end: B(52.5), studio: 'obsidian', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.15, -PI * 0.2, -0.35], rotTo: [0.05, PI * 0.15, -0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'white', tick: true },
  { id: 'blitz-5b', start: B(52.5), end: B(53), studio: 'alabaster', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.15, PI * 0.3, 0.3], rotTo: [0.0, PI * 0.65, 0.1], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.1, thicknessTo: 1.1, iridescenceFrom: 0.8, iridescenceTo: 0.8, flash: 'none', tick: true },
  { id: 'blitz-6a', start: B(53), end: B(53.5), studio: 'cobalt', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.0, PI * 0.45, -0.1], rotTo: [0.1, PI * 0.9, 0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.2, thicknessTo: 1.2, iridescenceFrom: 0.95, iridescenceTo: 0.95, flash: 'white', tick: true },
  { id: 'blitz-6b', start: B(53.5), end: B(54), studio: 'crimson', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.2, PI * 1.1, 0.25], rotTo: [-0.1, PI * 1.45, -0.1], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'none', tick: true },
  { id: 'blitz-7a', start: B(54), end: B(54.5), studio: 'emerald', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.2, -PI * 0.25, -0.25], rotTo: [0.15, PI * 0.2, 0.2], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'white', tick: true },
  { id: 'blitz-7b', start: B(54.5), end: B(55), studio: 'alabaster', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.25, PI * 0.2, 0.3], rotTo: [-0.05, -PI * 0.25, -0.1], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.0, thicknessTo: 1.0, iridescenceFrom: 0.85, iridescenceTo: 0.85, flash: 'none', tick: true },
  { id: 'blitz-8a', start: B(55), end: B(55.5), studio: 'obsidian', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [-0.15, PI * 0.45, -0.2], rotTo: [0.05, PI * 0.85, 0.15], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.2, thicknessTo: 1.2, iridescenceFrom: 0.95, iridescenceTo: 0.95, flash: 'white', tick: true },
  { id: 'blitz-8b', start: B(55.5), end: B(56), studio: 'cobalt', camFrom: [0, 0, 33], camTo: [0, 0, 32.5], targetFrom: [0, 0, 0], targetTo: [0, 0, 0], rotFrom: [0.2, -PI * 0.45, 0.2], rotTo: [0.0, -PI * 0.12, 0.0], roughnessFrom: 0.004, roughnessTo: 0.004, thicknessFrom: 1.15, thicknessTo: 1.15, iridescenceFrom: 0.9, iridescenceTo: 0.9, flash: 'white', impact: true },

  // === BAR 15-16 (Beats 56-64): 骤停急刹 · Finale KK Phone 海报级定格 ===
  {
    id: 'finale',
    start: B(56),
    end: PROMO_DURATION,
    studio: 'obsidian',
    camFrom: [0, 0.3, 34.0],
    camTo: [0, 0.1, 35.5],
    targetFrom: [4.8, 0, 0], // 左置透明机身，右侧广阔留白给 KK Phone 标题！
    targetTo: [4.8, 0, 0],
    rotFrom: [0.08, PI * 0.42, -0.06],
    rotTo: [-0.04, PI * 0.16, 0.03],
    roughnessFrom: 0.004,
    roughnessTo: 0.004,
    thicknessFrom: 0.95,
    thicknessTo: 0.92,
    iridescenceFrom: 0.65,
    iridescenceTo: 0.48,
    flash: 'dark',
  },
];

/**
 * 杂志级非对称纯英文排版（彻底避开手机主体，大量留白纯享旋转光影！）
 */
export const PROMO_CAPTIONS: PromoCaption[] = [
  // 开场左侧克制引入（Beats 0-4 无字纯享，Beats 4-8 出现）
  {
    id: 'c1',
    start: B(4),
    end: B(7.8),
    variant: 'right',
    eyebrow: 'FORM FACTOR',
    headline: 'Nothing but\nglass.',
  },
  // Hero Drop（手机右置，文字左置！）
  {
    id: 'c2',
    start: B(8.2),
    end: B(12),
    variant: 'left',
    eyebrow: 'INTRODUCING',
    headline: 'KK Phone',
    subline: 'Pure optical craft.',
  },
  // Beats 12-16：瓷白影棚 180° 翻转 — 纯视觉无字欣赏！

  // Beats 16-19：左侧底角精致小标
  {
    id: 'c3',
    start: B(16.2),
    end: B(19),
    variant: 'bottom-left',
    eyebrow: 'PRECISION EDGE',
    headline: 'Diamond-cut glass.',
  },
  // Beats 19-21：绯红影棚（手机右置，文字左置）
  {
    id: 'c4',
    start: B(19.1),
    end: B(21),
    variant: 'left',
    eyebrow: 'DISPERSION',
    headline: '1.52 IOR',
    subline: 'Chromatic light refraction.',
  },
  // Beats 21-24：翡翠影棚（手机左置，文字右置）
  {
    id: 'c5',
    start: B(21.1),
    end: B(24),
    variant: 'right',
    eyebrow: 'UNIBODY',
    headline: 'One slab.\nTwo facets.',
  },
  // Beats 24-28：360° 炫技旋转 — 仅左上角超精致小注
  {
    id: 'c6',
    start: B(24.4),
    end: B(28),
    variant: 'top-left',
    eyebrow: '360° ARCHITECTURE',
    headline: 'Sculpted in light.',
  },
  // Beats 28-32：瓷白影棚慢旋 — 纯视觉无字！

  // Beats 32-36：克莱因深蓝呼吸（手机左置，文字右置）
  {
    id: 'c7',
    start: B(32.3),
    end: B(36),
    variant: 'right',
    eyebrow: 'SIGNATURE MARK',
    headline: 'Laser-etched\nwithin.',
  },
  // Beats 36-40：绯红呼吸（手机右置，文字左置）
  {
    id: 'c8',
    start: B(36.2),
    end: B(39.8),
    variant: 'left',
    eyebrow: 'SAPPHIRE OPTICS',
    headline: 'Zero bezels.\nZero seams.',
  },
  // Beats 40-56：Riser + 爆闪 12 连旋 — 纯视觉光影炸裂，仅右下角闪出一行细标
  {
    id: 'c9',
    start: B(48),
    end: B(52),
    variant: 'bottom-right',
    eyebrow: 'KK DESIGN LAB',
    headline: 'Pure clarity.',
  },
  // Finale 定格（手机左置，文字右侧优雅收尾）
  {
    id: 'c10',
    start: B(56.4),
    end: PROMO_DURATION,
    variant: 'finale',
    eyebrow: 'CONCEPT 2027',
    headline: 'KK Phone',
    subline: 'Purely. Transparent.',
  },
];
