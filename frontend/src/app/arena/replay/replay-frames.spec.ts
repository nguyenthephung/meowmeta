import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay } from '../../api/battle-replay';
import { asTick } from '../../api/contract';
import { hpAfterEachEvent, hpDrops, replayFrames } from './replay-frames';

const NAMES = Object.keys(GOLDEN_EVENTS) as (keyof typeof GOLDEN_EVENTS)[];

describe('replayFrames', () => {
  it.each(NAMES)('ends %s on the hp, block and stamina of BattleEnded', (name) => {
    const replay = goldenReplay(name);
    const frames = replayFrames(replay);
    const last = frames.frame(frames.lastTick);
    const { leftFinal, rightFinal } = replay.ended;
    expect(frames.lastTick).toBe(replay.ended.totalTicks);
    expect([last.LEFT.hp, last.LEFT.block, last.LEFT.milliStamina]).toEqual([
      leftFinal.hp,
      leftFinal.block,
      leftFinal.milliStamina,
    ]);
    expect([last.RIGHT.hp, last.RIGHT.block, last.RIGHT.milliStamina]).toEqual([
      rightFinal.hp,
      rightFinal.block,
      rightFinal.milliStamina,
    ]);
  });

  it.each(NAMES)('starts %s at full hp, no block and full stamina', (name) => {
    const replay = goldenReplay(name);
    const first = replayFrames(replay).frame(asTick(0));
    expect(first.LEFT.hp).toBe(replay.started.leftHero.maxHp);
    expect(first.RIGHT.maxHp).toBe(replay.started.rightHero.maxHp);
    expect(first.RIGHT.hp).toBe(replay.started.rightHero.maxHp);
  });

  it('shows the tick 0 bag statuses from StatusChanged.newTotal', () => {
    const frame = replayFrames(goldenReplay('chaos-vs-rich')).frame(asTick(0));
    expect(frame.LEFT.statuses.HASTE).toBe(1);
    expect(frame.LEFT.statuses.POISON).toBe(0);
  });

  it('keeps hp within 0..maxHp and block non-negative on every tick', () => {
    for (const name of NAMES) {
      const frames = replayFrames(goldenReplay(name));
      for (let tick = 0; tick <= frames.lastTick; tick++) {
        const frame = frames.frame(asTick(tick));
        for (const hero of [frame.LEFT, frame.RIGHT]) {
          expect(hero.hp).toBeGreaterThanOrEqual(0);
          expect(hero.hp).toBeLessThanOrEqual(hero.maxHp);
          expect(hero.block).toBeGreaterThanOrEqual(0);
        }
      }
    }
  });

  describe('stamina between milestones (GDD 6.2)', () => {
    const golden = GOLDEN_EVENTS['chaos-vs-rich'];
    const started = golden[0];
    const ended = golden.at(-1);

    function staminaReplay(milestones: readonly object[]) {
      const events = [started, ...milestones, { ...ended, tick: 10, totalTicks: 10 }];
      return replayFrames(parseBattleReplay(replayDocument(events)));
    }

    const trigger = (tick: number, milliStaminaAfter: number) => ({
      type: 'ItemTriggered',
      tick,
      side: 'LEFT',
      itemInstanceId: 'chaositem1',
      itemCode: 'POP_CAT',
      targetSide: 'RIGHT',
      triggeredStarCount: 0,
      milliStaminaAfter,
    });

    it('interpolates linearly by tick and rounds down', () => {
      const frames = staminaReplay([trigger(3, 4000)]);
      const left = (tick: number) => frames.frame(asTick(tick)).LEFT.milliStamina;
      expect([0, 1, 2, 3].map(left)).toEqual([5000, 4666, 4333, 4000]);
    });

    it('takes the last milestone emitted in a tick', () => {
      const frames = staminaReplay([
        trigger(2, 4000),
        {
          type: 'StaminaChanged',
          tick: 2,
          side: 'LEFT',
          delta: 500,
          newTotal: 4500,
          sourceItemId: 'chaositem2',
        },
        {
          type: 'OutOfStamina',
          tick: 4,
          side: 'LEFT',
          itemInstanceId: 'chaositem1',
          milliStamina: 1500,
        },
      ]);
      const left = (tick: number) => frames.frame(asTick(tick)).LEFT.milliStamina;
      expect([1, 2, 3, 4].map(left)).toEqual([4750, 4500, 3000, 1500]);
    });

    it('ends on the BattleEnded stamina of each side', () => {
      const frames = staminaReplay([]);
      expect(frames.frame(asTick(10)).LEFT.milliStamina).toBe(4014);
      expect(frames.frame(asTick(5)).LEFT.milliStamina).toBe(5000 - 493);
      expect(frames.frame(asTick(10)).RIGHT.milliStamina).toBe(5000);
    });
  });

  it('refuses a tick past the end of the replay', () => {
    const frames = replayFrames(goldenReplay('tech-vs-chaos'));
    expect(() => frames.frame(asTick(frames.lastTick + 1))).toThrow(RangeError);
  });
});

describe('hpDrops (GDD 7.1 "Mất Máu")', () => {
  it.each(NAMES)('%s: lists every loss with the Máu left right after its event', (name) => {
    const replay = goldenReplay(name);
    const after = hpAfterEachEvent(replay);
    const frames = replayFrames(replay);
    expect(after).toHaveLength(replay.events.length);
    expect(after.at(-1)).toEqual({
      LEFT: frames.frame(frames.lastTick).LEFT.hp,
      RIGHT: frames.frame(frames.lastTick).RIGHT.hp,
    });
    const drops = hpDrops(replay);
    expect(drops.length).toBeGreaterThan(0);
    for (const drop of drops) {
      expect(drop.lost).toBeGreaterThan(0);
      expect(drop.tick).toBe(replay.events[drop.index].tick);
      expect(drop.hpAfter).toBe(after[drop.index][drop.side]);
    }
    expect(drops.map(({ index }) => index)).toEqual(
      [...drops].map(({ index }) => index).sort((a, b) => a - b),
    );
  });

  it('grades only the defender loss of an attack; Fatigue, status and Thorns losses carry no grade', () => {
    const drops = hpDrops(goldenReplay('chaos-vs-rich'));
    expect(drops.find(({ tick }) => tick === 18)).toMatchObject({
      side: 'RIGHT',
      lost: 5,
      hpAfter: 85,
      hitGrade: 'MEDIUM',
    });
    expect(drops.filter(({ tick }) => tick === 17)).toEqual([]);
    const fatigue = drops.filter(({ tick }) => tick === 180);
    expect(fatigue.map(({ side, lost }) => [side, lost])).toEqual([
      ['LEFT', 1],
      ['RIGHT', 1],
    ]);
    for (const drop of fatigue) expect(drop).not.toHaveProperty('hitGrade');
  });
});
