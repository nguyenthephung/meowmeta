import type { PublicReplay } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side, Tick } from '../../api/contract';
import { PERMILLE } from '../../api/contract-limits';

export const FULL_RING = PERMILLE;

export interface CooldownTracks {
  ringPermilleAt(side: Side, itemInstanceId: InstanceId, tick: Tick): number | undefined;
  frozenAt(side: Side, itemInstanceId: InstanceId, tick: Tick): boolean;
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
  replay: PublicReplay,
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

function collectEvents(replay: PublicReplay, items: Map<ItemKey, ItemEvents>): void {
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

type CountedTicksBetween = (from: number, to: number) => number;

function countedTicks(frozen: ReadonlySet<number>, lastTick: number): CountedTicksBetween {
  const countedUpTo = [0];
  for (let tick = 1; tick <= lastTick; tick++) {
    countedUpTo.push(countedUpTo[tick - 1] + (frozen.has(tick) ? 0 : 1));
  }
  return (from, to) => countedUpTo[to] - countedUpTo[from];
}

function ringFill(elapsed: number, interval: number): number {
  return elapsed >= interval ? FULL_RING : Math.floor((elapsed * FULL_RING) / interval);
}

function ringBetween(previous: number, next: number, counted: CountedTicksBetween): number[] {
  const interval = counted(previous, next);
  const rings: number[] = [];
  for (let tick = previous + 1; tick < next; tick++) {
    rings.push(interval === 0 ? 0 : ringFill(counted(previous, tick), interval));
  }
  return [...rings, 0];
}

function ringAfterLastMilestone(
  last: number,
  previousInterval: number,
  lastTick: number,
  counted: CountedTicksBetween,
): number[] {
  const rings: number[] = [];
  for (let tick = last + 1; tick <= lastTick; tick++) {
    rings.push(ringFill(counted(last, tick), previousInterval));
  }
  return rings;
}

function ringTrack(events: ItemEvents, lastTick: number): readonly number[] | undefined {
  if (events.milestones.size === 0) return undefined;
  const counted = countedTicks(events.frozen, lastTick);
  const milestonesAfterStart = [...events.milestones]
    .filter((tick) => tick > 0)
    .sort((a, b) => a - b);
  const rings = [0];
  let previous = 0;
  let previousInterval = 0;
  for (const next of milestonesAfterStart) {
    rings.push(...ringBetween(previous, next, counted));
    previousInterval = counted(previous, next);
    previous = next;
  }
  rings.push(...ringAfterLastMilestone(previous, previousInterval, lastTick, counted));
  return rings;
}

export function cooldownTracks(
  replay: PublicReplay,
  hasCooldown: (code: ItemCode) => boolean,
): CooldownTracks {
  const lastTick = replay.ended.tick;
  const items = itemsWithCooldown(replay, hasCooldown);
  collectEvents(replay, items);
  const rings = new Map<ItemKey, readonly number[]>();
  for (const [itemKey, events] of items) {
    const itemRing = ringTrack(events, lastTick);
    if (itemRing !== undefined) rings.set(itemKey, itemRing);
  }
  return {
    ringPermilleAt(side, itemInstanceId, tick) {
      const itemRing = rings.get(key(side, itemInstanceId));
      if (itemRing === undefined) return undefined;
      const fill = itemRing[tick];
      if (fill === undefined) {
        throw new RangeError(`tick ${tick} is past the last tick ${lastTick} of this replay`);
      }
      return fill;
    },
    frozenAt: (side, itemInstanceId, tick) =>
      items.get(key(side, itemInstanceId))?.frozen.has(tick) ?? false,
  };
}
