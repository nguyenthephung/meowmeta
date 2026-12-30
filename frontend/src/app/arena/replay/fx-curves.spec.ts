import {
  DAMAGE_NUMBER_TICKS,
  DEPTH_PERMILLE,
  KNOCKBACK_PX,
  NUMBER_BASE_SCALE,
  SHAKE_TICKS,
  STATUS_FLIGHT_TICKS,
  damageOpacity,
  damageRisePx,
  depthShakeOffset,
  depthShakePx,
  drainHpAt,
  heroHitPose,
  hitGrade,
  hpBarShiftPx,
  numberLook,
  numberPopScale,
  shakeAmplitudePx,
  shakeOffsetPx,
  statusFxTick,
  statusIconArc,
  statusNumberRisePx,
  strikeAgeAt,
  strikePose,
  trauma,
  traumaPermille,
  type HpDrop,
  type StrikeDelivery,
  type StrikePose,
} from './fx-curves';

const ages = (until: number, step = 0.05) =>
  Array.from({ length: Math.round(until / step) + 1 }, (_, index) => index * step);
const isNonIncreasing = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value <= values[index - 1]);
const isNonDecreasing = (values: readonly number[]) =>
  values.every((value, index) => index === 0 || value >= values[index - 1]);
const REST: StrikePose = {
  liftPx: 0,
  towardEnemyPx: 0,
  scale: [1, 1],
  origin: 'BOTTOM',
  shadowPx: 2,
  white: false,
};
const DELIVERIES: readonly StrikeDelivery[] = ['MELEE', 'RANGED', 'NONE'];

describe('fx curves', () => {
  describe('strikePose (GDD 7.1 "Món kích hoạt")', () => {
    it.each(DELIVERIES)(
      '%s squashes 1.06×0.94 from its base 3 ticks before the trigger',
      (delivery) => {
        expect(strikePose(-3, delivery)).toEqual({ ...REST, scale: [1.06, 0.94] });
      },
    );
    it.each(DELIVERIES)('%s lifts 2px over a 4px hard shadow 2 ticks before', (delivery) => {
      expect(strikePose(-2, delivery)).toEqual({ ...REST, liftPx: 2, shadowPx: 4 });
    });
    it('lifts 4px over a 6px shadow 1 tick before, and only MELEE pulls 4px away from the enemy', () => {
      const lifted = { ...REST, liftPx: 4, shadowPx: 6 };
      expect(strikePose(-1, 'MELEE')).toEqual({ ...lifted, towardEnemyPx: -4 });
      expect(strikePose(-1, 'RANGED')).toEqual(lifted);
      expect(strikePose(-1, 'NONE')).toEqual(lifted);
    });
    it('is white on the trigger tick: MELEE lunges 12px at 1.25×0.8, RANGED recoils 4px at 0.85×1.15, NONE stretches 0.9×1.15', () => {
      const fired = { ...REST, shadowPx: 6, white: true };
      expect(strikePose(0, 'MELEE')).toEqual({
        ...fired,
        scale: [1.25, 0.8],
        origin: 'FAR_EDGE',
        towardEnemyPx: 12,
      });
      expect(strikePose(0, 'RANGED')).toEqual({
        ...fired,
        scale: [0.85, 1.15],
        origin: 'FAR_EDGE',
        towardEnemyPx: -4,
      });
      expect(strikePose(0, 'NONE')).toEqual({ ...fired, scale: [0.9, 1.15] });
    });
    it.each(DELIVERIES)('%s is back in place at 0.94×1.06 one tick after', (delivery) => {
      expect(strikePose(1, delivery)).toEqual({ ...REST, scale: [0.94, 1.06], shadowPx: 6 });
    });
    it.each(DELIVERIES)(
      '%s rests with a 2px shadow 2 ticks after, and has no pose outside -3..2',
      (delivery) => {
        expect(strikePose(2, delivery)).toEqual(REST);
        expect(strikePose(-4, delivery)).toBe('none');
        expect(strikePose(3, delivery)).toBe('none');
      },
    );
    it('poses for the trigger with the smallest |age|, the upcoming one on a tie', () => {
      expect(strikeAgeAt([10, 12], 11)).toBe(-1);
      expect(strikeAgeAt([10, 12], 10)).toBe(0);
      expect(strikeAgeAt([10, 12], 12)).toBe(0);
      expect(strikeAgeAt([10, 12], 13)).toBe(1);
      expect(strikeAgeAt([10, 12], 9)).toBe(-1);
      expect(strikeAgeAt([10, 12], 6)).toBeUndefined();
      expect(strikeAgeAt([10, 12], 15)).toBeUndefined();
      expect(strikeAgeAt([], 3)).toBeUndefined();
    });
  });

  describe('hit grade (GDD 7.1 "Cấp đòn")', () => {
    it('reads traumaPermille as min(1000, floor(4000 × damage / maxHp))', () => {
      expect(traumaPermille(2, 90)).toBe(88);
      expect(traumaPermille(5, 90)).toBe(222);
      expect(traumaPermille(30, 90)).toBe(1000);
    });
    it('is light under 100, medium from 100, heavy from 250 or on any crit', () => {
      expect(hitGrade(99, false)).toBe('LIGHT');
      expect(hitGrade(100, false)).toBe('MEDIUM');
      expect(hitGrade(249, false)).toBe('MEDIUM');
      expect(hitGrade(250, false)).toBe('HEAVY');
      expect(hitGrade(0, true)).toBe('HEAVY');
    });
  });

  describe('struck Class character (GDD 7.1 "Va chạm")', () => {
    it('is white for the first half of the hit tick, then squashes 0.92×1.06, pushed 4 / 8 / 12px', () => {
      expect(KNOCKBACK_PX).toEqual({ LIGHT: 4, MEDIUM: 8, HEAVY: 12 });
      expect(heroHitPose(0, 0.2, 'LIGHT')).toEqual({ white: true, scale: [1, 1], pushPx: 4 });
      expect(heroHitPose(0, 0.5, 'MEDIUM')).toEqual({
        white: false,
        scale: [0.92, 1.06],
        pushPx: 8,
      });
      expect(heroHitPose(0, 0.9, 'HEAVY')).toEqual({
        white: false,
        scale: [0.92, 1.06],
        pushPx: 12,
      });
    });
    it('stretches 1.04×0.97 at 2/3 of the push, keeps 1/3 with no squash, then stands still', () => {
      expect(heroHitPose(1, 0, 'HEAVY')).toEqual({ white: false, scale: [1.04, 0.97], pushPx: 8 });
      expect(heroHitPose(2, 0, 'HEAVY')).toEqual({ white: false, scale: [1, 1], pushPx: 4 });
      expect(heroHitPose(1, 0, 'LIGHT').pushPx).toBe(2);
      expect(heroHitPose(2, 0, 'MEDIUM').pushPx).toBe(2);
      expect(heroHitPose(3, 0, 'HEAVY')).toEqual({ white: false, scale: [1, 1], pushPx: 0 });
    });
  });

  describe('drainHpAt (GDD 7.1 "Mất Máu")', () => {
    const drops: readonly HpDrop[] = [
      { tick: 10, hpAfter: 60, lost: 20 },
      { tick: 12, hpAfter: 52, lost: 8 },
    ];
    const hpAt = (tick: number) => (tick < 10 ? 80 : tick < 12 ? 60 : 52);
    const drain = (tick: number) => drainHpAt(drops, hpAt(tick), tick);
    it('holds the lost segment 4 ticks, then shrinks it in 4 steps to the real Máu at t + 7', () => {
      const one: readonly HpDrop[] = [{ tick: 10, hpAfter: 60, lost: 20 }];
      const shown = [9, 10, 11, 12, 13, 14, 15, 16, 17].map((tick) =>
        drainHpAt(one, tick < 10 ? 80 : 60, tick),
      );
      expect(shown).toEqual([80, 80, 80, 80, 80, 75, 70, 65, 60]);
    });
    it('never rises between two Máu changes and never shows less than the real Máu', () => {
      const shown = Array.from({ length: 16 }, (_, k) => drain(8 + k));
      expect(isNonIncreasing(shown)).toBe(true);
      for (let tick = 8; tick < 24; tick++) expect(drain(tick)).toBeGreaterThanOrEqual(hpAt(tick));
    });
    it('equals the real Máu 7 ticks after the last loss', () => {
      expect(drain(19)).toBe(52);
      expect(drain(18)).toBeGreaterThan(52);
    });
    it('shows a heal at once', () => {
      expect(drainHpAt([{ tick: 10, hpAfter: 60, lost: 20 }], 90, 11)).toBe(90);
    });
    it('shakes the bar +2px then −2px for a medium or heavy hit only', () => {
      expect([0, 1, 2].map((age) => hpBarShiftPx(age, 'HEAVY'))).toEqual([2, -2, 0]);
      expect([0, 1, 2].map((age) => hpBarShiftPx(age, 'MEDIUM'))).toEqual([2, -2, 0]);
      expect([0, 1, 2].map((age) => hpBarShiftPx(age, 'LIGHT'))).toEqual([0, 0, 0]);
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
    it('sizes ×1.0 / ×1.4 / ×1.8 by hit grade and pops ×1.3 → ×1.15 → ×1.0 over the first 2 ticks', () => {
      expect(NUMBER_BASE_SCALE).toEqual({ LIGHT: 1, MEDIUM: 1.4, HEAVY: 1.8 });
      expect([0, 0.9, 1, 1.9, 2, 7].map(numberPopScale)).toEqual([1.3, 1.3, 1.15, 1.15, 1, 1]);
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

  describe('status feedback (GDD 7.1 "Status")', () => {
    it('draws a tick 0 event from tick 3 and every other event on its own tick', () => {
      expect([0, 1, 3, 40].map(statusFxTick)).toEqual([3, 1, 3, 40]);
    });
    it('flies an icon on a 48px arc for 4 ticks from its source to its slot, on whole pixels', () => {
      const from = { x: 100, y: 300 };
      const to = { x: 500, y: 600 };
      expect(statusIconArc(from, to, 0)).toEqual(from);
      expect(statusIconArc(from, to, STATUS_FLIGHT_TICKS)).toEqual(to);
      expect(statusIconArc(from, to, STATUS_FLIGHT_TICKS / 2)).toEqual({ x: 300, y: 450 - 48 });
      for (const age of ages(STATUS_FLIGHT_TICKS)) {
        const { x, y } = statusIconArc(from, to, age);
        expect(Number.isInteger(x) && Number.isInteger(y)).toBe(true);
      }
    });
    it('floats a StatusTicked number 16px in 4 ticks', () => {
      expect([0, 1, 2, 3, 4].map(statusNumberRisePx)).toEqual([0, 4, 8, 12, 16]);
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
