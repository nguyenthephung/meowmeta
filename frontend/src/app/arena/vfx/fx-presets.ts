import type { Fx } from '../../catalog/catalog-parser';
import type { StagePoint } from '../replay/fx-curves';
import {
  DIRECTION_COUNT,
  along,
  directionAt,
  type EndesgaColor,
  type Emit,
  type Particle,
} from './particle';
import type { RandomInts } from './split-mix';
import { pixelCentre, type PresetEvent } from './vfx-events';

export type FxStyle = Fx['style'];
export type FxSize = Fx['size'];

export const FX_TICKS: Readonly<Record<FxStyle, number>> = {
  SWING: 4,
  STAB: 3,
  SLAM: 5,
  THROW: 5,
  SHOT: 3,
  BEAM: 3,
  WAVE: 5,
  BURST: 5,
  RAIN: 6,
  BUBBLE: 6,
  SPARKLE: 6,
  SHIELD: 5,
};
export const FX_SIZE: Readonly<
  Record<
    FxSize,
    { readonly particles: number; readonly scale: number; readonly particlePx: number }
  >
> = {
  SMALL: { particles: 8, scale: 1, particlePx: 8 },
  MEDIUM: { particles: 16, scale: 2, particlePx: 9 },
  LARGE: { particles: 24, scale: 3, particlePx: 10 },
};
const HIGHLIGHT: EndesgaColor = '#ffffff';
const HIGHLIGHT_EVERY = 4;
const ARC_PX = 48;
const LOB_PX = 64;
const SLAM_ARC_PX = 96;

interface Preset {
  readonly from: StagePoint;
  readonly to: StagePoint;
  readonly event: PresetEvent;
  readonly count: number;
  readonly s: number;
  readonly age: number;
  readonly rng: RandomInts;
  readonly emit: Emit;
  readonly tint: (k: number) => EndesgaColor;
}

function progress(age: number, ticks: number): number {
  return Math.min(1, Math.max(0, age / ticks));
}
function lerp(a: number, b: number, p: number): number {
  return a + (b - a) * p;
}
function arcPoint(from: StagePoint, to: StagePoint, p: number, height: number): StagePoint {
  return {
    x: Math.floor(lerp(from.x, to.x, p)),
    y: Math.floor(lerp(from.y, to.y, p) - 4 * height * p * (1 - p)),
  };
}
function unitPermille(from: StagePoint, to: StagePoint): StagePoint {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const length = Math.max(1, Math.hypot(dx, dy));
  return { x: (dx * 1000) / length, y: (dy * 1000) / length };
}
function offset(at: StagePoint, dir: StagePoint, px: number): StagePoint {
  return { x: Math.floor(at.x + (dir.x * px) / 1000), y: Math.floor(at.y + (dir.y * px) / 1000) };
}

function swing({ from, to, count, s, age, emit, tint }: Preset): void {
  const p = progress(age, FX_TICKS.SWING - 1);
  for (let k = 0; k < count; k++) {
    const trail = p - k * 0.03;
    if (trail < 0) continue;
    const { x, y } = arcPoint(from, to, trail, ARC_PX);
    emit({ shape: 'DASH', x, y, size: s, color: tint(k) });
  }
}
function stab({ from, to, count, s, age, rng, emit, tint }: Preset): void {
  const head = arcPoint(from, to, progress(age, FX_TICKS.STAB - 1), 0);
  const back = unitPermille(to, from);
  for (let k = 0; k < count; k++) {
    const jitter = rng.int(-1, 1) * s;
    const { x, y } = offset(head, back, k * 3 * s);
    emit({ shape: 'DASH', x, y: y + jitter, size: s, color: tint(k) });
  }
}
function slam({ from, to, count, s, age, rng, emit, tint }: Preset): void {
  const flight = FX_TICKS.SLAM - 2;
  const head = arcPoint(from, to, progress(age, flight), SLAM_ARC_PX);
  const debris = age - flight;
  for (let k = 0; k < count; k++) {
    const speed = rng.int(4, 8) * s;
    const dir = directionAt(k);
    if (debris < 0) {
      if (k % 4 !== 0) continue;
      const { x, y } = offset(head, dir, 2 * s);
      emit({ shape: 'DOT', x, y, size: 2 * s, color: tint(k) });
      continue;
    }
    emit({
      shape: 'DOT',
      x: along(to.x, (dir.x * speed) / 1000, 0, debris),
      y: along(to.y, (dir.y * speed) / 1000, 2 * s, debris),
      size: s,
      color: tint(k),
    });
  }
}
function lob({ from, to, count, s, age, emit, tint }: Preset): void {
  const head = arcPoint(from, to, progress(age, FX_TICKS.THROW - 1), LOB_PX);
  const spin = Math.floor(age * 4);
  for (let k = 0; k < count; k++) {
    const { x, y } = offset(head, directionAt(k + spin), 3 * s + (k % 3) * s);
    emit({ shape: 'DOT', x, y, size: s, color: tint(k) });
  }
}
function shot({ from, to, count, s, age, rng, emit, tint }: Preset): void {
  const flight = FX_TICKS.SHOT - 1;
  const head = arcPoint(from, to, progress(age, flight), 0);
  const back = unitPermille(to, from);
  const after = age - flight;
  for (let k = 0; k < count; k++) {
    const speed = rng.int(3, 6) * s;
    if (after < 0) {
      const { x, y } = offset(head, back, k * 2 * s);
      emit({ shape: 'DOT', x, y, size: s, color: tint(k) });
      continue;
    }
    const dir = directionAt(k * 3);
    emit({
      shape: 'DOT',
      x: along(to.x, (dir.x * speed) / 1000, 0, after),
      y: along(to.y, (dir.y * speed) / 1000, 0, after),
      size: s,
      color: tint(k),
    });
  }
}
function ray({ from, to, count, s, age, rng, emit, tint }: Preset): void {
  const flicker = Math.floor(age * 4);
  for (let k = 0; k < count; k++) {
    const jitter = rng.int(-2, 2) * s;
    if ((flicker + k) % 3 === 0) continue;
    const { x, y } = arcPoint(from, to, (k + 0.5) / count, 0);
    emit({ shape: 'DASH', x, y: y + jitter, size: s, color: tint(k) });
  }
}
function bubble({ from, to, count, s, age, rng, emit, tint }: Preset): void {
  const flight = FX_TICKS.BUBBLE - 2;
  for (let k = 0; k < count; k++) {
    const delay = rng.int(0, 1);
    const spreadX = rng.int(-12, 12) * s;
    const spreadY = rng.int(-12, 12) * s;
    const t = age - delay;
    if (t < 0 || t >= flight + 1) continue;
    const p = progress(t, flight);
    const sway = Math.floor(t * 3) % 2 === 0 ? s : -s;
    const { x, y } = arcPoint(from, to, p, 2 * ARC_PX);
    emit({
      shape: t >= flight ? 'PLUS' : 'HEX',
      x: x + Math.floor(spreadX * p) + sway,
      y: y + Math.floor(spreadY * p),
      size: s,
      color: tint(k),
    });
  }
}
function wave({ to, count, s, age, emit, tint }: Preset): void {
  for (let k = 0; k < count; k++) {
    const inner = k >= DIRECTION_COUNT;
    const radius = (inner ? 4 : 8) * s + Math.floor(age * (inner ? 8 : 14) * s);
    const { x, y } = offset(to, directionAt(k), radius);
    emit({ shape: 'DOT', x, y, size: s, color: tint(k) });
  }
}
function burst({ to, count, s, age, rng, emit, tint }: Preset): void {
  for (let k = 0; k < count; k++) {
    const speed = rng.int(4, 9) * s;
    const dir = directionAt(k);
    emit({
      shape: k % 2 === 0 ? 'DOT' : 'DASH',
      x: along(to.x, (dir.x * speed) / 1000, 0, age),
      y: along(to.y, (dir.y * speed) / 1000, 0.6 * s, age),
      size: s,
      color: tint(k),
    });
  }
}
function rain({ event, count, s, age, rng, emit, tint }: Preset): void {
  const { over } = event;
  for (let k = 0; k < count; k++) {
    const x = over.x + rng.int(0, Math.max(0, over.width - s));
    const top = over.y - rng.int(20, 60);
    const fall = rng.int(6, 10);
    const delay = rng.int(0, 2);
    const t = age - delay;
    if (t < 0) continue;
    emit({
      shape: 'COLUMN',
      x,
      y: along(top, fall, 1, t),
      width: s,
      height: 3 * s,
      color: tint(k),
    });
  }
}
function sparkle({ event, count, s, age, rng, emit, tint }: Preset): void {
  const { over } = event;
  const blink = Math.floor(age * 2);
  for (let k = 0; k < count; k++) {
    const x = over.x + rng.int(s, Math.max(s, over.width - 2 * s));
    const y = over.y + rng.int(s, Math.max(s, over.height - 2 * s));
    if ((blink + k) % 3 === 0) continue;
    emit({ shape: 'PLUS', x, y, size: s, color: tint(k) });
  }
}
function shield({ to, count, s, age, rng, emit, tint }: Preset): void {
  const settle = FX_TICKS.SHIELD - 2;
  const p = progress(age, settle);
  for (let k = 0; k < count; k++) {
    const distance = rng.int(60, 110);
    const ring = 6 * s + (k % 3) * 2 * s;
    const { x, y } = offset(to, directionAt(k), Math.floor(lerp(distance, ring, p * p)));
    emit({ shape: 'HEX', x, y, size: s, color: tint(k) });
  }
}

const PRESETS: Readonly<Record<FxStyle, (preset: Preset) => void>> = {
  SWING: swing,
  STAB: stab,
  SLAM: slam,
  THROW: lob,
  SHOT: shot,
  BEAM: ray,
  WAVE: wave,
  BURST: burst,
  RAIN: rain,
  BUBBLE: bubble,
  SPARKLE: sparkle,
  SHIELD: shield,
};

function grown(particle: Particle, scale: number, particlePx: number): Particle {
  const grow = (length: number) => (length * particlePx) / scale;
  const centred = (at: number, length: number) => at - Math.floor((grow(length) - length) / 2);
  switch (particle.shape) {
    case 'SILHOUETTE':
    case 'SHARD':
    case 'PAW':
    case 'CRUMB':
      return particle;
    case 'COLUMN':
      return {
        ...particle,
        x: centred(particle.x, particle.width),
        width: grow(particle.width),
        height: grow(particle.height),
      };
    case 'DOT':
    case 'DASH':
      return {
        ...particle,
        x: centred(particle.x, particle.size),
        y: centred(particle.y, particle.size),
        size: grow(particle.size),
      };
    case 'PLUS':
    case 'HEX':
    case 'CRYSTAL':
      return { ...particle, size: grow(particle.size) };
  }
}
/** Particles of an item's `fx` preset `age` ticks after its ItemTriggered; at most `FX_SIZE[size].particles`, each `particlePx / scale` times the side its preset gives it. */
export function presetParticles(
  event: PresetEvent,
  age: number,
  rng: RandomInts,
  emit: Emit,
): void {
  const { fx } = event;
  const { particles, scale, particlePx } = FX_SIZE[fx.size];
  PRESETS[fx.style]({
    from: event.from,
    to: pixelCentre(event.over),
    event,
    count: particles,
    s: scale,
    age,
    rng,
    emit: (particle) => emit(grown(particle, scale, particlePx)),
    tint: (k) => (k % HIGHLIGHT_EVERY === HIGHLIGHT_EVERY - 1 ? HIGHLIGHT : fx.color),
  });
}
