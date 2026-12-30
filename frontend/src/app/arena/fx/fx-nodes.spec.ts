import { instanceId, realCatalog } from '../../../testing/catalog-fixture';
import {
  GOLDEN_EVENTS,
  goldenReplay,
  replayDocument,
  type GoldenName,
} from '../../../testing/replay-fixture';
import { parseBattleReplay, type BattleReplay } from '../../api/battle-replay';
import { asTick, type ItemCode } from '../../api/contract';
import { damageDelivery } from '../../catalog/catalog-parser';
import { FX_NODE_LIMIT } from '../../shop/fx/shop-fx';
import {
  arenaBackpackView,
  battleCellPx,
  openCellBox,
} from '../arena-backpack/arena-backpack-view';
import { BACKPACK_ZONE, battleLayout, healthCutEdge } from '../battle-layout';
import {
  NUMBER_BASE_SCALE,
  STATUS_EXPIRE_PX,
  STATUS_ICON_PX,
  numberPopScale,
} from '../replay/fx-curves';
import { replayFrames } from '../replay/replay-frames';
import { RARITY_TIER } from '../vfx/signature';
import { pixelCentre, vfxStage } from '../vfx/vfx-events';
import { NO_TIER_FX, battleFx, type BattleFx, type HitPop } from './battle-fx';
import {
  STATUS_ICON_OPAQUE_PX,
  damageNumberViews,
  fxNodePlan,
  keptFxNodes,
  numberOpaquePx,
  reservedFxNodes,
  type FxMoment,
  type FxScene,
} from './fx-nodes';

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
function sceneOf(name: GoldenName): FxScene {
  return sceneOfReplay(goldenReplay(name));
}
function sceneOfReplay(replay: BattleReplay): FxScene {
  const { leftGrid, rightGrid } = replay.started;
  const LEFT = openCellBox(leftGrid, realCatalog);
  const RIGHT = openCellBox(rightGrid, realCatalog);
  const cellPx = battleCellPx(LEFT, RIGHT, BACKPACK_ZONE);
  const layout = battleLayout(cellPx, LEFT, RIGHT);
  const views = {
    LEFT: arenaBackpackView(leftGrid, realCatalog, cellPx),
    RIGHT: arenaBackpackView(rightGrid, realCatalog, cellPx),
  };
  return {
    fx: battleFx(replay, { hasCooldown, deliveryOf, tierOf }),
    frames: replayFrames(replay),
    layout,
    stage: vfxStage(layout, views, cellPx),
    views,
    cellPx,
  };
}
const at = (tick: number, over: Partial<FxMoment> = {}): FxMoment => ({
  tick: asTick(tick),
  tickProgress: 0,
  still: false,
  reservedNodes: 0,
  ...over,
});
const BLIND_TICK = 17;
const BAG_GAIN_TICK = 3;
const HALF_ICON_PX = STATUS_ICON_PX / 2;

describe('numberOpaquePx', () => {
  it('is the box of 10px glyphs with a 2px outline and a 4px undershadow, each side rounded up after scaling', () => {
    expect(numberOpaquePx('25', 1)).toBe(24 * 28);
    expect(numberOpaquePx('25', 1.8)).toBe(44 * 51);
    expect(numberOpaquePx('143!', 2.34)).toBe(103 * 66);
  });
});

describe('damageNumberViews', () => {
  const bar = { x: 100, y: 40, width: 204, height: 20 };
  const hit: HitPop = {
    kind: 'HIT',
    key: 8,
    index: 4,
    target: 'LEFT',
    ticksSinceAttack: 0,
    hpAfter: 45,
    order: 1,
    amount: 12,
    hpLost: 12,
    isCrit: false,
    grade: 'MEDIUM',
  };
  it('is born at the cut edge of the Máu bar, one stack step up per earlier number, at its grade scale times the pop', () => {
    const [view] = damageNumberViews([hit], bar, 90, 0, false);
    const edge = healthCutEdge(bar, 45, 90);
    const scale = NUMBER_BASE_SCALE.MEDIUM * numberPopScale(0);
    expect(view).toMatchObject({
      key: 'number:8',
      index: 4,
      text: '12',
      testId: 'damage-number',
      left: edge.x,
      top: edge.y - 16,
      scale,
      opacity: 1,
      maxOpaquePx: numberOpaquePx('12', scale),
    });
  });
  it('neither pops nor rises when still', () => {
    const [view] = damageNumberViews([{ ...hit, ticksSinceAttack: 3 }], bar, 90, 0.5, true);
    expect(view?.scale).toBe(NUMBER_BASE_SCALE.MEDIUM);
    expect(view?.top).toBe(healthCutEdge(bar, 45, 90).y - 16);
  });
});

describe('fxNodePlan', () => {
  const scene = sceneOf('tech-vs-chaos');
  it('starts the icon of a status an item gave on the anchor cell of that item, on the side that fielded it', () => {
    const [icon] = fxNodePlan(scene, at(BLIND_TICK)).statusIcons;
    const source = scene.stage.items.RIGHT.get(instanceId('chaositem2'));
    expect(icon).toMatchObject({
      side: 'LEFT',
      status: 'BLIND',
      maxOpaquePx: STATUS_ICON_OPAQUE_PX,
      left: (source?.anchor.x ?? NaN) - HALF_ICON_PX,
      top: (source?.anchor.y ?? NaN) - HALF_ICON_PX,
    });
  });
  it('starts the icon of a status a Bag gave on the centre of the Hero panel that gained it', () => {
    const icons = fxNodePlan(scene, at(BAG_GAIN_TICK)).statusIcons;
    expect(icons.map(({ side, status }) => [side, status])).toEqual([
      ['LEFT', 'EMPOWER'],
      ['RIGHT', 'HASTE'],
    ]);
    for (const icon of icons) {
      const centre = pixelCentre(scene.layout.heroPanel[icon.side]);
      expect([icon.left, icon.top]).toEqual([centre.x - HALF_ICON_PX, centre.y - HALF_ICON_PX]);
    }
  });
  it('throws for a striking item or a status source item the stage does not hold', () => {
    const emptied: FxScene = {
      ...scene,
      stage: { ...scene.stage, items: { LEFT: new Map(), RIGHT: new Map() } },
    };
    expect(() => fxNodePlan(emptied, at(BLIND_TICK))).toThrow(
      'no RIGHT item chaositem2 to cast a strike ghost from',
    );
    const flightOnlyTick = BLIND_TICK + 2;
    expect(scene.fx.ghostsAt(asTick(flightOnlyTick))).toEqual([]);
    expect(() => fxNodePlan(emptied, at(flightOnlyTick))).toThrow(
      'replay names RIGHT item chaositem2 missing from its grid',
    );
  });
  it('flies no icon to a row that lost the status again after the gain', () => {
    const golden = GOLDEN_EVENTS['tech-vs-chaos'];
    const gainIndex = golden.findIndex(
      (event) => event.type === 'StatusChanged' && event.statusType === 'BLIND',
    );
    const lapse = { ...golden[gainIndex], delta: -1, newTotal: 0 };
    const lapsed = sceneOfReplay(
      parseBattleReplay(
        replayDocument([...golden.slice(0, gainIndex + 1), lapse, ...golden.slice(gainIndex + 1)]),
      ),
    );
    const expired = BLIND_TICK + STATUS_EXPIRE_PX.length;
    expect(lapsed.fx.statusIconsAt(asTick(expired))).toHaveLength(1);
    expect(lapsed.frames.frame(asTick(expired)).LEFT.statuses.BLIND).toBe(0);
    expect(fxNodePlan(lapsed, at(expired)).statusIcons).toEqual([]);
  });
  it('throws when the row does not show a flying status that never lapsed', () => {
    const lostAgain: FxScene = {
      ...scene,
      frames: {
        ...scene.frames,
        frame(tick) {
          const frame = scene.frames.frame(tick);
          return {
            ...frame,
            LEFT: { ...frame.LEFT, statuses: { ...frame.LEFT.statuses, BLIND: 0 } },
          };
        },
      },
    };
    expect(scene.fx.statusIconsAt(asTick(BLIND_TICK))).toHaveLength(1);
    expect(() => fxNodePlan(lostAgain, at(BLIND_TICK))).toThrow(
      'its row does not show it and no lapse followed the gain',
    );
  });
  it('shows no ghost, flying icon or status pop when still, and keeps the numbers', () => {
    const moving = fxNodePlan(scene, at(BLIND_TICK));
    const still = fxNodePlan(scene, at(BLIND_TICK, { still: true }));
    expect(moving.statusIcons.length + moving.ghosts.length).toBeGreaterThan(0);
    expect(still.ghosts).toEqual([]);
    expect(still.statusIcons).toEqual([]);
    expect(still.status.LEFT.popAge.size).toBe(0);
    expect(still.numbers.LEFT.map(({ key }) => key)).toEqual(
      moving.numbers.LEFT.map(({ key }) => key),
    );
  });

  describe('with more nodes than the 24 node budget', () => {
    const crowd: HitPop[] = Array.from({ length: 30 }, (_, k) => ({
      kind: 'FATIGUE',
      key: 2 * (100 - k),
      index: 100 - k,
      target: k % 2 === 0 ? 'LEFT' : 'RIGHT',
      ticksSinceAttack: 0,
      hpAfter: 40,
      order: Math.floor(k / 2),
      amount: 1,
    }));
    const crowded = (fx: Partial<BattleFx>): FxScene => ({
      ...scene,
      fx: { ...scene.fx, hitsAt: () => crowd, ...fx },
    });
    it('keeps 24 candidates, the numbers with the lowest event index first', () => {
      const { candidates } = fxNodePlan(crowded({}), at(BLIND_TICK));
      expect(candidates).toHaveLength(FX_NODE_LIMIT);
      expect(candidates.map(({ index }) => index)).toEqual(
        Array.from({ length: FX_NODE_LIMIT }, (_, k) => 71 + k),
      );
    });
    it('leaves room for the Crit flash and for the rarity-dim layer of a GODLY or UNIQUE trigger', () => {
      const crit = { target: 'LEFT', ticksSinceAttack: 0 } as const;
      const dim = { ...NO_TIER_FX, dim: true };
      expect(reservedFxNodes(undefined, NO_TIER_FX)).toBe(0);
      expect(reservedFxNodes(crit, NO_TIER_FX)).toBe(1);
      expect(reservedFxNodes(undefined, dim)).toBe(1);
      expect(reservedFxNodes(crit, dim)).toBe(2);
      for (const reservedNodes of [1, 2]) {
        const { candidates } = fxNodePlan(crowded({}), at(BLIND_TICK, { reservedNodes }));
        expect(candidates).toHaveLength(FX_NODE_LIMIT - reservedNodes);
      }
    });
    it('drops ghosts and flying icons before any number', () => {
      const plan = fxNodePlan(crowded({}), at(BLIND_TICK));
      expect(plan.statusIcons.length + plan.ghosts.length).toBeGreaterThan(0);
      expect(plan.candidates.every(({ key }) => key.startsWith('number:'))).toBe(true);
    });
  });
});

describe('fxNodePlan on zero-day-vs-supreme-gigachad (GODLY and UNIQUE triggers)', () => {
  const scene = sceneOf('zero-day-vs-supreme-gigachad');
  const lastTick = scene.frames.lastTick;
  it('never plans more than 24 nodes with the Crit flash and the rarity-dim layer counted', () => {
    let dimTicks = 0;
    let dimAndCritTicks = 0;
    let peak = 0;
    for (let tick = 0; tick <= lastTick; tick++) {
      const crit = scene.fx.critAt(asTick(tick));
      const tier = scene.fx.tierAt(asTick(tick));
      const reservedNodes = reservedFxNodes(crit, tier);
      if (tier.dim) dimTicks += 1;
      if (tier.dim && crit !== undefined) dimAndCritTicks += 1;
      for (const tickProgress of [0, 0.5]) {
        const plan = fxNodePlan(scene, at(tick, { tickProgress, reservedNodes }));
        const live = plan.candidates.length + reservedNodes;
        expect(live, `tick ${tick}`).toBeLessThanOrEqual(FX_NODE_LIMIT);
        peak = Math.max(peak, live);
      }
    }
    expect(dimTicks).toBeGreaterThan(0);
    expect(dimAndCritTicks).toBeGreaterThan(0);
    expect(peak).toBe(18);
  });
});

describe('keptFxNodes', () => {
  const scene = sceneOf('zero-day-vs-supreme-gigachad');
  it('keeps the numbers, ghosts, icons and status numbers whose key survived', () => {
    const tick = 30;
    const plan = fxNodePlan(scene, at(tick));
    expect(plan.status.LEFT.numbers.length).toBeGreaterThan(0);
    const [number] = [...plan.numbers.LEFT, ...plan.numbers.RIGHT];
    const [statusNumber] = plan.status.LEFT.numbers;
    const kept = keptFxNodes(plan, new Set([number?.key ?? '', `status:${statusNumber?.key}`]));
    expect([...kept.numbers.LEFT, ...kept.numbers.RIGHT].map(({ key }) => key)).toEqual([
      number?.key,
    ]);
    expect(kept.status.LEFT.numbers).toEqual([statusNumber]);
    expect(kept.status.RIGHT.numbers).toEqual([]);
    expect(kept.ghosts).toEqual([]);
    expect(kept.statusIcons).toEqual([]);
    expect(keptFxNodes(plan, new Set()).status.LEFT.popAge).toBe(plan.status.LEFT.popAge);
  });
});
