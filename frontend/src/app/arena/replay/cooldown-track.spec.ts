import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay, type BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode, type Side } from '../../api/contract';
import { FULL_RING, cooldownTracks } from './cooldown-track';

const hasCooldown = (code: ItemCode) => realCatalog.items.get(code)?.cooldownMs !== undefined;

function ringsOf(replay: BattleReplay, side: Side, id: string, ticks: readonly number[]) {
  const tracks = cooldownTracks(replay, hasCooldown);
  return ticks.map((tick) => tracks.ringPermilleAt(side, instanceId(id), asTick(tick)));
}

describe('cooldownTracks', () => {
  it('is 0 on every trigger tick and fills by tick up to the next trigger, from Tick 0', () => {
    const replay = goldenReplay('chaos-vs-rich');
    expect(ringsOf(replay, 'LEFT', 'chaositem1', [0, 9, 17, 18, 27, 36, 90])).toEqual([
      0, 500, 944, 0, 500, 0, 0,
    ]);
  });

  it('reuses the previous interval length after the last trigger', () => {
    const replay = goldenReplay('chaos-vs-rich');
    expect(ringsOf(replay, 'RIGHT', 'richitem1', [70, 80, 90])).toEqual([0, 285, 571]);
    expect(ringsOf(replay, 'LEFT', 'chaositem2', [85, 90])).toEqual([0, 294]);
    const single = goldenReplay('tech-vs-chaos');
    expect(ringsOf(single, 'LEFT', 'techitem1', [16, 32, 56])).toEqual([500, 0, 750]);
  });

  it('has no ring for an item without cooldownMs or for a bag, even when they trigger', () => {
    const replay = goldenReplay('chaos-vs-rich');
    expect(ringsOf(replay, 'RIGHT', 'richitem2', [0, 10])).toEqual([undefined, undefined]);
    expect(ringsOf(replay, 'LEFT', 'chaosclassbag', [0, 10])).toEqual([undefined, undefined]);
  });

  describe('on a built replay', () => {
    const golden = GOLDEN_EVENTS['chaos-vs-rich'];
    const started = golden[0];
    const ended = golden.at(-1);
    const built = (events: readonly object[], lastTick = 12) =>
      parseBattleReplay(
        replayDocument([started, ...events, { ...ended, tick: lastTick, totalTicks: lastTick }]),
      );
    const trigger = (tick: number) => ({
      type: 'ItemTriggered',
      tick,
      side: 'LEFT',
      itemInstanceId: 'chaositem1',
      itemCode: 'POP_CAT',
      targetSide: 'RIGHT',
      triggeredStarCount: 0,
      milliStaminaAfter: 4200,
    });

    it('has no ring for an item with cooldownMs that never fires', () => {
      expect(ringsOf(built([]), 'LEFT', 'chaositem1', [0, 12])).toEqual([undefined, undefined]);
    });

    it('stays full once the reused interval has run out', () => {
      expect(ringsOf(built([trigger(3)], 10), 'LEFT', 'chaositem1', [3, 4, 6, 10])).toEqual([
        0,
        333,
        FULL_RING,
        FULL_RING,
      ]);
    });

    it('counts OutOfStamina as a milestone', () => {
      const outOfStamina = {
        type: 'OutOfStamina',
        tick: 4,
        side: 'LEFT',
        itemInstanceId: 'chaositem1',
        milliStamina: 300,
      };
      expect(ringsOf(built([outOfStamina]), 'LEFT', 'chaositem1', [2, 4, 6])).toEqual([
        500, 0, 500,
      ]);
    });

    it('stands still on the ticks of an ItemFrozen window', () => {
      const frozen = {
        type: 'ItemFrozen',
        tick: 4,
        side: 'LEFT',
        itemInstanceId: 'chaositem1',
        untilTick: 7,
      };
      const replay = built([trigger(2), frozen, trigger(10)]);
      expect(ringsOf(replay, 'LEFT', 'chaositem1', [2, 3, 4, 5, 6, 7, 9, 10, 11, 12])).toEqual([
        0, 166, 333, 333, 333, 500, 833, 0, 166, 333,
      ]);
    });
  });

  it('refuses a tick past the end of the replay', () => {
    const tracks = cooldownTracks(goldenReplay('chaos-vs-rich'), hasCooldown);
    expect(() => tracks.ringPermilleAt('LEFT', instanceId('chaositem1'), asTick(205))).toThrow(
      RangeError,
    );
  });
});
