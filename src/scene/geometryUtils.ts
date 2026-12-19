import * as THREE from 'three';

/**
 * 计算超椭圆（Squircle）轮廓点集
 * iPhone 机身与镜头岛采用连续曲率圆角，用超椭圆近似比普通圆弧拥有更顺滑的边缘高光反射
 */
function sampleSquirclePoints(
  width: number,
  height: number,
  cornerRadius: number,
  segmentsPerCorner = 18,
  exponent = 4.2,
): THREE.Vector2[] {
  const hw = width / 2;
  const hh = height / 2;
  const r = Math.min(cornerRadius, hw * 0.98, hh * 0.98);
  const points: THREE.Vector2[] = [];

  // 四个角的中心坐标与起始角度（逆时针）
  const corners = [
    { cx: hw - r, cy: hh - r, start: 0, end: Math.PI / 2 },
    { cx: -hw + r, cy: hh - r, start: Math.PI / 2, end: Math.PI },
    { cx: -hw + r, cy: -hh + r, start: Math.PI, end: (3 * Math.PI) / 2 },
    { cx: hw - r, cy: -hh + r, start: (3 * Math.PI) / 2, end: Math.PI * 2 },
  ];

  const invExp = 2 / exponent;

  for (const corner of corners) {
    for (let i = 0; i <= segmentsPerCorner; i++) {
      const t = i / segmentsPerCorner;
      const angle = corner.start + (corner.end - corner.start) * t;
      const ca = Math.cos(angle);
      const sa = Math.sin(angle);
      // 保留符号并应用超椭圆幂次，形成平滑曲率过渡
      const x = corner.cx + Math.sign(ca) * Math.pow(Math.abs(ca), invExp) * r;
      const y = corner.cy + Math.sign(sa) * Math.pow(Math.abs(sa), invExp) * r;
      points.push(new THREE.Vector2(x, y));
    }
  }

  return points;
}

/** 创建连续曲率圆角矩形 Shape */
export function createSquircleShape(
  width: number,
  height: number,
  radius: number,
  segmentsPerCorner = 18,
  exponent = 3.8,
): THREE.Shape {
  const pts = sampleSquirclePoints(width, height, radius, segmentsPerCorner, exponent);
  const shape = new THREE.Shape(pts);
  shape.closePath();
  return shape;
}

/** 创建带圆角内孔的环形 Path（用于金属中框、屏幕黑边、镜头装饰框） */
export function createSquircleHole(
  width: number,
  height: number,
  radius: number,
  segmentsPerCorner = 18,
  exponent = 3.8,
): THREE.Path {
  const pts = sampleSquirclePoints(width, height, radius, segmentsPerCorner, exponent);
  // 内孔方向需与外轮廓相反（顺时针）以确保 triangulate 正确
  pts.reverse();
  const path = new THREE.Path(pts);
  path.closePath();
  return path;
}

/** 创建中框截面 Shape（外圆角矩形减去内圆角矩形） */
export function createFrameShape(
  outerW: number,
  outerH: number,
  outerR: number,
  wall: number,
  segmentsPerCorner = 20,
): THREE.Shape {
  const shape = createSquircleShape(outerW, outerH, outerR, segmentsPerCorner, 4.0);
  const innerW = outerW - wall * 2;
  const innerH = outerH - wall * 2;
  const innerR = Math.max(0.15, outerR - wall * 0.92);
  const hole = createSquircleHole(innerW, innerH, innerR, segmentsPerCorner, 4.0);
  shape.holes.push(hole);
  return shape;
}

/** 创建普通圆角胶囊 Shape（用于侧边按钮、灵动岛、电池条等） */
export function createCapsuleShape(width: number, height: number, radius: number): THREE.Shape {
  const r = Math.min(radius, width / 2, height / 2);
  const hw = width / 2;
  const hh = height / 2;
  const shape = new THREE.Shape();

  shape.moveTo(-hw + r, -hh);
  shape.lineTo(hw - r, -hh);
  shape.quadraticCurveTo(hw, -hh, hw, -hh + r);
  shape.lineTo(hw, hh - r);
  shape.quadraticCurveTo(hw, hh, hw - r, hh);
  shape.lineTo(-hw + r, hh);
  shape.quadraticCurveTo(-hw, hh, -hw, hh - r);
  shape.lineTo(-hw, -hh + r);
  shape.quadraticCurveTo(-hw, -hh, -hw + r, -hh);
  shape.closePath();
  return shape;
}

/**
 * 封装带倒角的居中拉伸几何体
 * 所有几何体默认在 Z 轴方向以 0 为中心对称分布，方便多层装配与爆炸拆解定位
 */
export function createCenteredExtrude(
  shape: THREE.Shape,
  options: {
    depth: number;
    bevelSize?: number;
    bevelThickness?: number;
    bevelSegments?: number;
    curveSegments?: number;
  },
): THREE.ExtrudeGeometry {
  const {
    depth,
    bevelSize = 0.03,
    bevelThickness = 0.03,
    bevelSegments = 5,
    curveSegments = 24,
  } = options;

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelSize > 0 && bevelThickness > 0,
    bevelSize,
    bevelThickness,
    bevelSegments,
    curveSegments,
  });

  // 居中 Z 轴，使层厚中心落于 z = 0
  geo.translate(0, 0, -depth / 2);
  geo.computeVertexNormals();
  return geo;
}

/**
 * 为平面/圆角 Shape 生成归一化 UV（0~1），使 Canvas 贴图精确铺满机身正面或背面
 */
export function applyPlanarUV(
  geometry: THREE.BufferGeometry,
  width: number,
  height: number,
): THREE.BufferGeometry {
  const pos = geometry.attributes.position;
  const uv = new Float32Array(pos.count * 2);

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    uv[i * 2] = (x + width / 2) / width;
    uv[i * 2 + 1] = (y + height / 2) / height;
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return geometry;
}
