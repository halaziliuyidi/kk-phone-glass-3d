import * as THREE from 'three';
import { GLASS_DIM } from '../types/config';
import {
  applyPlanarUV,
  createCapsuleShape,
  createCenteredExtrude,
  createFrameShape,
  createSquircleShape,
} from './geometryUtils';

export interface GlassPhoneAssembly {
  root: THREE.Group;
  /** 可接收 Raycast 点击的透明 UI 屏幕平面 */
  uiPlane: THREE.Mesh;
  /** 更新玻璃材质参数 */
  setGlassParams: (roughness: number, thickness: number, iridescence: number) => void;
  /** 切换纯净工业设计模式（隐藏所有 App UI，仅展示精雕水晶玻璃本体与 KK 内雕徽标） */
  setPureDesignMode: (pure: boolean) => void;
  /** 精细控制：正面主界面显隐 & 背面 KK 内雕显隐 */
  setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => void;
  /** 直接控制整机三轴旋转（供快闪宣传片编排炫酷 3D 旋转动画） */
  setRotation: (rx: number, ry: number, rz: number) => void;
  dispose: () => void;
}

/** 创建背面若隐若现的水晶激光内雕 KK 徽标纹理（2048×2048 超清矢量级锐利） */
function createEngravedLogoTexture(): THREE.CanvasTexture {
  const size = 2048;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);
  ctx.scale(4, 4);
  const logical = 512;

  // 极简高定圆环外框
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.46)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(logical / 2, logical / 2 - 22, 128, 0, Math.PI * 2);
  ctx.stroke();

  // 极简几何 KK 字母雕刻
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.62)';
  ctx.font = '700 132px -apple-system, "SF Pro Display", "Helvetica Neue", sans-serif';
  ctx.fillText('KK', logical / 2, logical / 2 - 18);

  // 极细副标
  ctx.fillStyle = 'rgba(255, 255, 255, 0.48)';
  ctx.font = '500 28px -apple-system, "SF Pro Display", sans-serif';
  ctx.fillText('K K  P H O N E', logical / 2, logical / 2 + 162);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = 16;
  return tex;
}

/**
 * 构建电影级写实超薄全透明水晶玻璃 KK Phone
 * 强化物理玻璃厚度折射、Three.js 原生彩虹色散 (dispersion)、双层 CNC 钻石棱边、
 * 一体化侧边触控微槽、蓝宝石微孔镜头与激光内雕 KK 徽标！
 */
export function buildGlassPhone(
  osTexture: THREE.Texture,
  initialRoughness: number,
  initialThickness: number,
  initialIridescence: number,
): GlassPhoneAssembly {
  const root = new THREE.Group();
  root.name = 'kk-phone-glass-slab';

  const { width, height, cornerRadius, screenWidth, screenHeight } = GLASS_DIM;
  // 略微加厚至视觉极具雕塑感的光学水晶块 (总厚 ~0.46)，让折射切面和双层反光棱一眼震撼！
  const coreDepth = 0.3;
  const bevelSize = 0.056;
  const bevelThickness = 0.072;

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    geometries.push(g);
    return g;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  // 1. 整块精雕超白水晶玻璃主体（开启原生彩虹色散 dispersion!）
  const bodyShape = createSquircleShape(width, height, cornerRadius, 32, 4.2);
  const bodyGeo = trackGeo(
    createCenteredExtrude(bodyShape, {
      depth: coreDepth,
      bevelSize,
      bevelThickness,
      bevelSegments: 12,
      curveSegments: 32,
    }),
  );

  const glassMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: new THREE.Color('#f7fcff'),
      metalness: 0.0,
      roughness: initialRoughness,
      transmission: 1.0,
      ior: 1.52,
      thickness: Math.max(0.85, initialThickness * 1.4),
      // 原生色散：在光线穿过玻璃边缘与斜射光刃时析出高级水晶微彩虹！
      dispersion: 0.85,
      attenuationColor: new THREE.Color('#d2f0e8'),
      attenuationDistance: 4.5,
      specularIntensity: 0.68,
      specularColor: new THREE.Color('#f0f6fc'),
      reflectivity: 0.78,
      // 抗反射光学镀膜感：保留丝滑柔和的扫光反射，杜绝刺眼眩光遮挡文字
      clearcoat: 0.72,
      clearcoatRoughness: 0.048,
      iridescence: initialIridescence,
      iridescenceIOR: 1.46,
      iridescenceThicknessRange: [180, 520],
      envMapIntensity: 1.05,
      side: THREE.FrontSide,
    }),
  );

  const bodyMesh = new THREE.Mesh(bodyGeo, glassMat);
  root.add(bodyMesh);

  // 2. 前后双层 CNC 钻石抛光折射棱边（让玻璃厚度与轮廓在任何深/浅纯色影棚下都锐利闪耀！）
  const outerRimShape = createFrameShape(width + 0.085, height + 0.085, cornerRadius + 0.04, 0.04, 32);
  const rimGeo = trackGeo(
    createCenteredExtrude(outerRimShape, {
      depth: 0.036,
      bevelSize: 0.014,
      bevelThickness: 0.014,
      bevelSegments: 4,
      curveSegments: 32,
    }),
  );
  const rimMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#e8faf5',
      metalness: 0.82,
      roughness: 0.05,
      transparent: true,
      opacity: 0.42,
      clearcoat: 0.8,
      clearcoatRoughness: 0.04,
      iridescence: 0.52,
      iridescenceIOR: 1.48,
      envMapIntensity: 1.32,
    }),
  );
  const frontRim = new THREE.Mesh(rimGeo, rimMat);
  frontRim.position.z = coreDepth / 2 + bevelThickness * 0.55;
  frontRim.renderOrder = 2;
  root.add(frontRim);

  const backRim = new THREE.Mesh(rimGeo, rimMat);
  backRim.position.z = -(coreDepth / 2 + bevelThickness * 0.55);
  backRim.renderOrder = 2;
  root.add(backRim);

  // 3. 极简一体化工业设计侧边微棱按钮与底部精密接口凹槽
  const btnMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#dceae6',
      metalness: 0.88,
      roughness: 0.14,
      transparent: true,
      opacity: 0.6,
      clearcoat: 0.75,
      envMapIntensity: 1.25,
    }),
  );

  const makeEdgeButton = (len: number, thick = 0.11, protrude = 0.07): THREE.Mesh => {
    const s = createCapsuleShape(thick, len, thick * 0.45);
    const g = trackGeo(
      createCenteredExtrude(s, {
        depth: protrude,
        bevelSize: 0.012,
        bevelThickness: 0.012,
        bevelSegments: 3,
      }),
    );
    g.rotateY(Math.PI / 2);
    return new THREE.Mesh(g, btnMat);
  };

  // 右侧电源按键
  const powerBtn = makeEdgeButton(1.85);
  powerBtn.position.set(width / 2 + bevelSize + 0.015, 2.35, 0);
  root.add(powerBtn);

  // 左侧操作键 + 音量加减
  const actionBtn = makeEdgeButton(0.68);
  actionBtn.position.set(-(width / 2 + bevelSize + 0.015), 3.85, 0);
  root.add(actionBtn);

  const volUp = makeEdgeButton(1.18);
  volUp.position.set(-(width / 2 + bevelSize + 0.015), 2.38, 0);
  root.add(volUp);

  const volDown = makeEdgeButton(1.18);
  volDown.position.set(-(width / 2 + bevelSize + 0.015), 0.92, 0);
  root.add(volDown);

  // 底部极细 USB-C 一体化金属微环与声学微孔
  const portGeo = trackGeo(
    createCenteredExtrude(createCapsuleShape(1.02, 0.19, 0.085), {
      depth: 0.04,
      bevelSize: 0.008,
      bevelThickness: 0.008,
      bevelSegments: 2,
    }),
  );
  portGeo.rotateX(Math.PI / 2);
  const portMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#4e5b68',
      metalness: 0.9,
      roughness: 0.25,
    }),
  );
  const usbPort = new THREE.Mesh(portGeo, portMat);
  usbPort.position.set(0, -(height / 2 + bevelSize + 0.012), 0);
  root.add(usbPort);

  const holeGeo = trackGeo(new THREE.CylinderGeometry(0.042, 0.042, 0.05, 12));
  for (let i = 0; i < 4; i++) {
    const hR = new THREE.Mesh(holeGeo, portMat);
    hR.position.set(1.15 + i * 0.22, -(height / 2 + bevelSize + 0.01), 0);
    root.add(hR);
    const hL = new THREE.Mesh(holeGeo, portMat);
    hL.position.set(-1.15 - i * 0.22, -(height / 2 + bevelSize + 0.01), 0);
    root.add(hL);
  }

  // 4. 顶部多层蓝宝石微孔前置镜头（双面精致对称）
  const camY = height / 2 - 0.66;
  const camHoleGeo = trackGeo(new THREE.CylinderGeometry(0.16, 0.16, coreDepth + bevelThickness * 1.48, 32));
  camHoleGeo.rotateX(Math.PI / 2);
  const camHoleMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#0a0d14',
      metalness: 0.5,
      roughness: 0.28,
    }),
  );
  const camHole = new THREE.Mesh(camHoleGeo, camHoleMat);
  camHole.position.set(0, camY, 0);
  root.add(camHole);

  const camRingGeo = trackGeo(new THREE.TorusGeometry(0.172, 0.02, 16, 40));
  const camRingMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: '#9aa8b8',
      metalness: 0.96,
      roughness: 0.16,
      envMapIntensity: 2.2,
    }),
  );
  const camRingFront = new THREE.Mesh(camRingGeo, camRingMat);
  camRingFront.position.set(0, camY, coreDepth / 2 + bevelThickness + 0.01);
  root.add(camRingFront);

  const camRingBack = new THREE.Mesh(camRingGeo, camRingMat);
  camRingBack.position.set(0, camY, -(coreDepth / 2 + bevelThickness + 0.01));
  root.add(camRingBack);

  const camLensGeo = trackGeo(new THREE.SphereGeometry(0.125, 24, 16, 0, Math.PI * 2, 0, Math.PI * 0.45));
  camLensGeo.rotateX(Math.PI / 2);
  const camLensMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: '#0d1e3b',
      metalness: 0.35,
      roughness: 0.02,
      clearcoat: 1.0,
      iridescence: 1.0,
      iridescenceIOR: 1.52,
      iridescenceThicknessRange: [260, 560],
      envMapIntensity: 2.6,
    }),
  );
  const camLensFront = new THREE.Mesh(camLensGeo, camLensMat);
  camLensFront.position.set(0, camY, coreDepth / 2 + bevelThickness - 0.072);
  root.add(camLensFront);

  // 5. 水晶激光雕刻 KK 徽标（双面精致若隐若现，仅在纯净工业设计模式下显示）
  const logoTex = createEngravedLogoTexture();
  const logoGeo = trackGeo(new THREE.PlaneGeometry(3.5, 3.5));
  const logoMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: logoTex,
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      depthTest: true,
      side: THREE.FrontSide,
    }),
  );
  const logoFront = new THREE.Mesh(logoGeo, logoMat);
  logoFront.position.set(0, 0.25, coreDepth / 2 + bevelThickness + 0.016);
  logoFront.renderOrder = 3;
  logoFront.visible = false;
  root.add(logoFront);

  const logoBack = new THREE.Mesh(logoGeo, logoMat);
  logoBack.position.set(0, 0.25, -(coreDepth / 2 + bevelThickness + 0.016));
  logoBack.rotation.y = Math.PI;
  logoBack.renderOrder = 3;
  logoBack.visible = false;
  root.add(logoBack);

  // 6. 交互模式用的全息透明 OS UI 图层（宣传片纯工业设计模式下完全隐藏）
  const uiShape = createSquircleShape(screenWidth, screenHeight, cornerRadius - 0.08, 24, 4.2);
  const uiGeo = trackGeo(new THREE.ShapeGeometry(uiShape, 24));
  applyPlanarUV(uiGeo, screenWidth, screenHeight);
  const uiMat = trackMat(
    new THREE.MeshBasicMaterial({
      map: osTexture,
      transparent: true,
      depthWrite: false,
      toneMapped: false,
      // 仅正面渲染，防止 180°/360° 翻转到背面时出现镜像文字穿帮！
      side: THREE.FrontSide,
    }),
  );
  const uiPlane = new THREE.Mesh(uiGeo, uiMat);
  uiPlane.position.z = coreDepth / 2 + bevelThickness + 0.022;
  uiPlane.renderOrder = 3;
  root.add(uiPlane);

  return {
    root,
    uiPlane,
    setGlassParams: (roughness: number, thickness: number, iridescence: number) => {
      glassMat.roughness = roughness;
      glassMat.thickness = Math.max(0.75, thickness * 1.35);
      glassMat.iridescence = iridescence;
      glassMat.needsUpdate = true;
    },
    setPureDesignMode: (pure: boolean) => {
      uiPlane.visible = !pure;
      logoFront.visible = pure;
      logoBack.visible = pure;
    },
    setPromoFaces: (showHomeUI: boolean, showFrontLogo: boolean, showBackLogo: boolean) => {
      uiPlane.visible = showHomeUI;
      logoFront.visible = showFrontLogo;
      logoBack.visible = showBackLogo;
    },
    setRotation: (rx: number, ry: number, rz: number) => {
      root.rotation.set(rx, ry, rz);
    },
    dispose: () => {
      logoTex.dispose();
      geometries.forEach((g) => g.dispose());
      materials.forEach((m) => m.dispose());
    },
  };
}
