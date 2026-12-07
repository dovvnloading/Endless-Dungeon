import { Color, DoubleSide, MeshStandardMaterial, Vector2 } from 'three';
import { createSurfaceMaps, type SurfaceMaps } from './material-textures';

export interface MaterialSet {
  stone: MeshStandardMaterial; darkStone: MeshStandardMaterial; floor: MeshStandardMaterial;
  metal: MeshStandardMaterial; gold: MeshStandardMaterial; wood: MeshStandardMaterial;
  bone: MeshStandardMaterial; glass: MeshStandardMaterial; ember: MeshStandardMaterial;
  ash: MeshStandardMaterial; cloth: MeshStandardMaterial;
  dispose(): void;
}

export function createMaterials(stoneColor: number, secondary: number, glow: number, wet: boolean): MaterialSet {
  const stone = createSurfaceMaps('stone'), wood = createSurfaceMaps('wood'), metal = createSurfaceMaps('metal'), bone = createSurfaceMaps('bone');
  const surface = (maps: SurfaceMaps, strength = 1) => ({ map: maps.albedo, normalMap: maps.normal, normalScale: new Vector2(strength, strength), roughnessMap: maps.roughness });
  const materials = {
    stone: new MeshStandardMaterial({ ...surface(stone, 0.8), color: stoneColor, roughness: wet ? 0.68 : 1 }),
    darkStone: new MeshStandardMaterial({ ...surface(stone, 0.65), color: new Color(stoneColor).multiplyScalar(0.52), roughness: wet ? 0.57 : 0.96 }),
    floor: new MeshStandardMaterial({ ...surface(stone, 0.48), color: new Color(stoneColor).multiplyScalar(0.87), roughness: wet ? 0.34 : 0.86 }),
    metal: new MeshStandardMaterial({ ...surface(metal, 0.55), color: 0x42494c, roughness: 0.8, metalness: 0.9 }),
    gold: new MeshStandardMaterial({ ...surface(metal, 0.38), color: 0xb29a64, roughness: 0.69, metalness: 0.92 }),
    wood: new MeshStandardMaterial({ ...surface(wood, 0.75), color: 0x45352c, roughness: 1 }),
    bone: new MeshStandardMaterial({ ...surface(bone, 0.65), color: 0xb3b0a0, roughness: 1 }),
    glass: new MeshStandardMaterial({ color: secondary, roughness: 0.22, metalness: 0.4, emissive: secondary, emissiveIntensity: 0.14 }),
    ember: new MeshStandardMaterial({ color: glow, emissive: glow, emissiveIntensity: 3.2, roughness: 0.5 }),
    ash: new MeshStandardMaterial({ ...surface(stone, 0.2), color: new Color(stoneColor).lerp(new Color(0xb5b5a8), 0.3), roughness: 1 }),
    cloth: new MeshStandardMaterial({ ...surface(wood, 0.15), color: 0x29333c, roughness: 1, side: DoubleSide }),
  };
  return { ...materials, dispose: () => { Object.values(materials).forEach(material => material.dispose()); [stone, wood, metal, bone].forEach(maps => maps.dispose()); } };
}
