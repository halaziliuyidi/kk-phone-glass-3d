/** 全景背景环境主题（户外草地 / 室内店铺 / 城市夜景，清晰无虚化） */
export type BackdropId = 'meadow' | 'shop' | 'city-night';

/** 玻璃手机内可切换的应用页面 */
export type PhoneAppId =
  | 'home'
  | 'camera'
  | 'gallery'
  | 'settings'
  | 'maps'
  | 'messages'
  | 'phone'
  | 'call'
  | 'internet'
  | 'apps';

/** 快捷视角 */
export type CameraViewId = 'front' | 'hero' | 'side' | 'back';

/** 全透明玻璃概念手机交互配置 */
export interface GlassPhoneConfig {
  backdrop: BackdropId;
  /** 玻璃表面磨砂粗糙度 (0 = 水晶镜透，0.24 = 雾面毛玻璃) */
  roughness: number;
  /** 玻璃折射厚度 (0.1 ~ 1.4) */
  thickness: number;
  /** 薄膜虹彩干涉强度 (0 ~ 1) */
  iridescence: number;
  /** 当前手机屏幕打开的应用 */
  activeApp: PhoneAppId;
  /** 是否开启缓慢自动旋转 */
  autoRotate: boolean;
}

export const BACKDROP_OPTIONS: Array<{ id: BackdropId; label: string }> = [
  { id: 'meadow', label: '户外草地' },
  { id: 'shop', label: '室内店铺' },
  { id: 'city-night', label: '城市夜景' },
];

/** 超薄全透明玻璃机身物理尺寸 */
export const GLASS_DIM = {
  width: 7.12,
  height: 15.1,
  depth: 0.21,
  cornerRadius: 0.88,
  bevelSize: 0.042,
  bevelThickness: 0.046,
  screenWidth: 6.96,
  screenHeight: 14.92,
} as const;

export const DEFAULT_CONFIG: GlassPhoneConfig = {
  backdrop: 'meadow',
  roughness: 0.008,
  thickness: 0.62,
  iridescence: 0.24,
  activeApp: 'home',
  autoRotate: false,
};
