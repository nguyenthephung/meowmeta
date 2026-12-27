import {
  COIN_FLIGHT_MS,
  COIN_LIMIT,
  COIN_STAGGER_MS,
  GOLD_BUMP,
  coinFlights,
  quadraticBezier,
  rectCentre,
} from './coin-flight';

const HUD_GOLD_ICON = { x: 300, y: 22 };
const BOUGHT_CARD = { x: 84, y: 640 };
const SELL_ZONE = { x: 860, y: 650 };
const DOCK_CENTRE = { x: 420, y: 648 };

describe('quadraticBezier', () => {
  it('starts at the start point, ends at the end point and bends toward the control point', () => {
    const control = { x: 200, y: -100 };
    expect(quadraticBezier(HUD_GOLD_ICON, control, BOUGHT_CARD, 0)).toEqual(HUD_GOLD_ICON);
    expect(quadraticBezier(HUD_GOLD_ICON, control, BOUGHT_CARD, 1)).toEqual(BOUGHT_CARD);
    const middle = quadraticBezier({ x: 0, y: 0 }, { x: 50, y: -100 }, { x: 100, y: 0 }, 0.5);
    expect(middle).toEqual({ x: 50, y: -50 });
  });
});

describe('rectCentre', () => {
  it('is the integer centre of a client rect', () => {
    expect(rectCentre({ left: 10, top: 20, width: 15, height: 16 })).toEqual({ x: 18, y: 28 });
  });
});

describe('coinFlights', () => {
  it.each([
    ['Buy', HUD_GOLD_ICON, BOUGHT_CARD],
    ['Sell', SELL_ZONE, HUD_GOLD_ICON],
    ['end-of-round reward', DOCK_CENTRE, HUD_GOLD_ICON],
  ])('%s coins fly from the source to the target on integer pixels', (_, start, end) => {
    const flights = coinFlights(start, end, 3);
    for (const { path } of flights) {
      expect(path[0]).toEqual(start);
      expect(path.at(-1)).toEqual(end);
      for (const point of path) {
        expect(Number.isInteger(point.x) && Number.isInteger(point.y)).toBe(true);
      }
    }
  });

  it('sends min(amount, 5) coins, 450ms each, 40ms apart', () => {
    expect(coinFlights(HUD_GOLD_ICON, BOUGHT_CARD, 0)).toEqual([]);
    expect(coinFlights(HUD_GOLD_ICON, BOUGHT_CARD, 2)).toHaveLength(2);
    const flights = coinFlights(HUD_GOLD_ICON, BOUGHT_CARD, 9);
    expect(flights).toHaveLength(COIN_LIMIT);
    expect(COIN_LIMIT).toBe(5);
    expect(flights.map(({ delayMs }) => delayMs)).toEqual([0, 40, 80, 120, 160]);
    expect(COIN_STAGGER_MS).toBe(40);
    for (const { durationMs } of flights) {
      expect(durationMs).toBe(COIN_FLIGHT_MS);
      expect(durationMs).toBeGreaterThanOrEqual(400);
      expect(durationMs).toBeLessThanOrEqual(500);
    }
  });

  it('arcs every coin above the straight line between its ends', () => {
    const [flight] = coinFlights({ x: 0, y: 400 }, { x: 400, y: 400 }, 1);
    const middle = flight.path[Math.floor(flight.path.length / 2)];
    expect(middle.y).toBeLessThan(400);
  });
});

describe('GOLD_BUMP', () => {
  it('scales the gold counter 1 → 1.25 → 1 in 160ms', () => {
    expect(GOLD_BUMP.durationMs).toBe(160);
    expect(GOLD_BUMP.keyframes.map(({ transform }) => transform)).toEqual([
      'scale(1)',
      'scale(1.25)',
      'scale(1)',
    ]);
  });
});
