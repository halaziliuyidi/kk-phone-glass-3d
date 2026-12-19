import * as THREE from 'three';
import type { BackdropId } from '../types/config';

const BACKDROP_SPECS: Record<
  BackdropId,
  {
    url: string;
    rotationY: number;
    exposure: number;
  }
> = {
  meadow: {
    url: '/backdrops/meadow_opt.jpg',
    rotationY: Math.PI * 0.72,
    exposure: 1.0,
  },
  shop: {
    url: '/backdrops/shop_opt.jpg',
    rotationY: Math.PI * 0.08,
    exposure: 1.0,
  },
  'city-night': {
    url: '/backdrops/city_night_opt.jpg',
    rotationY: Math.PI * 1.56,
    exposure: 1.08,
  },
};

export interface LoadedBackdrop {
  id: BackdropId;
  backgroundTexture: THREE.Texture;
  envMap: THREE.Texture;
  rotationY: number;
  exposure: number;
  dispose: () => void;
}

const loader = new THREE.TextureLoader();
const cache = new Map<BackdropId, Promise<LoadedBackdrop>>();

/**
 * 加载并缓存真实 4K Equirectangular 360° 全景照片及 PMREM 反射贴图
 * 缓存后在快闪宣传片高速切换三大场景时可实现 0ms 瞬切无闪烁
 */
export function loadBackdropEnvironment(
  renderer: THREE.WebGLRenderer,
  id: BackdropId,
): Promise<LoadedBackdrop> {
  const existing = cache.get(id);
  if (existing) return existing;

  const spec = BACKDROP_SPECS[id];
  const promise = new Promise<LoadedBackdrop>((resolve, reject) => {
    loader.load(
      spec.url,
      (texture) => {
        texture.mapping = THREE.EquirectangularReflectionMapping;
        texture.colorSpace = THREE.SRGBColorSpace;
        texture.anisotropy = Math.min(renderer.capabilities.getMaxAnisotropy(), 16);
        texture.needsUpdate = true;

        const pmrem = new THREE.PMREMGenerator(renderer);
        pmrem.compileEquirectangularShader();
        const envRT = pmrem.fromEquirectangular(texture);
        pmrem.dispose();

        resolve({
          id,
          backgroundTexture: texture,
          envMap: envRT.texture,
          rotationY: spec.rotationY,
          exposure: spec.exposure,
          dispose: () => {
            texture.dispose();
            envRT.dispose();
          },
        });
      },
      undefined,
      (err) => {
        cache.delete(id);
        reject(err);
      },
    );
  });

  cache.set(id, promise);
  return promise;
}

/** 后台预加载全部 3 套实景全景，保障宣传片极速爆闪段丝滑无缝 */
export function preloadAllBackdrops(renderer: THREE.WebGLRenderer): Promise<LoadedBackdrop[]> {
  const ids: BackdropId[] = ['meadow', 'shop', 'city-night'];
  return Promise.all(ids.map((id) => loadBackdropEnvironment(renderer, id)));
}

/** 释放全部缓存资源 */
export function disposeBackdropCache(): void {
  for (const promise of cache.values()) {
    promise.then((item) => item.dispose()).catch(() => {});
  }
  cache.clear();
}
