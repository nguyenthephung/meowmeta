import type { Tick } from '../../api/contract';
import type { DamageVisual } from '../../catalog/catalog-parser';
import type { StageRect } from '../battle-layout';
import { MS_PER_TICK_AT_1X } from '../replay/playback-clock';
import type { StagePoint } from '../replay/fx-curves';
import { FX_TICKS, presetParticles, type FxSize } from './fx-presets';
import {
  SHARD_PX,
  along,
  direction,
  pick,
  type EndesgaColor,
  type Emit,
  type Particle,
} from './particle';
import { splitMix64, type RandomInts } from './split-mix';
import {
  pixelCentre,
  type BurstSystem,
  type FlightSystem,
  type GlowTone,
  type MuzzleAim,
  STREAK_TICKS,
  type RayPattern,
  type VfxEvent,
} from './vfx-events';
export interface BeamStroke {
  readonly index: number;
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
export interface MarkLayer {
  readonly color: EndesgaColor;
  readonly rects: readonly PixelRect[];
}
export interface Mark {
  readonly index: number;
  readonly layers: readonly MarkLayer[];
  readonly maxOpaquePx: number;
}
export const MAX_PARTICLES = 256;
export const MAX_OPAQUE_PX = 230_400;
export const BEAM_TICKS = 3;
export const AFTERIMAGE_TICKS = 1;
export const MUZZLE_TICKS = 3;
export const MUZZLE_BODY_PARTICLES = 6;
export const MUZZLE_PARTICLES = 8;
export const SHARD_TICKS = 5;
export const HP_EDGE_TICKS = 3;
export const COLUMN_TICKS = 3;
export const IMPACT_CORE_PX: Readonly<Record<FxSize, number>> = {
  SMALL: 28,
  MEDIUM: 36,
  LARGE: 44,
};
export const IMPACT_RAY_PX: Readonly<Record<FxSize, number>> = { SMALL: 32, MEDIUM: 40, LARGE: 48 };
const IMPACT_THIRDS_LEFT = [3, 2, 1] as const;
const RAY_GAP_PX = [0, 8, 16] as const;
const RAY_THICKNESS_PX = 4;
const AXES_PERMILLE: readonly StagePoint[] = [
  { x: 1000, y: 0 },
  { x: 0, y: 1000 },
  { x: -1000, y: 0 },
  { x: 0, y: -1000 },
];
const DIAGONALS_PERMILLE: readonly StagePoint[] = [
  { x: 707, y: 707 },
  { x: -707, y: 707 },
  { x: -707, y: -707 },
  { x: 707, y: -707 },
];
export const RAY_DIRECTIONS_PERMILLE: Readonly<Record<RayPattern, readonly StagePoint[]>> = {
  STRAIGHT_4: AXES_PERMILLE,
  DIAGONAL_4: DIAGONALS_PERMILLE,
  RAYS_8: [...AXES_PERMILLE, ...DIAGONALS_PERMILLE],
  RAYS_6: [
    { x: 1000, y: 0 },
    { x: 500, y: 866 },
    { x: -500, y: 866 },
    { x: -1000, y: 0 },
    { x: -500, y: -866 },
    { x: 500, y: -866 },
  ],
};
export const RING_RADII_PX = [24, 40, 52] as const;
const RING_THICKNESS_PX = 2;
const RING_DASH_PX = 8;
const DASHED_RING_STEP = 2;
const SHADOW_OFFSET_PX = 2;
const BEVEL_PX = 2;
export const COLUMN_OVAL = { rx: 72, ry: 36, rimPx: 6, risePx: 12 } as const;
const COLUMN_COLORS: Readonly<Record<GlowTone, { body: EndesgaColor; highlight: EndesgaColor }>> = {
  BUFF: { body: '#fee761', highlight: '#ffffff' },
  BLOCK: { body: '#0099db', highlight: '#c0cbdc' },
};
const HP_EDGE_COLORS: readonly EndesgaColor[] = ['#e43b44', '#e43b44', '#e43b44', '#ffffff'];
const MUZZLE_AIM: Readonly<Record<MuzzleAim, StagePoint>> = {
  LEFT: { x: -1, y: 0 },
  RIGHT: { x: 1, y: 0 },
  UP: { x: 0, y: -1 },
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
type Of<Kind extends VfxEvent['kind']> = VfxEvent & { readonly kind: Kind };
function afterimages(
  { sprite, color, count, from, to }: Of<'AFTERIMAGE'>,
  age: number,
  emit: Emit,
) {
  for (let k = 1; k <= count; k++) {
    const flown = age - k / (count + 1);
    if (flown < 0) continue;
    emit({
      shape: 'SILHOUETTE',
      sprite,
      color,
      x: Math.floor(from.x + (to.x - from.x) * flown - sprite.width / 2),
      y: Math.floor(from.y + (to.y - from.y) * flown - sprite.height / 2),
    });
  }
}
function muzzle(
  { from, aim, color, shape }: Of<'MUZZLE'>,
  age: number,
  rng: RandomInts,
  emit: Emit,
) {
  const dir = MUZZLE_AIM[aim];
  for (let k = 0; k < MUZZLE_PARTICLES; k++) {
    const speed = rng.int(6, 14);
    const spread = rng.int(-5, 5);
    emit({
      shape,
      x: along(from.x, dir.x * speed - dir.y * spread, 0, age),
      y: along(from.y, dir.y * speed + dir.x * spread, 1.2, age),
      size: 2,
      color: k < MUZZLE_BODY_PARTICLES ? color : '#ffffff',
    });
  }
}
function shards(
  { at, shards: count, sprite }: Of<'IMPACT'>,
  age: number,
  rng: RandomInts,
  emit: Emit,
) {
  if (sprite === undefined) return;
  for (let k = 0; k < count; k++) {
    const dir = direction(rng);
    const speed = rng.int(5, 11);
    const lift = rng.int(2, 6);
    const cut = rng.int(0, 65535);
    emit({
      shape: 'SHARD',
      sprite,
      cut,
      x: along(at.x, (dir.x * speed) / 1000, 0, age),
      y: along(at.y, (dir.y * speed) / 1000 - lift, 2, age),
    });
  }
}
function hpEdge(at: StagePoint, age: number, rng: RandomInts, emit: Emit) {
  for (const color of HP_EDGE_COLORS) {
    const vx = rng.int(-4, 4);
    const vy = rng.int(-9, -4);
    emit({
      shape: 'DOT',
      x: along(at.x, vx, 0, age),
      y: along(at.y, vy, 2.4, age),
      size: 3,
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
    case 'AFTERIMAGE':
      return AFTERIMAGE_TICKS;
    case 'MUZZLE':
      return MUZZLE_TICKS;
    case 'IMPACT':
      return SHARD_TICKS;
    case 'HP_EDGE':
      return HP_EDGE_TICKS;
    case 'COLUMN':
      return COLUMN_TICKS;
    case 'STREAK':
    case 'RIPPLE':
      return 0;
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
    case 'AFTERIMAGE':
      afterimages(event, age, emit);
      return;
    case 'MUZZLE':
      muzzle(event, age, rng, emit);
      return;
    case 'IMPACT':
      shards(event, age, rng, emit);
      return;
    case 'HP_EDGE':
      hpEdge(event.at, age, rng, emit);
      return;
    case 'COLUMN':
    case 'STREAK':
    case 'RIPPLE':
      return;
  }
}
export type ParticleLayer = 'SHARD' | 'MUZZLE' | 'AFTERIMAGE' | 'HP_EDGE' | 'SYSTEM';
const KEPT_FIRST: readonly ParticleLayer[] = ['SYSTEM', 'HP_EDGE', 'AFTERIMAGE', 'MUZZLE', 'SHARD'];
function layerOf(kind: VfxEvent['kind']): ParticleLayer {
  switch (kind) {
    case 'IMPACT':
      return 'SHARD';
    case 'MUZZLE':
    case 'AFTERIMAGE':
    case 'HP_EDGE':
      return kind;
    default:
      return 'SYSTEM';
  }
}
export interface Spawned {
  readonly index: number;
  readonly layer: ParticleLayer;
  readonly particle: Particle;
}
function spawnedAt(events: readonly VfxEvent[], tick: Tick, ms: number): Spawned[] {
  const out: Spawned[] = [];
  for (const event of events) {
    const age = ageOf(event, tick, ms);
    if (age === undefined) continue;
    const layer = layerOf(event.kind);
    emitEvent(event, age, (particle) => out.push({ index: event.index, layer, particle }));
  }
  return out;
}
/** At most {@link MAX_PARTICLES}: shards go first, then muzzle particles, afterimages, Máu edge particles, and last preset and system particles; within a layer the larger event index goes first (GDD 7.1 "Ngân sách hạt"). */
export function withinParticleBudget(spawned: readonly Spawned[]): readonly Spawned[] {
  if (spawned.length <= MAX_PARTICLES) return spawned;
  const kept = new Set<Spawned>();
  for (const layer of KEPT_FIRST) {
    for (const candidate of spawned) {
      if (kept.size === MAX_PARTICLES) break;
      if (candidate.layer === layer) kept.add(candidate);
    }
  }
  return spawned.filter((candidate) => kept.has(candidate));
}
/** Particles shown at `ms` (replay milliseconds, 0 <= ms < 100) into `tick`, within the particle budget. */
export function particlesAt(events: readonly VfxEvent[], tick: Tick, ms: number): Particle[] {
  return withinParticleBudget(spawnedAt(events, tick, ms)).map(({ particle }) => particle);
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
    const { index } = event;
    switch (event.visual) {
      case 'LASER': {
        const thickness = 2 + (Math.floor(age * 4) % 3);
        const points = [event.from, event.to];
        return [
          { index, points, thickness, color: outer },
          { index, points, thickness: 1, color: inner },
        ];
      }
      case 'LIGHTNING': {
        const points = lightningPoints(event, age);
        return [
          { index, points, thickness: 3, color: outer },
          { index, points, thickness: 1, color: inner },
        ];
      }
    }
  });
}
function areaOf(rects: readonly PixelRect[]): number {
  return rects.reduce((sum, { width, height }) => sum + width * height, 0);
}
function shadowOf(body: EndesgaColor): EndesgaColor {
  return body === '#181425' ? '#3a4466' : '#181425';
}
function highlightOf(body: EndesgaColor): EndesgaColor {
  return body === '#ffffff' ? '#fee761' : '#ffffff';
}
function shifted({ x, y, width, height }: PixelRect): PixelRect {
  return { x: x + SHADOW_OFFSET_PX, y: y + SHADOW_OFFSET_PX, width, height };
}
interface Lit {
  readonly body: readonly PixelRect[];
  readonly highlight: readonly PixelRect[];
  readonly color: EndesgaColor;
  readonly highlightColor?: EndesgaColor;
  readonly maxOpaquePx?: number;
}
function threeLayers(
  index: number,
  { body, highlight, color, highlightColor, maxOpaquePx }: Lit,
): Mark {
  return {
    index,
    layers: [
      { color: shadowOf(color), rects: body.map(shifted) },
      { color, rects: body },
      { color: highlightColor ?? highlightOf(color), rects: highlight },
    ],
    maxOpaquePx: maxOpaquePx ?? 2 * areaOf(body),
  };
}
function bevel({ x, y, width, height }: PixelRect): PixelRect[] {
  if (Math.min(width, height) <= 2 * BEVEL_PX) return [{ x, y, width, height: 1 }];
  return [
    { x, y, width, height: BEVEL_PX },
    { x, y: y + BEVEL_PX, width: BEVEL_PX, height: height - BEVEL_PX },
  ];
}
function litEdge({ x, y, width, height }: PixelRect): PixelRect {
  return width >= height ? { x, y, width, height: 1 } : { x, y, width: 1, height };
}
function ovalSpans(at: StagePoint, rx: number, ry: number, thickness: number): PixelRect[] {
  const innerX = rx - thickness;
  const innerY = ry - thickness;
  const spans: PixelRect[] = [];
  for (let dy = -ry; dy <= ry; dy++) {
    const reach = Math.floor(rx * Math.sqrt(1 - (dy * dy) / (ry * ry)));
    const y = at.y + dy;
    if (Math.abs(dy) >= innerY) {
      spans.push({ x: at.x - reach, y, width: 2 * reach + 1, height: 1 });
      continue;
    }
    const hole = Math.ceil(innerX * Math.sqrt(1 - (dy * dy) / (innerY * innerY)));
    spans.push(
      { x: at.x - reach, y, width: reach - hole + 1, height: 1 },
      { x: at.x + hole, y, width: reach - hole + 1, height: 1 },
    );
  }
  return spans.filter(({ width }) => width > 0);
}
function upperLeftOf(spans: readonly PixelRect[], at: StagePoint): PixelRect[] {
  return spans
    .filter(({ x, y }) => y < at.y && x < at.x)
    .map((span) => ({ ...span, width: Math.min(span.width, at.x - span.x) }));
}
function dashes(spans: readonly PixelRect[], at: StagePoint, radius: number): PixelRect[] {
  return spans
    .flatMap(({ x, y, width }) =>
      Array.from({ length: width }, (_, k): PixelRect => ({ x: x + k, y, width: 1, height: 1 })),
    )
    .filter(({ x, y }) => {
      const arcPx = (Math.atan2(y - at.y, x - at.x) + Math.PI) * radius;
      return Math.floor(arcPx / RING_DASH_PX) % 2 === 0;
    });
}
/** Upper bound on the opaque pixels of an oval rim with its shadow: bounding box minus the largest box inside the hole (GDD 7.1 "Ngân sách diện tích"). */
export function hollowBoxPx(rx: number, ry: number, thickness: number): number {
  const outer = (2 * rx + 1 + SHADOW_OFFSET_PX) * (2 * ry + 1 + SHADOW_OFFSET_PX);
  const halfWidth = Math.floor((rx - thickness) / Math.SQRT2) - 1;
  const halfHeight = Math.floor((ry - thickness) / Math.SQRT2);
  const innerWidth = 2 * halfWidth + 1 - SHADOW_OFFSET_PX;
  const innerHeight = 2 * halfHeight + 1 - SHADOW_OFFSET_PX;
  return innerWidth > 0 && innerHeight > 0 ? outer - innerWidth * innerHeight : outer;
}
interface Oval {
  readonly at: StagePoint;
  readonly rx: number;
  readonly ry: number;
  readonly rimPx: number;
  readonly color: EndesgaColor;
  readonly highlightColor?: EndesgaColor;
  readonly dashed?: boolean;
}
function ovalMark(index: number, { at, rx, ry, rimPx, color, highlightColor, dashed }: Oval): Mark {
  const rim = ovalSpans(at, rx, ry, rimPx);
  const lit = upperLeftOf(ovalSpans(at, rx, ry, Math.max(1, Math.floor(rimPx / 2))), at);
  return threeLayers(index, {
    body: dashed === true ? dashes(rim, at, rx) : rim,
    highlight: dashed === true ? dashes(lit, at, rx) : lit,
    color,
    ...(highlightColor === undefined ? {} : { highlightColor }),
    maxOpaquePx: hollowBoxPx(rx, ry, rimPx),
  });
}
function along1000(at: StagePoint, dir: StagePoint, distance: number): StagePoint {
  return {
    x: at.x + Math.trunc((dir.x * distance) / 1000),
    y: at.y + Math.trunc((dir.y * distance) / 1000),
  };
}
function ringMark(
  index: number,
  at: StagePoint,
  radius: number,
  step: number,
  color: EndesgaColor,
): Mark {
  return ovalMark(index, {
    at,
    rx: radius + RING_THICKNESS_PX / 2,
    ry: radius + RING_THICKNESS_PX / 2,
    rimPx: RING_THICKNESS_PX,
    color: step === 0 ? '#ffffff' : color,
    dashed: step === DASHED_RING_STEP,
  });
}
function impactMarks(event: Of<'IMPACT'>, age: number): Mark[] {
  const { index, at, size, color } = event;
  const marks: Mark[] = [];
  const thirds: number | undefined = IMPACT_THIRDS_LEFT[age];
  if (thirds !== undefined) {
    const core = Math.floor((IMPACT_CORE_PX[size] * thirds) / 3);
    const half = Math.floor(core / 2);
    const square: PixelRect = { x: at.x - half, y: at.y - half, width: core, height: core };
    const rayFrom = half + (RAY_GAP_PX[age] ?? 0);
    const rays = RAY_DIRECTIONS_PERMILLE[event.rays].flatMap((dir) =>
      lineRuns(
        along1000(at, dir, rayFrom),
        along1000(at, dir, rayFrom + IMPACT_RAY_PX[size]),
        RAY_THICKNESS_PX,
      ),
    );
    marks.push(
      threeLayers(index, {
        body: [square, ...rays],
        highlight: [...bevel(square), ...rays.map(litEdge)],
        color,
      }),
    );
  }
  for (let ring = 0; ring < event.rings; ring++) {
    const step = age - 1 - ring;
    const radius: number | undefined = RING_RADII_PX[step];
    if (radius !== undefined) marks.push(ringMark(index, at, radius, step, color));
  }
  return marks;
}
const STREAK = { width: 128, height: 64, stripePx: 4, stripeInsetPx: 12 } as const;
function streakMarks({ index, color, from, to }: Of<'STREAK'>, age: number, ms: number): Mark[] {
  if (age < 0 || age >= STREAK_TICKS) return [];
  const flown = (age + ms / MS_PER_TICK_AT_1X) / STREAK_TICKS;
  const x = Math.floor(from.x + (to.x - from.x) * flown - STREAK.width / 2);
  const y = to.y - STREAK.height / 2;
  const body: PixelRect = { x, y, width: STREAK.width, height: STREAK.height };
  const stripes = [STREAK.stripeInsetPx, STREAK.height - STREAK.stripeInsetPx - STREAK.stripePx];
  return [
    threeLayers(index, {
      body: [body],
      highlight: stripes.map((inset) => ({
        x,
        y: y + inset,
        width: STREAK.width,
        height: STREAK.stripePx,
      })),
      color,
      highlightColor: '#ffffff',
    }),
  ];
}
function rippleMarks({ index, at, color, rings }: Of<'RIPPLE'>, age: number): Mark[] {
  const marks: Mark[] = [];
  for (let ring = 0; ring < rings; ring++) {
    const step = age - 1 - ring;
    const radius: number | undefined = RING_RADII_PX[step];
    if (radius !== undefined) marks.push(ringMark(index, at, radius, step, color));
  }
  return marks;
}
function columnMarks({ index, at, tone }: Of<'COLUMN'>, age: number): Mark[] {
  if (age < 0 || age >= COLUMN_TICKS) return [];
  const { rx, ry, rimPx, risePx } = COLUMN_OVAL;
  const { body, highlight } = COLUMN_COLORS[tone];
  return Array.from({ length: age + 1 }, (_, k) =>
    ovalMark(index, {
      at: { x: at.x, y: at.y - k * risePx },
      rx,
      ry,
      rimPx,
      color: body,
      highlightColor: highlight,
    }),
  );
}
/** Impact cores, rays, shock rings, Buff columns and GODLY streaks shown `ms` into `tick` (GDD 7.1 "Va chạm", "Status"); each mark draws its offset dark layer, body, then highlight layer. */
export function marksAt(events: readonly VfxEvent[], tick: Tick, ms = 0): Mark[] {
  return events.flatMap((event): Mark[] => {
    const age = tick - event.tick;
    switch (event.kind) {
      case 'IMPACT':
        return age < 0 ? [] : impactMarks(event, age);
      case 'COLUMN':
        return columnMarks(event, age);
      case 'STREAK':
        return streakMarks(event, age, ms);
      case 'RIPPLE':
        return rippleMarks(event, age);
      default:
        return [];
    }
  });
}
export interface FxNode {
  readonly key: string;
  readonly index: number;
  readonly maxOpaquePx: number;
}
export interface VfxFrame {
  readonly beams: readonly BeamStroke[];
  readonly marks: readonly Mark[];
  readonly particles: readonly Particle[];
  readonly keptNodes: ReadonlySet<string>;
  readonly maxOpaquePx: number;
}
export const EMPTY_VFX_FRAME: VfxFrame = {
  beams: [],
  marks: [],
  particles: [],
  keptNodes: new Set(),
  maxOpaquePx: 0,
};
/** Upper bound on the opaque pixels one particle paints. */
export function particleOpaquePx(particle: Particle): number {
  return areaOf(particleRects(particle));
}
const NODE_FIRST = 0;
const MARK_NEXT = 1;
const PARTICLE_LAST = 2;
/** Everything drawn at `ms` into `tick`: DOM FX nodes, marks and particles in event order, dropping whatever would push the sum of maxOpaquePx past {@link MAX_OPAQUE_PX} (GDD 7.1 "Ngân sách diện tích"). */
export function vfxFrameAt(
  events: readonly VfxEvent[],
  nodes: readonly FxNode[],
  tick: Tick,
  ms: number,
): VfxFrame {
  const beams = beamsAt(events, tick, ms);
  const marks = marksAt(events, tick, ms);
  const spawned = withinParticleBudget(spawnedAt(events, tick, ms));
  const candidates = [
    ...nodes.map((node) => ({
      of: node,
      index: node.index,
      order: NODE_FIRST,
      px: node.maxOpaquePx,
    })),
    ...beams.map((beam) => ({
      of: beam,
      index: beam.index,
      order: MARK_NEXT,
      px: areaOf(strokeRects(beam)),
    })),
    ...marks.map((mark) => ({
      of: mark,
      index: mark.index,
      order: MARK_NEXT,
      px: mark.maxOpaquePx,
    })),
    ...spawned.map(({ index, particle }) => ({
      of: particle,
      index,
      order: PARTICLE_LAST,
      px: particleOpaquePx(particle),
    })),
  ].sort((a, b) => a.index - b.index || a.order - b.order);
  const kept = new Set<unknown>();
  let total = 0;
  for (const candidate of candidates) {
    if (total + candidate.px > MAX_OPAQUE_PX) continue;
    total += candidate.px;
    kept.add(candidate.of);
  }
  return {
    beams: beams.filter((beam) => kept.has(beam)),
    marks: marks.filter((mark) => kept.has(mark)),
    particles: spawned.map(({ particle }) => particle).filter((particle) => kept.has(particle)),
    keptNodes: new Set(nodes.filter((node) => kept.has(node)).map(({ key }) => key)),
    maxOpaquePx: total,
  };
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
export function strokeRects({
  points,
  thickness,
}: Pick<BeamStroke, 'points' | 'thickness'>): PixelRect[] {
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
  if (particle.shape === 'SILHOUETTE') {
    return [{ x, y, width: particle.sprite.width, height: particle.sprite.height }];
  }
  if (particle.shape === 'SHARD') return [{ x, y, width: SHARD_PX, height: SHARD_PX }];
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
    case 'PAW':
      return [
        { x, y, width: 1, height: 2 },
        { x: x + 2, y, width: 1, height: 2 },
        { x: x + 4, y, width: 1, height: 2 },
        { x: x + 1, y: y + 2, width: 3, height: 3 },
      ];
    case 'CRUMB':
      return [
        { x: x + 1, y, width: 2, height: 4 },
        { x, y: y + 1, width: 4, height: 2 },
      ];
  }
}
