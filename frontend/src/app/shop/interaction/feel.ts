interface Stop<Value> {
  readonly at: number;
  readonly value: Value;
}

interface Scale {
  readonly x: number;
  readonly y: number;
}

export const HELD_SCALE = 1.07;

const TILT_LIMIT_DEG = 8;
const TILT_DEG_PER_PX_PER_MS = 8;
export const TILT_SETTLE_MS = 150;

const SQUASH_STOPS: readonly Stop<Scale>[] = [
  { at: 0, value: { x: 1.12, y: 0.88 } },
  { at: 0.5, value: { x: 0.94, y: 1.06 } },
  { at: 1, value: { x: 1, y: 1 } },
];

const SHAKE_SWING_MS = 40;
const SHAKE_OFFSETS_PX = [3, -3, 3, -3] as const;

const TURN_STOPS: readonly Stop<number>[] = [
  { at: 0, value: -90 },
  { at: 0.7, value: 6 },
  { at: 1, value: 0 },
];

const CARD_TILT_LIMIT_DEG = 4;
export const CARD_LIFT_PX = 4;

function clamp(value: number, limit: number): number {
  return Math.max(-limit, Math.min(limit, value));
}

function unsignedZero(value: number): number {
  return value + 0;
}

function lerp(a: number, b: number, t: number): number {
  return Math.round((a + (b - a) * t) * 10_000) / 10_000;
}

function sample<Value>(
  stops: readonly Stop<Value>[],
  progress: number,
  between: (from: Value, to: Value, t: number) => Value,
): Value {
  const last = stops[stops.length - 1];
  if (progress >= 1) return last.value;
  const next = stops.findIndex(({ at }) => at > progress);
  const from = stops[next - 1];
  const to = stops[next];
  return between(from.value, to.value, (progress - from.at) / (to.at - from.at));
}

export function tiltFromVelocity(pxPerMs: number): number {
  return unsignedZero(clamp(Math.round(pxPerMs * TILT_DEG_PER_PX_PER_MS), TILT_LIMIT_DEG));
}

export function tiltAt(tilt: number, msSinceStop: number): number {
  if (msSinceStop >= TILT_SETTLE_MS) return 0;
  const steps = Math.abs(tilt);
  const settled = Math.floor((steps * msSinceStop) / TILT_SETTLE_MS);
  return unsignedZero(Math.sign(tilt) * (steps - settled));
}

export function tiltSettle(tilt: number): KeyframeAnimationOptions & { keyframes: Keyframe[] } {
  return {
    duration: TILT_SETTLE_MS,
    easing: `steps(${Math.abs(tilt)}, jump-end)`,
    keyframes: [{ transform: `rotate(${tilt}deg)` }, { transform: 'rotate(0deg)' }],
  };
}

export const SQUASH = {
  durationMs: 180,
  keyframes: SQUASH_STOPS.map(({ at, value }) => ({
    offset: at,
    transform: `scale(${value.x}, ${value.y})`,
  })),
};

export function squashAt(ms: number): Scale {
  return sample(SQUASH_STOPS, ms / SQUASH.durationMs, (from, to, t) => ({
    x: lerp(from.x, to.x, t),
    y: lerp(from.y, to.y, t),
  }));
}

export const SHAKE = {
  durationMs: SHAKE_SWING_MS * SHAKE_OFFSETS_PX.length,
  keyframes: [...SHAKE_OFFSETS_PX, 0].map((px) => ({
    transform: `translateX(${px}px)`,
    easing: 'steps(1, end)',
  })),
};

export function shakeAt(ms: number): number {
  return SHAKE_OFFSETS_PX[Math.floor(ms / SHAKE_SWING_MS)] ?? 0;
}

export const TURN = {
  durationMs: 120,
  keyframes: TURN_STOPS.map(({ at, value }) => ({
    offset: at,
    transform: `rotate(${value}deg)`,
  })),
};

export function turnAt(ms: number): number {
  return sample(TURN_STOPS, ms / TURN.durationMs, lerp);
}

export function cardTilt(pointerX: number, card: { left: number; width: number }): number {
  const fromCentre = clamp(((pointerX - card.left) / card.width) * 2 - 1, 1);
  return unsignedZero(Math.round(fromCentre * CARD_TILT_LIMIT_DEG));
}

export interface CardTilt3d {
  readonly x: number;
  readonly y: number;
}
const RARE_TILT_LIMIT_DEG = 6;
const RARE_TILT_PERSPECTIVE_PX = 600;
/** GDD 7.1.1 "Nghiêng 3D": whole degrees from the pointer offset to the hitbox centre, right → +Y, top → +X. */
export function rareCardTilt(
  pointer: { readonly x: number; readonly y: number },
  card: {
    readonly left: number;
    readonly top: number;
    readonly width: number;
    readonly height: number;
  },
): CardTilt3d {
  const across = clamp(((pointer.x - card.left) / card.width) * 2 - 1, 1);
  const down = clamp(((pointer.y - card.top) / card.height) * 2 - 1, 1);
  return {
    x: unsignedZero(-Math.round(down * RARE_TILT_LIMIT_DEG)),
    y: unsignedZero(Math.round(across * RARE_TILT_LIMIT_DEG)),
  };
}
export function rareCardTransform({ x, y }: CardTilt3d): string {
  return `perspective(${RARE_TILT_PERSPECTIVE_PX}px) translateY(-${CARD_LIFT_PX}px) rotateX(${x}deg) rotateY(${y}deg)`;
}
export function cardHoverTransform(tilt: number): string {
  return `translateY(-${CARD_LIFT_PX}px) rotate(${tilt}deg)`;
}
