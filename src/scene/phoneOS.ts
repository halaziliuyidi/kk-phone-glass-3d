import * as THREE from 'three';
import type { PhoneAppId } from '../types/config';
import {
  DESKTOP_ICONS,
  FICTIONAL_APPS,
  drawAppIcon,
  drawFictionalAppIcon,
  drawGalleryThumbnail,
  roundRect,
  type FictionalAppDef,
} from './phoneOSIcons';

interface HitZone {
  x: number;
  y: number;
  w: number;
  h: number;
  action: () => void;
}

export interface CallUIState {
  mode: 'incoming' | 'active';
  elapsedSec: number;
  speakerOn?: boolean;
  muteOn?: boolean;
  tapTarget?: 'accept' | 'speaker' | 'mute' | null;
  tapProgress?: number;
  callerName?: string;
}

export interface OSLaunchTransition {
  /** 要展开/收起的目标 App 内容 */
  targetApp: PhoneAppId;
  /** 从哪个桌面图标位置缩放展开（例如打开 'call' 时从 'phone' 图标展开！） */
  originIcon?: Exclude<PhoneAppId, 'home'>;
  /** 0 = 完全位于 Home 主页，1 = 完全展开为 App */
  progress: number;
  /** Home 主页上被点击图标的按压/波纹进度 (0..1) */
  iconTap?: number;
}

export interface IncomingBannerState {
  callerName?: string;
  subtitle?: string;
  /** 0..1 从顶部状态栏滑出进度 */
  slideProgress: number;
  /** 0..1 右侧绿色接听小圆钮按压与波纹进度 */
  acceptTap?: number;
}

export interface PhoneOSController {
  texture: THREE.CanvasTexture;
  getActiveApp: () => PhoneAppId;
  setApp: (app: PhoneAppId) => void;
  /** 切换手机内置界面语言（宣传片期间切换为纯英文 en） */
  setLanguage: (lang: 'zh' | 'en') => void;
  /** 切换透明桌面文字为浅色或深色（纯白影棚下自动切深色文字保持高对比） */
  setDarkHomeText: (dark: boolean) => void;
  /** 编程式打开相册中的指定高清大图预览（传 null 返回网格） */
  setGalleryPreview: (index: number | null) => void;
  /** 编程式打开 Apps 中的指定虚构应用详情（传 null 返回列表） */
  setFictionalAppDetail: (appId: string | null) => void;
  /** 编程式设置真实通话界面状态（兼容直接传秒数） */
  setCallState: (state: number | CallUIState) => void;
  /** 编程式设置从主页图标点击并缩放展开/收起 App 的真实 OS 过渡 */
  setLaunchTransition: (tx: OSLaunchTransition | null) => void;
  /** 编程式在当前 App 顶部状态栏下方弹出 iOS 来电通知横幅 */
  setIncomingBanner: (banner: IncomingBannerState | null) => void;
  /** 根据 UI 平面的 UV 坐标判断是否命中可交互按钮，并可选触发点击 */
  hitTest: (u: number, v: number, trigger: boolean) => boolean;
  /** 刷新实时时间 */
  updateClock: () => void;
  dispose: () => void;
}

/**
 * 透明玻璃概念机 OS 交互引擎
 */
export function createPhoneOS(
  initialApp: PhoneAppId,
  onAppChange: (app: PhoneAppId) => void,
): PhoneOSController {
  const W = 1080;
  const H = 2292;
  // 2× 物理超采样（2160 × 4584），让 2K 视频中倾斜透视下的文字与图标依然如矢量般刀锋锐利！
  const SUPERSAMPLE = 2;
  const canvas = document.createElement('canvas');
  canvas.width = W * SUPERSAMPLE;
  canvas.height = H * SUPERSAMPLE;
  const mainCanvas = canvas;
  const mainCtx = mainCanvas.getContext('2d')!;
  mainCtx.scale(SUPERSAMPLE, SUPERSAMPLE);
  mainCtx.imageSmoothingEnabled = true;
  mainCtx.imageSmoothingQuality = 'high';

  // 离屏辅助画布，用于丝滑合成“从主页图标缩放展开/收起 App”的真实 iOS 过渡
  const appCanvas = document.createElement('canvas');
  appCanvas.width = W * SUPERSAMPLE;
  appCanvas.height = H * SUPERSAMPLE;
  const appCtx = appCanvas.getContext('2d')!;
  appCtx.scale(SUPERSAMPLE, SUPERSAMPLE);
  appCtx.imageSmoothingEnabled = true;
  appCtx.imageSmoothingQuality = 'high';

  let ctx: CanvasRenderingContext2D = mainCtx;

  const texture = new THREE.CanvasTexture(mainCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.magFilter = THREE.LinearFilter;
  texture.anisotropy = 16;

  let activeApp: PhoneAppId = initialApp;
  let lang: 'zh' | 'en' = 'zh';
  let darkHomeText = false;
  let callState: CallUIState = {
    mode: 'active',
    elapsedSec: 14.0,
    speakerOn: true,
    muteOn: false,
    tapTarget: null,
    tapProgress: 0,
    callerName: 'Alex Chen',
  };
  let galleryPreviewIdx: number | null = null;
  let selectedFictionalApp: FictionalAppDef | null = null;
  let launchTx: OSLaunchTransition | null = null;
  let incomingBanner: IncomingBannerState | null = null;
  let hitZones: HitZone[] = [];

  /** 统一计算桌面图标矩形坐标（点击检测、触控波纹与 Zoom 展开原点共用一份几何真源！） */
  const getIconRect = (id: Exclude<PhoneAppId, 'home'>) => {
    const idx = Math.max(0, DESKTOP_ICONS.findIndex((d) => d.id === id));
    const cols = 4;
    const iconSize = 148;
    const colSpacing = 228;
    const startX = (W - (cols - 1) * colSpacing - iconSize) / 2;
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    return {
      x: startX + col * colSpacing,
      y: row === 0 ? 1495 : 1785,
      size: iconSize,
    };
  };

  // 异步加载真实写实摄影照片集（替换相册缩略图为真实照片）
  const GALLERY_URLS = [
    '/gallery/forest.jpg',
    '/gallery/cafe.jpg',
    '/gallery/meadow_wide.jpg',
    '/gallery/city_glass.jpg',
    '/gallery/mall_atrium.jpg',
    '/gallery/river_night.jpg',
    '/gallery/sunlit_field.jpg',
    '/gallery/bridge_night.jpg',
    '/gallery/green_trees.jpg',
    '/gallery/mall_lights.jpg',
  ];
  const realPhotos: Array<HTMLImageElement | null> = GALLERY_URLS.map(() => null);
  GALLERY_URLS.forEach((url, idx) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      realPhotos[idx] = img;
      if (activeApp === 'gallery') render();
    };
    img.src = url;
  });

  /** 等比裁切绘制真实照片（cover 模式无拉伸变形） */
  const drawCoverPhoto = (img: HTMLImageElement, x: number, y: number, w: number, h: number) => {
    const imgRatio = img.width / Math.max(img.height, 1);
    const boxRatio = w / Math.max(h, 1);
    let sx = 0;
    let sy = 0;
    let sw = img.width;
    let sh = img.height;
    if (imgRatio > boxRatio) {
      sw = img.height * boxRatio;
      sx = (img.width - sw) / 2;
    } else {
      sh = img.width / boxRatio;
      sy = (img.height - sh) / 2;
    }
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  };

  const drawStatusBar = (darkText: boolean) => {
    const fg = darkText ? '#11151d' : 'rgba(255,255,255,0.97)';
    ctx.save();
    ctx.fillStyle = fg;
    ctx.strokeStyle = fg;
    ctx.shadowColor = darkText ? 'transparent' : 'rgba(0,0,0,0.42)';
    ctx.shadowBlur = darkText ? 0 : 10;

    for (let i = 0; i < 4; i++) {
      const bh = 14 + i * 8;
      roundRect(ctx, 84 + i * 14, 108 - bh, 8, bh, 3);
      ctx.fill();
    }

    ctx.font = '600 32px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText('5G', W - 168, 104);

    ctx.lineWidth = 4;
    roundRect(ctx, W - 148, 76, 64, 34, 9);
    ctx.stroke();
    roundRect(ctx, W - 78, 86, 6, 14, 3);
    ctx.fill();
    roundRect(ctx, W - 140, 84, 48, 18, 5);
    ctx.fill();
    ctx.restore();
  };

  const drawHomeBar = (darkText: boolean) => {
    const bw = 380;
    const bh = 14;
    const bx = (W - bw) / 2;
    const by = H - 68;
    ctx.save();
    ctx.shadowColor = darkText ? 'transparent' : 'rgba(0,0,0,0.35)';
    ctx.shadowBlur = darkText ? 0 : 10;
    ctx.fillStyle = darkText ? 'rgba(18,22,30,0.85)' : 'rgba(255,255,255,0.95)';
    roundRect(ctx, bx, by, bw, bh, 7);
    ctx.fill();
    ctx.restore();

    if (activeApp !== 'home') {
      hitZones.push({
        x: bx - 80,
        y: by - 46,
        w: bw + 160,
        h: 96,
        action: () => {
          galleryPreviewIdx = null;
          selectedFictionalApp = null;
          setApp('home');
        },
      });
    }
  };

  const renderHome = () => {
    drawStatusBar(darkHomeText);

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const days = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const dateStr = `${days[now.getDay()]}, ${months[now.getMonth()]} ${now.getDate()}`;

    ctx.save();
    ctx.textAlign = 'center';
    ctx.shadowColor = darkHomeText ? 'rgba(255,255,255,0.45)' : 'rgba(0, 0, 0, 0.5)';
    ctx.shadowBlur = darkHomeText ? 12 : 28;
    ctx.fillStyle = darkHomeText ? 'rgba(14, 20, 32, 0.92)' : 'rgba(255, 255, 255, 0.98)';
    ctx.font = '300 228px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.fillText(timeStr, W / 2, 468);

    ctx.font = '500 50px -apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.fillStyle = darkHomeText ? 'rgba(24, 34, 52, 0.82)' : 'rgba(255, 255, 255, 0.94)';
    ctx.fillText(dateStr, W / 2, 548);
    ctx.restore();

    DESKTOP_ICONS.forEach((icon) => {
      const { x, y, size: iconSize } = getIconRect(icon.id);
      const isTapTarget =
        launchTx &&
        (launchTx.originIcon ?? launchTx.targetApp) === icon.id &&
        (launchTx.iconTap ?? 0) > 0;
      const tapP = isTapTarget ? launchTx!.iconTap! : 0;
      const pressScale = isTapTarget ? 1 - 0.13 * Math.sin(Math.min(1, tapP) * Math.PI) : 1;

      ctx.save();
      if (isTapTarget) {
        ctx.translate(x + iconSize / 2, y + iconSize / 2);
        ctx.scale(pressScale, pressScale);
        ctx.translate(-(x + iconSize / 2), -(y + iconSize / 2));
      }
      drawAppIcon(ctx, icon.id, x, y, iconSize);
      ctx.restore();

      if (isTapTarget && tapP > 0 && tapP < 1) {
        drawTapRipple(x + iconSize / 2, y + iconSize / 2, iconSize * 0.56, tapP);
      }

      ctx.save();
      ctx.textAlign = 'center';
      ctx.shadowColor = darkHomeText ? 'rgba(255,255,255,0.4)' : 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = darkHomeText ? 6 : 14;
      ctx.fillStyle = darkHomeText ? 'rgba(14, 20, 32, 0.9)' : 'rgba(255,255,255,0.98)';
      ctx.font = '500 32px -apple-system, BlinkMacSystemFont, "SF Pro Text", "Segoe UI", sans-serif';
      ctx.fillText(icon.label, x + iconSize / 2, y + iconSize + 48);
      ctx.restore();

      hitZones.push({
        x: x - 18,
        y: y - 16,
        w: iconSize + 36,
        h: iconSize + 82,
        action: () => {
          galleryPreviewIdx = null;
          selectedFictionalApp = null;
          setApp(icon.id);
        },
      });
    });

    drawHomeBar(darkHomeText);
  };

  /** 全新升级的 Apps 页面：10 个虚构 App 双列高颜值卡片列表 + 点击预览详情 */
  const renderApps = () => {
    ctx.fillStyle = 'rgba(14, 20, 32, 0.52)';
    ctx.fillRect(0, 0, W, H);
    drawStatusBar(false);

    if (selectedFictionalApp) {
      const app = selectedFictionalApp;
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.font = '500 42px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(lang === 'en' ? '‹  Back to Apps' : '‹  返回 Apps', 72, 220);
      hitZones.push({
        x: 40,
        y: 150,
        w: 320,
        h: 100,
        action: () => {
          selectedFictionalApp = null;
          render();
        },
      });

      drawFictionalAppIcon(ctx, app, W / 2 - 120, 560, 240);

      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 72px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText(app.name, W / 2, 915);
      ctx.fillStyle = 'rgba(218, 232, 255, 0.85)';
      ctx.font = '500 38px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(lang === 'en' ? `Concept App  ·  ${app.version}` : `${app.subtitle}  ·  ${app.version}`, W / 2, 982);

      // 简介卡片
      ctx.fillStyle = 'rgba(255,255,255,0.16)';
      ctx.strokeStyle = 'rgba(255,255,255,0.32)';
      ctx.lineWidth = 2.5;
      roundRect(ctx, 110, 1080, W - 220, 220, 36);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = 'rgba(255,255,255,0.94)';
      ctx.font = '400 36px -apple-system, "PingFang SC", sans-serif';
      if (lang === 'en') {
        ctx.fillText('Designed for transparent spatial', W / 2, 1175);
        ctx.fillText('computing on iPhone Glass.', W / 2, 1234);
      } else {
        const parts = app.description.split('，');
        const line1 = parts.length > 1 ? `${parts[0]}，` : app.description.slice(0, 14);
        const line2 = parts.length > 1 ? parts.slice(1).join('，') : app.description.slice(14);
        ctx.fillText(line1, W / 2, 1175);
        if (line2) ctx.fillText(line2, W / 2, 1234);
      }

      // 启动按钮
      const btnG = ctx.createLinearGradient(290, 1410, 790, 1520);
      btnG.addColorStop(0, app.colorA);
      btnG.addColorStop(1, app.colorB);
      ctx.fillStyle = btnG;
      roundRect(ctx, 290, 1410, 500, 116, 58);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 42px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(lang === 'en' ? 'Open Demo' : '打开演示', W / 2, 1482);
      hitZones.push({
        x: 290,
        y: 1410,
        w: 500,
        h: 116,
        action: () => {
          selectedFictionalApp = null;
          render();
        },
      });

      drawHomeBar(false);
      return;
    }

    // 顶部返回与标题
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.94)';
    ctx.font = '500 42px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'en' ? '‹  Home' : '‹  桌面', 72, 214);
    hitZones.push({ x: 40, y: 150, w: 220, h: 96, action: () => setApp('home') });

    ctx.font = '700 76px -apple-system, "SF Pro Display", "PingFang SC", sans-serif';
    ctx.fillText('Apps', 78, 326);
    ctx.fillStyle = 'rgba(220, 234, 255, 0.8)';
    ctx.font = '400 32px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(
      lang === 'en'
        ? `${FICTIONAL_APPS.length} Original Concepts · Tap to Preview`
        : `共 ${FICTIONAL_APPS.length} 个原创概念应用 · 点击查看详情`,
      78,
      382,
    );

    // 2 列 × 5 行高颜值毛玻璃虚构 App 列表
    const sidePad = 56;
    const gapX = 28;
    const gapY = 28;
    const cardW = (W - sidePad * 2 - gapX) / 2;
    const cardH = 290;
    const startY = 442;

    FICTIONAL_APPS.forEach((app, i) => {
      const col = i % 2;
      const row = Math.floor(i / 2);
      const x = sidePad + col * (cardW + gapX);
      const y = startY + row * (cardH + gapY);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
      ctx.lineWidth = 2;
      roundRect(ctx, x, y, cardW, cardH, 38);
      ctx.fill();
      ctx.stroke();

      drawFictionalAppIcon(ctx, app, x + 30, y + 32, 108);

      // 右上角版本徽标
      ctx.textAlign = 'right';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.65)';
      ctx.font = '500 26px monospace';
      ctx.fillText(app.version, x + cardW - 30, y + 66);

      // 应用名称与副标题
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 38px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText(app.name, x + 30, y + 194);
      ctx.fillStyle = 'rgba(226, 238, 255, 0.8)';
      ctx.font = '400 28px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(lang === 'en' ? app.version : app.subtitle, x + 30, y + 240);

      hitZones.push({
        x,
        y,
        w: cardW,
        h: cardH,
        action: () => {
          selectedFictionalApp = app;
          render();
        },
      });
    });

    drawHomeBar(false);
  };

  const renderGallery = () => {
    ctx.fillStyle = 'rgba(248, 249, 252, 0.97)';
    ctx.fillRect(0, 0, W, H);
    drawStatusBar(true);

    if (galleryPreviewIdx !== null) {
      ctx.fillStyle = '#0d1016';
      ctx.fillRect(0, 0, W, H);
      drawStatusBar(false);
      const photo = realPhotos[galleryPreviewIdx % realPhotos.length];
      if (photo) {
        // 大图预览使用等比 contain 模式，完整呈现照片构图不裁切边缘
        const maxW = W - 64;
        const maxH = H - 560;
        const scale = Math.min(maxW / Math.max(photo.width, 1), maxH / Math.max(photo.height, 1));
        const dw = photo.width * scale;
        const dh = photo.height * scale;
        ctx.drawImage(photo, (W - dw) / 2, (H - dh) / 2, dw, dh);
      } else {
        drawGalleryThumbnail(ctx, galleryPreviewIdx, 40, 320, W - 80, H - 640);
      }
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.font = '500 42px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(lang === 'en' ? '‹  Gallery' : '‹  返回相册', 72, 224);
      hitZones.push({
        x: 40,
        y: 160,
        w: 320,
        h: 96,
        action: () => {
          galleryPreviewIdx = null;
          render();
        },
      });
      drawHomeBar(false);
      return;
    }

    ctx.textAlign = 'left';
    ctx.fillStyle = '#181c24';
    ctx.font = '600 46px -apple-system, "SF Pro Display", "Segoe UI", sans-serif';
    ctx.fillText('‹  Glass Gallery', 72, 212);
    hitZones.push({ x: 48, y: 150, w: 220, h: 90, action: () => setApp('home') });

    ctx.strokeStyle = '#1c2028';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(W - 108, 194, 24, 0, Math.PI * 2);
    ctx.stroke();

    const cols = 4;
    const rows = 6;
    const gap = 8;
    const gridTop = 264;
    const gridSide = 22;
    const cellW = (W - gridSide * 2 - gap * (cols - 1)) / cols;
    const cellH = 294;

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const idx = r * cols + c;
        const tx = gridSide + c * (cellW + gap);
        const ty = gridTop + r * (cellH + gap);
        const photo = realPhotos[idx % realPhotos.length];
        if (photo) {
          drawCoverPhoto(photo, tx, ty, cellW, cellH);
        } else {
          drawGalleryThumbnail(ctx, idx, tx, ty, cellW, cellH);
        }

        hitZones.push({
          x: tx,
          y: ty,
          w: cellW,
          h: cellH,
          action: () => {
            galleryPreviewIdx = idx;
            render();
          },
        });
      }
    }

    ctx.fillStyle = 'rgba(248, 249, 252, 0.96)';
    ctx.fillRect(0, H - 178, W, 178);
    ctx.strokeStyle = 'rgba(20, 26, 36, 0.08)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, H - 178);
    ctx.lineTo(W, H - 178);
    ctx.stroke();

    const tabs = lang === 'en' ? ['Library', 'For You', 'Search', 'Home'] : ['图库', '精选', '搜索', '桌面'];
    ctx.textAlign = 'center';
    tabs.forEach((label, i) => {
      const tx = ((i + 0.5) * W) / tabs.length;
      ctx.fillStyle = i === 0 ? '#181c24' : '#7b8290';
      ctx.font =
        i === 0
          ? '600 32px -apple-system, "PingFang SC", sans-serif'
          : '400 30px -apple-system, "PingFang SC", sans-serif';
      ctx.fillText(label, tx, H - 114);
      if (i === 3) {
        hitZones.push({ x: tx - 90, y: H - 172, w: 180, h: 90, action: () => setApp('home') });
      }
    });

    drawHomeBar(true);
  };

  const renderCamera = () => {
    // 顶部微暗取景遮罩（中间保持全透明，让影棚光刃直接穿透镜面！）
    ctx.fillStyle = 'rgba(6, 10, 18, 0.48)';
    ctx.fillRect(0, 0, W, 300);
    ctx.fillRect(0, H - 470, W, 470);
    drawStatusBar(false);

    // 顶部 4K 60 · RAW · 闪光灯标识
    ctx.save();
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(255,255,255,0.92)';
    ctx.font = '600 28px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText('4K · 60   |   HDR   |   OPTICAL', W / 2, 232);
    ctx.restore();

    // 三分法极细参考线 + 四角取景护框
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.28)';
    ctx.lineWidth = 2;
    const gx = 100;
    const gy = 340;
    const gw = W - 200;
    const gh = 1400;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(gx + (gw / 3) * i, gy);
      ctx.lineTo(gx + (gw / 3) * i, gy + gh);
      ctx.moveTo(gx, gy + (gh / 3) * i);
      ctx.lineTo(gx + gw, gy + (gh / 3) * i);
      ctx.stroke();
    }

    // 黄色自动对焦框 + 微小曝光标
    ctx.strokeStyle = 'rgba(255, 214, 10, 0.96)';
    ctx.lineWidth = 5;
    roundRect(ctx, W / 2 - 110, 890, 220, 220, 12);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 214, 10, 0.96)';
    ctx.beginPath();
    ctx.arc(W / 2 + 148, 1000, 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 底部 0.5 / 1× / 3 变焦胶囊 + 模式条 + 快门
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.42)';
    roundRect(ctx, W / 2 - 140, 1660, 280, 74, 37);
    ctx.fill();
    ctx.textAlign = 'center';
    ctx.font = '600 28px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.72)';
    ctx.fillText('0.5', W / 2 - 84, 1707);
    ctx.fillText('3', W / 2 + 84, 1707);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('1×', W / 2, 1707);

    ctx.font = '600 28px -apple-system, "SF Pro Text", sans-serif';
    ctx.fillStyle = 'rgba(255,255,255,0.62)';
    ctx.fillText('VIDEO', W / 2 - 220, 1895);
    ctx.fillText('PORTRAIT', W / 2 + 235, 1895);
    ctx.fillStyle = '#ffd60a';
    ctx.fillText('PHOTO', W / 2, 1895);

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(W / 2, H - 205, 86, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.beginPath();
    ctx.arc(W / 2, H - 205, 66, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = 'rgba(255,255,255,0.96)';
    ctx.font = '500 40px -apple-system, "PingFang SC", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(lang === 'en' ? '‹ Back' : '‹ 返回', 64, 232);
    hitZones.push({ x: 40, y: 150, w: 220, h: 100, action: () => setApp('home') });
    drawHomeBar(false);
  };

  const renderCardApp = (title: string, items: string[], subtitle: string) => {
    ctx.fillStyle = 'rgba(16, 24, 38, 0.48)';
    ctx.fillRect(0, 0, W, H);
    drawStatusBar(false);

    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(255,255,255,0.95)';
    ctx.font = '500 42px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(lang === 'en' ? '‹  Home' : '‹  桌面', 72, 220);
    hitZones.push({ x: 40, y: 150, w: 240, h: 100, action: () => setApp('home') });

    ctx.font = '700 84px -apple-system, "SF Pro Display", "PingFang SC", sans-serif';
    ctx.fillText(title, 82, 370);
    ctx.fillStyle = 'rgba(235, 244, 255, 0.78)';
    ctx.font = '400 36px -apple-system, "PingFang SC", sans-serif';
    ctx.fillText(subtitle, 82, 434);

    if (activeApp === 'phone') {
      const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];
      keys.forEach((k, i) => {
        const col = i % 3;
        const row = Math.floor(i / 3);
        const cx = 250 + col * 290;
        const cy = 780 + row * 240;
        ctx.fillStyle = 'rgba(255,255,255,0.2)';
        ctx.strokeStyle = 'rgba(255,255,255,0.38)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 88, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#ffffff';
        ctx.font = '400 66px -apple-system, sans-serif';
        ctx.fillText(k, cx, cy + 24);
      });
      ctx.fillStyle = '#00d95f';
      ctx.beginPath();
      ctx.arc(W / 2, 1790, 92, 0, Math.PI * 2);
      ctx.fill();
    } else if (activeApp === 'maps') {
      // 超写实半透明空间 AR 地图街网与实时导航胶囊
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 18;
      ctx.lineCap = 'round';
      for (let i = 0; i < 6; i++) {
        ctx.beginPath();
        ctx.moveTo(40, 560 + i * 230);
        ctx.lineTo(W - 40, 640 + i * 215);
        ctx.stroke();
      }
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.moveTo(180 + i * 260, 500);
        ctx.lineTo(120 + i * 270, 1900);
        ctx.stroke();
      }

      // 发光 AR 路线主干
      ctx.strokeStyle = 'rgba(0, 152, 255, 0.35)';
      ctx.lineWidth = 42;
      ctx.beginPath();
      ctx.moveTo(220, 1680);
      ctx.quadraticCurveTo(560, 1210, 790, 690);
      ctx.stroke();

      ctx.strokeStyle = '#38b6ff';
      ctx.lineWidth = 18;
      ctx.beginPath();
      ctx.moveTo(220, 1680);
      ctx.quadraticCurveTo(560, 1210, 790, 690);
      ctx.stroke();

      // 终点红色定位针
      ctx.fillStyle = '#ff453a';
      ctx.beginPath();
      ctx.arc(790, 690, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 7;
      ctx.stroke();

      // 当前位置蓝色定位脉冲
      ctx.fillStyle = 'rgba(56, 182, 255, 0.28)';
      ctx.beginPath();
      ctx.arc(520, 1220, 72, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0a84ff';
      ctx.beginPath();
      ctx.arc(520, 1220, 28, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 8;
      ctx.stroke();

      // 顶部苹果风格绿色导航指令胶囊
      ctx.fillStyle = 'rgba(18, 138, 72, 0.94)';
      roundRect(ctx, 64, 520, W - 128, 150, 34);
      ctx.fill();
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 48px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText('↳  120 m', 112, 594);
      ctx.font = '400 32px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillStyle = 'rgba(232, 255, 240, 0.92)';
      ctx.fillText(lang === 'en' ? 'Turn right onto Optical Ave' : '右转进入光学大道', 112, 642);

      // 底部 ETA 卡片
      ctx.fillStyle = 'rgba(16, 24, 38, 0.88)';
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 2.5;
      roundRect(ctx, 64, 1840, W - 128, 190, 42);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#30d158';
      ctx.font = '700 58px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText('8 min', 122, 1938);
      ctx.fillStyle = 'rgba(225, 236, 252, 0.85)';
      ctx.font = '400 34px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillText(lang === 'en' ? '2.4 km  ·  KK Tower' : '2.4 公里  ·  KK 大厦', 122, 1990);
      ctx.restore();
    } else {
      items.forEach((text, idx) => {
        const cy = 540 + idx * 176;
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.strokeStyle = 'rgba(255,255,255,0.3)';
        ctx.lineWidth = 2.5;
        roundRect(ctx, 76, cy, W - 152, 138, 34);
        ctx.fill();
        ctx.stroke();
        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.96)';
        ctx.font = '500 40px -apple-system, "PingFang SC", sans-serif';
        ctx.fillText(text, 128, cy + 84);
      });
    }

    drawHomeBar(false);
  };

  /** 绘制精致 iOS 触控涟漪反馈（模拟真实手指按压屏幕按钮） */
  const drawTapRipple = (cx: number, cy: number, radius: number, progress: number) => {
    if (progress <= 0 || progress >= 1) return;
    const ease = 1 - Math.pow(1 - progress, 3);
    const alpha = Math.sin(progress * Math.PI);
    ctx.save();
    // 扩张光环
    ctx.strokeStyle = `rgba(255, 255, 255, ${(alpha * 0.85).toFixed(2)})`;
    ctx.lineWidth = 6 * (1 - ease * 0.5);
    ctx.beginPath();
    ctx.arc(cx, cy, radius * (0.72 + ease * 0.65), 0, Math.PI * 2);
    ctx.stroke();
    // 轻触圆点
    ctx.fillStyle = `rgba(255, 255, 255, ${(alpha * 0.42).toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(cx, cy, 46 * (1 - ease * 0.18), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  /** 绘制高清现代联系人肖像头像（柔和环境边缘光 + 细腻立体层叠） */
  const drawContactAvatar = (cx: number, cy: number, r: number) => {
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.clip();

    const avBg = ctx.createLinearGradient(cx - r * 0.85, cy - r, cx + r * 0.85, cy + r);
    avBg.addColorStop(0, '#4f75b8');
    avBg.addColorStop(0.52, '#2d4b82');
    avBg.addColorStop(1, '#192642');
    ctx.fillStyle = avBg;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // 柔和高光球制造摄影景深
    const rim = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, 8, cx, cy, r * 1.15);
    rim.addColorStop(0, 'rgba(182, 218, 255, 0.38)');
    rim.addColorStop(0.55, 'rgba(120, 170, 240, 0.08)');
    rim.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rim;
    ctx.fillRect(cx - r, cy - r, r * 2, r * 2);

    // 立体人像渐变
    const bodyGrad = ctx.createLinearGradient(cx, cy - r * 0.6, cx, cy + r);
    bodyGrad.addColorStop(0, 'rgba(244, 249, 255, 0.96)');
    bodyGrad.addColorStop(1, 'rgba(184, 208, 240, 0.86)');
    ctx.fillStyle = bodyGrad;
    ctx.beginPath();
    ctx.arc(cx, cy - r * 0.18, r * 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.ellipse(cx, cy + r * 0.84, r * 0.68, r * 0.58, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.stroke();
  };

  /** 超写实 iOS 18 质感通话界面（支持【来电震动】与【动态通话中】双态无缝切换） */
  const renderCall = () => {
    const isIncoming = callState.mode === 'incoming';
    const t = Math.max(0, callState.elapsedSec);
    const caller = callState.callerName ?? 'Alex Chen';

    // 1. 深邃通透的磨砂深海蓝灰玻璃背景（让透明玻璃边缘折射自然高级）
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    if (isIncoming) {
      bg.addColorStop(0, 'rgba(24, 34, 54, 0.86)');
      bg.addColorStop(0.5, 'rgba(15, 22, 36, 0.90)');
      bg.addColorStop(1, 'rgba(10, 14, 24, 0.94)');
    } else {
      bg.addColorStop(0, 'rgba(16, 24, 38, 0.88)');
      bg.addColorStop(0.5, 'rgba(11, 17, 28, 0.91)');
      bg.addColorStop(1, 'rgba(7, 11, 18, 0.95)');
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // 顶部柔和环境光晕
    const aura = ctx.createRadialGradient(W / 2, isIncoming ? 560 : 540, 30, W / 2, 540, 470);
    aura.addColorStop(0, isIncoming ? 'rgba(66, 148, 255, 0.32)' : 'rgba(62, 130, 255, 0.26)');
    aura.addColorStop(0.55, 'rgba(42, 82, 180, 0.1)');
    aura.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, W, 1060);

    drawStatusBar(false);

    // 左上角真实时间：来电时白字 9:41，通话中为 iOS 经典绿色小胶囊 9:41
    ctx.save();
    if (isIncoming) {
      ctx.fillStyle = 'rgba(255,255,255,0.96)';
      ctx.textAlign = 'left';
      ctx.font = '600 32px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText('9:41', 178, 102);
    } else {
      ctx.fillStyle = '#30d158';
      roundRect(ctx, 198, 66, 132, 48, 24);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.textAlign = 'center';
      ctx.font = '600 26px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText('9:41', 264, 99);
    }
    ctx.restore();

    if (isIncoming) {
      // === 【来电界面】 ===
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(216, 232, 255, 0.78)';
      ctx.font = '500 36px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillText('mobile', W / 2, 258);

      // 姓名 + 副标
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 94px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText(caller, W / 2, 372);

      // 呼吸振铃头像
      const avY = 740;
      const ringPhase = (t * 1.15) % 1;
      const ringPhase2 = (t * 1.15 + 0.5) % 1;
      ctx.save();
      [ringPhase, ringPhase2].forEach((ph) => {
        ctx.strokeStyle = `rgba(110, 224, 152, ${((1 - ph) * 0.45).toFixed(2)})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(W / 2, avY, 156 + ph * 110, 0, Math.PI * 2);
        ctx.stroke();
      });
      ctx.restore();

      drawContactAvatar(W / 2, avY, 150);

      // 来电状态标签
      ctx.fillStyle = 'rgba(130, 235, 168, 0.92)';
      ctx.font = '500 32px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillText('Incoming Call · HD Voice', W / 2, 1020);

      // Remind Me / Message 辅助小动作（还原真实 iOS 来电排布）
      const smallActions = [
        { x: 265, label: 'Remind Me', type: 'clock' as const },
        { x: W - 265, label: 'Message', type: 'msg' as const },
      ];
      smallActions.forEach((sa) => {
        const sy = 1525;
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.88)';
        ctx.lineWidth = 4.5;
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        if (sa.type === 'clock') {
          ctx.beginPath();
          ctx.arc(sa.x, sy, 22, 0, Math.PI * 2);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(sa.x, sy - 11);
          ctx.lineTo(sa.x, sy);
          ctx.lineTo(sa.x + 8, sy + 6);
          ctx.stroke();
        } else {
          roundRect(ctx, sa.x - 24, sy - 18, 48, 34, 10);
          ctx.stroke();
          ctx.beginPath();
          ctx.moveTo(sa.x - 8, sy + 16);
          ctx.lineTo(sa.x - 16, sy + 27);
          ctx.lineTo(sa.x + 4, sy + 16);
          ctx.stroke();
        }
        ctx.fillStyle = 'rgba(240, 246, 255, 0.9)';
        ctx.font = '400 30px -apple-system, "SF Pro Text", sans-serif';
        ctx.fillText(sa.label, sa.x, sy + 66);
        ctx.restore();
      });

      // 左侧红色 Decline 拒接键 + 右侧绿色 Accept 接听键
      const btnY = 1800;
      const declineX = 265;
      const acceptX = W - 265;
      const baseR = 98;
      const acceptTap = callState.tapTarget === 'accept' ? callState.tapProgress ?? 0 : 0;
      const acceptScale = acceptTap > 0 ? 1 - 0.12 * Math.sin(acceptTap * Math.PI) : 1 + 0.03 * Math.sin(t * 7.5);

      // 红钮 Decline
      ctx.save();
      ctx.shadowColor = 'rgba(255, 59, 48, 0.42)';
      ctx.shadowBlur = 28;
      ctx.fillStyle = '#ff3b30';
      ctx.beginPath();
      ctx.arc(declineX, btnY, baseR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      ctx.save();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(declineX, btnY + 26, 46, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
      ctx.restore();

      // 绿钮 Accept（来电微呼吸 + 点击缩放波纹）
      ctx.save();
      ctx.shadowColor = 'rgba(48, 209, 88, 0.55)';
      ctx.shadowBlur = 34;
      ctx.fillStyle = '#30d158';
      ctx.beginPath();
      ctx.arc(acceptX, btnY, baseR * acceptScale, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      // 白色接听听筒矢量图标
      ctx.save();
      ctx.translate(acceptX, btnY);
      ctx.scale(acceptScale, acceptScale);
      ctx.rotate(-0.68);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 15;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 26, 46, Math.PI * 1.22, Math.PI * 1.78);
      ctx.stroke();
      ctx.restore();

      if (acceptTap > 0) {
        drawTapRipple(acceptX, btnY, baseR * 1.05, acceptTap);
      }

      ctx.fillStyle = 'rgba(240, 246, 255, 0.92)';
      ctx.font = '400 32px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillText('Decline', declineX, btnY + baseR + 54);
      ctx.fillText('Accept', acceptX, btnY + baseR + 54);

      hitZones.push({
        x: acceptX - 110,
        y: btnY - 110,
        w: 220,
        h: 220,
        action: () => {
          callState = { ...callState, mode: 'active', elapsedSec: 0, speakerOn: false, tapTarget: null, tapProgress: 0 };
          render();
        },
      });
      hitZones.push({
        x: declineX - 110,
        y: btnY - 110,
        w: 220,
        h: 220,
        action: () => setApp('home'),
      });

      drawHomeBar(false);
      return;
    }

    // === 【通话中界面】 ===
    const mins = String(Math.floor(t / 60)).padStart(2, '0');
    const secs = String(Math.floor(t) % 60).padStart(2, '0');

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(205, 224, 255, 0.72)';
    ctx.font = '500 30px -apple-system, "SF Pro Text", sans-serif';
    ctx.fillText('KK Audio  ·  HD Voice', W / 2, 232);

    // 高清圆形联系人头像 + 柔和语音呼吸光环
    const avY = 530;
    const pulse = Math.sin(t * 5.2) * 0.5 + 0.5;
    ctx.save();
    ctx.strokeStyle = `rgba(98, 178, 255, ${(0.22 + pulse * 0.28).toFixed(2)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(W / 2, avY, 168 + pulse * 24, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = `rgba(98, 178, 255, ${(0.1 + pulse * 0.16).toFixed(2)})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(W / 2, avY, 206 + pulse * 30, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    drawContactAvatar(W / 2, avY, 146);

    // 真实联系人姓名 + 动态通话秒数
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 76px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(caller, W / 2, 796);

    ctx.fillStyle = 'rgba(225, 236, 255, 0.88)';
    ctx.font = '400 40px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(`${mins}:${secs}`, W / 2, 868);

    // 动态实时语音声波条（9 根圆头蓝白柱随 t 柔和跃动）
    const barCount = 9;
    const barGap = 22;
    const waveY = 956;
    for (let i = 0; i < barCount; i++) {
      const dist = Math.abs(i - (barCount - 1) / 2);
      const amp = (0.32 + 0.68 * Math.abs(Math.sin(t * 8.1 + i * 0.95))) * (1 - dist * 0.13);
      const bh = 18 + amp * 58;
      ctx.fillStyle = `rgba(120, 204, 255, ${(0.56 + amp * 0.42).toFixed(2)})`;
      roundRect(ctx, W / 2 + (i - (barCount - 1) / 2) * barGap - 5, waveY - bh / 2, 10, bh, 5);
      ctx.fill();
    }

    // 经典 iOS 真实 2×3 磨砂毛玻璃圆形功能按键（100% 精细矢量图标！）
    const btnLabels = [
      { id: 'mute', label: 'Mute' },
      { id: 'keypad', label: 'Keypad' },
      { id: 'audio', label: 'Speaker' },
      { id: 'add', label: 'Add Call' },
      { id: 'video', label: 'FaceTime' },
      { id: 'contacts', label: 'Contacts' },
    ];
    const gridX = [245, W / 2, W - 245];
    const gridY = [1220, 1510];
    const btnR = 88;
    const speakerActive = callState.speakerOn ?? true;
    const muteActive = callState.muteOn ?? false;

    btnLabels.forEach((b, idx) => {
      const cx = gridX[idx % 3];
      const cy = gridY[Math.floor(idx / 3)];
      const isLit = (b.id === 'audio' && speakerActive) || (b.id === 'mute' && muteActive);
      const tapP =
        (b.id === 'audio' && callState.tapTarget === 'speaker') ||
        (b.id === 'mute' && callState.tapTarget === 'mute')
          ? callState.tapProgress ?? 0
          : 0;
      const scale = tapP > 0 ? 1 - 0.1 * Math.sin(tapP * Math.PI) : 1;

      ctx.save();
      ctx.fillStyle = isLit ? 'rgba(255, 255, 255, 0.96)' : 'rgba(255, 255, 255, 0.14)';
      ctx.strokeStyle = isLit ? 'rgba(255, 255, 255, 0.92)' : 'rgba(255, 255, 255, 0.22)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(cx, cy, btnR * scale, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      const fg = isLit ? '#101520' : '#ffffff';
      ctx.strokeStyle = fg;
      ctx.fillStyle = fg;
      ctx.lineWidth = 5;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      if (b.id === 'mute') {
        roundRect(ctx, cx - 14, cy - 34, 28, 44, 14);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy - 6, 28, 0.15 * Math.PI, 0.85 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx, cy + 22);
        ctx.lineTo(cx, cy + 36);
        ctx.moveTo(cx - 16, cy + 36);
        ctx.lineTo(cx + 16, cy + 36);
        ctx.stroke();
      } else if (b.id === 'keypad') {
        for (let r = -1; r <= 1; r++) {
          for (let c = -1; c <= 1; c++) {
            ctx.beginPath();
            ctx.arc(cx + c * 22, cy + r * 22, 6.5, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (b.id === 'audio') {
        ctx.beginPath();
        ctx.moveTo(cx - 28, cy - 12);
        ctx.lineTo(cx - 14, cy - 12);
        ctx.lineTo(cx + 4, cy - 28);
        ctx.lineTo(cx + 4, cy + 28);
        ctx.lineTo(cx - 14, cy + 12);
        ctx.lineTo(cx - 28, cy + 12);
        ctx.closePath();
        ctx.fill();
        ctx.beginPath();
        ctx.arc(cx + 6, cy, 18, -0.35 * Math.PI, 0.35 * Math.PI);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx + 6, cy, 31, -0.35 * Math.PI, 0.35 * Math.PI);
        ctx.stroke();
      } else if (b.id === 'add') {
        ctx.beginPath();
        ctx.moveTo(cx - 24, cy);
        ctx.lineTo(cx + 24, cy);
        ctx.moveTo(cx, cy - 24);
        ctx.lineTo(cx, cy + 24);
        ctx.stroke();
      } else if (b.id === 'video') {
        roundRect(ctx, cx - 32, cy - 20, 44, 40, 8);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(cx + 12, cy - 10);
        ctx.lineTo(cx + 32, cy - 22);
        ctx.lineTo(cx + 32, cy + 22);
        ctx.lineTo(cx + 12, cy + 10);
        ctx.closePath();
        ctx.stroke();
      } else if (b.id === 'contacts') {
        ctx.beginPath();
        ctx.arc(cx, cy, 32, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy - 8, 12, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(cx, cy + 24, 20, Math.PI * 1.15, Math.PI * 1.85);
        ctx.stroke();
      }

      if (tapP > 0) drawTapRipple(cx, cy, btnR, tapP);

      ctx.fillStyle = 'rgba(235, 244, 255, 0.9)';
      ctx.font = '400 28px -apple-system, "SF Pro Text", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(b.label, cx, cy + btnR + 42);
      ctx.restore();

      if (b.id === 'audio' || b.id === 'mute') {
        hitZones.push({
          x: cx - btnR,
          y: cy - btnR,
          w: btnR * 2,
          h: btnR * 2,
          action: () => {
            callState =
              b.id === 'audio'
                ? { ...callState, speakerOn: !(callState.speakerOn ?? true) }
                : { ...callState, muteOn: !(callState.muteOn ?? false) };
            render();
          },
        });
      }
    });

    // 饱满真实的 iOS 红色圆形挂断键
    const endY = 1860;
    ctx.save();
    ctx.shadowColor = 'rgba(255, 59, 48, 0.45)';
    ctx.shadowBlur = 32;
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(W / 2, endY, 96, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 16;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(W / 2, endY + 26, 48, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
    ctx.restore();

    hitZones.push({
      x: W / 2 - 110,
      y: endY - 110,
      w: 220,
      h: 220,
      action: () => setApp('home'),
    });

    drawHomeBar(false);
  };

  /** 超写实 iOS 18 质感短信会话列表界面（纯英文时呈现真实对话与未读状态） */
  const renderMessages = () => {
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, 'rgba(14, 20, 32, 0.90)');
    bg.addColorStop(1, 'rgba(8, 12, 22, 0.95)');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    drawStatusBar(false);

    // 顶栏导航
    ctx.textAlign = 'left';
    ctx.fillStyle = '#0a84ff';
    ctx.font = '500 40px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(lang === 'en' ? '‹  Home' : '‹  桌面', 64, 214);
    hitZones.push({ x: 40, y: 150, w: 220, h: 90, action: () => setApp('home') });

    // 右上角写消息圆角图标
    ctx.strokeStyle = '#0a84ff';
    ctx.lineWidth = 5;
    roundRect(ctx, W - 134, 174, 48, 48, 10);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W - 110, 198);
    ctx.lineTo(W - 76, 164);
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 84px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(lang === 'en' ? 'Messages' : '信息', 68, 336);

    // 搜索栏
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    roundRect(ctx, 64, 378, W - 128, 86, 26);
    ctx.fill();
    ctx.fillStyle = 'rgba(205, 220, 245, 0.56)';
    ctx.font = '400 36px -apple-system, "SF Pro Text", sans-serif';
    ctx.fillText(lang === 'en' ? 'Search' : '搜索', 132, 434);
    ctx.strokeStyle = 'rgba(205, 220, 245, 0.56)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(100, 419, 14, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(110, 429);
    ctx.lineTo(120, 439);
    ctx.stroke();

    // 真实会话列表
    const threads =
      lang === 'en'
        ? [
            { name: 'Alex Chen', initials: 'AC', time: 'now', unread: true, c1: '#3b82f6', c2: '#1d4ed8', msg: 'Are you ready for the KK Phone launch tonight?' },
            { name: 'Design Lab', initials: 'DL', time: '2m', unread: true, c1: '#10b981', c2: '#047857', msg: 'Edge dispersion tuned to 1.52 IOR crystal.' },
            { name: 'Maya Lin', initials: 'ML', time: '14m', unread: false, c1: '#f97316', c2: '#c2410c', msg: 'Sent 3 crisp photos from the studio shoot.' },
            { name: 'KK Studio', initials: 'KK', time: '1h', unread: false, c1: '#8b5cf6', c2: '#5b21b6', msg: '2K 60fps showcase render is live and sharp.' },
            { name: 'Noah Park', initials: 'NP', time: '3h', unread: false, c1: '#ec4899', c2: '#be185d', msg: 'Meet at the glass pavilion after keynote.' },
          ]
        : [
            { name: 'Alex Chen', initials: 'AC', time: '刚刚', unread: true, c1: '#3b82f6', c2: '#1d4ed8', msg: '今晚的 KK Phone 发布会准备好了吗？' },
            { name: 'Design Lab', initials: 'DL', time: '2分钟', unread: true, c1: '#10b981', c2: '#047857', msg: '边缘色散已校准到 1.52 IOR 水晶参数。' },
            { name: 'Maya Lin', initials: 'ML', time: '14分钟', unread: false, c1: '#f97316', c2: '#c2410c', msg: '刚发给你 3 张棚拍超清样张。' },
            { name: 'KK Studio', initials: 'KK', time: '1小时', unread: false, c1: '#8b5cf6', c2: '#5b21b6', msg: '2K 60fps 宣传片已导出完成。' },
            { name: 'Noah Park', initials: 'NP', time: '3小时', unread: false, c1: '#ec4899', c2: '#be185d', msg: '发布会后在玻璃展馆见。' },
          ];

    let rowY = 516;
    const rowH = 212;
    threads.forEach((th, idx) => {
      // 未读蓝点
      if (th.unread) {
        ctx.fillStyle = '#0a84ff';
        ctx.beginPath();
        ctx.arc(46, rowY + 86, 12, 0, Math.PI * 2);
        ctx.fill();
      }

      // 渐变圆头像
      const avX = 144;
      const avY = rowY + 86;
      const avR = 62;
      const ag = ctx.createLinearGradient(avX - avR, avY - avR, avX + avR, avY + avR);
      ag.addColorStop(0, th.c1);
      ag.addColorStop(1, th.c2);
      ctx.fillStyle = ag;
      ctx.beginPath();
      ctx.arc(avX, avY, avR, 0, Math.PI * 2);
      ctx.fill();
      ctx.textAlign = 'center';
      ctx.fillStyle = '#ffffff';
      ctx.font = '700 40px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText(th.initials, avX, avY + 14);

      // 姓名与时间
      ctx.textAlign = 'left';
      ctx.fillStyle = '#ffffff';
      ctx.font = '600 40px -apple-system, "SF Pro Display", sans-serif';
      ctx.fillText(th.name, 236, rowY + 68);

      ctx.textAlign = 'right';
      ctx.fillStyle = th.unread ? '#38b6ff' : 'rgba(205, 220, 245, 0.56)';
      ctx.font = '400 30px -apple-system, "SF Pro Text", sans-serif';
      ctx.fillText(`${th.time}  ›`, W - 66, rowY + 68);

      // 消息摘要（按词换行，避免截断英文单词）
      ctx.textAlign = 'left';
      ctx.fillStyle = 'rgba(220, 232, 250, 0.78)';
      ctx.font = '400 32px -apple-system, "SF Pro Text", sans-serif';
      const maxTextW = W - 236 - 84;
      const lines: string[] = [];
      if (lang === 'en') {
        let cur = '';
        for (const word of th.msg.split(' ')) {
          const test = cur ? `${cur} ${word}` : word;
          if (ctx.measureText(test).width > maxTextW && cur) {
            lines.push(cur);
            cur = word;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
      } else {
        let cur = '';
        for (const ch of th.msg) {
          const test = cur + ch;
          if (ctx.measureText(test).width > maxTextW && cur) {
            lines.push(cur);
            cur = ch;
          } else {
            cur = test;
          }
        }
        if (cur) lines.push(cur);
      }
      ctx.fillText(lines[0] ?? '', 236, rowY + 118);
      if (lines[1]) ctx.fillText(lines[1], 236, rowY + 158);

      // 底部分割线
      if (idx < threads.length - 1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(236, rowY + rowH - 8);
        ctx.lineTo(W - 60, rowY + rowH - 8);
        ctx.stroke();
      }
      rowY += rowH;
    });

    // 底部真实聊天输入胶囊预览
    ctx.fillStyle = 'rgba(18, 26, 40, 0.92)';
    ctx.fillRect(0, H - 230, W, 230);
    ctx.fillStyle = 'rgba(255, 255, 255, 0.12)';
    ctx.beginPath();
    ctx.arc(106, H - 148, 40, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.85)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(90, H - 148);
    ctx.lineTo(122, H - 148);
    ctx.moveTo(106, H - 164);
    ctx.lineTo(106, H - 132);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.24)';
    ctx.lineWidth = 3;
    roundRect(ctx, 168, H - 190, W - 236, 84, 42);
    ctx.stroke();
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(205, 220, 245, 0.5)';
    ctx.font = '400 32px -apple-system, "SF Pro Text", sans-serif';
    ctx.fillText('iMessage', 206, H - 136);

    ctx.fillStyle = '#0a84ff';
    ctx.beginPath();
    ctx.arc(W - 114, H - 148, 32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(W - 114, H - 134);
    ctx.lineTo(W - 114, H - 162);
    ctx.moveTo(W - 126, H - 150);
    ctx.lineTo(W - 114, H - 162);
    ctx.lineTo(W - 102, H - 150);
    ctx.stroke();

    drawHomeBar(false);
  };

  const renderSingleApp = (app: PhoneAppId) => {
    if (app === 'home') {
      renderHome();
    } else if (app === 'call') {
      renderCall();
    } else if (app === 'apps') {
      renderApps();
    } else if (app === 'gallery') {
      renderGallery();
    } else if (app === 'camera') {
      renderCamera();
    } else if (app === 'settings') {
      renderCardApp(
        'Settings',
        lang === 'en'
          ? ['Optical Glass Transmission · On', 'Sharp Real-World Refraction · On', 'High-Saturation Icons · Active', 'Switch Scenes in Side Panel']
          : ['光学玻璃透射 · 已开启', '清晰实景折射 · 无虚化背景', '高饱和图标包 · 已启用', '点击右侧面板切换三大场景'],
        lang === 'en' ? 'KK Glass OS v2.1' : '透明玻璃概念系统 v2.1',
      );
    } else if (app === 'maps') {
      renderCardApp('Maps', [], lang === 'en' ? 'Spatial AR Navigation' : '实时透明 AR 实景导航');
    } else if (app === 'phone') {
      renderCardApp('Phone', [], lang === 'en' ? 'Spatial Audio Ready' : '空间语音通话已就绪');
    } else if (app === 'messages') {
      renderMessages();
    } else {
      renderCardApp(
        'Internet',
        lang === 'en'
          ? ['kkphone.design / glass-os', 'optical.lab / 1.52-ior-crystal', 'spatial.web / real-time-3d']
          : ['glass.design / concept-iphone', 'threejs.org / MeshPhysicalMaterial', '光学折射 · 实时 WebGL 演示'],
        lang === 'en' ? 'Holographic Browser' : '全息透明浏览器',
      );
    }
  };

  /** 绘制超写实 iOS 18 顶部状态栏下方滑出的来电通知横幅（含红拒接 / 绿接听 / 触控波纹） */
  const drawIncomingBanner = (banner: IncomingBannerState) => {
    const p = Math.max(0, Math.min(1, banner.slideProgress));
    const ease = 1 - Math.pow(1 - p, 3);
    const cardW = W - 64;
    const cardH = 196;
    const cardX = 32;
    const finalY = 132;
    const cardY = -cardH - 20 + (finalY + cardH + 20) * ease;
    const caller = banner.callerName ?? 'Alex Chen';
    const sub = banner.subtitle ?? 'mobile · HD Voice';

    ctx.save();
    // 真实浮动阴影
    ctx.shadowColor = 'rgba(0, 0, 0, 0.52)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 18;
    const bg = ctx.createLinearGradient(cardX, cardY, cardX, cardY + cardH);
    bg.addColorStop(0, 'rgba(30, 36, 48, 0.96)');
    bg.addColorStop(1, 'rgba(18, 22, 32, 0.97)');
    ctx.fillStyle = bg;
    roundRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.fill();
    ctx.restore();

    // 精致高光细描边
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 2.5;
    roundRect(ctx, cardX, cardY, cardW, cardH, 52);
    ctx.stroke();

    // 左侧联系人头像
    drawContactAvatar(cardX + 104, cardY + cardH / 2, 58);

    // 来电文字
    ctx.textAlign = 'left';
    ctx.fillStyle = 'rgba(165, 228, 186, 0.92)';
    ctx.font = '500 28px -apple-system, "SF Pro Text", sans-serif';
    ctx.fillText(sub, cardX + 188, cardY + 78);
    ctx.fillStyle = '#ffffff';
    ctx.font = '600 44px -apple-system, "SF Pro Display", sans-serif';
    ctx.fillText(caller, cardX + 188, cardY + 132);

    // 右侧红色拒接圆钮 + 绿色接听圆钮
    const btnR = 46;
    const btnY = cardY + cardH / 2;
    const acceptX = cardX + cardW - 92;
    const declineX = acceptX - 118;
    const tapP = Math.max(0, Math.min(1, banner.acceptTap ?? 0));
    const acceptScale = tapP > 0 ? 1 - 0.14 * Math.sin(tapP * Math.PI) : 1;

    // 红色拒接
    ctx.fillStyle = '#ff3b30';
    ctx.beginPath();
    ctx.arc(declineX, btnY, btnR, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(declineX, btnY + 12, 21, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();

    // 绿色接听（带微呼吸光晕 & 触控按压波纹）
    ctx.save();
    ctx.shadowColor = 'rgba(48, 209, 88, 0.58)';
    ctx.shadowBlur = 22;
    ctx.fillStyle = '#30d158';
    ctx.beginPath();
    ctx.arc(acceptX, btnY, btnR * acceptScale, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(acceptX, btnY);
    ctx.scale(acceptScale, acceptScale);
    ctx.rotate(-0.68);
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 12, 21, Math.PI * 1.22, Math.PI * 1.78);
    ctx.stroke();
    ctx.restore();

    if (tapP > 0 && tapP < 1) {
      drawTapRipple(acceptX, btnY, btnR * 1.12, tapP);
    }
    ctx.restore();
  };

  const render = () => {
    hitZones = [];
    ctx = mainCtx;
    mainCtx.clearRect(0, 0, W, H);

    // 真实 iOS 主页图标点击 → 圆角矩形 Zoom 展开/收起过渡
    if (launchTx && launchTx.progress > 0 && launchTx.progress < 1) {
      // 1. 先绘制底层 Home 主页（含被点图标缩放 & 波纹）
      renderHome();

      // 2. 在离屏 appCanvas 上完整渲染目标 App
      const savedZones = hitZones;
      const savedActive = activeApp;
      hitZones = [];
      ctx = appCtx;
      appCtx.clearRect(0, 0, W, H);
      activeApp = launchTx.targetApp;
      renderSingleApp(launchTx.targetApp);
      activeApp = savedActive;
      ctx = mainCtx;
      hitZones = savedZones;

      // 3. 根据图标位置插值圆角矩形并丝滑展开/收起
      const originId =
        launchTx.originIcon ?? (launchTx.targetApp !== 'home' ? launchTx.targetApp : 'apps');
      const rect = getIconRect(originId);
      const p = Math.max(0, Math.min(1, launchTx.progress));
      const e = 1 - Math.pow(1 - p, 3);
      const rx = rect.x * (1 - e);
      const ry = rect.y * (1 - e);
      const rw = rect.size + (W - rect.size) * e;
      const rh = rect.size + (H - rect.size) * e;
      const rr = 38 * (1 - e);

      mainCtx.save();
      roundRect(mainCtx, rx, ry, rw, rh, rr);
      mainCtx.clip();
      mainCtx.globalAlpha = Math.min(1, 0.25 + e * 0.95);
      // 让 App 内容按目标窗口等比缩放跟随窗口展开，真实感满分！
      mainCtx.drawImage(appCanvas, rx, ry, rw, rh);
      mainCtx.restore();

      texture.needsUpdate = true;
      return;
    }

    renderSingleApp(activeApp);
    if (incomingBanner && incomingBanner.slideProgress > 0) {
      drawIncomingBanner(incomingBanner);
    }
    texture.needsUpdate = true;
  };

  const setApp = (app: PhoneAppId) => {
    if (activeApp === app && !launchTx && app !== 'gallery' && app !== 'apps') return;
    activeApp = app;
    launchTx = null;
    if (app !== 'apps') selectedFictionalApp = null;
    if (app !== 'gallery') galleryPreviewIdx = null;
    render();
    onAppChange(app);
  };

  const hitTest = (u: number, v: number, trigger: boolean): boolean => {
    const px = u * W;
    const py = (1 - v) * H;
    for (const zone of hitZones) {
      if (px >= zone.x && px <= zone.x + zone.w && py >= zone.y && py <= zone.y + zone.h) {
        if (trigger) {
          zone.action();
        }
        return true;
      }
    }
    return false;
  };

  render();

  const setGalleryPreview = (index: number | null) => {
    if (activeApp === 'gallery' && galleryPreviewIdx === index) return;
    activeApp = 'gallery';
    galleryPreviewIdx = index;
    selectedFictionalApp = null;
    render();
    onAppChange('gallery');
  };

  const setFictionalAppDetail = (appId: string | null) => {
    const nextDetail = appId ? FICTIONAL_APPS.find((item) => item.id === appId) ?? null : null;
    if (activeApp === 'apps' && selectedFictionalApp === nextDetail) return;
    activeApp = 'apps';
    galleryPreviewIdx = null;
    selectedFictionalApp = nextDetail;
    render();
    onAppChange('apps');
  };

  const setLanguage = (nextLang: 'zh' | 'en') => {
    if (lang === nextLang) return;
    lang = nextLang;
    render();
  };

  const setDarkHomeText = (dark: boolean) => {
    if (darkHomeText === dark) return;
    darkHomeText = dark;
    if (activeApp === 'home' || activeApp === 'camera') render();
  };

  const setCallState = (state: number | CallUIState) => {
    if (typeof state === 'number') {
      callState = {
        ...callState,
        mode: 'active',
        elapsedSec: Math.max(0, state),
        speakerOn: true,
        muteOn: false,
        tapTarget: null,
        tapProgress: 0,
      };
    } else {
      callState = {
        ...callState,
        ...state,
        elapsedSec: Math.max(0, state.elapsedSec),
      };
    }
    if (activeApp === 'call') render();
  };

  const setLaunchTransition = (tx: OSLaunchTransition | null) => {
    launchTx = tx;
    render();
  };

  const setIncomingBanner = (banner: IncomingBannerState | null) => {
    incomingBanner = banner;
    render();
  };

  return {
    texture,
    getActiveApp: () => activeApp,
    setApp,
    setLanguage,
    setDarkHomeText,
    setCallState,
    setLaunchTransition,
    setIncomingBanner,
    setGalleryPreview,
    setFictionalAppDetail,
    hitTest,
    updateClock: () => {
      if (activeApp === 'home') render();
    },
    dispose: () => {
      texture.dispose();
    },
  };
}
