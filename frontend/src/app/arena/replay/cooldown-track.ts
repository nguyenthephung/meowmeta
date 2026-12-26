import type { BattleReplay } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side, Tick } from '../../api/contract';
import { PERMILLE } from '../../api/contract-limits';

export const FULL_RING = PERMILLE;

export interface CooldownTracks {
  /** Ring fill of the item on `side` at `tick`, `0..FULL_RING` permille, or `undefined` when the item has no ring. */
  ringAt(side: Side, itemInstanceId: InstanceId, tick: Tick): number | undefined;
}

interface ItemEvents {
  readonly milestones: Set<number>;
  readonly frozen: Set<number>;
}

type ItemKey = `${Side}:${InstanceId}`;

function key(side: Side, itemInstanceId: InstanceId): ItemKey {
  return `${side}:${itemInstanceId}`;
}

function itemsWithCooldown(
  replay: BattleReplay,
  hasCooldown: (code: ItemCode) => boolean,
): Map<ItemKey, ItemEvents> {
  const { leftGrid, rightGrid } = replay.started;
  const placed = [
    ...leftGrid.items.map((item) => ({ side: 'LEFT' as const, item })),
    ...rightGrid.items.map((item) => ({ side: 'RIGHT' as const, item })),
  ];
  return new Map(
    placed
      .filter(({ item }) => hasCooldown(item.itemCode))
      .map(({ side, item }) => [
        key(side, item.itemInstanceId),
        { milestones: new Set<number>(), frozen: new Set<number>() },
      ]),
  );
}

function collectEvents(replay: BattleReplay, items: Map<ItemKey, ItemEvents>): void {
  const lastTick = replay.ended.tick;
  for (const event of replay.events) {
    switch (event.type) {
      case 'ItemTriggered':
      case 'OutOfStamina':
        items.get(key(event.side, event.itemInstanceId))?.milestones.add(event.tick);
        break;
      case 'ItemFrozen': {
        const frozen = items.get(key(event.side, event.itemInstanceId))?.frozen;
        for (let tick = event.tick + 1; tick < event.untilTick && tick <= lastTick; tick++) {
          frozen?.add(tick);
        }
        break;
      }
      default:
        break;
    }
  }
}

function ratio(elapsed: number, interval: number): number {
  return elapsed >= interval ? FULL_RING : Math.floor((elapsed * FULL_RING) / interval);
}

function ring(events: ItemEvents, lastTick: number): readonly number[] | undefined {
  if (events.milestones.size === 0) return undefined;
  const counted = [0];
  for (let tick = 1; tick <= lastTick; tick++) {
    counted.push(counted[tick - 1] + (events.frozen.has(tick) ? 0 : 1));
  }
  const between = (from: number, to: number) => counted[to] - counted[from];
  const milestones = [...events.milestones].sort((a, b) => a - b);
  const rings: number[] = [];
  let previous = 0;
  let next = 0;
  let lastInterval = 0;
  for (let tick = 0; tick <= lastTick; tick++) {
    if (tick === milestones[next]) {
      lastInterval = between(previous, tick);
      previous = tick;
      next++;
      rings.push(0);
      continue;
    }
    const elapsed = between(previous, tick);
    const upcoming = milestones[next];
    if (upcoming === undefined) {
      rings.push(ratio(elapsed, lastInterval));
    } else {
      const interval = between(previous, upcoming);
      rings.push(interval === 0 ? 0 : ratio(elapsed, interval));
    }
  }
  return rings;
}

/**
 * Cooldown rings of every placed item with `cooldownMs`, built once per replay (GDD 7.1 "Vòng Cooldown"). An item's
 * milestones are the ticks of its `ItemTriggered` and `OutOfStamina`; the ring is `0` on a milestone and fills by the
 * counted ticks of the interval up to the next one, the first interval starting at Tick `0`. After the last milestone
 * it reuses the previous interval length and stays full once reached. Ticks inside an `ItemFrozen` window
 * (`tick < t < untilTick`) are not counted. An item with no milestone has no ring.
 */
export function cooldownTracks(
  replay: BattleReplay,
  hasCooldown: (code: ItemCode) => boolean,
): CooldownTracks {
  const lastTick = replay.ended.tick;
  const items = itemsWithCooldown(replay, hasCooldown);
  collectEvents(replay, items);
  const rings = new Map<ItemKey, readonly number[]>();
  for (const [itemKey, events] of items) {
    const itemRing = ring(events, lastTick);
    if (itemRing !== undefined) rings.set(itemKey, itemRing);
  }
  return {
    ringAt(side, itemInstanceId, tick) {
      const itemRing = rings.get(key(side, itemInstanceId));
      if (itemRing === undefined) return undefined;
      const fill = itemRing[tick];
      if (fill === undefined) {
        throw new RangeError(`tick ${tick} is past the last tick ${lastTick} of this replay`);
      }
      return fill;
    },
  };
}
