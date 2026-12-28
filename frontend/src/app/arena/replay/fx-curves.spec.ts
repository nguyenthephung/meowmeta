import {
  CRIT_NUMBER_SCALE,
  DAMAGE_NUMBER_TICKS,
  IMPACT_TICKS,
  KNOCKBACK_TICKS,
  LUNGE_TICKS,
  MAX_NUMBER_SCALE,
  PROJECTILE_FLIGHT_TICKS,
  SHAKE_TICKS,
  DEPTH_PERMILLE,
  critPopScale,
  damageOpacity,
  damageRisePx,
  damageSizeScale,
  depthShakePx,
  depthShakeOffset,
  peakHpOverDrainWindow,
  hitFlashOn,
  impactOpacity,
  knockbackAwayPx,
  lungeTowardOpponentPx,
  numberLook,
  projectileArcToOpponent,
  shakeAmplitudePx,
  shakeOffsetPx,
  trauma,
} from './fx-curves';
const ages = (until: number, step = 0.05) =>
  Array.from({ length: Math.round(until / step) + 1 }, (_, index) => index * step);
const isNonIncreasing = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value <= values[index - 1]);
const isNonDecreasing = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value >= values[index - 1]);
describe('fx curves', () => {
  describe('MELEE lunge', () => {
    it('winds up 4px away, lunges 12px toward the opponent, then returns to 0 in 2 ticks', () => {
      expect([0, 1, 2, 3, 4].map(lungeTowardOpponentPx)).toEqual([0, -4, 12, 6, 0]);
      expect(LUNGE_TICKS).toBe(4);
      expect(lungeTowardOpponentPx(4.5)).toBe(0);
    });
    it('moves on whole pixels only', () => {
      for (const age of ages(LUNGE_TICKS))
        expect(Number.isInteger(lungeTowardOpponentPx(age))).toBe(true);
    });
  });
  describe('RANGED projectile', () => {
    const from = { x: 300, y: 200 };
    const to = { x: 856, y: 560 };
    it('leaves the firing item and reaches the opponent panel exactly at tick 3', () => {
      expect(PROJECTILE_FLIGHT_TICKS).toBe(3);
      expect(projectileArcToOpponent(from, to, 0)).toEqual(from);
      expect(projectileArcToOpponent(from, to, 2.99)).not.toEqual(to);
      expect(projectileArcToOpponent(from, to, 3)).toEqual(to);
      expect(projectileArcToOpponent(from, to, 3.5)).toEqual(to);
    });
    it('flies on an upward curve above the straight line, on whole pixels', () => {
      const middle = projectileArcToOpponent(from, to, 1.5);
      expect(middle.y).toBeLessThan((from.y + to.y) / 2);
      for (const age of ages(PROJECTILE_FLIGHT_TICKS)) {
        const { x, y } = projectileArcToOpponent(from, to, age);
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      }
      const xs = ages(PROJECTILE_FLIGHT_TICKS).map(
        (age) => projectileArcToOpponent(from, to, age).x,
      );
      expect(isNonDecreasing(xs)).toBe(true);
    });
  });
  describe('hero hit', () => {
    it('flashes white for exactly 1 tick', () => {
      expect([0, 0.5, 0.99, 1, 2].map(hitFlashOn)).toEqual([true, true, true, false, false]);
    });
    it('knocks the hero back 6px and returns to 0 after 2 ticks', () => {
      expect(KNOCKBACK_TICKS).toBe(2);
      expect([0, 1, 2, 3].map(knockbackAwayPx)).toEqual([6, 3, 0, 0]);
      const path = ages(KNOCKBACK_TICKS).map(knockbackAwayPx);
      expect(isNonIncreasing(path)).toBe(true);
      expect(path.every(Number.isInteger)).toBe(true);
    });
    it('shows the impact spark for 2 ticks, fading out', () => {
      expect(IMPACT_TICKS).toBe(2);
      expect(impactOpacity(0)).toBe(1);
      expect(isNonIncreasing(ages(IMPACT_TICKS).map(impactOpacity))).toBe(true);
      expect(impactOpacity(IMPACT_TICKS)).toBe(0);
    });
  });
  describe('delayed HP drain', () => {
    const hp = [30, 30, 24, 20, 20, 12, 12, 12, 12, 12, 15, 9];
    const hpAt = (tick: number) => hp[tick];
    const lastTick = hp.length - 1;
    it('is the highest HP of the last 6 ticks', () => {
      expect(
        [0, 2, 5, 7, 8, 9, 10].map((tick) => peakHpOverDrainWindow(hpAt, tick, lastTick)),
      ).toEqual([30, 30, 30, 24, 20, 20, 15]);
    });
    it('never shows less than the real HP and equals it on the last tick', () => {
      for (let tick = 0; tick <= lastTick; tick++) {
        expect(peakHpOverDrainWindow(hpAt, tick, lastTick)).toBeGreaterThanOrEqual(hp[tick]);
      }
      expect(peakHpOverDrainWindow(hpAt, lastTick, lastTick)).toBe(hp[lastTick]);
    });
  });
  describe('damage numbers', () => {
    const life = ages(DAMAGE_NUMBER_TICKS);
    it('rise monotonically on whole pixels and fade monotonically to 0 at the end of life', () => {
      const rises = life.map(damageRisePx);
      expect(rises[0]).toBe(0);
      expect(isNonDecreasing(rises)).toBe(true);
      expect(rises.at(-1)).toBeGreaterThan(0);
      expect(rises.every(Number.isInteger)).toBe(true);
      const opacities = life.map(damageOpacity);
      expect(opacities[0]).toBe(1);
      expect(isNonIncreasing(opacities)).toBe(true);
      expect(damageOpacity(DAMAGE_NUMBER_TICKS)).toBe(0);
    });
    it('grow with the damage from ×1.0 and cap at ×1.4', () => {
      const scales = Array.from({ length: 40 }, (_, amount) => damageSizeScale(amount, 25));
      expect(scales[0]).toBe(1);
      expect(isNonDecreasing(scales)).toBe(true);
      expect(Math.max(...scales)).toBe(MAX_NUMBER_SCALE);
      expect(MAX_NUMBER_SCALE).toBe(1.4);
      expect(damageSizeScale(1000, 25)).toBe(1.4);
    });
    it('pops a crit with an overshoot and settles at ×1.6', () => {
      expect(CRIT_NUMBER_SCALE).toBe(1.6);
      const pops = ages(DAMAGE_NUMBER_TICKS).map(critPopScale);
      expect(Math.max(...pops)).toBeGreaterThan(CRIT_NUMBER_SCALE);
      expect(critPopScale(DAMAGE_NUMBER_TICKS)).toBe(CRIT_NUMBER_SCALE);
      expect(critPopScale(0)).toBeGreaterThan(0);
    });
    it('colours HP loss red, Block-only blue, heals green and crits ember with !', () => {
      expect(numberLook({ kind: 'HIT', amount: 5, hpLost: 3, isCrit: false })).toEqual({
        tone: 'HP',
        text: '5',
      });
      expect(numberLook({ kind: 'HIT', amount: 5, hpLost: 0, isCrit: false })).toEqual({
        tone: 'BLOCK',
        text: '5',
      });
      expect(numberLook({ kind: 'HIT', amount: 9, hpLost: 0, isCrit: true })).toEqual({
        tone: 'CRIT',
        text: '9!',
      });
      expect(numberLook({ kind: 'HEAL', amount: 4 })).toEqual({ tone: 'HEAL', text: '+4' });
    });
  });
  describe('crit shake', () => {
    it('reads trauma as min(1, 4 × damage / maxHp)', () => {
      expect(trauma(5, 40)).toBe(0.5);
      expect(trauma(10, 40)).toBe(1);
      expect(trauma(30, 40)).toBe(1);
      expect(trauma(0, 40)).toBe(0);
    });
    it('offsets round(8 × trauma²) whole pixels and decays to 0 after 4 ticks', () => {
      expect(SHAKE_TICKS).toBe(4);
      expect(shakeAmplitudePx(0.5, 0)).toBe(2);
      expect(shakeAmplitudePx(1, 0)).toBe(8);
      expect(shakeAmplitudePx(1, SHAKE_TICKS)).toBe(0);
      const decay = ages(SHAKE_TICKS).map((age) => shakeAmplitudePx(1, age));
      expect(isNonIncreasing(decay)).toBe(true);
      expect(decay.every(Number.isInteger)).toBe(true);
    });
    it('jitters within the amplitude on whole pixels as real time passes', () => {
      const offsets = [0, 20, 40, 60, 80].map((ms) => shakeOffsetPx(8, ms));
      for (const { x, y } of offsets) {
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
        expect(Math.abs(x)).toBeLessThanOrEqual(8);
        expect(Math.abs(y)).toBeLessThanOrEqual(8);
      }
      expect(new Set(offsets.map(({ x }) => x)).size).toBeGreaterThan(1);
      expect(shakeOffsetPx(0, 40)).toEqual({ x: 0, y: 0 });
    });
  });
  describe('depth shake (GDD 7.1 "Rung theo chiều sâu")', () => {
    it('weights the arena-bg ×0.5, backpacks and hero panels ×1.0, Class characters ×1.25', () => {
      expect(DEPTH_PERMILLE).toEqual({ BACKGROUND: 500, PLANE: 1000, HERO: 1250 });
    });
    it.each<[number, number, number, number]>([
      [8, 4, 8, 10],
      [7, 4, 7, 9],
      [5, 3, 5, 6],
      [3, 2, 3, 4],
      [1, 1, 1, 1],
      [0, 0, 0, 0],
      [-1, -1, -1, -1],
      [-3, -2, -3, -4],
      [-6, -3, -6, -8],
      [-8, -4, -8, -10],
    ])(
      'shifts s = %i to %i / %i / %i px as sign(s) × floor((|s| × k + 500) / 1000)',
      (s, bg, plane, hero) => {
        expect(depthShakePx(s, DEPTH_PERMILLE.BACKGROUND)).toBe(bg);
        expect(depthShakePx(s, DEPTH_PERMILLE.PLANE)).toBe(plane);
        expect(depthShakePx(s, DEPTH_PERMILLE.HERO)).toBe(hero);
      },
    );
    it('gives whole pixels with no negative zero for every offset up to the 8px peak', () => {
      for (let s = -8; s <= 8; s++) {
        for (const k of Object.values(DEPTH_PERMILLE)) {
          const px = depthShakePx(s, k);
          expect(Number.isInteger(px) && !Object.is(px, -0)).toBe(true);
        }
      }
    });
    it('shifts each axis on its own', () => {
      expect(depthShakeOffset({ x: 5, y: -3 }, DEPTH_PERMILLE.BACKGROUND)).toEqual({ x: 3, y: -2 });
    });
  });
});
