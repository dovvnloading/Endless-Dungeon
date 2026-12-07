import { CanvasTexture, Color, MeshStandardMaterial, RepeatWrapping, SRGBColorSpace } from 'three';
import { hash3 } from './voxel';

export interface MaterialSet {
  stone: MeshStandardMaterial;
  darkStone: MeshStandardMaterial;
  floor: MeshStandardMaterial;
  metal: MeshStandardMaterial;
  gold: MeshStandardMaterial;
  wood: MeshStandardMaterial;
  bone: MeshStandardMaterial;
  glass: MeshStandardMaterial;
  ember: MeshStandardMaterial;
  dispose(): void;
}

/** Original, repeatable mineral grain. No external texture downloads are required. */
function mineralTexture(): CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const data = ctx.createImageData(256, 256);
  const noise = (x: number, y: number, scale: number, seed: number) => {
    const gx = x / scale; const gy = y / scale;
    const ix = Math.floor(gx); const iy = Math.floor(gy);
    const fx = gx - ix; const fy = gy - iy;
    const sx = fx * fx * (3 - 2 * fx); const sy = fy * fy * (3 - 2 * fy);
    const a = hash3(ix, iy, seed) * (1 - sx) + hash3(ix + 1, iy, seed) * sx;
    const b = hash3(ix, iy + 1, seed) * (1 - sx) + hash3(ix + 1, iy + 1, seed) * sx;
    return a * (1 - sy) + b * sy;
  };
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const broad = noise(x, y, 64, 7) * 0.6 + noise(x, y, 16, 3) * 0.4;
    const fine = hash3(x, y, 17);
    const vein = Math.sin(x * 0.045 + Math.sin(y * 0.033) * 4 + noise(x, y, 32, 11) * 3) * 3;
    const value = 163 + broad * 38 + fine * 16 + vein;
    const i = (y * 256 + x) * 4;
    data.data[i] = value;
    data.data[i + 1] = value - 1;
    data.data[i + 2] = value - 3;
    data.data[i + 3] = 255;
  }
  ctx.putImageData(data, 0, 0);
  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

export function createMaterials(stoneColor: number, secondary: number, glow: number, wet: boolean): MaterialSet {
  const grain = mineralTexture();
  const base = { map: grain, bumpMap: grain, bumpScale: 0.025, roughness: wet ? 0.47 : 0.9 };
  const materials = {
    stone: new MeshStandardMaterial({ ...base, color: stoneColor }),
    darkStone: new MeshStandardMaterial({ ...base, color: new Color(stoneColor).multiplyScalar(0.56) }),
    floor: new MeshStandardMaterial({ ...base, color: new Color(stoneColor).multiplyScalar(0.84), roughness: wet ? 0.28 : 0.79, bumpScale: 0.014 }),
    metal: new MeshStandardMaterial({ ...base, color: 0x495459, roughness: 0.46, metalness: 0.82, bumpScale: 0.009 }),
    gold: new MeshStandardMaterial({ ...base, color: 0xa78a51, roughness: 0.4, metalness: 0.87, bumpScale: 0.006 }),
    wood: new MeshStandardMaterial({ ...base, color: 0x3c2b22, roughness: 0.94 }),
    bone: new MeshStandardMaterial({ ...base, color: 0xadad96, roughness: 0.86 }),
    glass: new MeshStandardMaterial({ color: secondary, roughness: 0.25, metalness: 0.5, emissive: secondary, emissiveIntensity: 0.14 }),
    ember: new MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 3.2, roughness: 0.5 }),
  };
  return { ...materials, dispose: () => { for (const material of Object.values(materials)) material.dispose(); grain.dispose(); } };
}
