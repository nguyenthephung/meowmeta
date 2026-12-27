export interface ScreenPoint {
  readonly x: number;
  readonly y: number;
}

export interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

export interface CoinFlight {
  readonly delayMs: number;
  readonly durationMs: number;
  readonly path: readonly ScreenPoint[];
}

export const COIN_LIMIT = 5;
export const COIN_SIZE_PX = 16;
export const COIN_FLIGHT_MS = 450;
export const COIN_STAGGER_MS = 40;
const PATH_SAMPLES = 12;
const ARC_LIFT_PX = 96;
const ARC_SPREAD_PX = 12;

export const GOLD_BUMP = {
  durationMs: 160,
  keyframes: [{ transform: 'scale(1)' }, { transform: 'scale(1.25)' }, { transform: 'scale(1)' }],
} as const;
export const GOLD_COUNT_MS = 360;

export function rectCentre({ left, top, width, height }: ScreenRect): ScreenPoint {
  return { x: Math.round(left + width / 2), y: Math.round(top + height / 2) };
}

export function quadraticBezier(
  start: ScreenPoint,
  control: ScreenPoint,
  end: ScreenPoint,
  t: number,
): ScreenPoint {
  const along = (a: number, b: number, c: number) =>
    Math.round((1 - t) * (1 - t) * a + 2 * (1 - t) * t * b + t * t * c);
  return { x: along(start.x, control.x, end.x), y: along(start.y, control.y, end.y) };
}

function arcControl(start: ScreenPoint, end: ScreenPoint, coin: number): ScreenPoint {
  return {
    x: Math.round((start.x + end.x) / 2) + (coin - 2) * ARC_SPREAD_PX,
    y: Math.min(start.y, end.y) - ARC_LIFT_PX,
  };
}

function easeInOut(t: number): number {
  return t < 0.5 ? 2 * t * t : 1 - 2 * (1 - t) * (1 - t);
}

export function coinFlights(start: ScreenPoint, end: ScreenPoint, amount: number): CoinFlight[] {
  const coins = Math.max(0, Math.min(amount, COIN_LIMIT));
  return Array.from({ length: coins }, (_, coin) => {
    const control = arcControl(start, end, coin);
    const path = Array.from({ length: PATH_SAMPLES }, (__, sample) =>
      quadraticBezier(start, control, end, easeInOut(sample / (PATH_SAMPLES - 1))),
    );
    return { delayMs: coin * COIN_STAGGER_MS, durationMs: COIN_FLIGHT_MS, path };
  });
}
