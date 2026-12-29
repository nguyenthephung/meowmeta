import type { Tick } from '../../api/contract';
import type { DamageVisual } from '../../catalog/catalog-parser';
import type { StageRect } from '../battle-layout';
import { MS_PER_TICK_AT_1X } from '../replay/playback-clock';
import type { StagePoint } from '../replay/fx-curves';
import { FX_TICKS, presetParticles, type FxSize } from './fx-presets';
import { along, direction, pick, type EndesgaColor, type Emit, type Particle } from './particle';
import { splitMix64, type RandomInts } from './split-mix';
import {
  pixelCentre,
  type BurstSystem,
  type FlightSystem,
  type GlowTone,
  type VfxEvent,
} from './vfx-events';
export interface BeamStroke {
  readonly points: readonly StagePoint[];
  readonly thickness: number;
  readonly color: EndesgaColor;
}
export interface PixelRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface Mark {
  readonly rects: readonly PixelRect[];
  readonly color: EndesgaColor;
  readonly outline: EndesgaColor;
}
export const MAX_PARTICLES = 256;
export const BEAM_TICKS = 3;
export const SMASH_FIRST_AGE = 2;
export const SMASH_TICKS = 5;
export const GLOW_TICKS = 3;
export const SMASH_CORE_PX = 28;
export const SMASH_RAY_PX: Readonly<Record<FxSize, number>> = { SMALL: 32, MEDIUM: 40, LARGE: 48 };
const SMASH_RAY_THICKNESS_PX = 4;
const SMASH_THIRDS_LEFT = [3, 2, 1] as const;
const SMASH_RAY_DIRECTIONS_PERMILLE: readonly StagePoint[] = [
  { x: 1000, y: 0 },
  { x: 707, y: 707 },
  { x: 0, y: 1000 },
  { x: -707, y: 707 },
  { x: -1000, y: 0 },
  { x: -707, y: -707 },
  { x: 0, y: -1000 },
  { x: 707, y: -707 },
];
export const GLOW_RADII_PX = [24, 48, 72] as const;
const GLOW_RIM_PX = 6;
const GLOW_COLORS: Readonly<Record<GlowTone, Omit<Mark, 'rects'>>> = {
  BUFF: { color: '#fee761', outline: '#ffffff' },
  BLOCK: { color: '#0099db', outline: '#c0cbdc' },
};
export const VFX_TICKS: Readonly<Record<BurstSystem | FlightSystem, number>> = {
  BURN: 8,
  POISON: 8,
  HEAL: 8,
  BLOCK: 6,
  COLD: 8,
  DIVINE_SHIELD: 6,
  REVIVE: 10,
  VAMPIRISM: 7,
  THORNS: 5,
};
export const VFX_COLORS = {
  BURN: ['#f77622', '#e43b44', '#feae34'],
  POISON: ['#3e8948', '#63c74d'],
  HEAL: ['#63c74d', '#ffffff'],
  VAMPIRISM: ['#a22633', '#e43b44'],
  BLOCK: ['#0099db', '#c0cbdc'],
  THORNS: ['#8b9bb4', '#ffffff'],
  COLD: ['#2ce8f5', '#ffffff'],
  DIVINE_SHIELD: ['#feae34', '#ead4aa'],
  REVIVE: ['#ffffff', '#fee761'],
  LASER: ['#b55088', '#2ce8f5'],
  LIGHTNING: ['#fee761', '#ffffff'],
} as const satisfies Readonly<
  Record<BurstSystem | FlightSystem | DamageVisual, readonly EndesgaColor[]>
>;
const VAMPIRISM_FLIGHT_TICKS = 6;
const VAMPIRISM_ARC_GRAVITY = 12;
const LIGHTNING_JOINTS = 4;
const LIGHTNING_JAG_PX = 18;
function swayPx(t: number, phase: number, amplitude: number): number {
  return (Math.floor(t * 3) + phase) % 2 === 0 ? amplitude : -amplitude;
}
function burn(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  for (let k = 0; k < 8; k++) {
    const dx = rng.int(-150, 150);
    const dy = rng.int(-56, 40);
    const rise = rng.int(3, 6);
    const size = rng.int(2, 3);
    const color = pick(VFX_COLORS.BURN, rng);
    const delay = rng.int(0, 2);
    const phase = rng.int(0, 1);
    const t = age - delay;
    if (t < 0 || t >= VFX_TICKS.BURN - delay) continue;
    const x = c.x + dx + swayPx(t, phase, 2);
    emit({ shape: 'DOT', x, y: along(c.y + dy, -rise, 0.4, t), size, color });
  }
}
function poison(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  for (let k = 0; k < 8; k++) {
    const bubble = k < 5;
    const dx = rng.int(-140, 140);
    const dy = rng.int(-40, 40);
    const speed = rng.int(2, 4);
    const delay = rng.int(0, 2);
    const t = age - delay;
    if (t < 0 || t >= VFX_TICKS.POISON - delay) continue;
    emit(
      bubble
        ? { shape: 'HEX', x: c.x + dx, y: along(c.y + dy, -speed, 0, t), size: 1, color: '#63c74d' }
        : {
            shape: 'DOT',
            x: c.x + dx,
            y: along(c.y + dy, speed - 2, 1.2, t),
            size: 2,
            color: '#3e8948',
          },
    );
  }
}
function heal(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  for (let k = 0; k < 4; k++) {
    const dx = rng.int(-120, 120);
    const dy = rng.int(-30, 30);
    const rise = rng.int(3, 5);
    const color = pick(VFX_COLORS.HEAL, rng);
    const delay = rng.int(0, 2);
    const t = age - delay;
    if (t < 0 || t >= VFX_TICKS.HEAL - delay) continue;
    emit({ shape: 'PLUS', x: c.x + dx, y: along(c.y + dy, -rise, 0.2, t), size: 2, color });
  }
}
function block(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  const settle = VFX_TICKS.BLOCK - 2;
  for (let k = 0; k < 6; k++) {
    const dir = direction(rng);
    const distance = rng.int(60, 110);
    const color = pick(VFX_COLORS.BLOCK, rng);
    const start = { x: (dir.x * distance) / 1000, y: (dir.y * distance) / 1000 };
    const t = Math.min(age, settle);
    const pull = (axis: number) =>
      along(axis, (-1.5 * axis) / settle, (1.5 * axis) / settle ** 2, t);
    emit({ shape: 'HEX', x: c.x + pull(start.x), y: c.y + pull(start.y), size: 2, color });
  }
}
function cold(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  for (let k = 0; k < 6; k++) {
    const dx = rng.int(-140, 140);
    const dy = rng.int(-50, 50);
    const fall = rng.int(1, 2);
    const color = pick(VFX_COLORS.COLD, rng);
    const delay = rng.int(0, 2);
    const t = age - delay;
    if (t < 0 || t >= VFX_TICKS.COLD - delay) continue;
    emit({ shape: 'CRYSTAL', x: c.x + dx, y: along(c.y + dy, fall, 0, t), size: 2, color });
  }
}
function divineShield(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  for (let k = 0; k < 10; k++) {
    const dir = direction(rng);
    const speed = rng.int(6, 10);
    const size = rng.int(2, 3);
    const color = pick(VFX_COLORS.DIVINE_SHIELD, rng);
    const vx = (dir.x * speed) / 1000;
    const vy = (dir.y * speed) / 1000;
    emit({
      shape: k % 2 === 0 ? 'DASH' : 'DOT',
      x: along(c.x, vx, 0, age),
      y: along(c.y, vy, 0.8, age),
      size,
      color,
    });
  }
}
function revive(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  const c = pixelCentre(over);
  if (age < 6) {
    const width = Math.max(2, 8 - 2 * Math.floor(age));
    emit({
      shape: 'COLUMN',
      x: c.x - width / 2,
      y: over.y,
      width,
      height: over.height,
      color: '#ffffff',
    });
  }
  if (age < 4) {
    for (const side of [-1, 1]) {
      emit({
        shape: 'COLUMN',
        x: c.x + side * 10,
        y: over.y,
        width: 2,
        height: over.height,
        color: '#fee761',
      });
    }
  }
  for (let k = 0; k < 6; k++) {
    const dx = rng.int(-50, 50);
    const dy = rng.int(0, 40);
    const fall = rng.int(2, 4);
    const color = pick(VFX_COLORS.REVIVE, rng);
    const phase = rng.int(0, 1);
    emit({
      shape: 'DASH',
      x: c.x + dx + swayPx(age, phase, 3),
      y: along(over.y + dy, fall, 0, age),
      size: 2,
      color,
    });
  }
}
function vampirism(
  from: StagePoint,
  to: StagePoint,
  age: number,
  rng: RandomInts,
  emit: Emit,
): void {
  const flight = VAMPIRISM_FLIGHT_TICKS;
  const g = VAMPIRISM_ARC_GRAVITY;
  for (let k = 0; k < 6; k++) {
    const jx = rng.int(-10, 10);
    const jy = rng.int(-10, 10);
    const delay = rng.int(0, 1);
    const color = pick(VFX_COLORS.VAMPIRISM, rng);
    const t = age - delay;
    if (t < 0 || t > flight) continue;
    const vx = (to.x - from.x) / flight;
    const vy = (to.y - from.y) / flight - (g * flight) / 2;
    emit({
      shape: 'DOT',
      x: along(from.x + jx, vx, 0, t),
      y: along(from.y + jy, vy, g, t),
      size: 3,
      color,
    });
  }
}
function thorns(from: StagePoint, to: StagePoint, age: number, rng: RandomInts, emit: Emit): void {
  const toward = Math.sign(to.x - from.x) || 1;
  for (let k = 0; k < 6; k++) {
    const speed = rng.int(14, 24);
    const vy = rng.int(-8, 2);
    const dy = rng.int(-20, 20);
    const color = pick(VFX_COLORS.THORNS, rng);
    emit({
      shape: 'DASH',
      x: along(from.x, toward * speed, 0, age),
      y: along(from.y + dy, vy, 1.6, age),
      size: 2,
      color,
    });
  }
}
function frost(over: StageRect, age: number, rng: RandomInts, emit: Emit): void {
  for (let k = 0; k < 10; k++) {
    const x = over.x + rng.int(0, over.width - 2);
    const y = over.y + rng.int(0, over.height - 2);
    const color = pick(VFX_COLORS.COLD, rng);
    if ((Math.floor(age * 2) + k) % 3 === 0) continue;
    emit({ shape: 'DOT', x, y, size: 2, color });
  }
}
function sparks(visual: DamageVisual, at: StagePoint, age: number, rng: RandomInts, emit: Emit) {
  for (let k = 0; k < 4; k++) {
    const dir = direction(rng);
    const speed = rng.int(3, 6);
    const color = pick(VFX_COLORS[visual], rng);
    emit({
      shape: 'DOT',
      x: along(at.x, (dir.x * speed) / 1000, 0, age),
      y: along(at.y, (dir.y * speed) / 1000, 0.6, age),
      size: 2,
      color,
    });
  }
}
function durationOf(event: VfxEvent): number {
  switch (event.kind) {
    case 'BURST':
    case 'FLIGHT':
      return VFX_TICKS[event.system];
    case 'FROST':
      return event.untilTick - event.tick;
    case 'BEAM':
      return BEAM_TICKS;
    case 'PRESET':
      return FX_TICKS[event.fx.style];
    case 'SMASH':
      return SMASH_TICKS;
    case 'GLOW':
      return GLOW_TICKS;
  }
}
function ageOf(event: VfxEvent, tick: Tick, ms: number): number | undefined {
  const age = tick - event.tick + ms / MS_PER_TICK_AT_1X;
  return age >= 0 && age < durationOf(event) ? age : undefined;
}
type BurstDraw = (over: StageRect, age: number, rng: RandomInts, emit: Emit) => void;
const BURSTS: Readonly<Record<BurstSystem, BurstDraw>> = {
  BURN: burn,
  POISON: poison,
  HEAL: heal,
  BLOCK: block,
  COLD: cold,
  DIVINE_SHIELD: divineShield,
  REVIVE: revive,
};
function emitEvent(event: VfxEvent, age: number, emit: Emit): void {
  const rng = splitMix64(event.seed);
  switch (event.kind) {
    case 'BURST':
      BURSTS[event.system](event.over, age, rng, emit);
      return;
    case 'FLIGHT':
      (event.system === 'VAMPIRISM' ? vampirism : thorns)(event.from, event.to, age, rng, emit);
      return;
    case 'FROST':
      frost(event.over, age, rng, emit);
      return;
    case 'BEAM':
      sparks(event.visual, event.to, age, rng, emit);
      return;
    case 'PRESET':
      presetParticles(event, age, rng, emit);
      return;
    case 'SMASH':
    case 'GLOW':
      return;
  }
}
/** Particles shown at `ms` (replay milliseconds, 0 <= ms < 100) into `tick`; past {@link MAX_PARTICLES} the events with a larger index lose their particles first. */
export function particlesAt(events: readonly VfxEvent[], tick: Tick, ms: number): Particle[] {
  const out: Particle[] = [];
  for (const event of events) {
    const age = ageOf(event, tick, ms);
    if (age === undefined) continue;
    const spawned: Particle[] = [];
    emitEvent(event, age, (particle) => spawned.push(particle));
    out.push(...spawned.slice(0, MAX_PARTICLES - out.length));
    if (out.length === MAX_PARTICLES) break;
  }
  return out;
}
function lightningPoints(event: VfxEvent & { kind: 'BEAM' }, age: number): StagePoint[] {
  const rng = splitMix64(event.seed);
  const { from, to } = event;
  const xMajor = Math.abs(to.x - from.x) >= Math.abs(to.y - from.y);
  const segments = LIGHTNING_JOINTS + 1;
  for (let skipped = 0; skipped < Math.floor(age) * LIGHTNING_JOINTS; skipped++) {
    rng.int(-LIGHTNING_JAG_PX, LIGHTNING_JAG_PX);
  }
  const joints = Array.from({ length: LIGHTNING_JOINTS }, (_, k) => {
    const jag = rng.int(-LIGHTNING_JAG_PX, LIGHTNING_JAG_PX);
    const x = Math.floor(from.x + ((to.x - from.x) * (k + 1)) / segments);
    const y = Math.floor(from.y + ((to.y - from.y) * (k + 1)) / segments);
    return xMajor ? { x, y: y + jag } : { x: x + jag, y };
  });
  return [from, ...joints, to];
}
/** Beam strokes shown at `ms` (replay milliseconds) into `tick`, outer stroke first. */
export function beamsAt(events: readonly VfxEvent[], tick: Tick, ms: number): BeamStroke[] {
  return events.flatMap((event): BeamStroke[] => {
    if (event.kind !== 'BEAM') return [];
    const age = ageOf(event, tick, ms);
    if (age === undefined) return [];
    const [outer, inner] = VFX_COLORS[event.visual];
    switch (event.visual) {
      case 'LASER': {
        const thickness = 2 + (Math.floor(age * 4) % 3);
        const points = [event.from, event.to];
        return [
          { points, thickness, color: outer },
          { points, thickness: 1, color: inner },
        ];
      }
      case 'LIGHTNING': {
        const points = lightningPoints(event, age);
        return [
          { points, thickness: 3, color: outer },
          { points, thickness: 1, color: inner },
        ];
      }
    }
  });
}
function smashRects(at: StagePoint, size: FxSize, thirds: number): PixelRect[] {
  const core = Math.floor((SMASH_CORE_PX * thirds) / 3);
  const reach = Math.floor(core / 2) + Math.floor((SMASH_RAY_PX[size] * thirds) / 3);
  const thickness = Math.max(1, Math.floor((SMASH_RAY_THICKNESS_PX * thirds) / 3));
  const half = Math.floor(core / 2);
  const rays = SMASH_RAY_DIRECTIONS_PERMILLE.flatMap((dir) =>
    lineRuns(
      at,
      {
        x: at.x + Math.trunc((dir.x * reach) / 1000),
        y: at.y + Math.trunc((dir.y * reach) / 1000),
      },
      thickness,
    ),
  );
  return [{ x: at.x - half, y: at.y - half, width: core, height: core }, ...rays];
}
function ringRects(at: StagePoint, radius: number): PixelRect[] {
  const inner = radius - GLOW_RIM_PX / 2;
  const outer = radius + GLOW_RIM_PX / 2;
  const rects: PixelRect[] = [];
  for (let dy = -outer; dy <= outer; dy++) {
    const reach = Math.floor(Math.sqrt(outer * outer - dy * dy));
    const y = at.y + dy;
    if (Math.abs(dy) >= inner) {
      rects.push({ x: at.x - reach, y, width: 2 * reach + 1, height: 1 });
      continue;
    }
    const hole = Math.ceil(Math.sqrt(inner * inner - dy * dy));
    rects.push(
      { x: at.x - reach, y, width: reach - hole + 1, height: 1 },
      { x: at.x + hole, y, width: reach - hole + 1, height: 1 },
    );
  }
  return rects;
}
/** Smash marks on Máu bars and Buff rings on Hero panels shown on `tick` (GDD 7.1 "Đòn nhìn thấy được"); each mark is drawn as its rects grown by 1px in `outline`, then its rects in `color`. */
export function marksAt(events: readonly VfxEvent[], tick: Tick): Mark[] {
  return events.flatMap((event): Mark[] => {
    const age = tick - event.tick;
    switch (event.kind) {
      case 'SMASH': {
        const thirds: number | undefined = SMASH_THIRDS_LEFT[age - SMASH_FIRST_AGE];
        if (thirds === undefined) return [];
        const { color, outline } = event;
        return [{ rects: smashRects(event.at, event.size, thirds), color, outline }];
      }
      case 'GLOW': {
        const radius: number | undefined = GLOW_RADII_PX[age];
        if (radius === undefined) return [];
        return [{ rects: ringRects(event.at, radius), ...GLOW_COLORS[event.tone] }];
      }
      default:
        return [];
    }
  });
}
/** A rect grown by 1px on every side, for a mark outline. */
export function outlineRect({ x, y, width, height }: PixelRect): PixelRect {
  return { x: x - 1, y: y - 1, width: width + 2, height: height + 2 };
}
interface Run {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
}
function lineRuns(a: StagePoint, b: StagePoint, thickness: number): PixelRect[] {
  const half = Math.floor(thickness / 2);
  const dx = Math.abs(b.x - a.x);
  const dy = -Math.abs(b.y - a.y);
  const sx = a.x < b.x ? 1 : -1;
  const sy = a.y < b.y ? 1 : -1;
  const xMajor = dx >= -dy;
  const runs: Run[] = [];
  let x = a.x;
  let y = a.y;
  let error = dx + dy;
  for (;;) {
    const run = runs.at(-1);
    if (run !== undefined && (xMajor ? run.minY === y : run.minX === x)) {
      run.minX = Math.min(run.minX, x);
      run.maxX = Math.max(run.maxX, x);
      run.minY = Math.min(run.minY, y);
      run.maxY = Math.max(run.maxY, y);
    } else {
      runs.push({ minX: x, maxX: x, minY: y, maxY: y });
    }
    if (x === b.x && y === b.y) break;
    const doubled = 2 * error;
    if (doubled >= dy) {
      error += dy;
      x += sx;
    }
    if (doubled <= dx) {
      error += dx;
      y += sy;
    }
  }
  return runs.map(({ minX, maxX, minY, maxY }) => ({
    x: minX - half,
    y: minY - half,
    width: maxX - minX + thickness,
    height: maxY - minY + thickness,
  }));
}
/** Bresenham rasterisation of a stroke as whole-pixel rectangles, one per run along the major axis. */
export function strokeRects({ points, thickness }: BeamStroke): PixelRect[] {
  return points.slice(1).flatMap((to, k) => {
    const from = points[k];
    return from === undefined ? [] : lineRuns(from, to, thickness);
  });
}
/** Whole-pixel rectangles that draw one particle. */
export function particleRects(particle: Particle): PixelRect[] {
  const { x, y } = particle;
  if (particle.shape === 'COLUMN') {
    return [{ x, y, width: particle.width, height: particle.height }];
  }
  const s = particle.size;
  switch (particle.shape) {
    case 'DOT':
      return [{ x, y, width: s, height: s }];
    case 'DASH':
      return [{ x, y, width: 2 * s, height: s }];
    case 'PLUS':
      return [
        { x: x - s, y, width: 3 * s, height: s },
        { x, y: y - s, width: s, height: 3 * s },
      ];
    case 'HEX':
      return [
        { x: x - s, y: y - s, width: 2 * s, height: s },
        { x: x - 2 * s, y, width: 4 * s, height: s },
        { x: x - s, y: y + s, width: 2 * s, height: s },
      ];
    case 'CRYSTAL':
      return [
        { x, y: y - 2 * s, width: s, height: 5 * s },
        { x: x - s, y: y - s, width: 3 * s, height: 3 * s },
      ];
  }
}
