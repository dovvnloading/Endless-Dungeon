import {
  AdditiveBlending, BufferGeometry, CircleGeometry, Color, CylinderGeometry, DoubleSide,
  Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial,
  Object3D, PlaneGeometry, RingGeometry, ShaderMaterial, TorusGeometry, TubeGeometry,
  CatmullRomCurve3, Vector3,
} from 'three';
import type { Chapter, Room, Vec2, WorldLayout } from '../game/types';
import type { MaterialSet } from './materials';
import { hash3, meshVoxels, VoxelVolume } from './voxel';
import type { LandmarkAtmosphereAnchor } from './atmosphere';

type Surface = Exclude<keyof MaterialSet, 'dispose'>;
type OwnedMaterial = MeshStandardMaterial | MeshBasicMaterial | ShaderMaterial;
export interface LandmarkContext {
  layout: WorldLayout; chapter: Chapter; materials: MaterialSet; group: Group;
  geometry<T extends BufferGeometry>(value: T): T;
  material<T extends OwnedMaterial>(value: T): T;
  block(surface: Surface, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry?: number, rz?: number, tint?: number, smooth?: boolean): void;
  brazier(x: number, z: number, height?: number): void;
  atmosphere?(anchor: LandmarkAtmosphereAnchor): void;
}

/** Authored architecture stays outside traversal; floor ornament remains shallow. */
export class RealmLandmarks {
  private readonly cached = new Map<string, BufferGeometry>();
  private readonly rotations: { object: Object3D; axis: 'x' | 'y' | 'z'; initial: number; rate: number }[] = [];
  private readonly stone: MeshStandardMaterial;
  private readonly glass: MeshStandardMaterial[];
  private readonly shaftMaterial: ShaderMaterial;

  constructor(private readonly c: LandmarkContext) {
    this.stone = c.material(c.materials.stone.clone()); this.stone.vertexColors = true;
    this.glass = [0x7b979e, 0xbda570, 0x526d80].map(color => c.material(new MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 0.2, metalness: 0.08, roughness: 0.35, side: DoubleSide })));
    this.shaftMaterial = c.material(new ShaderMaterial({
      uniforms: { tint: { value: new Color(c.chapter.palette.light) }, intensity: { value: c.chapter.biome === 'ash' ? 0.085 : 0.037 } },
      vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec2 vUv;uniform vec3 tint;uniform float intensity;void main(){float u=(vUv.x-.5)/(1.-vUv.y*.36);float side=pow(max(0.,1.-abs(u*2.)),2.);float ends=smoothstep(0.,.2,vUv.y)*(1.-smoothstep(.76,1.,vUv.y));float streaks=.82+.12*sin(u*24.)+.06*sin(u*57.+vUv.y*3.);gl_FragColor=vec4(tint,side*ends*streaks*intensity);}',
      transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    }));
    const entry = c.layout.rooms.find(room => room.kind === 'entrance' && this.inRoom(room, c.layout.spawn.x, c.layout.spawn.z)) ?? c.layout.rooms.find(room => room.kind === 'entrance');
    const sanctum = c.layout.rooms.find(room => room.kind === 'sanctum');
    if (entry) this.arrival(entry);
    for (const room of c.layout.rooms) {
      if (room.kind === 'corridor' || room.kind === 'crossing') continue;
      this.edgeDetails(room);
    }
    if (sanctum) this.climax(sanctum);
  }

  private inRoom(room: Room, x: number, z: number): boolean { return Math.abs(x - room.x) < room.w / 2 && Math.abs(z - room.z) < room.d / 2; }
  private outside(x: number, z: number): boolean { return !this.c.layout.rooms.some(room => this.inRoom(room, x, z)); }
  private exteriorAnchor(x: number, z: number, halfWidth: number, halfDepth: number, rotation: number, direction: 'west' | 'north'): Vec2 | null {
    const cosine = Math.abs(Math.cos(rotation)), sine = Math.abs(Math.sin(rotation));
    const extentX = cosine * halfWidth + sine * halfDepth;
    const extentZ = sine * halfWidth + cosine * halfDepth;
    const clearance = 0.08;
    // A center outside one room may still overhang a connected room. Test the
    // complete support footprint against the union of all traversable rooms.
    for (let offset = 0; offset <= 3; offset += 0.25) {
      const candidateX = x - (direction === 'west' ? offset : 0);
      const candidateZ = z - (direction === 'north' ? offset : 0);
      const clear = this.c.layout.rooms.every(room =>
        candidateX + extentX <= room.x - room.w / 2 - clearance
        || candidateX - extentX >= room.x + room.w / 2 + clearance
        || candidateZ + extentZ <= room.z - room.d / 2 - clearance
        || candidateZ - extentZ >= room.z + room.d / 2 + clearance);
      if (clear) return { x: candidateX, z: candidateZ };
    }
    return null;
  }
  private geometry(key: string, create: () => BufferGeometry): BufferGeometry {
    let value = this.cached.get(key); if (!value) { value = this.c.geometry(create()); this.cached.set(key, value); } return value;
  }
  private mesh(geometry: BufferGeometry, material: OwnedMaterial, x: number, y: number, z: number): Mesh {
    const mesh = new Mesh(geometry, material); mesh.position.set(x, y, z); mesh.castShadow = mesh.receiveShadow = true; this.c.group.add(mesh); return mesh;
  }
  private ring(x: number, y: number, z: number, radius: number, width = 0.035, surface: Surface = 'gold'): Mesh {
    const geometry = this.geometry(`ring-${radius}-${width}`, () => new RingGeometry(radius - width, radius, 72));
    const mesh = this.mesh(geometry, this.c.materials[surface], x, y, z); mesh.rotation.x = -Math.PI / 2; mesh.castShadow = false; return mesh;
  }

  private arrival(room: Room): void {
    const { block } = this.c;
    this.ring(room.x, 0.016, room.z + 1, Math.min(4.2, room.w * 0.24), 0.045);
    this.ring(room.x, 0.018, room.z + 1, Math.min(3.8, room.w * 0.21), 0.025, 'darkStone');
    for (let i = 0; i < 16; i++) {
      const angle = i * Math.PI / 8, radius = Math.min(3.3, room.w * 0.19);
      block(i % 4 === 0 ? 'gold' : 'darkStone', room.x + Math.sin(angle) * radius, 0.019, room.z + 1 + Math.cos(angle) * radius, i % 4 === 0 ? 0.08 : 0.035, 0.012, i % 4 === 0 ? 0.9 : 0.36, angle, 0, 0.75, false);
    }
    // Long inlaid strips make the onward route legible without a floating arrow.
    for (const side of [-1, 1]) for (let i = 0; i < Math.floor(room.d / 2); i++) {
      block('gold', room.x + side * 2.2, 0.016, room.z - room.d / 2 + 1 + i * 2, 0.045, 0.014, 1.6, 0, 0, 0.52, false);
    }
    if (this.c.chapter.biome === 'ash' || this.c.chapter.biome === 'crown') {
      const x = room.x - room.w / 2 - 1.05;
      if (this.outside(x, room.z)) this.memorial(x, room.z, 1.16);
      this.roseWindow(room.x - room.w / 2 - 0.5, room.z - 3, 1.9, Math.PI / 2);
      this.shaft(room.x - room.w / 2 + 2.1, room.z - 2, 6.2);
    }
  }

  private mourner(): BufferGeometry {
    return this.geometry('mourner', () => meshVoxels(new VoxelVolume([-0.72, 0, -0.5], [0.72, 3.22, 0.5], 0.06).fill((x, y, z) => {
      const angle = Math.atan2(z, x), radius = 0.36 + Math.max(0, 1.8 - y) * 0.15 + Math.cos(angle * 9 + y * 0.5) * 0.024;
      const robe = y > 0.08 && y < 2.2 && (x / radius) ** 2 + (z / (radius * 0.65)) ** 2 < 1;
      const hood = (x / 0.3) ** 2 + ((y - 2.64) / 0.43) ** 2 + ((z + 0.015) / 0.32) ** 2 < 1;
      const faceOpening = Math.abs(x) < 0.15 && y > 2.44 && y < 2.73 && z > 0.13;
      const arm = y > 1.15 && y < 2.05 && Math.abs(Math.abs(x) - (0.17 + (y - 1.15) * 0.32)) < 0.115 && Math.abs(z - 0.17) < 0.14;
      return (robe || hood || arm) && !faceOpening && !(x > 0.43 && y > 1.8 && z > 0.12);
    }, 1)));
  }

  private memorial(x: number, z: number, scale = 1): void {
    const { block } = this.c;
    block('darkStone', x, -1.95, z, 1.75 * scale, 4, 1.45 * scale, 0, 0, 0.65);
    block('darkStone', x, 0.16, z, 1.7 * scale, 0.32, 1.35 * scale);
    block('stone', x, 0.44, z, 1.45 * scale, 0.25, 1.15 * scale);
    const statue = this.mesh(this.mourner(), this.stone, x, 0.55, z); statue.scale.setScalar(scale); statue.rotation.y = 0.5;
    block('gold', x, 0.29, z + 0.69 * scale, 0.56 * scale, 0.12, 0.025, 0, 0, 0.65, false);
    this.candles(x, z + 0.86 * scale, 5);
  }

  private candles(x: number, z: number, count: number): void {
    for (let i = 0; i < count; i++) {
      const h = 0.14 + hash3(i, Math.floor(x), Math.floor(z)) * 0.24, px = x + (i - (count - 1) / 2) * 0.12;
      this.c.block('bone', px, h / 2 + 0.03, z + (i % 2) * 0.09, 0.06, h, 0.06, 0, 0, 0.82, false);
      this.c.block('ember', px, h + 0.06, z + (i % 2) * 0.09, 0.018, 0.05, 0.018, 0, 0, 0.75, false);
    }
  }

  private roseWindow(x: number, z: number, radius: number, rotation = 0): void {
    // Include the wide foundation and the deepest pilaster caps, not just the
    // circular tracery. Keep a displaced window close to its original wall.
    const anchor = this.exteriorAnchor(x, z, radius + 0.9, 0.51, rotation, 'west');
    if (!anchor) return;
    x = anchor.x; z = anchor.z;
    // The tracery belongs to a ruined wall, with its weight carried into the
    // foundations. All of this structure remains beyond the traversal edge.
    const wall = (surface: Surface, u: number, y: number, width: number, height: number, depth: number, tilt = 0): void => {
      this.c.block(surface, x + Math.cos(rotation) * u, y, z - Math.sin(rotation) * u, width, height, depth, rotation, tilt);
    };
    const halfSpan = radius + 0.46;
    wall('darkStone', 0, -1.9, halfSpan * 2 + 0.8, 4, 0.85);
    wall('stone', 0, 1.6, halfSpan * 2, 3.2, 0.54);
    wall('darkStone', 0, 3.24, halfSpan * 2 + 0.2, 0.18, 0.72);
    for (const side of [-1, 1]) {
      wall('darkStone', side * halfSpan, 3.8, 0.6, 7.6, 0.78);
      wall('stone', side * halfSpan, 3.8, 0.31, 7.7, 0.91);
      for (const y of [0.3, 3.45, 6.65, 7.65]) wall('stone', side * halfSpan, y, 0.83, 0.18, 1.02);
      wall('stone', side * halfSpan * 0.5, 8.22, Math.hypot(halfSpan, 1.1) + 0.12, 0.22, 0.7, side * -Math.atan2(1.1, halfSpan));
    }
    wall('gold', 0, 8.97, 0.08, 0.64, 0.12);
    const window = new Group(); window.position.set(x, 5.6, z); window.rotation.y = rotation; this.c.group.add(window);
    const outer = this.geometry(`rose-outer-${radius}`, () => new TorusGeometry(radius, 0.13, 6, 64));
    window.add(new Mesh(outer, this.c.materials.stone));
    for (const scale of [0.91, 0.33]) {
      const ring = new Mesh(outer, this.c.materials.gold); ring.scale.setScalar(scale); window.add(ring);
    }
    for (let i = 0; i < 12; i++) {
      const geometry = this.geometry(`rose-petal-${radius}-${i}`, () => new RingGeometry(radius * 0.33, radius * 0.86, 5, 1, i * Math.PI / 6 + 0.025, Math.PI / 6 - 0.05));
      const pane = new Mesh(geometry, this.glass[i % 3]); window.add(pane);
      const spoke = new Mesh(this.geometry('rose-spoke', () => new CylinderGeometry(0.025, 0.025, 1, 5)), this.c.materials.metal);
      const angle = i * Math.PI / 6; spoke.position.set(Math.cos(angle) * radius * 0.6, Math.sin(angle) * radius * 0.6, 0.025);
      spoke.scale.y = radius * 0.6; spoke.rotation.z = angle - Math.PI / 2; window.add(spoke);
    }
    const heart = new Mesh(this.geometry(`rose-heart-${radius}`, () => new CircleGeometry(radius * 0.24, 24)), this.glass[1]); window.add(heart);
  }

  private shaft(x: number, z: number, height: number): void {
    const mesh = this.mesh(this.geometry('shaft', () => new PlaneGeometry(3.6, 7.5)), this.shaftMaterial, x, height / 2, z);
    mesh.rotation.set(-0.25, -0.6, -0.28); mesh.castShadow = mesh.receiveShadow = false;
    if (this.c.chapter.biome === 'ash') {
      mesh.scale.y = height / 7.5;
      this.c.atmosphere?.({ kind: 'shaft', x, y: height / 2, z, span: height });
    }
  }

  private edgeDetails(room: Room): void {
    const x = room.x - room.w / 2 - 1.1, z = room.z;
    if (!this.outside(x, z)) return;
    const biome = this.c.chapter.biome;
    if (biome === 'ash') {
      if (room.kind === 'nave' || room.kind === 'side') this.memorial(x, z, room.kind === 'nave' ? 1.1 : 0.85);
      if (room.kind === 'nave') { this.roseWindow(x - 0.3, z - 3, 2.1, Math.PI / 2); this.shaft(x + 2.5, z - 2, 6.8); }
      if (room.kind === 'side') this.candles(room.x - room.w / 2 + 0.4, room.z - room.d / 2 + 0.5, 7);
    } else if (biome === 'tide') this.archiveMechanism(x - 0.2, z);
    else if (biome === 'ember') this.furnace(x - 0.6, z);
    else if (biome === 'bone') this.ossuary(x - 0.25, z);
    else if (biome === 'thorn') this.roots(x - 1, z);
    else if (biome === 'astral') this.orrery(x - 0.5, z, room.kind === 'sanctum' ? 1.25 : 0.8);
    else { this.memorial(x, z, 1.05); this.candles(x + 0.6, z + 1, 9); }
    // Fallen fragments are beyond the collision boundary, not invisible blockers.
    for (let i = 0; i < 9; i++) {
      const n = hash3(i, Math.floor(z), 41), pz = z + (n - 0.5) * Math.min(10, room.d - 2);
      this.c.block('darkStone', x - 0.3 - n * 1.5, -0.4 + n * 0.25, pz, 0.3 + n * 0.45, 0.18 + n * 0.25, 0.35 + n * 0.6, n * 5, n * 0.5, 0.6 + n * 0.25);
    }
  }

  private bell(x: number, z: number): void {
    this.c.block('darkStone', x, -2, z, 5.3, 4, 2.9, 0, 0, 0.65);
    const geometry = this.geometry('bell', () => meshVoxels(new VoxelVolume([-1.5, 0, -1.5], [1.5, 2.9, 1.5], 0.065).fill((px, y, pz) => {
      const r = Math.hypot(px, pz), outer = 0.43 + 0.98 * (1 - y / 3) ** 2;
      return y < 2.8 && Math.abs(r - outer) < (y < 0.2 ? 0.13 : 0.08) && !(px > 0.7 && pz > 0.6 && y < 0.3);
    }, 1)));
    const bellMaterial = this.c.material(this.c.materials.gold.clone()); bellMaterial.vertexColors = true; bellMaterial.roughness = 0.88;
    this.mesh(geometry, bellMaterial, x, 3.75, z);
    for (const side of [-1, 1]) {
      this.c.block('wood', x + side * 2.15, 3.1, z, 0.42, 6.2, 0.55);
      this.c.block('metal', x + side * 2.15, 0.9, z, 0.48, 0.18, 0.61);
      this.c.block('metal', x + side * 2.15, 5.6, z, 0.48, 0.18, 0.61);
    }
    this.c.block('wood', x, 6.35, z, 5.2, 0.48, 0.6);
    this.c.block('metal', x, 6.52, z, 0.16, 0.54, 0.16);
    for (let i = 0; i < 9; i++) {
      const link = this.mesh(this.geometry('chain', () => new TorusGeometry(0.09, 0.025, 4, 10)), this.c.materials.metal, x, 6.7 + i * 0.13, z);
      link.rotation.y = i % 2 ? Math.PI / 2 : 0;
    }
  }

  private archiveMechanism(x: number, z: number): void {
    this.c.block('darkStone', x, -1.95, z, 2.3, 4, 2.5, 0, 0, 0.6);
    this.c.block('darkStone', x, 0.12, z, 2.3, 0.3, 2.5);
    for (const side of [-1, 1]) this.c.block('metal', x + side * 0.8, 1.5, z, 0.12, 3, 1.1);
    for (let i = 0; i < 9; i++) this.c.block('metal', x, 0.3 + i * 0.3, z + 0.5, 1.6, 0.035, 0.06);
    const wheel = this.mesh(this.geometry('archive-wheel', () => new TorusGeometry(0.68, 0.055, 6, 32)), this.c.materials.gold, x + 0.4, 2.2, z + 0.64);
    for (let i = 0; i < 8; i++) this.c.block('gold', x + 0.4, 2.2, z + 0.64, 0.035, 1.3, 0.035, 0, i * Math.PI / 8);
    this.rotations.push({ object: wheel, axis: 'z', initial: 0, rate: 0.035 });
    this.c.block('wood', x, 3.15, z, 2.2, 0.2, 1.4);
    if (this.c.chapter.biome === 'tide') this.c.atmosphere?.({ kind: 'steam', x: x + 0.8, y: -0.16, z: z + 0.8, span: 1.1 });
  }

  private furnace(x: number, z: number): void {
    // The front grille and footings may reach an adjacent crossing even when
    // the boiler center is outside its source room. Shift locally up the wall.
    const anchor = this.exteriorAnchor(x, z, 1.55, 1.45, 0, 'north');
    if (!anchor) return;
    x = anchor.x; z = anchor.z;
    this.c.block('darkStone', x, -1.95, z, 2.8, 4, 2.7, 0, 0, 0.65);
    const body = this.mesh(this.geometry('boiler', () => new CylinderGeometry(0.94, 1.14, 3.8, 16)), this.c.materials.metal, x, 2, z);
    body.rotation.y = 0.2;
    for (const y of [0.45, 1.3, 2.2, 3.6]) {
      const hoop = this.mesh(this.geometry('boiler-hoop', () => new TorusGeometry(1.08, 0.065, 5, 32)), this.c.materials.darkStone, x, y, z); hoop.rotation.x = Math.PI / 2;
    }
    const mouth = this.mesh(this.geometry('furnace-mouth', () => new CircleGeometry(0.5, 24)), this.c.materials.ember, x, 1.1, z + 1.05);
    mouth.rotation.y = 0.1;
    for (let i = 0; i < 7; i++) this.c.block('metal', x - 0.45 + i * 0.15, 1.1, z + 1.08, 0.035, 0.88, 0.045);
    for (const side of [-1, 1]) {
      const pipe = this.mesh(this.geometry('pipe', () => new CylinderGeometry(0.13, 0.13, 4.8, 8)), this.c.materials.metal, x + side * 1.15, 2.9, z - 0.35);
      pipe.rotation.z = side * 0.08;
      // The visible mouth of each tilted pipe is the actual exhaust origin.
      this.c.atmosphere?.({ kind: 'chimney', x: x + side * 1.15 - Math.sin(pipe.rotation.z) * 2.4, y: 2.9 + Math.cos(pipe.rotation.z) * 2.4, z: z - 0.35, span: 3.8 });
    }
    this.c.block('darkStone', x, 0.07, z, 2.8, 0.16, 2.7);
  }

  private skull(): BufferGeometry {
    return this.geometry('skull', () => meshVoxels(new VoxelVolume([-0.16, -0.04, -0.16], [0.16, 0.32, 0.2], 0.035)
      .ellipsoid(0, 0.17, 0, 0.145, 0.15, 0.14, 1).box(0, 0.04, 0.07, 0.19, 0.09, 0.18, 1, 0.025)
      .ellipsoid(-0.06, 0.17, 0.13, 0.045, 0.045, 0.075, 0).ellipsoid(0.06, 0.17, 0.13, 0.045, 0.045, 0.075, 0)));
  }

  private ossuary(x: number, z: number): void {
    this.c.block('darkStone', x, -1.95, z, 1.85, 4, 1.1, 0, 0, 0.65);
    this.c.block('darkStone', x, 1.85, z, 1.75, 3.7, 0.65);
    const skulls = new InstancedMesh(this.skull(), this.c.materials.bone, 20);
    const transform = new Object3D(); let index = 0;
    for (let row = 0; row < 4; row++) {
      this.c.block('stone', x, 0.4 + row * 0.8, z + 0.3, 1.85, 0.12, 0.72);
      for (let column = 0; column < 5; column++) {
        transform.position.set(x - 0.64 + column * 0.32, 0.5 + row * 0.8, z + 0.48);
        transform.rotation.y = (hash3(column, row, 37) - 0.5) * 0.3; transform.updateMatrix(); skulls.setMatrixAt(index++, transform.matrix);
      }
    }
    skulls.instanceMatrix.needsUpdate = true; skulls.computeBoundingSphere(); skulls.castShadow = skulls.receiveShadow = true; this.c.group.add(skulls);
    this.candles(x, z + 0.85, 5);
  }

  private roots(x: number, z: number): void {
    for (let branch = 0; branch < 5; branch++) {
      const a = branch * Math.PI * 0.4;
      const curve = new CatmullRomCurve3([new Vector3(x, -0.2, z), new Vector3(x + Math.sin(a) * 0.65, 1.4, z + Math.cos(a) * 0.7), new Vector3(x + Math.sin(a + 0.6) * 1.1, 3, z + Math.cos(a) * 1.1), new Vector3(x + Math.sin(a + 0.9) * 1.6, 4.6, z + Math.cos(a + 0.4) * 1.4)]);
      this.mesh(this.c.geometry(new TubeGeometry(curve, 24, 0.11 + branch * 0.018, 7, false)), this.c.materials.wood, 0, 0, 0);
      for (let t = 0; t < 18; t++) {
        const point = curve.getPoint(t / 18);
        this.c.block('wood', point.x, point.y, point.z + 0.09, 0.065, 0.18, 0.045, a + t * 0.1, 0.1, 0.9);
      }
    }
  }

  private orrery(x: number, z: number, scale: number): void {
    this.c.block('darkStone', x, -1.9, z, 2.6 * scale, 4, 2.6 * scale, 0, 0, 0.65);
    this.c.block('darkStone', x, 0.2, z, 2.6 * scale, 0.4, 2.6 * scale);
    this.c.block('metal', x, 1.1, z, 0.25, 1.8, 0.25);
    for (let i = 0; i < 3; i++) {
      const ring = this.mesh(this.geometry(`orrery-${i}`, () => new TorusGeometry(1 + i * 0.35, 0.035, 6, 64)), i === 1 ? this.c.materials.metal : this.c.materials.gold, x, 2.75 * scale, z);
      ring.scale.setScalar(scale); ring.rotation.set(i * 0.7 + 0.4, i * 0.9, 0.35);
      this.rotations.push({ object: ring, axis: i === 1 ? 'z' : 'y', initial: i === 1 ? ring.rotation.z : ring.rotation.y, rate: (i % 2 ? -1 : 1) * 0.06 });
    }
    const core = this.mesh(this.geometry('astral-core', () => new CylinderGeometry(0, 0.25, 1.2, 5)), this.c.materials.glass, x, 2.65 * scale, z); core.rotation.z = 0.2;
  }

  private climax(room: Room): void {
    const back = room.z - room.d / 2 - 2.3;
    const { block } = this.c;
    if (this.c.chapter.biome === 'ash') { this.bell(room.x, back); this.roseWindow(room.x - 6, back + 0.4, 2); }
    else if (this.c.chapter.biome === 'astral') { this.orrery(room.x, back - 1, 1.7); this.shaft(room.x, back + 3, 8); }
    else if (this.c.chapter.biome === 'crown') {
      block('darkStone', room.x, -1.9, back, 6.4, 4, 3.8, 0, 0, 0.6);
      block('darkStone', room.x, 0.3, back, 6, 0.6, 3.6); block('stone', room.x, 0.85, back, 3.6, 0.5, 2.6);
      block('metal', room.x, 2.8, back - 0.8, 2.5, 4.1, 0.45); block('cloth', room.x, 1.35, back, 1.8, 0.2, 1.5);
      for (const side of [-1, 1]) { block('gold', room.x + side * 1.1, 2.2, back, 0.2, 2.8, 0.25); block('metal', room.x + side * 1, 1.65, back + 0.2, 0.3, 0.2, 1.8); }
      for (let i = 0; i < 7; i++) block('gold', room.x + (i - 3) * 0.32, 5 + (3 - Math.abs(i - 3)) * 0.18, back - 0.8, 0.12, 0.8, 0.15, 0, (i - 3) * -0.09);
      this.c.brazier(room.x - 3.5, back + 1.4, 1.5); this.c.brazier(room.x + 3.5, back + 1.4, 1.5);
    } else if (this.c.chapter.biome === 'ember') { this.furnace(room.x - 2, back); this.furnace(room.x + 2, back); }
    else if (this.c.chapter.biome === 'bone') { this.ossuary(room.x - 2.2, back); this.ossuary(room.x + 2.2, back); }
    else if (this.c.chapter.biome === 'thorn') this.roots(room.x, back - 1);
    else this.archiveMechanism(room.x, back);
    this.ring(this.c.layout.bossSpawn.x, 0.021, this.c.layout.bossSpawn.z, 6.3, 0.05, 'darkStone');
  }

  update(time: number, motion: boolean): void {
    if (!motion) return;
    for (const { object, axis, initial, rate } of this.rotations) object.rotation[axis] = initial + time * rate;
  }
}
