import type { BattleReplay, EventOf } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side, Tick } from '../../api/contract';
import { cooldownTracks } from '../replay/cooldown-track';

export const DAMAGE_NUMBER_TICKS = 8;
export const BOUNCE_TICKS = 2;
export const OUT_OF_STAMINA_TICKS = 6;
export const CRIT_FLASH_TICKS = 2;

const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };

/** A damage number or a miss marker over the hit hero, `age` ticks after its `AttackResolved`. */
export type HitPop =
  | {
      readonly kind: 'HIT';
      readonly key: number;
      readonly target: Side;
      readonly age: number;
      readonly amount: number;
      readonly isCrit: boolean;
    }
  | { readonly kind: 'MISS'; readonly key: number; readonly target: Side; readonly age: number };

/** Effects on one placed item at a tick; `ring` is the cooldown ring in permille, absent for items without one. */
export interface ItemFx {
  readonly ring?: number;
  readonly bounceAge?: number;
  readonly outOfStamina: boolean;
}

export interface CritHit {
  readonly target: Side;
  readonly age: number;
}

export interface BattleFx {
  hitsAt(tick: Tick): readonly HitPop[];
  itemsAt(side: Side, tick: Tick): ReadonlyMap<InstanceId, ItemFx>;
  critAt(tick: Tick): CritHit | undefined;
}

interface Indexed<T> {
  readonly key: number;
  readonly event: T;
}

type ByTick<T> = Indexed<T>[][];

function byTick<T>(lastTick: number): ByTick<T> {
  return Array.from({ length: lastTick + 1 }, () => []);
}

function recent<T>(index: ByTick<T>, tick: Tick, window: number): (Indexed<T> & { age: number })[] {
  const shown: (Indexed<T> & { age: number })[] = [];
  for (let age = 0; age < window && age <= tick; age++) {
    for (const entry of index[tick - age] ?? []) shown.push({ ...entry, age });
  }
  return shown;
}

function hitPop({ key, event, age }: Indexed<EventOf<'AttackResolved'>> & { age: number }): HitPop {
  const target = OTHER[event.side];
  return event.isMissed
    ? { kind: 'MISS', key, target, age }
    : {
        kind: 'HIT',
        key,
        target,
        age,
        amount: event.blockAbsorbed + event.hpLost,
        isCrit: event.isCrit,
      };
}

/**
 * Battle-screen effects of a replay, indexed once per replay (GDD 7.1 "Số damage và dấu hiệu"): damage numbers and
 * miss markers for `DAMAGE_NUMBER_TICKS` ticks after each `AttackResolved`, an item bounce for `BOUNCE_TICKS` after
 * each `ItemTriggered`, an out-of-stamina marker for `OUT_OF_STAMINA_TICKS` after each `OutOfStamina`, a crit flash
 * for `CRIT_FLASH_TICKS` after the last crit, and the cooldown ring of every item with `cooldownMs`.
 */
export function battleFx(replay: BattleReplay, hasCooldown: (code: ItemCode) => boolean): BattleFx {
  const lastTick = replay.ended.tick;
  const rings = cooldownTracks(replay, hasCooldown);
  const hits = byTick<EventOf<'AttackResolved'>>(lastTick);
  const fires = byTick<EventOf<'ItemTriggered'>>(lastTick);
  const outOfStamina = byTick<EventOf<'OutOfStamina'>>(lastTick);
  replay.events.forEach((event, key) => {
    if (event.type === 'AttackResolved') hits[event.tick].push({ key, event });
    if (event.type === 'ItemTriggered') fires[event.tick].push({ key, event });
    if (event.type === 'OutOfStamina') outOfStamina[event.tick].push({ key, event });
  });
  const grids = { LEFT: replay.started.leftGrid, RIGHT: replay.started.rightGrid };
  return {
    hitsAt: (tick) => recent(hits, tick, DAMAGE_NUMBER_TICKS).map(hitPop),
    itemsAt(side, tick) {
      const bounceAge = new Map<InstanceId, number>();
      for (const { event, age } of recent(fires, tick, BOUNCE_TICKS).reverse()) {
        if (event.side === side) bounceAge.set(event.itemInstanceId, age);
      }
      const tired = new Set(
        recent(outOfStamina, tick, OUT_OF_STAMINA_TICKS)
          .filter(({ event }) => event.side === side)
          .map(({ event }) => event.itemInstanceId),
      );
      return new Map(
        grids[side].items.map(({ itemInstanceId: id }) => {
          const ring = rings.ringAt(side, id, tick);
          const age = bounceAge.get(id);
          const fx: ItemFx = {
            ...(ring === undefined ? {} : { ring }),
            ...(age === undefined ? {} : { bounceAge: age }),
            outOfStamina: tired.has(id),
          };
          return [id, fx];
        }),
      );
    },
    critAt(tick) {
      const crit = recent(hits, tick, CRIT_FLASH_TICKS).find(({ event }) => event.isCrit);
      return crit === undefined ? undefined : { target: OTHER[crit.event.side], age: crit.age };
    },
  };
}
