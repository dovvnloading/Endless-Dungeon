import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three';
import { hash3 } from './voxel';

export type SurfaceFamily = 'stone' | 'wood' | 'metal' | 'bone';
export interface SurfaceMaps { albedo: CanvasTexture; normal: CanvasTexture; roughness: CanvasTexture; dispose(): void }
const SIZE = 256;
const TAU = Math.PI * 2;
const clamp = (value: number) => Math.max(0, Math.min(1, value));

/** Canvas rows run downwards, opposite the texture's positive V direction. */
export function heightNormals(heights: Float32Array, size: number, strength: number): Uint8ClampedArray {
  if (!Number.isInteger(size) || size < 2 || heights.length !== size * size || !Number.isFinite(strength) || strength < 0)
    throw new Error('Normal-map height data must be square with a finite, non-negative strength.');
  const normal = new Uint8ClampedArray(size * size * 4);
  const at = (x: number, y: number) => heights[((y + size) % size) * size + (x + size) % size];
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const nx = (at(x - 1, y) - at(x + 1, y)) * strength;
    const ny = (at(x, y + 1) - at(x, y - 1)) * strength;
    const length = Math.sqrt(nx * nx + ny * ny + 1), i = (y * size + x) * 4;
    normal[i] = (nx / length * 0.5 + 0.5) * 255; normal[i + 1] = (ny / length * 0.5 + 0.5) * 255;
    normal[i + 2] = (1 / length * 0.5 + 0.5) * 255; normal[i + 3] = 255;
  }
  return normal;
}

/** Periodic noise keeps generated material maps seamless at the UV boundary. */
function noise(x: number, y: number, frequency: number, seed: number): number {
  const gx = x * frequency, gy = y * frequency, ix = Math.floor(gx), iy = Math.floor(gy);
  const fx = gx - ix, fy = gy - iy, sx = fx * fx * (3 - 2 * fx), sy = fy * fy * (3 - 2 * fy);
  const sample = (a: number, b: number) => hash3((a % frequency + frequency) % frequency, (b % frequency + frequency) % frequency, seed);
  const a = sample(ix, iy) * (1 - sx) + sample(ix + 1, iy) * sx;
  const b = sample(ix, iy + 1) * (1 - sx) + sample(ix + 1, iy + 1) * sx;
  return a * (1 - sy) + b * sy;
}

function texture(bytes: Uint8ClampedArray, color = false): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = canvas.height = SIZE;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('A canvas context is required for material construction.');
  const pixels = context.createImageData(SIZE, SIZE); pixels.data.set(bytes); context.putImageData(pixels, 0, 0);
  const result = new CanvasTexture(canvas); result.wrapS = result.wrapT = RepeatWrapping; result.anisotropy = 8;
  if (color) result.colorSpace = SRGBColorSpace;
  return result;
}

/** Original, coordinated albedo, tangent normal, and roughness for physical wear. */
export function createSurfaceMaps(family: SurfaceFamily): SurfaceMaps {
  const heights = new Float32Array(SIZE * SIZE);
  const albedo = new Uint8ClampedArray(SIZE * SIZE * 4), roughness = new Uint8ClampedArray(SIZE * SIZE * 4);
  for (let py = 0; py < SIZE; py++) for (let px = 0; px < SIZE; px++) {
    const x = px / SIZE, y = py / SIZE;
    const broad = noise(x, y, 4, 19), middle = noise(x, y, 16, 43), fine = noise(x, y, 64, 71), pore = hash3(px, py, 113);
    let height = 0.5, shade = 0.84, surfaceRoughness = 0.88, warm = 0;
    if (family === 'stone') {
      const strata = Math.sin(y * TAU * 5 + broad * 4) * 0.5 + 0.5;
      const fissure = Math.max(0, 1 - Math.abs(middle - 0.43) / 0.025) * Math.max(0, broad - 0.38);
      const pit = pore > 0.988 ? (pore - 0.988) * 13 : 0;
      height = broad * 0.24 + middle * 0.33 + fine * 0.18 + strata * 0.05 - fissure * 0.33 - pit;
      shade = 0.72 + broad * 0.17 + middle * 0.09 + fine * 0.055 - fissure * 0.2 - pit * 0.13;
      surfaceRoughness = 0.72 + broad * 0.22 + fissure * 0.06; warm = (broad - 0.5) * 7;
    } else if (family === 'wood') {
      const grain = Math.sin(x * TAU * 18 + broad * 5 + Math.sin(y * TAU * 2) * 0.45) * 0.5 + 0.5;
      const split = Math.pow(1 - grain, 12) * (0.4 + middle * 0.6);
      height = grain * 0.13 + middle * 0.09 + fine * 0.08 - split * 0.19;
      shade = 0.7 + grain * 0.13 + broad * 0.13 - split * 0.18; surfaceRoughness = 0.8 + broad * 0.16; warm = 10;
    } else if (family === 'metal') {
      const hammer = noise(x, y, 32, 31), patina = Math.max(0, broad - 0.52) * 2.3;
      height = hammer * 0.085 + fine * 0.025 + pore * 0.007;
      shade = 0.86 + hammer * 0.085 - patina * 0.19; surfaceRoughness = 0.42 + middle * 0.2 + patina * 0.35; warm = patina * 11;
    } else {
      const fibre = Math.sin(x * TAU * 24 + broad * 3) * 0.5 + 0.5;
      height = middle * 0.08 + fine * 0.05 + fibre * 0.035;
      shade = 0.84 + broad * 0.1 + middle * 0.05; surfaceRoughness = 0.72 + broad * 0.2; warm = 5;
    }
    const index = py * SIZE + px, offset = index * 4, value = Math.round(clamp(shade) * 255);
    heights[index] = height;
    albedo[offset] = value + warm; albedo[offset + 1] = value; albedo[offset + 2] = value - warm; albedo[offset + 3] = 255;
    roughness[offset] = roughness[offset + 1] = roughness[offset + 2] = Math.round(clamp(surfaceRoughness) * 255); roughness[offset + 3] = 255;
  }
  const strength = family === 'stone' ? 4 : family === 'wood' ? 3 : 2.5;
  const normal = heightNormals(heights, SIZE, strength);
  const maps = { albedo: texture(albedo, true), normal: texture(normal), roughness: texture(roughness) };
  return { ...maps, dispose: () => Object.values(maps).forEach(map => map.dispose()) };
}
