import type { Delivery } from '../../catalog/catalog-parser';
import { PERMILLE } from '../../api/contract-limits';
export interface StagePoint {
  readonly x: number;
  readonly y: number;
}
export const DAMAGE_NUMBER_TICKS = 8;
const DAMAGE_RISE_PX = 40;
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
export function damageRisePx(ageTicks: number): number {
  const t = clamp01(ageTicks / DAMAGE_NUMBER_TICKS);
  return wholePx(DAMAGE_RISE_PX * (1 - (1 - t) * (1 - t)));
}
export function damageOpacity(ageTicks: number): number {
  const t = clamp01(ageTicks / DAMAGE_NUMBER_TICKS);
  return 1 - t * t;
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
export function depthShakePx(shakePx: number, permille: number): number {
  return (
    Math.sign(shakePx) * Math.floor((Math.abs(shakePx) * permille + PERMILLE / 2) / PERMILLE) + 0
  );
}
export function depthShakeOffset({ x, y }: StagePoint, permille: number): StagePoint {
  return { x: depthShakePx(x, permille), y: depthShakePx(y, permille) };
}
export type HitGrade = 'LIGHT' | 'MEDIUM' | 'HEAVY';
const TRAUMA_PERMILLE_PER_FULL_HP = 4000;
const MEDIUM_FROM_PERMILLE = 100;
const HEAVY_FROM_PERMILLE = 250;
export function traumaPermille(damage: number, maxHp: number): number {
  return maxHp === 0
    ? PERMILLE
    : Math.min(PERMILLE, Math.floor((TRAUMA_PERMILLE_PER_FULL_HP * damage) / maxHp));
}
export function hitGrade(permille: number, isCrit: boolean): HitGrade {
  if (isCrit || permille >= HEAVY_FROM_PERMILLE) return 'HEAVY';
  return permille >= MEDIUM_FROM_PERMILLE ? 'MEDIUM' : 'LIGHT';
}
export type StrikeDelivery = Delivery | 'NONE';
export type Squash = readonly [x: number, y: number];
export interface StrikePose {
  readonly liftPx: number;
  readonly towardEnemyPx: number;
  readonly scale: Squash;
  readonly origin: 'BOTTOM' | 'FAR_EDGE';
  readonly shadowPx: number;
  readonly white: boolean;
}
export const STRIKE_FIRST_AGE = -3;
export const STRIKE_LAST_AGE = 2;
export const REST_SHADOW_PX = 2;
const RAISED_SHADOW_PX = 6;
const NO_SQUASH: Squash = [1, 1];
const AT_REST: StrikePose = {
  liftPx: 0,
  towardEnemyPx: 0,
  scale: NO_SQUASH,
  origin: 'BOTTOM',
  shadowPx: REST_SHADOW_PX,
  white: false,
};
const RELEASE: Readonly<
  Record<StrikeDelivery, Pick<StrikePose, 'scale' | 'origin' | 'towardEnemyPx'>>
> = {
  NONE: { scale: [0.9, 1.15], origin: 'BOTTOM', towardEnemyPx: 0 },
  MELEE: { scale: [1.25, 0.8], origin: 'FAR_EDGE', towardEnemyPx: 12 },
  RANGED: { scale: [0.85, 1.15], origin: 'FAR_EDGE', towardEnemyPx: -4 },
};
/** Pose of an item sprite `age` ticks from its ItemTriggered (GDD 7.1 "Món kích hoạt"); `'none'` outside ages -3..2. */
export function strikePose(age: number, delivery: StrikeDelivery): StrikePose | 'none' {
  switch (age) {
    case -3:
      return { ...AT_REST, scale: [1.06, 0.94] };
    case -2:
      return { ...AT_REST, liftPx: 2, shadowPx: 4 };
    case -1:
      return {
        ...AT_REST,
        liftPx: 4,
        shadowPx: RAISED_SHADOW_PX,
        towardEnemyPx: delivery === 'MELEE' ? -4 : 0,
      };
    case 0:
      return { ...AT_REST, ...RELEASE[delivery], shadowPx: RAISED_SHADOW_PX, white: true };
    case 1:
      return { ...AT_REST, scale: [0.94, 1.06], shadowPx: RAISED_SHADOW_PX };
    case 2:
      return AT_REST;
    default:
      return 'none';
  }
}
/** The trigger tick a sprite poses for: the smallest |age| within -3..2, an upcoming trigger winning a tie. */
export function strikeAgeAt(triggerTicks: readonly number[], tick: number): number | undefined {
  let nearest: number | undefined;
  for (const triggerTick of triggerTicks) {
    const age = tick - triggerTick;
    if (age < STRIKE_FIRST_AGE || age > STRIKE_LAST_AGE) continue;
    if (
      nearest === undefined ||
      Math.abs(age) < Math.abs(nearest) ||
      (Math.abs(age) === Math.abs(nearest) && age < nearest)
    ) {
      nearest = age;
    }
  }
  return nearest;
}
export interface HeroHitPose {
  readonly white: boolean;
  readonly scale: Squash;
  readonly pushPx: number;
}
export const HERO_HIT_TICKS = 3;
export const KNOCKBACK_PX: Readonly<Record<HitGrade, number>> = { LIGHT: 4, MEDIUM: 8, HEAVY: 12 };
const STILL_HERO: HeroHitPose = { white: false, scale: NO_SQUASH, pushPx: 0 };
/** Pose of the struck Class character `age` ticks after a landed AttackResolved (GDD 7.1 "Va chạm"). */
export function heroHitPose(age: number, tickProgress: number, grade: HitGrade): HeroHitPose {
  const push = KNOCKBACK_PX[grade];
  switch (age) {
    case 0:
      return tickProgress < 0.5
        ? { white: true, scale: NO_SQUASH, pushPx: push }
        : { white: false, scale: [0.92, 1.06], pushPx: push };
    case 1:
      return { white: false, scale: [1.04, 0.97], pushPx: Math.floor((push * 2) / 3) };
    case 2:
      return { white: false, scale: NO_SQUASH, pushPx: Math.floor(push / 3) };
    default:
      return STILL_HERO;
  }
}
export interface HpDrop {
  readonly tick: number;
  readonly hpAfter: number;
  readonly lost: number;
}
export const DRAIN_HOLD_TICKS = 4;
export const DRAIN_TICKS = 7;
const DRAIN_STEPS = 4;
function drainStepsLeft(age: number): number {
  if (age < DRAIN_HOLD_TICKS) return DRAIN_STEPS;
  return Math.max(0, DRAIN_TICKS - age);
}
/** HP the trailing Máu segment shows on `tick`: `hp`, or the highest held loss of the last 7 ticks (GDD 7.1 "Mất Máu"). */
export function drainHpAt(drops: readonly HpDrop[], hp: number, tick: number): number {
  let shown = hp;
  for (const { tick: at, hpAfter, lost } of drops) {
    const age = tick - at;
    if (age < 0 || age >= DRAIN_TICKS) continue;
    shown = Math.max(shown, hpAfter + Math.floor((lost * drainStepsLeft(age)) / DRAIN_STEPS));
  }
  return shown;
}
export const HP_BAR_SHAKE_TICKS = 2;
const HP_BAR_SHAKE_PX = 2;
export function hpBarShiftPx(age: number, grade: HitGrade): number {
  if (grade === 'LIGHT') return 0;
  if (age === 0) return HP_BAR_SHAKE_PX;
  return age === 1 ? -HP_BAR_SHAKE_PX : 0;
}
export const NUMBER_BASE_SCALE: Readonly<Record<HitGrade, number>> = {
  LIGHT: 1,
  MEDIUM: 1.4,
  HEAVY: 1.8,
};
const NUMBER_POP_TICKS = 2;
const NUMBER_POP_EXTRA = 0.3;
export function numberPopScale(ageTicks: number): number {
  const step = Math.min(NUMBER_POP_TICKS, Math.max(0, Math.floor(ageTicks)));
  return 1 + (NUMBER_POP_EXTRA * (NUMBER_POP_TICKS - step)) / NUMBER_POP_TICKS;
}
export const NUMBER_STACK_PX = 16;
export const STATUS_FX_FIRST_TICK = 3;
/** Tick the feedback of a StatusChanged is drawn from: tick 0 events wait for the scene transition (GDD 7.1 "Status"). */
export function statusFxTick(eventTick: number): number {
  return eventTick === 0 ? STATUS_FX_FIRST_TICK : eventTick;
}
export const STATUS_ICON_PX = 32;
export const STATUS_POP_PX: readonly number[] = [48, 40, 36];
export const STATUS_EXPIRE_PX: readonly number[] = [24, 16];
export const STATUS_FLIGHT_TICKS = 4;
const STATUS_ARC_PX = 48;
export function statusIconArc(from: StagePoint, to: StagePoint, ageTicks: number): StagePoint {
  const p = clamp01(ageTicks / STATUS_FLIGHT_TICKS);
  return {
    x: Math.floor(from.x + (to.x - from.x) * p),
    y: Math.floor(from.y + (to.y - from.y) * p - STATUS_ARC_PX * 4 * p * (1 - p)),
  };
}
export const STATUS_NUMBER_TICKS = 4;
const STATUS_NUMBER_RISE_PX = 16;
export function statusNumberRisePx(ageTicks: number): number {
  return Math.floor(STATUS_NUMBER_RISE_PX * clamp01(ageTicks / STATUS_NUMBER_TICKS));
}
