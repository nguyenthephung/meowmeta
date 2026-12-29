import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay, type BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode } from '../../api/contract';
import { damageDelivery, damageVisual } from '../../catalog/catalog-parser';
import { battleFx } from './battle-fx';

const hasCooldown = (code: ItemCode) => realCatalog.items.get(code)?.cooldownMs !== undefined;
const deliveryOf = (code: ItemCode) => {
  const item = realCatalog.items.get(code);
  return item === undefined ? undefined : damageDelivery(item);
};
const hasBeam = (code: ItemCode) => {
  const item = realCatalog.items.get(code);
  return item !== undefined && damageVisual(item) !== undefined;
};
const fxOf = (replay: BattleReplay) => battleFx(replay, { hasCooldown, deliveryOf, hasBeam });

describe('battleFx', () => {
  const chaosVsRich = fxOf(goldenReplay('chaos-vs-rich'));

  it('pops blockAbsorbed + hpLost over the defender, newest first, for 8 ticks', () => {
    expect(chaosVsRich.hitsAt(asTick(18))).toEqual([
      expect.objectContaining({
        kind: 'HIT',
        target: 'RIGHT',
        ticksSinceAttack: 0,
        amount: 5,
        isCrit: false,
      }),
      expect.objectContaining({ kind: 'HIT', target: 'RIGHT', ticksSinceAttack: 1, amount: 6 }),
    ]);
    expect(chaosVsRich.hitsAt(asTick(37)).map((pop) => pop.kind === 'HIT' && pop.amount)).toEqual([
      3, 10, 6,
    ]);
    expect(chaosVsRich.hitsAt(asTick(24)).map((pop) => pop.ticksSinceAttack)).toEqual([6, 7]);
    expect(chaosVsRich.hitsAt(asTick(25)).map((pop) => pop.ticksSinceAttack)).toEqual([7]);
    expect(chaosVsRich.hitsAt(asTick(26))).toEqual([]);
  });

  it('marks a missed attack without a number', () => {
    const miss = fxOf(goldenReplay('tech-vs-chaos')).hitsAt(asTick(32));
    expect(miss).toEqual([
      expect.objectContaining({ kind: 'MISS', target: 'RIGHT', ticksSinceAttack: 0 }),
    ]);
    expect(miss[0]).not.toHaveProperty('amount');
  });

  it('strikes with the catalog delivery instead of bouncing when an ItemTriggered deals DAMAGE', () => {
    const at18 = chaosVsRich.itemsAt('LEFT', asTick(18));
    expect(at18.get(instanceId('chaositem1'))).toEqual({
      ringPermille: 0,
      strike: { delivery: 'RANGED', age: 0 },
      outOfStamina: false,
    });
    expect(at18.get(instanceId('chaositem2'))).toEqual({
      ringPermille: 58,
      strike: { delivery: 'MELEE', age: 1 },
      outOfStamina: false,
    });
    expect(chaosVsRich.itemsAt('LEFT', asTick(20)).get(instanceId('chaositem2'))?.strike).toEqual({
      delivery: 'MELEE',
      age: 3,
    });
    expect(chaosVsRich.itemsAt('LEFT', asTick(22)).get(instanceId('chaositem1'))).toEqual({
      ringPermille: 222,
      outOfStamina: false,
    });
  });
  it('bounces and flashes the border of an item without DAMAGE that gives a status, on its event tick', () => {
    const emoVsTech = fxOf(goldenReplay('emo-vs-tech'));
    expect(emoVsTech.itemsAt('LEFT', asTick(27)).get(instanceId('emoitem1'))).not.toHaveProperty(
      'flashAge',
    );
    expect(emoVsTech.itemsAt('LEFT', asTick(28)).get(instanceId('emoitem1'))).toMatchObject({
      bounceAge: 0,
      flashAge: 0,
    });
    expect(emoVsTech.itemsAt('LEFT', asTick(29)).get(instanceId('emoitem1'))).toMatchObject({
      bounceAge: 1,
      flashAge: 1,
    });
    expect(emoVsTech.itemsAt('LEFT', asTick(30)).get(instanceId('emoitem1'))).not.toHaveProperty(
      'flashAge',
    );
  });
  it('flies a RANGED shot for ticks 0 to 3 after its ItemTriggered', () => {
    expect(chaosVsRich.projectilesAt(asTick(17))).toEqual([]);
    expect(chaosVsRich.projectilesAt(asTick(18))).toEqual([
      expect.objectContaining({ side: 'LEFT', itemInstanceId: 'chaositem1', age: 0 }),
    ]);
    expect(chaosVsRich.projectilesAt(asTick(21))).toEqual([
      expect.objectContaining({ side: 'LEFT', itemInstanceId: 'chaositem1', age: 3 }),
    ]);
    expect(chaosVsRich.projectilesAt(asTick(22))).toEqual([]);
  });
  it('draws no DOM shot for a RANGED item whose DAMAGE carries a Canvas beam', () => {
    const replay = goldenReplay('zero-day-vs-supreme-gigachad');
    const fx = fxOf(replay);
    const beamShots = replay.events.flatMap((event) =>
      event.type === 'ItemTriggered' && hasBeam(event.itemCode) ? [event] : [],
    );
    expect(beamShots.length).toBeGreaterThan(0);
    for (const shot of beamShots) {
      expect(
        fx.projectilesAt(shot.tick).filter((p) => p.itemInstanceId === shot.itemInstanceId),
      ).toEqual([]);
    }
  });
  it('hits the defender of every landed attack for 2 ticks, newest first', () => {
    expect(chaosVsRich.heroHitsAt(asTick(16))).toEqual([]);
    expect(chaosVsRich.heroHitsAt(asTick(18))).toEqual([
      expect.objectContaining({ target: 'RIGHT', attacker: 'LEFT', age: 0 }),
      expect.objectContaining({ target: 'RIGHT', attacker: 'LEFT', age: 1 }),
    ]);
    expect(chaosVsRich.heroHitsAt(asTick(20))).toEqual([]);
    expect(fxOf(goldenReplay('tech-vs-chaos')).heroHitsAt(asTick(32))).toEqual([]);
  });

  it('keeps each side to its own items', () => {
    expect([...chaosVsRich.itemsAt('RIGHT', asTick(0)).keys()]).toEqual(['richitem1', 'richitem2']);
    expect(chaosVsRich.itemsAt('RIGHT', asTick(0)).get(instanceId('richitem2'))).toEqual({
      bounceAge: 0,
      flashAge: 0,
      outOfStamina: false,
    });
  });

  describe('on a built replay', () => {
    const golden = GOLDEN_EVENTS['chaos-vs-rich'];
    const hit = golden.find((event) => event.type === 'AttackResolved');
    const fx = fxOf(
      parseBattleReplay(
        replayDocument([
          golden[0],
          {
            type: 'OutOfStamina',
            tick: 3,
            side: 'LEFT',
            itemInstanceId: 'chaositem1',
            milliStamina: 200,
          },
          { ...hit, tick: 4, side: 'RIGHT', isCrit: true, blockAbsorbed: 2, hpLost: 21 },
          { ...hit, tick: 4, side: 'LEFT', blockAbsorbed: 0, hpLost: 2, vampirismHealed: 1 },
          {
            type: 'ItemTriggered',
            tick: 5,
            side: 'LEFT',
            itemInstanceId: 'chaositem2',
            itemCode: 'HONEYCOMB_SANDAL',
            targetSide: 'LEFT',
            triggeredStarCount: 0,
            milliStaminaAfter: 200,
          },
          {
            type: 'HeroHealed',
            tick: 5,
            side: 'LEFT',
            sourceItemId: 'chaositem2',
            amount: 3,
            hpHealed: 3,
          },
          { ...golden.at(-1), tick: 12, totalTicks: 12 },
        ]),
      ),
    );

    it('marks an item out of stamina for 6 ticks', () => {
      const tired = (tick: number) =>
        fx.itemsAt('LEFT', asTick(tick)).get(instanceId('chaositem1'))?.outOfStamina;
      expect([2, 3, 8, 9].map(tired)).toEqual([false, true, true, false]);
    });

    it('flashes the crit on the hit hero for 2 ticks', () => {
      expect([3, 4, 5, 6].map((tick) => fx.critAt(asTick(tick)))).toEqual([
        undefined,
        { target: 'LEFT', ticksSinceAttack: 0 },
        { target: 'LEFT', ticksSinceAttack: 1 },
        undefined,
      ]);
      expect(fx.hitsAt(asTick(4))).toEqual([
        expect.objectContaining({ kind: 'HIT', target: 'LEFT', amount: 23, isCrit: true }),
        expect.objectContaining({ kind: 'HIT', target: 'RIGHT', amount: 2, hpLost: 2 }),
        expect.objectContaining({ kind: 'HEAL', target: 'LEFT', amount: 1 }),
      ]);
    });
    it('shakes for 4 ticks after a crit with trauma min(1, 4 × damage / defender maxHp)', () => {
      expect([3, 4, 7, 8].map((tick) => fx.shakeAt(asTick(tick)))).toEqual([
        undefined,
        { trauma: 1, age: 0 },
        { trauma: 1, age: 3 },
        undefined,
      ]);
    });
    it('pops a green heal over the healed hero and flashes the healing item', () => {
      expect(fx.hitsAt(asTick(5))[0]).toEqual(
        expect.objectContaining({ kind: 'HEAL', target: 'LEFT', amount: 3, ticksSinceAttack: 0 }),
      );
      expect(fx.itemsAt('LEFT', asTick(5)).get(instanceId('chaositem2'))).toMatchObject({
        bounceAge: 0,
        flashAge: 0,
      });
    });
  });
  describe('tech-vs-chaos strikes and buffs (V5)', () => {
    const fx = fxOf(goldenReplay('tech-vs-chaos'));
    it('casts one ghost per DAMAGE item fire toward its targetSide on ticks t and t+1', () => {
      const ghost = { side: 'LEFT', target: 'RIGHT', itemInstanceId: instanceId('techitem3') };
      expect(fx.ghostsAt(asTick(16))).toEqual([expect.objectContaining({ ...ghost, age: 0 })]);
      expect(fx.ghostsAt(asTick(17)).map(({ side, age }) => [side, age])).toEqual([
        ['RIGHT', 0],
        ['LEFT', 1],
      ]);
      expect(fx.ghostsAt(asTick(19)).map(({ side }) => side)).toEqual(['RIGHT']);
      expect(fx.ghostsAt(asTick(20))).toEqual([]);
      expect(fx.ghostsAt(asTick(0))).toEqual([]);
    });
    it('floats one icon per gained Buff for 3 ticks, slotted left to right per side and tick', () => {
      expect(
        fx.buffIconsAt(asTick(0)).map(({ side, status, slot }) => [side, status, slot]),
      ).toEqual([
        ['LEFT', 'EMPOWER', 0],
        ['RIGHT', 'HASTE', 0],
      ]);
      expect(fx.buffIconsAt(asTick(52))).toEqual([
        expect.objectContaining({ side: 'LEFT', status: 'EMPOWER', age: 2 }),
      ]);
      expect(fx.buffIconsAt(asTick(53))).toEqual([]);
    });
  });
});
