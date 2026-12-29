import type { StagePoint } from '../replay/fx-curves';
import type { ENDESGA_32 } from './endesga32';
import type { SpriteRef } from './sprite-copy';
import type { RandomInts } from './split-mix';

export type EndesgaColor = (typeof ENDESGA_32)[number];
export type DotShape = 'DOT' | 'PLUS' | 'HEX' | 'CRYSTAL' | 'DASH' | 'PAW' | 'CRUMB';
export type Particle =
  | {
      readonly shape: DotShape;
      readonly x: number;
      readonly y: number;
      readonly size: number;
      readonly color: EndesgaColor;
    }
  | {
      readonly shape: 'COLUMN';
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly color: EndesgaColor;
    }
  | {
      readonly shape: 'SILHOUETTE';
      readonly sprite: SpriteRef;
      readonly x: number;
      readonly y: number;
      readonly color: EndesgaColor;
    }
  | {
      readonly shape: 'SHARD';
      readonly sprite: SpriteRef;
      readonly cut: number;
      readonly x: number;
      readonly y: number;
    };
export const SHARD_PX = 4;
export type Emit = (particle: Particle) => void;

const DIRECTIONS_PERMILLE: readonly StagePoint[] = [
  { x: 1000, y: 0 },
  { x: 866, y: 500 },
  { x: 500, y: 866 },
  { x: 0, y: 1000 },
  { x: -500, y: 866 },
  { x: -866, y: 500 },
  { x: -1000, y: 0 },
  { x: -866, y: -500 },
  { x: -500, y: -866 },
  { x: 0, y: -1000 },
  { x: 500, y: -866 },
  { x: 866, y: -500 },
];
export const DIRECTION_COUNT = DIRECTIONS_PERMILLE.length;

export function along(p0: number, v: number, g: number, t: number): number {
  return Math.floor(p0 + v * t + (g * t * t) / 2);
}
export function pick<T>(colors: readonly T[], rng: RandomInts): T {
  const color = colors[rng.int(0, colors.length - 1)];
  if (color === undefined) throw new Error('empty VFX palette');
  return color;
}
export function directionAt(index: number): StagePoint {
  const dir = DIRECTIONS_PERMILLE[index % DIRECTION_COUNT];
  if (dir === undefined) throw new Error(`no VFX direction ${index}`);
  return dir;
}
export function direction(rng: RandomInts): StagePoint {
  return directionAt(rng.int(0, DIRECTION_COUNT - 1));
}
