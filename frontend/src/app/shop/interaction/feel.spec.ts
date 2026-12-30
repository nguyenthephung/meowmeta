import {
  CARD_LIFT_PX,
  HELD_SCALE,
  SHAKE,
  SQUASH,
  TILT_SETTLE_MS,
  TURN,
  cardTilt,
  rareCardTilt,
  rareCardTransform,
  shakeAt,
  squashAt,
  tiltAt,
  tiltFromVelocity,
  turnAt,
} from './feel';

const VELOCITIES = [-1000, -3, -1, -0.4, -0.06, 0, 0.06, 0.3, 0.5, 1, 2.5, 1e9];

describe('held item', () => {
  it('lifts to scale 1.07', () => {
    expect(HELD_SCALE).toBeGreaterThanOrEqual(1.06);
    expect(HELD_SCALE).toBeLessThanOrEqual(1.08);
  });
});

describe('velocity tilt', () => {
  it('is an integer number of degrees within ±8 for every pointer velocity', () => {
    for (const velocity of VELOCITIES) {
      const tilt = tiltFromVelocity(velocity);
      expect(Number.isInteger(tilt)).toBe(true);
      expect(Math.abs(tilt)).toBeLessThanOrEqual(8);
    }
    expect(tiltFromVelocity(1e9)).toBe(8);
    expect(tiltFromVelocity(-1e9)).toBe(-8);
    expect(tiltFromVelocity(0.5)).toBeGreaterThan(0);
  });

  it('is 0 at velocity 0', () => {
    expect(tiltFromVelocity(0)).toBe(0);
    expect(tiltFromVelocity(-0)).toBe(0);
  });

  it('settles back to 0° within 150ms of the pointer stopping, on integer degrees', () => {
    expect(TILT_SETTLE_MS).toBeLessThanOrEqual(150);
    for (const tilt of [-8, -3, 1, 5, 8]) {
      expect(tiltAt(tilt, 0)).toBe(tilt);
      let previous = Math.abs(tilt);
      for (let ms = 0; ms <= 200; ms += 5) {
        const angle = tiltAt(tilt, ms);
        expect(Number.isInteger(angle)).toBe(true);
        expect(Math.abs(angle)).toBeLessThanOrEqual(previous);
        previous = Math.abs(angle);
      }
      expect(tiltAt(tilt, TILT_SETTLE_MS)).toBe(0);
    }
  });
});

describe('squash and stretch on a valid drop', () => {
  it('passes 1.12×0.88 and 0.94×1.06 and stops at exactly 1×1 at 180ms', () => {
    expect(SQUASH.durationMs).toBe(180);
    expect(squashAt(0)).toEqual({ x: 1.12, y: 0.88 });
    expect(squashAt(90)).toEqual({ x: 0.94, y: 1.06 });
    expect(squashAt(180)).toEqual({ x: 1, y: 1 });
    expect(squashAt(500)).toEqual({ x: 1, y: 1 });
    expect(SQUASH.keyframes.at(-1)?.transform).toBe('scale(1, 1)');
  });
});

describe('shake on an invalid drop', () => {
  it('shakes 3px twice each way on integer pixels and is back at 0 within 200ms', () => {
    expect(SHAKE.durationMs).toBeLessThanOrEqual(200);
    const offsets = Array.from({ length: SHAKE.durationMs + 1 }, (_, ms) => shakeAt(ms));
    for (const offset of offsets) expect(Number.isInteger(offset)).toBe(true);
    expect(Math.max(...offsets)).toBe(3);
    expect(Math.min(...offsets)).toBe(-3);
    const swings = offsets.filter((offset, ms) => offset !== 0 && offset !== offsets[ms - 1]);
    expect(swings).toEqual([3, -3, 3, -3]);
    expect(shakeAt(SHAKE.durationMs)).toBe(0);
    expect(shakeAt(200)).toBe(0);
  });
});

describe('rotation tween', () => {
  it('turns 90° in 120ms, overshoots by at most 6° and stops on a multiple of 90°', () => {
    expect(TURN.durationMs).toBe(120);
    expect(turnAt(0)).toBe(-90);
    const angles = Array.from({ length: 121 }, (_, ms) => turnAt(ms));
    expect(Math.max(...angles)).toBeGreaterThan(0);
    expect(Math.max(...angles)).toBeLessThanOrEqual(6);
    expect(turnAt(120)).toBe(0);
    expect(turnAt(400)).toBe(0);
  });
});

describe('Shop card hover', () => {
  const card = { left: 100, width: 144 };

  it('lifts 4px', () => {
    expect(CARD_LIFT_PX).toBe(4);
  });

  it('tilts toward the pointer by an integer within ±4°', () => {
    expect(cardTilt(card.left, card)).toBe(-4);
    expect(cardTilt(card.left + card.width / 2, card)).toBe(0);
    expect(cardTilt(card.left + card.width, card)).toBe(4);
    for (let x = card.left - 50; x <= card.left + card.width + 50; x += 7) {
      const tilt = cardTilt(x, card);
      expect(Number.isInteger(tilt)).toBe(true);
      expect(Math.abs(tilt)).toBeLessThanOrEqual(4);
    }
  });
});
describe('rare offer 3D tilt', () => {
  const card = { left: 100, top: 500, width: 128, height: 160 };
  it('tilts up to ±6° on both axes: right edge → rotateY +6, top edge → rotateX +6', () => {
    expect(rareCardTilt({ x: card.left + card.width, y: card.top + 80 }, card)).toEqual({
      x: 0,
      y: 6,
    });
    expect(rareCardTilt({ x: card.left + 64, y: card.top }, card)).toEqual({ x: 6, y: 0 });
    expect(rareCardTilt({ x: card.left, y: card.top + card.height }, card)).toEqual({
      x: -6,
      y: -6,
    });
  });
  it('gives whole degrees within ±6 everywhere, also past the edges', () => {
    for (let x = 60; x <= 270; x += 3) {
      for (let y = 460; y <= 700; y += 5) {
        const tilt = rareCardTilt({ x, y }, card);
        for (const deg of [tilt.x, tilt.y]) {
          expect(Number.isInteger(deg) && Math.abs(deg) <= 6 && !Object.is(deg, -0)).toBe(true);
        }
      }
    }
  });
  it('keeps the 4px hover lift inside a 600px perspective', () => {
    expect(rareCardTransform({ x: 3, y: -2 })).toBe(
      'perspective(600px) translateY(-4px) rotateX(3deg) rotateY(-2deg)',
    );
  });
});
