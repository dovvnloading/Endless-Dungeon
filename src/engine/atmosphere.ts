import {
  AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group,
  NormalBlending, Points, ShaderMaterial, Vector2,
} from 'three';
import { Random } from '../core/math';
import type { Chapter, WorldLayout } from '../game/types';

export type AtmosphereQuality = 'low' | 'balanced' | 'high';
export interface FlameAnchor { x: number; y: number; z: number }
export interface LandmarkAtmosphereAnchor extends FlameAnchor { kind: 'chimney' | 'steam' | 'shaft'; span: number }
type LayerName = 'flame' | 'smoke' | 'ember' | 'dust' | 'haze';
interface Sample extends FlameAnchor {
  phase: number; size: number; spread: number; rate: number; opacity: number; tier: number; lift: number;
}
type Plan = Record<LayerName, Sample[]>;
interface Profile {
  flame: number; smoke: number; dust: number; haze: number;
  fireSize: number; smokeAmount: number; dustAmount: number; hazeAmount: number;
}

const PROFILES: readonly Profile[] = [
  { flame: 0xff9b36, smoke: 0x848384, dust: 0xd6c7ac, haze: 0x8c9da6, fireSize: 0.92, smokeAmount: 0.72, dustAmount: 0.82, hazeAmount: 0.7 },
  { flame: 0x65e5dd, smoke: 0x719b9f, dust: 0xa3d5d4, haze: 0x709da6, fireSize: 0.8, smokeAmount: 0.44, dustAmount: 0.45, hazeAmount: 1.1 },
  { flame: 0xff6823, smoke: 0x967e70, dust: 0xdab391, haze: 0xaa8271, fireSize: 1.1, smokeAmount: 1.0, dustAmount: 0.68, hazeAmount: 0.84 },
];
const LAYERS: readonly LayerName[] = ['flame', 'smoke', 'ember', 'dust', 'haze'];
const MAX_BRAZIERS = 96;
const MAX_ROOMS = 16;
const MAX_LANDMARK_SOURCES = 24;
const POINT_LIMITS = [48, 64, 96] as const;

/** Seeded, presentation-only samples. Tiers are ordered so lower quality keeps
 * one flame at every selected fixture rather than removing whole rooms. */
export function createAtmospherePlan(layout: WorldLayout, anchors: readonly FlameAnchor[], landmarkAnchors: readonly LandmarkAtmosphereAnchor[] = []): Plan {
  const plan: Plan = { flame: [], smoke: [], ember: [], dust: [], haze: [] };
  const profile = PROFILES[layout.chapter];
  if (!profile) return plan;
  const random = new Random(layout.seed ^ 0x47a5c39d ^ layout.chapter);
  const add = (kind: LayerName, anchor: FlameAnchor, size: number, spread: number, rate: number, opacity: number, tier: number, lift = 2.3) => {
    plan[kind].push({ x: anchor.x, y: anchor.y, z: anchor.z, size, spread, rate, opacity, tier, lift, phase: random.next() });
  };
  // Use the authored fixtures, including the ones emitted by RealmLandmarks.
  // Even sampling avoids a boundary traversal order bias if future layouts grow.
  const count = Math.min(anchors.length, MAX_BRAZIERS);
  for (let index = 0; index < count; index++) {
    const anchor = anchors[Math.floor(index * anchors.length / count)];
    const scale = profile.fireSize;
    add('flame', anchor, scale, 0.09, random.range(0.8, 1.2), 0.93, 0);
    add('flame', anchor, scale * 0.66, 0.17, random.range(1.0, 1.5), 0.65, 1);
    add('flame', anchor, scale * 0.44, 0.19, random.range(1.2, 1.8), 0.48, 2);
    for (let i = 0; i < 5; i++) {
      const tier = i === 0 ? 0 : i < 3 ? 1 : 2;
      add('smoke', anchor, random.range(0.95, 1.5), random.range(0.32, 0.72), random.range(0.16, 0.26), profile.smokeAmount, tier);
    }
    for (let i = 0; i < 7; i++) {
      const tier = i < 2 ? 0 : i < 4 ? 1 : 2;
      add('ember', anchor, random.range(0.035, 0.075), random.range(0.28, 0.72), random.range(0.38, 0.8), layout.chapter === 1 ? 0.45 : 0.9, tier);
    }
  }
  // Larger atmospheric sources belong to actual landmarks. Their footprint
  // is visual only; a vent does not introduce an untelegraphed gameplay hazard.
  const landmarkCount = Math.min(landmarkAnchors.length, MAX_LANDMARK_SOURCES);
  for (let index = 0; index < landmarkCount; index++) {
    const anchor = landmarkAnchors[Math.floor(index * landmarkAnchors.length / landmarkCount)];
    if (anchor.kind === 'shaft') {
      for (let i = 0; i < 18; i++) {
        const y = random.range(-0.4, 0.4) * anchor.span;
        add('dust', { x: anchor.x + y * 0.22 + random.range(-0.75, 0.75), y: anchor.y + y, z: anchor.z + random.range(-0.55, 0.55) },
          random.range(0.037, 0.072), 0.24, random.range(0.065, 0.11), 1.12, i % 3);
      }
      continue;
    }
    const chimney = anchor.kind === 'chimney';
    for (let i = 0; i < (chimney ? 8 : 6); i++) {
      add('smoke', anchor, chimney ? random.range(1.6, 2.65) : random.range(1.1, 1.9),
        chimney ? random.range(0.75, 1.25) : random.range(0.55, 0.95),
        chimney ? random.range(0.11, 0.18) : random.range(0.11, 0.17),
        chimney ? 0.92 : 0.56, i < 2 ? 0 : i < 4 ? 1 : 2, anchor.span);
    }
  }
  for (const room of layout.rooms.slice(0, MAX_ROOMS)) {
    const sanctuary = layout.chapter === 0 && room.regionId === 'c1-region-7';
    const corridor = room.kind === 'corridor' || room.kind === 'crossing';
    // Haze sits beside the rear and west walls, not across the central combat lane.
    const insetX = Math.max(0, room.w / 2 - 1.7);
    const insetZ = Math.max(0, room.d / 2 - 1.7);
    const haze = profile.hazeAmount * (sanctuary ? 0.45 : corridor ? 0.65 : 1);
    for (let i = 0; i < 6; i++) {
      const west = i % 2 === 0;
      add('haze', {
        x: room.x + (west ? -insetX : random.range(-0.85, 0.85) * insetX),
        y: random.range(0.32, 0.66),
        z: room.z + (west ? random.range(-0.85, 0.85) * insetZ : -insetZ),
      }, random.range(2.2, 3.5), 0.55, random.range(0.045, 0.085), haze, i < 2 ? 0 : i < 4 ? 1 : 2);
    }
    // Dust is sampled in each room, so it stays with the architecture as the camera moves.
    const dust = profile.dustAmount * (sanctuary ? 0.58 : 1);
    for (let i = 0; i < (corridor ? 12 : 24); i++) {
      add('dust', {
        x: room.x + random.range(-0.85, 0.85) * insetX,
        y: random.range(0.7, 3.9),
        z: room.z + random.range(-0.85, 0.85) * insetZ,
      }, random.range(0.025, 0.061), 0.38, random.range(0.065, 0.16), dust, i % 3);
    }
  }
  for (const layer of LAYERS) plan[layer].sort((a, b) => a.tier - b.tier);
  return plan;
}

const VERTEX = `
uniform float time;
uniform float viewportHeight;
uniform float pointLimit;
uniform float kind;
uniform vec2 focus;
attribute vec4 fx;
attribute vec2 detail;
varying float vAge;
varying float vSeed;
varying float vOpacity;
void main() {
  float p = fract(time * fx.w + fx.x);
  float a = fx.x * 6.2831853 + time * .55;
  float size = fx.y;
  float opacity = detail.x;
  vec3 point = position;
  if (kind < .5) {
    float pulse = sin(p * 6.2831853 + fx.x * 12.);
    point.y += .36 + pulse * .08;
    point.xz += vec2(sin(a * 3.), cos(a * 2.1)) * fx.z * (.75 + pulse * .22);
    size *= .91 + .13 * pulse;
  } else if (kind < 1.5) {
    point.y += .18 + min(.3, detail.y * .13) + p * detail.y;
    point.xz += vec2(.7 * p + sin(a) * .28, cos(a * .8) * .45) * fx.z;
    size *= .45 + p * 1.15;
    opacity *= smoothstep(0., .16, p) * (1. - smoothstep(.62, 1., p));
  } else if (kind < 2.5) {
    point.y += .24 + p * 2.15;
    point.xz += vec2(sin(a), cos(a * .8)) * fx.z * p;
    opacity *= smoothstep(0., .12, p) * (1. - smoothstep(.42, 1., p));
  } else if (kind < 3.5) {
    point += vec3(sin(a), sin(a * .6), cos(a * .8)) * fx.z;
    opacity *= .6 + .4 * sin(a * 1.5);
  } else {
    point.xz += vec2(sin(a * .3), cos(a * .21)) * fx.z;
    point.y += sin(a * .2) * .12;
    opacity *= .82 + .18 * sin(a * .35);
  }
  float distanceToFocus = length(position.xz - focus);
  opacity *= 1. - smoothstep(19., 32., distanceToFocus);
  vec4 view = modelViewMatrix * vec4(point, 1.);
  vAge = p;
  vSeed = fx.x;
  // A gentle depth fade matches the scene's existing fog without turning
  // additive fire into an opaque fog-colored square.
  vOpacity = opacity * mix(.55, 1., exp(-pow(max(0., -view.z) * .021, 2.)));
  gl_Position = projectionMatrix * view;
  gl_PointSize = clamp(size * viewportHeight * .5 * projectionMatrix[1][1] / max(1., -view.z), 1., pointLimit);
  if (vOpacity < .001 || view.z > -.1) {
    gl_Position = vec4(2., 2., 2., 1.);
    gl_PointSize = 1.;
  }
}
`;

const FRAGMENT = `
uniform float time;
uniform float kind;
uniform vec3 tint;
varying float vAge;
varying float vSeed;
varying float vOpacity;
// Polynomial hash avoids four transcendental evaluations per noise octave.
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + vec2(1., 1.)), f.x), f.y);
}
void main() {
  vec2 uv = gl_PointCoord;
  vec2 centered = (uv - .5) * 2.;
  float r = length(kind > 3.5 ? centered * vec2(1., 2.25) : centered);
  float alpha;
  vec3 color = tint;
  if (kind < .5) {
    // Tapered tongues, a bright lower core and irregular upward-flowing edges.
    float y = 1. - uv.y;
    float width = .35 * pow(max(.01, 1. - y), .62) + .025;
    float distortion = (noise(vec2(y * 5. - time * 3., vSeed * 14.)) - .5) * .27 * y;
    float x = abs(uv.x - .5 + distortion) / width;
    float edge = (1. - smoothstep(.52, 1., x)) * smoothstep(0., .12, y) * (1. - smoothstep(.74, 1., y));
    float core = (1. - smoothstep(.1, .65, x)) * (1. - smoothstep(.15, .68, y));
    color = mix(tint * 1.5, mix(tint, vec3(1.), .76) * 1.9, core);
    alpha = edge * (.72 + .28 * core);
  } else if (kind < 1.5 || kind > 3.5) {
    // Soft, multi-scale wisps with no hard sprite edges.
    vec2 p = centered * (kind > 3.5 ? vec2(1.9, 4.6) : vec2(2.8, 2.4));
    p += vec2(vSeed * 17., -time * .24);
    float n = noise(p) * .68 + noise(p * 2.1) * .32;
    float falloff = pow(max(0., 1. - r), kind > 3.5 ? 1.5 : 1.15);
    alpha = falloff * (.36 + .64 * n) * (kind > 3.5 ? .15 : .22);
    color *= .75 + .25 * n;
  } else {
    float dotCore = 1. - smoothstep(.12, .8, r);
    alpha = dotCore * (kind < 2.5 ? .95 : .6);
    if (kind < 2.5) color *= 1.5 + (1. - vAge) * .7;
  }
  alpha *= vOpacity;
  if (alpha < .004) discard;
  gl_FragColor = vec4(color, alpha);
}
`;

interface Layer {
  points: Points<BufferGeometry, ShaderMaterial>;
  counts: readonly number[];
  name: LayerName;
}

/** Five bounded batches, no per-particle objects or per-frame buffer uploads.
 * All coordinates are chapter-local; no simulation or saved state is touched. */
export class OpeningAtmosphere {
  readonly group = new Group();
  private readonly layers: Layer[] = [];
  private elapsed = 0;
  private previousTime: number | null = null;
  private disposed = false;

  constructor(layout: WorldLayout, chapter: Chapter, anchors: readonly FlameAnchor[], landmarkAnchors: readonly LandmarkAtmosphereAnchor[] = []) {
    this.group.name = 'opening-atmosphere';
    const profile = PROFILES[chapter.id];
    if (!profile) return;
    const plan = createAtmospherePlan(layout, anchors, landmarkAnchors);
    const tints = [profile.flame, profile.smoke, profile.flame, profile.dust, profile.haze];
    LAYERS.forEach((name, kind) => {
      const samples = plan[name];
      if (!samples.length) return;
      const geometry = new BufferGeometry();
      geometry.setAttribute('position', new Float32BufferAttribute(samples.flatMap(s => [s.x, s.y, s.z]), 3));
      geometry.setAttribute('fx', new Float32BufferAttribute(samples.flatMap(s => [s.phase, s.size, s.spread, s.rate]), 4));
      geometry.setAttribute('detail', new Float32BufferAttribute(samples.flatMap(s => [s.opacity, s.lift]), 2));
      const counts = [0, 1, 2].map(tier => samples.filter(s => s.tier <= tier).length);
      const translucent = name === 'smoke' || name === 'haze';
      const material = new ShaderMaterial({
        uniforms: { time: { value: 0 }, kind: { value: kind }, tint: { value: new Color(tints[kind]) },
          viewportHeight: { value: 720 }, pointLimit: { value: 64 }, focus: { value: new Vector2(layout.spawn.x, layout.spawn.z) } },
        vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true,
        depthTest: true, depthWrite: false, blending: translucent ? NormalBlending : AdditiveBlending,
      });
      const points = new Points(geometry, material);
      points.name = `atmosphere-${name}`;
      // GPU displacement extends beyond the anchor bounding box. Shader-side
      // distance rejection keeps off-camera sprites from rasterizing.
      points.frustumCulled = false;
      points.renderOrder = translucent ? -3 : -2;
      this.group.add(points);
      this.layers.push({ name, points, counts });
    });
  }

  update(time: number, motion: boolean, active: boolean, x: number, z: number, quality: AtmosphereQuality, viewportHeight: number): void {
    if (this.disposed) return;
    const dt = this.previousTime === null ? 0 : Math.max(0, Math.min(0.1, time - this.previousTime));
    this.previousTime = time;
    if (motion && active) this.elapsed += dt;
    const tier = quality === 'high' ? 2 : quality === 'balanced' ? 1 : 0;
    for (const { points, counts, name } of this.layers) {
      points.visible = motion || (name !== 'dust' && name !== 'ember');
      const uniforms = points.material.uniforms;
      uniforms.time.value = motion ? this.elapsed : 0;
      uniforms.viewportHeight.value = viewportHeight;
      uniforms.pointLimit.value = motion ? POINT_LIMITS[tier] : POINT_LIMITS[0];
      uniforms.focus.value.set(x, z);
      const count = counts[motion ? tier : 0];
      if (points.geometry.drawRange.count !== count) points.geometry.setDrawRange(0, count);
    }
  }

  /** Read-only diagnostics for real browser validation; no mutation API. */
  getStats() {
    return {
      time: this.elapsed,
      layers: this.layers.map(({ name, points }) => ({ name, visible: points.visible,
        count: points.geometry.drawRange.count, pointLimit: Number(points.material.uniforms.pointLimit.value),
        shaderTime: Number(points.material.uniforms.time.value) })),
    };
  }

  dispose(): void {
    if (this.disposed) return;
    this.disposed = true;
    for (const { points } of this.layers) {
      points.geometry.dispose();
      points.material.dispose();
    }
    this.layers.length = 0;
    this.group.clear();
  }
}
