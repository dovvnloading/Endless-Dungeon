import type { LegendaryPotion } from '../game/legendary-potions';
import { VoxelVolume } from './voxel';

// Authored vessel profiles, normalized from foot to shoulder. Seven silhouettes:
// globe, pear, ampoule, hexagonal decanter, reliquary, flask, and bell.
const PROFILES = [
  [0.42, 0.83, 1.00, 0.94, 0.48, 0.28],
  [0.35, 0.87, 1.00, 0.75, 0.39, 0.24],
  [0.56, 0.70, 0.72, 0.68, 0.52, 0.24],
  [0.84, 0.96, 0.96, 0.91, 0.61, 0.24],
  [0.83, 0.87, 0.88, 0.87, 0.74, 0.28],
  [0.54, 0.90, 0.96, 0.89, 0.36, 0.23],
  [0.98, 0.98, 0.78, 0.57, 0.40, 0.24],
] as const;
const WIDTHS = [0.18, 0.18, 0.115, 0.18, 0.165, 0.19, 0.17] as const;
const DEPTH = [0.87, 0.78, 0.95, 0.8, 0.62, 0.55, 0.91] as const;
const HEIGHT = [0.47, 0.53, 0.59, 0.51, 0.51, 0.48, 0.54] as const;
const METALS = [0xb99b62, 0x72918a, 0xa87545, 0xc3b99a, 0x8c9a61, 0xa5a8c0, 0xc8a66b] as const;
const DARK_METALS = [0x53432c, 0x354b48, 0x57362b, 0x625e50, 0x49543a, 0x46435f, 0x5a4031] as const;
const M = { enamel: 1, metal: 2, dark: 3, stopper: 4, inlay: 5 } as const;

/** Fine-voxel opaque glazed vessels, not fake transparent glass. Actual geometry is
 * reused in world loot and CPU-rendered inventory portraits. All pieces join the body. */
export function createPotionSculpt(potion: LegendaryPotion) {
  const shape = potion.shape;
  const profile = PROFILES[shape]!;
  const h = HEIGHT[shape]!, w = WIDTHS[shape]!, depth = DEPTH[shape]!;
  const volume = new VoxelVolume([-0.24, 0, -0.23], [0.24, 0.64, 0.23], 0.012);
  const cross = (x: number, z: number) => {
    const a = Math.abs(x), b = Math.abs(z / depth);
    return shape === 3 || shape === 4 ? Math.max(a, b, (a + b) * 0.72) : Math.hypot(a, b);
  };
  const bodyRadius = (t: number) => {
    const u = Math.max(0, Math.min(5, (t - 0.07) / 0.72 * 5));
    const i = Math.min(4, Math.floor(u));
    return w * (profile[i]! + (profile[i + 1]! - profile[i]!) * (u - i));
  };
  const insideBody = (x: number, y: number, z: number) =>
    y >= h * 0.07 && y <= h * 0.79 && cross(x, z) <= bodyRadius(y / h);
  volume.fill(insideBody, M.enamel);
  // Foot, upper shoulder collar, continuous neck, broad lip, fitted stopper.
  volume.fill((x, y, z) => y >= h * 0.025 && y <= h * 0.13 && cross(x, z) <= w * Math.max(0.52, profile[0]!), M.dark);
  volume.fill((x, y, z) => y >= h * 0.09 && y <= h * 0.15 && cross(x, z) <= bodyRadius(y / h) + 0.008, M.metal);
  volume.fill((x, y, z) => y >= h * 0.75 && y <= h * 0.91 && cross(x, z) <= w * 0.30, M.dark);
  volume.fill((x, y, z) => y >= h * 0.865 && y <= h * 0.925 && cross(x, z) <= w * 0.40, M.metal);
  volume.fill((x, y, z) => y >= h * 0.91 && y <= h * 0.98 && cross(x, z) <= w * 0.26, M.stopper);
  // Four distinct fittings: raised girdle, ribbed cage, shoulder bands, or central lozenge.
  const trim = potion.trim;
  volume.fill((x, y, z) => {
    const t = y / h, r = cross(x, z);
    if (t < 0.16 || t > 0.76 || r < bodyRadius(t) - 0.017 || r > bodyRadius(t) + 0.009) return false;
    if (trim === 0) return Math.abs(t - 0.29) < 0.045 || Math.abs(t - 0.64) < 0.035;
    if (trim === 1) return Math.abs(Math.sin(Math.atan2(z / depth, x) * 4)) < 0.19 || Math.abs(t - 0.24) < 0.035;
    if (trim === 2) return Math.abs(t - 0.22) < 0.03 || Math.abs(t - 0.69) < 0.045;
    return Math.abs(t - 0.41) < 0.025 || Math.abs(t - 0.59) < 0.025;
  }, M.metal);
  // Readable front/back hallmark cut into the glazed body, rather than floating geometry.
  volume.fill((x, y, z) => {
    const t = y / h, r = cross(x, z);
    if (t < 0.29 || t > 0.64 || r < bodyRadius(t) - 0.016 || r > bodyRadius(t) + 0.006 || Math.abs(z) < depth * bodyRadius(t) * 0.78) return false;
    const u = Math.abs(x) / w, v = Math.abs(t - 0.46);
    if (potion.role === 'renewal') return (u < 0.075 && v < 0.13) || (u < 0.34 && v < 0.028);
    if (potion.role === 'ward') return u + v * 2.5 > 0.31 && u + v * 2.5 < 0.46;
    if (potion.role === 'ember') return u < (0.13 - v * 0.65) || (t < 0.45 && u < 0.27 - v * 1.2);
    if (potion.role === 'tempo') return Math.abs(u - v * 2.3) < 0.09;
    return Math.abs(u + v * 2.4 - 0.29) < 0.08 || u < 0.06;
  }, M.inlay);
  const surfaces = [
    { color: potion.color, roughness: 0.32, metalness: 0.06, emission: 0.055 },
    { color: METALS[potion.chapter]!, roughness: 0.32, metalness: 0.82, emission: 0 },
    { color: DARK_METALS[potion.chapter]!, roughness: 0.58, metalness: 0.76, emission: 0 },
    { color: 0x69513a, roughness: 0.92, metalness: 0.02, emission: 0 },
    { color: 0xf3df9e, roughness: 0.38, metalness: 0.58, emission: 0.13 },
  ];
  return { volume, surfaces };
}
