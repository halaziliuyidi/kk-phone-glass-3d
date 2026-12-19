import * as THREE from 'three';

export type ArtStudioId = 'obsidian' | 'cobalt' | 'crimson' | 'alabaster' | 'emerald';

export interface ArtStudioEnv {
  id: ArtStudioId;
  backgroundTexture: THREE.CanvasTexture;
  envMap: THREE.Texture;
  exposure: number;
  isLight: boolean;
  dispose: () => void;
}

interface StudioPalette {
  bgCenter: string;
  bgEdge: string;
  glowA: string;
  glowB: string;
  barBright: string;
  barSoft: string;
  lineColor: string;
  rimStripA: string;
  rimStripB: string;
  isLight: boolean;
  exposure: number;
}

const STUDIO_PALETTES: Record<ArtStudioId, StudioPalette> = {
  obsidian: {
    bgCenter: '#1f2634',
    bgEdge: '#040507',
    glowA: 'rgba(130, 188, 255, 0.22)',
    glowB: 'rgba(255, 255, 255, 0.08)',
    barBright: 'rgba(218, 232, 248, 0.32)',
    barSoft: 'rgba(110, 175, 255, 0.14)',
    lineColor: 'rgba(255, 255, 255, 0.2)',
    rimStripA: '#e8f1fa',
    rimStripB: '#89bce8',
    isLight: false,
    exposure: 1.02,
  },
  cobalt: {
    bgCenter: '#1f52ff',
    bgEdge: '#040d33',
    glowA: 'rgba(92, 224, 255, 0.28)',
    glowB: 'rgba(138, 92, 255, 0.22)',
    barBright: 'rgba(208, 234, 255, 0.36)',
    barSoft: 'rgba(84, 198, 255, 0.16)',
    lineColor: 'rgba(198, 236, 255, 0.25)',
    rimStripA: '#dceeff',
    rimStripB: '#5ec9f0',
    isLight: false,
    exposure: 1.0,
  },
  crimson: {
    bgCenter: '#d41f54',
    bgEdge: '#1a0309',
    glowA: 'rgba(255, 152, 92, 0.26)',
    glowB: 'rgba(255, 62, 134, 0.22)',
    barBright: 'rgba(250, 220, 206, 0.34)',
    barSoft: 'rgba(255, 118, 128, 0.15)',
    lineColor: 'rgba(255, 224, 206, 0.22)',
    rimStripA: '#f7e5da',
    rimStripB: '#ee7c8e',
    isLight: false,
    exposure: 1.0,
  },
  alabaster: {
    bgCenter: '#f0f3f7',
    bgEdge: '#c1cbd9',
    glowA: 'rgba(255, 255, 255, 0.45)',
    glowB: 'rgba(130, 165, 210, 0.22)',
    barBright: 'rgba(62, 82, 112, 0.24)',
    barSoft: 'rgba(110, 140, 180, 0.12)',
    lineColor: 'rgba(32, 48, 72, 0.2)',
    rimStripA: '#eef3f9',
    rimStripB: '#7a9ec9',
    isLight: true,
    exposure: 0.96,
  },
  emerald: {
    bgCenter: '#0f8c73',
    bgEdge: '#031915',
    glowA: 'rgba(92, 248, 204, 0.24)',
    glowB: 'rgba(32, 175, 198, 0.18)',
    barBright: 'rgba(205, 245, 232, 0.34)',
    barSoft: 'rgba(72, 228, 190, 0.14)',
    lineColor: 'rgba(188, 255, 238, 0.22)',
    rimStripA: '#ddf7ee',
    rimStripB: '#52d9b4',
    isLight: false,
    exposure: 1.0,
  },
};

/**
 * 生成雕塑级纯色艺术光影影棚背景
 * 关键设计：加入清晰锐利的倾斜光刃、建筑线条与极细同心光弧，
 * 作为透明玻璃 `ior: 1.52 + dispersion` 物理折射与色散扭曲的视觉锚点！
 */
function createArtBackdropTexture(p: StudioPalette): THREE.CanvasTexture {
  // 原生 2K (2560 × 1440) 绘制，保证斜射光刃与光学标尺细线零锯齿锐利！
  const w = 1920;
  const h = 1080;
  const canvas = document.createElement('canvas');
  canvas.width = 2560;
  canvas.height = 1440;
  const ctx = canvas.getContext('2d')!;
  ctx.scale(2560 / w, 1440 / h);

  // 1. 纯净深邃纯色底
  const bg = ctx.createRadialGradient(w * 0.5, h * 0.45, 40, w * 0.5, h * 0.5, w * 0.72);
  bg.addColorStop(0, p.bgCenter);
  bg.addColorStop(0.68, p.bgEdge);
  bg.addColorStop(1, p.bgEdge);
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, w, h);

  // 2. 双柔光球建立空间色彩层次
  const orb1 = ctx.createRadialGradient(w * 0.26, h * 0.28, 10, w * 0.26, h * 0.28, 520);
  orb1.addColorStop(0, p.glowA);
  orb1.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb1;
  ctx.fillRect(0, 0, w, h);

  const orb2 = ctx.createRadialGradient(w * 0.76, h * 0.72, 10, w * 0.76, h * 0.72, 540);
  orb2.addColorStop(0, p.glowB);
  orb2.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orb2;
  ctx.fillRect(0, 0, w, h);

  // 3. 清晰锐利的建筑感倾斜光刃（玻璃穿过时会呈现肉眼震撼的折射错位与彩虹色散！）
  ctx.save();
  ctx.translate(w * 0.5, h * 0.5);
  ctx.rotate(-0.42);

  // 宽柔光幕
  const softBeam = ctx.createLinearGradient(-420, 0, 120, 0);
  softBeam.addColorStop(0, 'rgba(255,255,255,0)');
  softBeam.addColorStop(0.5, p.barSoft);
  softBeam.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = softBeam;
  ctx.fillRect(-420, -1100, 540, 2200);

  // 锐利细光刃（玻璃边缘会将其折断/放大，透明感飙升！）
  ctx.fillStyle = p.barBright;
  ctx.fillRect(-95, -1100, 26, 2200);
  ctx.fillRect(88, -1100, 10, 2200);
  ctx.fillRect(140, -1100, 52, 2200);
  ctx.fillRect(-260, -1100, 8, 2200);
  ctx.restore();

  // 4. 水平极细光学标尺线条（增强厚度折射错位感知）
  ctx.strokeStyle = p.lineColor;
  ctx.lineWidth = 1.8;
  for (const ry of [0.34, 0.5, 0.66]) {
    ctx.beginPath();
    ctx.moveTo(w * 0.08, h * ry);
    ctx.lineTo(w * 0.92, h * ry);
    ctx.stroke();
  }

  // 5. 同心雕塑光弧
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.5, 620, 340, -0.14, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 0.5;
  ctx.beginPath();
  ctx.ellipse(w * 0.5, h * 0.5, 440, 240, 0.12, 0, Math.PI * 2);
  ctx.stroke();
  ctx.globalAlpha = 1;

  // 6. 柔和暗角增强电影聚焦感
  const floorGrad = ctx.createLinearGradient(0, h * 0.72, 0, h);
  floorGrad.addColorStop(0, 'rgba(0,0,0,0)');
  floorGrad.addColorStop(1, p.isLight ? 'rgba(75,98,132,0.22)' : 'rgba(0,0,0,0.48)');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, h * 0.72, w, h * 0.28);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  tex.needsUpdate = true;
  return tex;
}

/** 高对比窄条摄影棚灯带 PMREM 反射贴图（让透明玻璃倒角像钻石一样闪烁！） */
function createArtEnvMap(renderer: THREE.WebGLRenderer, p: StudioPalette): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  const domeGeo = new THREE.SphereGeometry(24, 32, 24);
  const domeMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(p.bgEdge),
    side: THREE.BackSide,
  });
  envScene.add(new THREE.Mesh(domeGeo, domeMat));

  const disposables: Array<{ dispose: () => void }> = [domeGeo, domeMat];
  const planeGeo = new THREE.PlaneGeometry(1, 1);
  disposables.push(planeGeo);

  // 收敛柔光条灯亮度至温润丝光区间（1.4–2.6），保留流畅高级的扫光，彻底消除刺眼死白炫光！
  const strips: Array<{
    pos: [number, number, number];
    rot: [number, number, number];
    scale: [number, number];
    color: string;
    intensity: number;
  }> = [
    { pos: [0, 14, 2], rot: [Math.PI / 2, 0, 0], scale: [18, 4.5], color: p.rimStripA, intensity: p.isLight ? 1.5 : 2.1 },
    { pos: [-12, 2, 7], rot: [0, Math.PI / 2.6, 0], scale: [1.5, 24], color: p.rimStripA, intensity: p.isLight ? 1.7 : 2.6 },
    { pos: [12, 4, 5], rot: [0, -Math.PI / 2.5, 0], scale: [1.7, 22], color: p.rimStripB, intensity: p.isLight ? 1.5 : 2.2 },
    { pos: [0, -1, -14], rot: [0, 0, 0], scale: [20, 3.5], color: p.bgCenter, intensity: p.isLight ? 1.1 : 1.5 },
    { pos: [7, 1, 12], rot: [0, -Math.PI * 0.78, 0], scale: [0.95, 20], color: p.rimStripA, intensity: p.isLight ? 1.8 : 2.5 },
    { pos: [-7, -8, 6], rot: [-Math.PI / 3, 0, 0], scale: [16, 2.2], color: p.rimStripB, intensity: 1.35 },
  ];

  for (const s of strips) {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(s.color).multiplyScalar(s.intensity),
      side: THREE.DoubleSide,
      toneMapped: true,
    });
    const m = new THREE.Mesh(planeGeo, mat);
    m.position.set(...s.pos);
    m.rotation.set(...s.rot);
    m.scale.set(s.scale[0], s.scale[1], 1);
    envScene.add(m);
    disposables.push(mat);
  }

  // 温润斜向顶灯圆环（柔和丝光掠过玻璃而不刺眼过曝）
  const ringGeo = new THREE.TorusGeometry(10, 0.22, 12, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: new THREE.Color(p.rimStripA).multiplyScalar(p.isLight ? 1.2 : 1.8),
    toneMapped: true,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(0, 6, -4);
  ring.rotation.set(Math.PI / 3, 0.3, 0);
  envScene.add(ring);
  disposables.push(ringGeo, ringMat);

  const rt = pmrem.fromScene(envScene, 0.035);
  pmrem.dispose();
  disposables.forEach((d) => d.dispose());
  return rt.texture;
}

const cache = new Map<ArtStudioId, ArtStudioEnv>();

export function getArtStudio(renderer: THREE.WebGLRenderer, id: ArtStudioId): ArtStudioEnv {
  const cached = cache.get(id);
  if (cached) return cached;

  const palette = STUDIO_PALETTES[id];
  const backgroundTexture = createArtBackdropTexture(palette);
  const envMap = createArtEnvMap(renderer, palette);

  const env: ArtStudioEnv = {
    id,
    backgroundTexture,
    envMap,
    exposure: palette.exposure,
    isLight: palette.isLight,
    dispose: () => {
      backgroundTexture.dispose();
      envMap.dispose();
    },
  };
  cache.set(id, env);
  return env;
}

export function preloadArtStudios(renderer: THREE.WebGLRenderer): void {
  (Object.keys(STUDIO_PALETTES) as ArtStudioId[]).forEach((id) => getArtStudio(renderer, id));
}

export function disposeArtStudios(): void {
  cache.forEach((env) => env.dispose());
  cache.clear();
}
