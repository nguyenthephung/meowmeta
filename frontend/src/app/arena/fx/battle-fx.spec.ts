import { instanceId, itemCode, realCatalog } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, goldenReplay, replayDocument } from '../../../testing/replay-fixture';
import { parseBattleReplay, type BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode } from '../../api/contract';
import { damageDelivery } from '../../catalog/catalog-parser';
import { RARITY_TIER } from '../vfx/signature';
import { battleFx } from './battle-fx';

const hasCooldown = (code: ItemCode) => realCatalog.items.get(code)?.cooldownMs !== undefined;
const deliveryOf = (code: ItemCode) => {
  const item = realCatalog.items.get(code);
  return item === undefined ? undefined : damageDelivery(item);
};
const tierOf = (code: ItemCode) => {
  const item = realCatalog.items.get(code);
  return item?.fx === undefined
    ? undefined
    : { tier: RARITY_TIER[item.rarity], color: item.fx.color };
};
const fxOf = (replay: BattleReplay) => battleFx(replay, { hasCooldown, deliveryOf, tierOf });

describe('battleFx', () => {
  const chaosVsRich = fxOf(goldenReplay('chaos-vs-rich'));

  it('pops blockAbsorbed + hpLost with its hit grade and the Máu left after the event, newest first, for 8 ticks', () => {
    expect(chaosVsRich.hitsAt(asTick(18))).toEqual([
      expect.objectContaining({
        kind: 'HIT',
        target: 'RIGHT',
        ticksSinceAttack: 0,
        amount: 5,
        isCrit: false,
        grade: 'MEDIUM',
        hpAfter: 85,
        order: 0,
      }),
      expect.objectContaining({
        kind: 'HIT',
        target: 'RIGHT',
        ticksSinceAttack: 1,
        amount: 6,
        hpLost: 0,
        grade: 'HEAVY',
        hpAfter: 90,
      }),
    ]);
    expect(chaosVsRich.hitsAt(asTick(24)).map((pop) => pop.ticksSinceAttack)).toEqual([6, 7]);
    expect(chaosVsRich.hitsAt(asTick(25)).map((pop) => pop.ticksSinceAttack)).toEqual([7]);
    expect(chaosVsRich.hitsAt(asTick(26))).toEqual([]);
  });

  it('grades a crit heavy whatever its damage', () => {
    expect(chaosVsRich.hitsAt(asTick(192))).toContainEqual(
      expect.objectContaining({ kind: 'HIT', target: 'LEFT', isCrit: true, grade: 'HEAVY' }),
    );
  });

  it('pops a Fatigue number on each Hero that lost Máu', () => {
    expect(chaosVsRich.hitsAt(asTick(210)).filter(({ kind }) => kind === 'FATIGUE')).toEqual([
      expect.objectContaining({ kind: 'FATIGUE', target: 'LEFT', amount: 1, order: 0 }),
      expect.objectContaining({ kind: 'FATIGUE', target: 'RIGHT', amount: 1, order: 0 }),
    ]);
  });

  it('marks a missed attack without a number', () => {
    const miss = fxOf(goldenReplay('tech-vs-chaos')).hitsAt(asTick(32));
    expect(miss).toEqual([
      expect.objectContaining({ kind: 'MISS', target: 'RIGHT', ticksSinceAttack: 0 }),
    ]);
    expect(miss[0]).not.toHaveProperty('amount');
  });

  it('poses an item from 3 ticks before its trigger to 2 ticks after, with its catalog delivery', () => {
    const sandal = (tick: number) =>
      chaosVsRich.itemsAt('LEFT', asTick(tick)).get(instanceId('chaositem2'))?.strike;
    expect([13, 14, 15, 16, 17, 18, 19, 20].map(sandal)).toEqual([
      undefined,
      { delivery: 'MELEE', age: -3 },
      { delivery: 'MELEE', age: -2 },
      { delivery: 'MELEE', age: -1 },
      { delivery: 'MELEE', age: 0 },
      { delivery: 'MELEE', age: 1 },
      { delivery: 'MELEE', age: 2 },
      undefined,
    ]);
    expect(chaosVsRich.itemsAt('LEFT', asTick(18)).get(instanceId('chaositem1'))?.strike).toEqual({
      delivery: 'RANGED',
      age: 0,
    });
  });

  it('poses an item that deals no DAMAGE with delivery NONE', () => {
    expect(chaosVsRich.itemsAt('RIGHT', asTick(0)).get(instanceId('richitem2'))?.strike).toEqual({
      delivery: 'NONE',
      age: 0,
    });
  });

  it('marks the frozen ticks of an item', () => {
    const zeroDay = fxOf(goldenReplay('zero-day-vs-supreme-gigachad'));
    const frozen = (tick: number) =>
      zeroDay.itemsAt('RIGHT', asTick(tick)).get(instanceId('chaositm1'))?.frozen;
    expect([0, 1, 19, 20].map(frozen)).toEqual([false, true, true, false]);
  });

  it('hits the defender of a landed attack for 3 ticks with its grade, the newest hit winning', () => {
    expect(chaosVsRich.heroHitAt('RIGHT', asTick(16))).toBeUndefined();
    expect(chaosVsRich.heroHitAt('RIGHT', asTick(17))).toEqual({
      attacker: 'LEFT',
      age: 0,
      grade: 'HEAVY',
    });
    expect(chaosVsRich.heroHitAt('RIGHT', asTick(18))).toEqual({
      attacker: 'LEFT',
      age: 0,
      grade: 'MEDIUM',
    });
    expect(chaosVsRich.heroHitAt('RIGHT', asTick(20))?.age).toBe(2);
    expect(chaosVsRich.heroHitAt('RIGHT', asTick(21))).toBeUndefined();
    expect(chaosVsRich.heroHitAt('LEFT', asTick(18))).toBeUndefined();
    expect(fxOf(goldenReplay('tech-vs-chaos')).heroHitAt('RIGHT', asTick(32))).toBeUndefined();
  });

  it('keeps each side to its own items', () => {
    expect([...chaosVsRich.itemsAt('RIGHT', asTick(0)).keys()]).toEqual(['richitem1', 'richitem2']);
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
        expect.objectContaining({ kind: 'HEAL', target: 'LEFT', amount: 1, order: 1 }),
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

    it('pops a green heal on the healed hero', () => {
      expect(fx.hitsAt(asTick(5))[0]).toEqual(
        expect.objectContaining({ kind: 'HEAL', target: 'LEFT', amount: 3, ticksSinceAttack: 0 }),
      );
    });
  });

  describe('tech-vs-chaos strikes and statuses (W1)', () => {
    const fx = fxOf(goldenReplay('tech-vs-chaos'));

    it('flies one ghost per attacking trigger during tick t − 1 and holds it on tick t', () => {
      const duster = { side: 'LEFT', target: 'RIGHT', itemInstanceId: instanceId('techitem3') };
      expect(fx.ghostsAt(asTick(14))).toEqual([]);
      expect(fx.ghostsAt(asTick(15))).toEqual([expect.objectContaining({ ...duster, age: -1 })]);
      expect(fx.ghostsAt(asTick(16)).map(({ side, age }) => [side, age])).toEqual([
        ['LEFT', 0],
        ['RIGHT', -1],
      ]);
      expect(fx.ghostsAt(asTick(18)).map(({ side, age }) => [side, age])).toEqual([['RIGHT', 0]]);
      expect(fx.ghostsAt(asTick(19))).toEqual([]);
      expect(fx.ghostsAt(asTick(0))).toEqual([]);
    });

    it('draws a tick 0 status gain on ticks 3..5 and any other gain on its own 3 ticks', () => {
      const empower = (tick: number) => fx.statusAt('LEFT', asTick(tick)).popAge.get('EMPOWER');
      expect([0, 2, 3, 4, 5, 6].map(empower)).toEqual([undefined, undefined, 0, 1, 2, undefined]);
      const blind = (tick: number) => fx.statusAt('LEFT', asTick(tick)).popAge.get('BLIND');
      expect([16, 17, 18, 19, 20].map(blind)).toEqual([undefined, 0, 1, 2, undefined]);
    });

    it('flies a gained status icon for 4 ticks from the item that caused it', () => {
      expect(fx.statusIconsAt(asTick(17))).toEqual([
        {
          key: expect.any(Number),
          side: 'LEFT',
          status: 'BLIND',
          source: { kind: 'ITEM', side: 'RIGHT', itemInstanceId: 'chaositem2' },
          age: 0,
          lapsedInFlight: false,
        },
      ]);
      expect(fx.statusIconsAt(asTick(20)).map(({ age }) => age)).toEqual([3]);
      expect(fx.statusIconsAt(asTick(21))).toEqual([]);
    });
    it('flies the status a Bag gave from no item', () => {
      expect(
        fx.statusIconsAt(asTick(3)).map(({ side, status, source }) => [side, status, source]),
      ).toEqual([
        ['LEFT', 'EMPOWER', { kind: 'BAG' }],
        ['RIGHT', 'HASTE', { kind: 'BAG' }],
      ]);
    });
    describe('with a rewritten status gain', () => {
      const golden = GOLDEN_EVENTS['tech-vs-chaos'];
      const gainIndex = golden.findIndex(
        (event) => event.type === 'StatusChanged' && event.statusType === 'BLIND',
      );
      const rewritten = (gain: (blind: object) => object) =>
        parseBattleReplay(
          replayDocument(golden.map((event, index) => (index === gainIndex ? gain(event) : event))),
        );
      const withLapse = (lapseBeforeGain: boolean) => {
        const lapse = { ...golden[gainIndex], delta: -1, newTotal: 0 };
        const at = lapseBeforeGain ? gainIndex : gainIndex + 1;
        return parseBattleReplay(
          replayDocument([...golden.slice(0, at), lapse, ...golden.slice(at)]),
        );
      };
      it('marks a flight lapsed only when the status fell to 0 after the gain', () => {
        const lapsed = (replay: BattleReplay, tick: number) =>
          fxOf(replay)
            .statusIconsAt(asTick(tick))
            .map(({ lapsedInFlight }) => lapsedInFlight);
        expect(lapsed(withLapse(false), 17)).toEqual([true]);
        expect(lapsed(withLapse(false), 20)).toEqual([true]);
        expect(lapsed(withLapse(true), 17)).toEqual([false]);
        expect(lapsed(withLapse(true), 20)).toEqual([false]);
      });
      const sourceAt17 = (replay: BattleReplay) =>
        fxOf(replay).statusIconsAt(asTick(17))[0]?.source;
      it('resolves the side of the source item from the BattleStarted grids, whichever Hero gained', () => {
        expect(sourceAt17(rewritten((blind) => ({ ...blind, sourceItemId: 'techitem3' })))).toEqual(
          { kind: 'ITEM', side: 'LEFT', itemInstanceId: 'techitem3' },
        );
      });
      it('flies a gain without sourceItemId from no item', () => {
        const unsourced = rewritten((blind) => ({ ...blind, sourceItemId: undefined }));
        expect(sourceAt17(unsourced)).toEqual({ kind: 'NONE' });
      });
      it('throws for a source outside the BattleStarted grids', () => {
        expect(() => fxOf(rewritten((blind) => ({ ...blind, sourceItemId: 'stranger0' })))).toThrow(
          'StatusChanged at tick 17: source stranger0 is not in the BattleStarted grids',
        );
      });
      it('throws for an instance fielded on both sides', () => {
        const { leftGrid, rightGrid } = goldenReplay('tech-vs-chaos').started;
        const twice = {
          ...golden[0],
          rightGrid: { ...rightGrid, items: [...rightGrid.items, leftGrid.items[0]] },
        };
        expect(() => fxOf(parseBattleReplay(replayDocument([twice, ...golden.slice(1)])))).toThrow(
          /^instance \w+ is fielded twice in the BattleStarted grids$/,
        );
      });
    });
    it('flashes the panel of a Hero that gained a Debuff for 2 ticks in the first Debuff of the tick', () => {
      const flash = (side: 'LEFT' | 'RIGHT', tick: number) =>
        fx.statusAt(side, asTick(tick)).debuffFlash;
      expect([16, 17, 18, 19].map((tick) => flash('LEFT', tick))).toEqual([
        undefined,
        'BLIND',
        'BLIND',
        undefined,
      ]);
      expect([36, 37, 38].map((tick) => flash('RIGHT', tick))).toEqual([
        'BLIND',
        'BLIND',
        undefined,
      ]);
      expect(flash('LEFT', 36)).toBeUndefined();
    });

    it('shrinks out a status that lost its last stack for 2 ticks', () => {
      const haste = (tick: number) => fx.statusAt('RIGHT', asTick(tick)).expireAge.get('HASTE');
      expect([35, 36, 37, 38].map(haste)).toEqual([undefined, 0, 1, undefined]);
    });
  });

  describe('zero-day StatusTicked numbers', () => {
    const fx = fxOf(goldenReplay('zero-day-vs-supreme-gigachad'));

    it('shows hpLost + blockAbsorbed, or hpHealed for REGEN, by the status icon for 4 ticks', () => {
      expect(fx.statusAt('LEFT', asTick(40)).numbers).toEqual([
        { key: expect.any(Number), status: 'REGEN', amount: 1, age: 0 },
      ]);
      expect(fx.statusAt('LEFT', asTick(30)).numbers).toEqual([
        { key: expect.any(Number), status: 'BURN', amount: 6, age: 0 },
      ]);
      expect(fx.statusAt('RIGHT', asTick(33)).numbers).toEqual([
        { key: expect.any(Number), status: 'BURN', amount: 2, age: 3 },
      ]);
      expect(fx.statusAt('RIGHT', asTick(34)).numbers).toEqual([]);
    });

    it('keeps at most 6 status icons in flight, the lowest event indexes first', () => {
      const lastTick = goldenReplay('zero-day-vs-supreme-gigachad').ended.tick;
      for (let tick = 0; tick <= lastTick; tick++) {
        const keys = fx.statusIconsAt(asTick(tick)).map(({ key }) => key);
        expect(keys.length).toBeLessThanOrEqual(6);
        expect(keys).toEqual([...keys].sort((a, b) => a - b));
      }
    });
  });

  describe('rarity tiers on zero-day-vs-supreme-gigachad (W2)', () => {
    const fx = fxOf(goldenReplay('zero-day-vs-supreme-gigachad'));
    const unique = {
      tick: 44,
      side: 'RIGHT',
      color: realCatalog.items.get(itemCode('SUPREME_GIGACHAD_CAT'))?.fx?.color,
    };

    it('outlines the Class character that owns a UNIQUE item for 4 ticks from its trigger', () => {
      const outline = (tick: number) => fx.tierAt(asTick(tick)).heroOutline.RIGHT;
      expect(unique.color).toBeDefined();
      expect([44, 45, 46, 47].map(outline)).toEqual(Array(4).fill(unique.color));
      expect(outline(48)).not.toBe(unique.color);
    });

    it('rims the enemy Hero panel on the trigger tick of a LEGENDARY or higher item only', () => {
      expect(fx.tierAt(asTick(44)).panelRim.LEFT).toBe(unique.color);
      expect(fx.tierAt(asTick(13)).panelRim).toEqual({});
    });

    it('dims the arena from 1 tick before to 1 tick after every GODLY or UNIQUE trigger, and at no other tick', () => {
      const replay = goldenReplay('zero-day-vs-supreme-gigachad');
      const streaking = replay.events.flatMap((event) => {
        if (event.type !== 'ItemTriggered') return [];
        const rarity = realCatalog.items.get(event.itemCode)?.rarity;
        return rarity === 'GODLY' || rarity === 'UNIQUE' ? [event.tick] : [];
      });
      expect(streaking).toContain(44);
      const dimmed: boolean[] = [];
      for (let tick = 0; tick <= replay.ended.tick; tick++) {
        dimmed.push(fx.tierAt(asTick(tick)).dim);
        expect(dimmed[tick], `tick ${tick}`).toBe(streaking.some((at) => Math.abs(at - tick) <= 1));
      }
      expect(dimmed).toContain(false);
    });

    it('adds nothing for COMMON items', () => {
      const plain = fxOf(goldenReplay('chaos-vs-rich'));
      for (const tick of [0, 17, 18, 35, 70]) {
        expect(plain.tierAt(asTick(tick))).toEqual({ panelRim: {}, heroOutline: {}, dim: false });
      }
    });
  });
});
