import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay, type BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode } from '../../api/contract';
import { battleFx } from './battle-fx';

const hasCooldown = (code: ItemCode) => realCatalog.items.get(code)?.cooldownMs !== undefined;
const fxOf = (replay: BattleReplay) => battleFx(replay, hasCooldown);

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
      5, 6,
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

  it('bounces an item on the ticks after each ItemTriggered and carries its ring', () => {
    const at18 = chaosVsRich.itemsAt('LEFT', asTick(18));
    expect(at18.get(instanceId('chaositem1'))).toEqual({
      ringPermille: 0,
      bounceAge: 0,
      outOfStamina: false,
    });
    expect(at18.get(instanceId('chaositem2'))).toEqual({
      ringPermille: 58,
      bounceAge: 1,
      outOfStamina: false,
    });
    expect(chaosVsRich.itemsAt('LEFT', asTick(20)).get(instanceId('chaositem1'))).toEqual({
      ringPermille: 111,
      outOfStamina: false,
    });
  });

  it('keeps each side to its own items', () => {
    expect([...chaosVsRich.itemsAt('RIGHT', asTick(0)).keys()]).toEqual(['richitem1', 'richitem2']);
    expect(chaosVsRich.itemsAt('RIGHT', asTick(0)).get(instanceId('richitem2'))).toEqual({
      bounceAge: 0,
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
          { ...hit, tick: 4, side: 'RIGHT', isCrit: true, blockAbsorbed: 2, hpLost: 9 },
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
        expect.objectContaining({ kind: 'HIT', target: 'LEFT', amount: 11, isCrit: true }),
      ]);
    });
  });
});
