export const TAU = Math.PI * 2;
export const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(max, value));
export const distance = (ax: number, az: number, bx: number, bz: number): number => Math.hypot(ax - bx, az - bz);
export const angleDifference = (a: number, b: number): number => Math.atan2(Math.sin(a - b), Math.cos(a - b));

/** Mulberry32: all authoritative randomness flows through this serializable stream. */
export class Random {
  state: number;
  constructor(seed: number) { this.state = seed >>> 0; }
  next(): number {
    this.state = (this.state + 0x6d2b79f5) >>> 0;
    let value = this.state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  }
  range(min: number, max: number): number { return min + (max - min) * this.next(); }
  int(min: number, max: number): number { return Math.floor(this.range(min, max + 1)); }
  chance(probability: number): boolean { return this.next() < probability; }
  pick<T>(values: readonly T[]): T { return values[this.int(0, values.length - 1)]!; }
}
