export interface StagePoint {
  readonly x: number;
  readonly y: number;
}
export const LUNGE_TICKS = 4;
const LUNGE_KEYS: readonly (readonly [age: number, px: number])[] = [
  [0, 0],
  [1, -4],
  [2, 12],
  [LUNGE_TICKS, 0],
];
export const PROJECTILE_FLIGHT_TICKS = 3;
const PROJECTILE_ARC_PX = 120;
export const HIT_FLASH_TICKS = 1;
export const KNOCKBACK_TICKS = 2;
const KNOCKBACK_PX = 6;
export const IMPACT_TICKS = 2;
export const DRAIN_WINDOW_TICKS = 6;
export const DAMAGE_NUMBER_TICKS = 8;
const DAMAGE_RISE_PX = 40;
export const MAX_NUMBER_SCALE = 1.4;
export const CRIT_NUMBER_SCALE = 1.6;
const CRIT_POP_TICKS = 1.5;
const CRIT_POP_START = 0.5;
const BACK_OVERSHOOT = 1.70158;
export const SHAKE_TICKS = 4;
const SHAKE_MAX_PX = 8;
const SHAKE_STEP_MS = 20;
const SHAKE_PATTERN: readonly (readonly [number, number])[] = [
  [1, -0.5],
  [-1, 0.5],
  [0.75, 0.5],
  [-0.75, -0.5],
  [0.5, 0],
  [-0.5, 0.25],
];
const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const wholePx = (value: number) => Math.round(value) + 0;
function piecewise(keys: readonly (readonly [number, number])[], age: number): number {
  for (let index = 1; index < keys.length; index++) {
    const [fromAge, fromPx] = keys[index - 1];
    const [toAge, toPx] = keys[index];
    if (age <= toAge) return fromPx + ((toPx - fromPx) * (age - fromAge)) / (toAge - fromAge);
  }
  return keys[keys.length - 1][1];
}
export function lungeTowardOpponentPx(ageTicks: number): number {
  return wholePx(piecewise(LUNGE_KEYS, clamp01(ageTicks / LUNGE_TICKS) * LUNGE_TICKS));
}
export function projectileArcToOpponent(
  from: StagePoint,
  to: StagePoint,
  ageTicks: number,
): StagePoint {
  const t = clamp01(ageTicks / PROJECTILE_FLIGHT_TICKS);
  const control = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - PROJECTILE_ARC_PX };
  const along = (a: number, b: number, c: number) =>
    wholePx((1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c);
  return { x: along(from.x, control.x, to.x), y: along(from.y, control.y, to.y) };
}
export function hitFlashOn(ageTicks: number): boolean {
  return ageTicks >= 0 && ageTicks < HIT_FLASH_TICKS;
}
export function knockbackAwayPx(ageTicks: number): number {
  return wholePx(KNOCKBACK_PX * (1 - clamp01(ageTicks / KNOCKBACK_TICKS)));
}
export function impactOpacity(ageTicks: number): number {
  return 1 - clamp01(ageTicks / IMPACT_TICKS);
}
export function peakHpOverDrainWindow(
  hpAt: (tick: number) => number,
  tick: number,
  lastTick: number,
): number {
  if (tick >= lastTick) return hpAt(tick);
  let highest = hpAt(tick);
  for (let back = 1; back < DRAIN_WINDOW_TICKS && tick - back >= 0; back++) {
    highest = Math.max(highest, hpAt(tick - back));
  }
  return highest;
}
export function damageRisePx(ageTicks: number): number {
  const t = clamp01(ageTicks / DAMAGE_NUMBER_TICKS);
  return wholePx(DAMAGE_RISE_PX * (1 - (1 - t) * (1 - t)));
}
export function damageOpacity(ageTicks: number): number {
  const t = clamp01(ageTicks / DAMAGE_NUMBER_TICKS);
  return 1 - t * t;
}
export function damageSizeScale(amount: number, maxHp: number): number {
  const share = maxHp === 0 ? 1 : clamp01((4 * amount) / maxHp);
  return 1 + (MAX_NUMBER_SCALE - 1) * share;
}
function easeOutBack(t: number): number {
  const s = t - 1;
  return 1 + (BACK_OVERSHOOT + 1) * s * s * s + BACK_OVERSHOOT * s * s;
}
export function critPopScale(ageTicks: number): number {
  const t = clamp01(ageTicks / CRIT_POP_TICKS);
  return CRIT_NUMBER_SCALE * (CRIT_POP_START + (1 - CRIT_POP_START) * easeOutBack(t));
}
export type NumberTone = 'HP' | 'BLOCK' | 'HEAL' | 'CRIT';
export type NumberSource =
  | {
      readonly kind: 'HIT';
      readonly amount: number;
      readonly hpLost: number;
      readonly isCrit: boolean;
    }
  | { readonly kind: 'HEAL'; readonly amount: number };
export function numberLook(source: NumberSource): {
  readonly tone: NumberTone;
  readonly text: string;
} {
  if (source.kind === 'HEAL') return { tone: 'HEAL', text: `+${source.amount}` };
  if (source.isCrit) return { tone: 'CRIT', text: `${source.amount}!` };
  return { tone: source.hpLost === 0 ? 'BLOCK' : 'HP', text: `${source.amount}` };
}
export function trauma(damage: number, maxHp: number): number {
  return maxHp === 0 ? 1 : Math.min(1, (4 * damage) / maxHp);
}
export function shakeAmplitudePx(traumaLevel: number, ageTicks: number): number {
  const left = traumaLevel * (1 - clamp01(ageTicks / SHAKE_TICKS));
  return wholePx(SHAKE_MAX_PX * left * left);
}
export function shakeOffsetPx(amplitudePx: number, elapsedMs: number): StagePoint {
  const [x, y] = SHAKE_PATTERN[Math.floor(elapsedMs / SHAKE_STEP_MS) % SHAKE_PATTERN.length];
  return { x: wholePx(x * amplitudePx), y: wholePx(y * amplitudePx) };
}
export const DEPTH_PERMILLE = { BACKGROUND: 500, PLANE: 1000, HERO: 1250 } as const;
const PERMILLE = 1000;
/** `sign(s) × floor((|s| × k + 500) / 1000)`: round half away from zero of `s × k / 1000` on integers. */
export function depthShakePx(shakePx: number, permille: number): number {
  return (
    Math.sign(shakePx) * Math.floor((Math.abs(shakePx) * permille + PERMILLE / 2) / PERMILLE) + 0
  );
}
export function depthShakeOffset({ x, y }: StagePoint, permille: number): StagePoint {
  return { x: depthShakePx(x, permille), y: depthShakePx(y, permille) };
}
