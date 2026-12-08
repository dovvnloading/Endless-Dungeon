import { BufferGeometry, Float32BufferAttribute } from 'three';

/** Dense, material-indexed voxel volume. Coordinates and sampling are in meters. */
export class VoxelVolume {
  readonly data: Uint8Array;
  readonly nx: number;
  readonly ny: number;
  readonly nz: number;

  constructor(
    readonly min: readonly [number, number, number],
    readonly max: readonly [number, number, number],
    readonly cell = 0.055,
  ) {
    if (!(cell > 0) || !Number.isFinite(cell)) throw new Error('Voxel size must be finite and positive.');
    [this.nx, this.ny, this.nz] = max.map((v, i) => Math.ceil((v - min[i]) / cell));
    if ([this.nx, this.ny, this.nz].some(n => !Number.isFinite(n) || n < 1) || this.nx * this.ny * this.nz > 4_000_000) {
      throw new Error('Voxel volume dimensions are invalid or exceed the allocation budget.');
    }
    this.data = new Uint8Array(this.nx * this.ny * this.nz);
  }

  get(x: number, y: number, z: number): number {
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return 0;
    return this.data[x + this.nx * (y + this.ny * z)];
  }

  set(x: number, y: number, z: number, material: number): void {
    if (x < 0 || y < 0 || z < 0 || x >= this.nx || y >= this.ny || z >= this.nz) return;
    this.data[x + this.nx * (y + this.ny * z)] = material;
  }

  fill(predicate: (x: number, y: number, z: number) => boolean, material: number): this {
    for (let z = 0; z < this.nz; z++) for (let y = 0; y < this.ny; y++) for (let x = 0; x < this.nx; x++) {
      if (predicate(this.min[0] + (x + 0.5) * this.cell, this.min[1] + (y + 0.5) * this.cell, this.min[2] + (z + 0.5) * this.cell)) {
        this.set(x, y, z, material);
      }
    }
    return this;
  }

  box(cx: number, cy: number, cz: number, sx: number, sy: number, sz: number, material: number, bevel = 0): this {
    return this.fill((x, y, z) => {
      const dx = Math.max(Math.abs(x - cx) - sx / 2 + bevel, 0);
      const dy = Math.max(Math.abs(y - cy) - sy / 2 + bevel, 0);
      const dz = Math.max(Math.abs(z - cz) - sz / 2 + bevel, 0);
      return Math.abs(x - cx) <= sx / 2 && Math.abs(y - cy) <= sy / 2 && Math.abs(z - cz) <= sz / 2 && dx * dx + dy * dy + dz * dz <= bevel * bevel;
    }, material);
  }

  ellipsoid(cx: number, cy: number, cz: number, rx: number, ry: number, rz: number, material: number): this {
    return this.fill((x, y, z) => ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 + ((z - cz) / rz) ** 2 <= 1, material);
  }
}

type Vector = readonly [number, number, number];
const FACES: { n: Vector; u: Vector; v: Vector }[] = [
  { n: [1, 0, 0], u: [0, 1, 0], v: [0, 0, 1] },
  { n: [-1, 0, 0], u: [0, 0, 1], v: [0, 1, 0] },
  { n: [0, 1, 0], u: [0, 0, 1], v: [1, 0, 0] },
  { n: [0, -1, 0], u: [1, 0, 0], v: [0, 0, 1] },
  { n: [0, 0, 1], u: [1, 0, 0], v: [0, 1, 0] },
  { n: [0, 0, -1], u: [0, 1, 0], v: [1, 0, 0] },
];
const CORNERS = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const;

/** Extract only exposed faces; material groups and local occlusion survive batching. */
export function meshVoxels(volume: VoxelVolume): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const colors: number[] = [];
  const uv: number[] = [];
  const groups = new Map<number, number[]>();
  let faceCount = 0;
  let solidCount = 0;
  for (let z = 0; z < volume.nz; z++) for (let y = 0; y < volume.ny; y++) for (let x = 0; x < volume.nx; x++) {
    const material = volume.get(x, y, z);
    if (!material) continue;
    solidCount++;
    const p = [x, y, z];
    for (const { n, u, v } of FACES) {
      if (volume.get(x + n[0], y + n[1], z + n[2])) continue;
      faceCount++;
      const base = positions.length / 3;
      const indices = groups.get(material - 1) ?? [];
      groups.set(material - 1, indices);
      const shade = 0.96 + hash3(x, y, z) * 0.04;
      for (const [su, sv] of CORNERS) {
        for (let axis = 0; axis < 3; axis++) positions.push(volume.min[axis] + (p[axis] + 0.5 + n[axis] * 0.5 + u[axis] * su * 0.5 + v[axis] * sv * 0.5) * volume.cell);
        normals.push(...n);
        const sideU = volume.get(x + n[0] + u[0] * su, y + n[1] + u[1] * su, z + n[2] + u[2] * su) ? 1 : 0;
        const sideV = volume.get(x + n[0] + v[0] * sv, y + n[1] + v[1] * sv, z + n[2] + v[2] * sv) ? 1 : 0;
        const corner = volume.get(x + n[0] + u[0] * su + v[0] * sv, y + n[1] + u[1] * su + v[1] * sv, z + n[2] + u[2] * su + v[2] * sv) ? 1 : 0;
        const ao = sideU && sideV ? 0 : 3 - sideU - sideV - corner;
        const brightness = shade * (0.66 + ao * 0.113);
        colors.push(brightness, brightness, brightness);
        // Project local metres onto the face tangent basis. Resetting UVs to
        // 0..1 on every tiny cell repeats a whole stone/metal map per voxel,
        // creating seams and changing grain size when the voxel resolution changes.
        const vertex = positions.length - 3;
        uv.push(
          positions[vertex] * u[0] + positions[vertex + 1] * u[1] + positions[vertex + 2] * u[2],
          positions[vertex] * v[0] + positions[vertex + 1] * v[1] + positions[vertex + 2] * v[2],
        );
      }
      indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  const allIndices: number[] = [];
  for (const [material, indices] of [...groups.entries()].sort((a, b) => a[0] - b[0])) {
    geometry.addGroup(allIndices.length, indices.length, material);
    for (const index of indices) allIndices.push(index);
  }
  geometry.setIndex(allIndices);
  geometry.computeBoundingSphere();
  geometry.computeBoundingBox();
  geometry.userData = { solidVoxels: solidCount, exposedFaces: faceCount, cellSize: volume.cell };
  return geometry;
}

export function hash3(x: number, y: number, z: number): number {
  let h = Math.imul(x + 137, 374761393) ^ Math.imul(y + 291, 668265263) ^ Math.imul(z + 53, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
