import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import type { Actor, EnemyKind, Player } from '../game/types';
import { meshVoxels, VoxelVolume } from './voxel';

export type ActorKind = EnemyKind | 'player';
interface RigGeometry { torso: BufferGeometry; head: BufferGeometry; arm: BufferGeometry; leg: BufferGeometry; weapon: BufferGeometry }

const PALETTES: Record<ActorKind, number[]> = {
  player: [0x68757d, 0xb8a171, 0x373036, 0x202b31, 0x9ba9b0],
  husk: [0x797a69, 0x4b4941, 0x353435, 0x292d2d, 0x9d9d85],
  stalker: [0x4a5057, 0x776a52, 0x30282e, 0x21272d, 0x9d9e98],
  acolyte: [0x696171, 0xb2a17c, 0x3b334a, 0x25242f, 0xbdb4b6],
  brute: [0x586067, 0x96876b, 0x4a3330, 0x292b30, 0x7d8a8d],
  boss: [0x5b626b, 0xc4a26a, 0x5b2c33, 0x24242b, 0xb9b7aa],
};

function createRig(kind: ActorKind): RigGeometry {
  const armored = kind !== 'husk';
  const robe = kind === 'acolyte';
  const body = new VoxelVolume([-0.48, 0.72, -0.31], [0.48, 1.6, 0.32], 0.045)
    .ellipsoid(0, 1.14, 0, 0.31, 0.43, 0.23, 3)
    .box(0, 1.27, 0.06, 0.59, 0.48, 0.34, armored ? 1 : 5, 0.09)
    .box(0, 0.87, 0.02, 0.58, 0.16, 0.4, 4, 0.04)
    .box(0, 0.89, 0.235, 0.13, 0.13, 0.07, 2, 0.015)
    .box(0, 1.28, 0.239, 0.065, 0.38, 0.04, 2)
    .box(0, 1.44, 0.21, 0.4, 0.065, 0.07, 2)
    .box(0, 1.06, -0.23, 0.49, 0.76, 0.1, 3, 0.03);
  if (kind === 'boss') body.ellipsoid(0, 1.33, -0.19, 0.4, 0.28, 0.18, 2);
  const head = new VoxelVolume([-0.3, 1.47, -0.27], [0.3, 2.12, 0.3], 0.035)
    .ellipsoid(0, 1.77, 0, 0.215, 0.275, 0.215, armored ? 1 : 5)
    .box(0, 1.76, 0.17, 0.38, 0.11, 0.09, 4, 0.02)
    .box(0, 1.86, 0.16, 0.43, 0.065, 0.1, armored ? 2 : 1, 0.025)
    .box(0, 1.67, 0.18, 0.07, 0.24, 0.09, armored ? 2 : 5, 0.01);
  if (kind === 'boss') {
    for (const x of [-0.21, 0, 0.21]) head.box(x, 2.005, 0.03, 0.07, 0.23, 0.25, 2, 0.015);
  }
  if (robe) head.ellipsoid(0, 1.79, -0.04, 0.27, 0.32, 0.24, 3).box(0, 1.72, 0.2, 0.25, 0.23, 0.08, 4);
  const arm = new VoxelVolume([-0.24, -0.76, -0.2], [0.24, 0.18, 0.24], 0.045)
    .ellipsoid(0, -0.32, 0, 0.12, 0.4, 0.13, 3)
    .ellipsoid(0, -0.03, 0, 0.23, 0.19, 0.21, armored ? 1 : 5)
    .box(0, 0.015, 0.015, 0.36, 0.07, 0.32, 2, 0.02)
    .box(0, -0.48, 0.015, 0.22, 0.27, 0.24, armored ? 1 : 5, 0.055)
    .ellipsoid(0, -0.68, 0.03, 0.12, 0.13, 0.13, 4);
  const leg = new VoxelVolume([-0.22, -0.8, -0.19], [0.22, 0.1, 0.32], 0.045)
    .ellipsoid(0, -0.25, 0, 0.16, 0.35, 0.15, 3)
    .box(0, -0.47, 0.03, 0.25, 0.4, 0.24, armored ? 1 : 5, 0.06)
    .ellipsoid(0, -0.33, 0.14, 0.15, 0.14, 0.085, armored ? 2 : 5)
    .box(0, -0.71, 0.08, 0.29, 0.17, 0.41, 4, 0.045);
  const weapon = new VoxelVolume([-0.27, -0.12, -0.16], [0.27, 1.12, 0.16], 0.028)
    .box(0, 0.08, 0, 0.075, 0.31, 0.075, 3)
    .box(0, 0.25, 0, 0.45, 0.065, 0.11, 2, 0.02)
    .box(0, 0.64, 0, 0.17, 0.75, 0.06, 5, 0.025)
    .box(0, 0.63, -0.02, 0.035, 0.68, 0.06, 2);
  const rig = { torso: meshVoxels(body), head: meshVoxels(head), arm: meshVoxels(arm), leg: meshVoxels(leg), weapon: meshVoxels(weapon) };
  // Bake albedo and physical surface parameters into vertices. One draw per limb
  // retains separate cloth/steel/brass responses without five material draws.
  for (const geometry of Object.values(rig)) {
    const colors = geometry.getAttribute('color');
    const indices = geometry.index!;
    const materialIds = new Uint8Array(colors.count);
    for (const group of geometry.groups) for (let i = group.start; i < group.start + group.count; i++) materialIds[indices.getX(i)] = group.materialIndex ?? 0;
    const params = new Float32Array(colors.count * 2);
    const palette = PALETTES[kind].map(color => new Color(color));
    for (let i = 0; i < colors.count; i++) {
      const material = materialIds[i];
      const color = palette[material];
      const occlusion = colors.getX(i);
      colors.setXYZ(i, color.r * occlusion, color.g * occlusion, color.b * occlusion);
      params[i * 2] = material === 2 ? 0.96 : material === 1 ? 0.4 : 0.56;
      params[i * 2 + 1] = [0, 1, 4].includes(material) && kind !== 'husk' ? 0.75 : 0.03;
    }
    geometry.setAttribute('surfaceParams', new Float32BufferAttribute(params, 2));
    geometry.clearGroups();
  }
  return rig;
}

export class ActorVisual {
  readonly group = new Group();
  readonly body = new Group();
  private readonly arms = [new Group(), new Group()];
  private readonly legs = [new Group(), new Group()];
  private readonly eyes: Mesh;
  private lastX = 0;
  private lastZ = 0;
  private gait = 0;
  private initialized = false;
  private deathTime = 0;

  constructor(kind: ActorKind, rig: RigGeometry, material: MeshStandardMaterial, eyeMaterial: MeshBasicMaterial) {
    this.group.add(this.body);
    const add = (geometry: BufferGeometry, parent: Group) => {
      const mesh = new Mesh(geometry, material);
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    };
    add(rig.torso, this.body);
    add(rig.head, this.body);
    this.arms.forEach((arm, i) => {
      arm.position.set(i ? 0.38 : -0.38, 1.42, 0);
      add(rig.arm, arm);
      this.body.add(arm);
    });
    this.legs.forEach((leg, i) => {
      leg.position.set(i ? 0.165 : -0.165, 0.79, 0);
      add(rig.leg, leg);
      this.group.add(leg);
    });
    const weapon = add(rig.weapon, this.arms[1]);
    weapon.position.set(0, -0.66, 0.08);
    weapon.rotation.x = Math.PI * 0.47;
    if (kind === 'acolyte') weapon.scale.y = 1.6;
    if (kind === 'brute') weapon.scale.set(1.8, 1.2, 1.8);
    this.eyes = new Mesh(new BoxGeometry(0.25, 0.035, 0.012), eyeMaterial);
    this.eyes.position.set(0, 1.77, 0.224);
    this.body.add(this.eyes);
    const scale = kind === 'boss' ? 1.85 : kind === 'brute' ? 1.35 : kind === 'stalker' ? 0.91 : 1;
    this.group.scale.setScalar(scale);
  }

  update(actor: Actor, dt: number, time: number, motion: boolean): void {
    const travel = this.initialized ? Math.hypot(actor.x - this.lastX, actor.z - this.lastZ) : 0;
    this.initialized = true;
    this.lastX = actor.x;
    this.lastZ = actor.z;
    this.group.position.set(actor.x, 0.045, actor.z);
    this.group.rotation.y = actor.angle;
    this.gait += travel * 4.9;
    const walking = Math.min(1, travel / Math.max(0.001, dt) / 2);
    const breath = Math.sin(time * 2.2 + actor.id) * 0.014;
    this.body.position.y = motion ? Math.abs(Math.sin(this.gait)) * 0.035 * walking + breath : 0;
    this.legs[0].rotation.x = Math.sin(this.gait) * 0.47 * walking;
    this.legs[1].rotation.x = -Math.sin(this.gait) * 0.47 * walking;
    this.arms[0].rotation.x = -Math.sin(this.gait) * 0.24 * walking - 0.1;
    this.arms[1].rotation.x = Math.sin(this.gait) * 0.24 * walking - 0.15;
    this.body.rotation.z = actor.hurtTimer > 0 && motion ? Math.sin(actor.hurtTimer * 65) * 0.07 : 0;
    this.body.rotation.y = 0;
    if (actor.attackTimer > 0) {
      const swing = Math.max(0, Math.min(1, actor.attackTimer / 0.4));
      this.arms[1].rotation.x = -0.7 - Math.sin(swing * Math.PI) * 1.1;
      this.arms[1].rotation.z = -Math.sin(swing * Math.PI) * 0.9;
      this.body.rotation.y = Math.sin(swing * Math.PI * 2) * 0.26;
    } else this.arms[1].rotation.z = -0.06;
    const player = actor as Player;
    if (player.dodgeTimer > 0) {
      this.body.rotation.x = -0.65;
      this.group.position.y = 0.1;
    } else this.body.rotation.x = 0;
    if (actor.hp <= 0) {
      this.deathTime += dt;
      this.group.rotation.x = -Math.min(Math.PI / 2, this.deathTime * 4);
      this.group.position.y = -Math.max(0, this.deathTime - 0.5) * 0.65;
    }
  }

  dispose(): void { this.eyes.geometry.dispose(); }
}

/** Reuses sculpted geometry across the roster instead of allocating every frame. */
export class ActorFactory {
  private readonly rigs = new Map<ActorKind, RigGeometry>();
  private readonly surface = new MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: 1, metalness: 1 });
  private readonly eyes = new Map<ActorKind, MeshBasicMaterial>();

  constructor() {
    this.surface.onBeforeCompile = shader => {
      shader.vertexShader = shader.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 surfaceParams;\nvarying vec2 vSurfaceParams;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvSurfaceParams = surfaceParams;');
      shader.fragmentShader = shader.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vSurfaceParams;')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = vSurfaceParams.x;')
        .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor = vSurfaceParams.y;');
    };
    this.surface.customProgramCacheKey = () => 'voxel-surface-parameters-v1';
  }

  create(kind: ActorKind): ActorVisual {
    if (!this.rigs.has(kind)) this.rigs.set(kind, createRig(kind));
    if (!this.eyes.has(kind)) this.eyes.set(kind, new MeshBasicMaterial({ color: kind === 'player' ? 0xffc678 : kind === 'acolyte' ? 0xb4a0ff : 0xf07352, toneMapped: false }));
    return new ActorVisual(kind, this.rigs.get(kind)!, this.surface, this.eyes.get(kind)!);
  }

  dispose(): void {
    for (const rig of this.rigs.values()) for (const geometry of Object.values(rig)) geometry.dispose();
    this.surface.dispose();
    for (const material of this.eyes.values()) material.dispose();
  }
}
