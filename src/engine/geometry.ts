import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

/** Closed slab with a narrow dressed top edge; twenty triangles per floor tile. */
export function dressedSlab(): BufferGeometry {
  const positions: number[] = [], normals: number[] = [], uv: number[] = [], indices: number[] = [];
  const top = [[-0.48, 0.5, -0.48], [-0.48, 0.5, 0.48], [0.48, 0.5, 0.48], [0.48, 0.5, -0.48]];
  const edge = [[-0.5, 0.4, -0.5], [-0.5, 0.4, 0.5], [0.5, 0.4, 0.5], [0.5, 0.4, -0.5]];
  const bottom = edge.map(([x, , z]) => [x, -0.5, z]);
  const quad = (points: number[][]) => {
    const base = positions.length / 3;
    const a = new Vector3().fromArray(points[0]);
    const normal = new Vector3().fromArray(points[1]).sub(a).cross(new Vector3().fromArray(points[2]).sub(a)).normalize();
    points.forEach((p, i) => { positions.push(...p); normals.push(normal.x, normal.y, normal.z); uv.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0); });
    indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
  };
  quad(top); quad([...bottom].reverse());
  for (let i = 0; i < 4; i++) { const n = (i + 1) % 4; quad([top[i], edge[i], edge[n], top[n]]); quad([edge[i], bottom[i], bottom[n], edge[n]]); }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3)); geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2)); geometry.setIndex(indices); geometry.computeBoundingBox(); geometry.computeBoundingSphere(); return geometry;
}

/** A stone cell with true chamfers: 44 triangles instead of a subdivided box. */
export function chamferedCell(bevel = 0.055): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];
  const h = 0.5;
  const inner = h - Math.max(0.001, Math.min(0.2, bevel));
  const vector = (axis: number, sign: number, otherA: number, otherB: number) => {
    const p = [0, 0, 0]; p[axis] = sign * h; p[(axis + 1) % 3] = otherA; p[(axis + 2) % 3] = otherB; return p;
  };
  const face = (vertices: number[][], intendedNormal: number[]) => {
    const a = new Vector3().fromArray(vertices[0]);
    const ab = new Vector3().fromArray(vertices[1]).sub(a);
    const ac = new Vector3().fromArray(vertices[2]).sub(a);
    const normal = new Vector3().fromArray(intendedNormal).normalize();
    if (ab.cross(ac).dot(normal) < 0) vertices.reverse();
    const base = positions.length / 3;
    vertices.forEach((p, i) => { positions.push(...p); normals.push(...normal.toArray()); uvs.push(i === 1 || i === 2 ? 1 : 0, i >= 2 ? 1 : 0); });
    indices.push(base, base + 1, base + 2);
    if (vertices.length === 4) indices.push(base, base + 2, base + 3);
  };
  for (let axis = 0; axis < 3; axis++) for (const sign of [-1, 1]) {
    const n = [0, 0, 0]; n[axis] = sign;
    face([vector(axis, sign, -inner, -inner), vector(axis, sign, inner, -inner), vector(axis, sign, inner, inner), vector(axis, sign, -inner, inner)], n);
  }
  for (let axis = 0; axis < 3; axis++) for (const sa of [-1, 1]) for (const sb of [-1, 1]) {
    const a = (axis + 1) % 3; const b = (axis + 2) % 3;
    const points = [-1, 1].flatMap(end => {
      const p = [0, 0, 0]; p[axis] = end * inner; p[a] = sa * h; p[b] = sb * inner;
      const q = [...p]; q[a] = sa * inner; q[b] = sb * h; return [p, q];
    });
    const n = [0, 0, 0]; n[a] = sa; n[b] = sb;
    face([points[0], points[1], points[3], points[2]], n);
  }
  for (const x of [-1, 1]) for (const y of [-1, 1]) for (const z of [-1, 1]) {
    face([[x * h, y * inner, z * inner], [x * inner, y * h, z * inner], [x * inner, y * inner, z * h]], [x, y, z]);
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingBox(); geometry.computeBoundingSphere();
  return geometry;
}
