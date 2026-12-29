import type { BattleEvent, PublicReplay, EventOf } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side, Tick } from '../../api/contract';
import { isBuff, type BuffStatus } from '../status-row/status-row';
import type { Delivery } from '../../catalog/catalog-parser';
import { cooldownTracks } from '../replay/cooldown-track';
import {
  DAMAGE_NUMBER_TICKS,
  HIT_FLASH_TICKS,
  IMPACT_TICKS,
  KNOCKBACK_TICKS,
  LUNGE_TICKS,
  PROJECTILE_FLIGHT_TICKS,
  SHAKE_TICKS,
  trauma,
} from '../replay/fx-curves';
export const BOUNCE_TICKS = 2;
export const ITEM_FLASH_TICKS = 2;
export const OUT_OF_STAMINA_TICKS = 6;
export const CRIT_FLASH_TICKS = 2;
export const GHOST_TICKS = 2;
export const BUFF_ICON_TICKS = 3;
const STRIKE_TICKS = Math.max(LUNGE_TICKS, PROJECTILE_FLIGHT_TICKS + 1);
const HERO_HIT_TICKS = Math.max(HIT_FLASH_TICKS, KNOCKBACK_TICKS, IMPACT_TICKS);
const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };
export type HitPop =
  | {
      readonly kind: 'HIT';
      readonly key: number;
      readonly target: Side;
      readonly ticksSinceAttack: number;
      readonly amount: number;
      readonly hpLost: number;
      readonly isCrit: boolean;
    }
  | {
      readonly kind: 'MISS';
      readonly key: number;
      readonly target: Side;
      readonly ticksSinceAttack: number;
    }
  | {
      readonly kind: 'HEAL';
      readonly key: number;
      readonly target: Side;
      readonly ticksSinceAttack: number;
      readonly amount: number;
    };
type WithoutAge<Pop> = Pop extends HitPop ? Omit<Pop, 'ticksSinceAttack'> : never;
type PopAtTick = WithoutAge<HitPop>;
export interface Strike {
  readonly delivery: Delivery;
  readonly age: number;
}
export interface ItemFx {
  readonly ringPermille?: number;
  readonly bounceAge?: number;
  readonly flashAge?: number;
  readonly strike?: Strike;
  readonly outOfStamina: boolean;
}
export interface CritHit {
  readonly target: Side;
  readonly ticksSinceAttack: number;
}
export interface Projectile {
  readonly key: number;
  readonly side: Side;
  readonly itemInstanceId: InstanceId;
  readonly age: number;
}
export interface StrikeGhost {
  readonly key: number;
  readonly side: Side;
  readonly target: Side;
  readonly itemInstanceId: InstanceId;
  readonly age: number;
}
export interface BuffIcon {
  readonly key: number;
  readonly side: Side;
  readonly status: BuffStatus;
  readonly slot: number;
  readonly age: number;
}
export interface HeroHit {
  readonly key: number;
  readonly target: Side;
  readonly attacker: Side;
  readonly age: number;
}
export interface Shake {
  readonly trauma: number;
  readonly age: number;
}
export interface BattleFx {
  hitsAt(tick: Tick): readonly HitPop[];
  itemsAt(side: Side, tick: Tick): ReadonlyMap<InstanceId, ItemFx>;
  critAt(tick: Tick): CritHit | undefined;
  projectilesAt(tick: Tick): readonly Projectile[];
  ghostsAt(tick: Tick): readonly StrikeGhost[];
  buffIconsAt(tick: Tick): readonly BuffIcon[];
  heroHitsAt(tick: Tick): readonly HeroHit[];
  shakeAt(tick: Tick): Shake | undefined;
}
export interface FxCatalog {
  hasCooldown(code: ItemCode): boolean;
  deliveryOf(code: ItemCode): Delivery | undefined;
  hasBeam(code: ItemCode): boolean;
}
interface Activation {
  readonly side: Side;
  readonly itemInstanceId: InstanceId;
  readonly itemCode: ItemCode;
  readonly targetSide: Side;
  delivery?: Delivery;
  flashes: boolean;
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
function popsOf(event: BattleEvent, key: number): PopAtTick[] {
  switch (event.type) {
    case 'AttackResolved': {
      const target = OTHER[event.side];
      if (event.isMissed) return [{ kind: 'MISS', key: 2 * key, target }];
      const hit: PopAtTick = {
        kind: 'HIT',
        key: 2 * key,
        target,
        amount: event.blockAbsorbed + event.hpLost,
        hpLost: event.hpLost,
        isCrit: event.isCrit,
      };
      return event.vampirismHealed === 0
        ? [hit]
        : [
            hit,
            { kind: 'HEAL', key: 2 * key + 1, target: event.side, amount: event.vampirismHealed },
          ];
    }
    case 'HeroHealed':
    case 'StatusTicked':
      return event.hpHealed === 0
        ? []
        : [{ kind: 'HEAL', key: 2 * key, target: event.side, amount: event.hpHealed }];
    default:
      return [];
  }
}
function activations(
  replay: PublicReplay,
  deliveryOf: FxCatalog['deliveryOf'],
): ByTick<Activation> {
  const index = byTick<Activation>(replay.ended.tick);
  let current: Activation | undefined;
  const owns = (id: string | undefined) => current !== undefined && current.itemInstanceId === id;
  replay.events.forEach((event, key) => {
    switch (event.type) {
      case 'ItemTriggered':
        current = {
          side: event.side,
          itemInstanceId: event.itemInstanceId,
          itemCode: event.itemCode,
          targetSide: event.targetSide,
          flashes: false,
        };
        index[event.tick].push({ key, event: current });
        return;
      case 'AttackResolved':
        if (current === undefined || !owns(event.itemInstanceId) || current.side !== event.side) {
          return;
        }
        current.delivery = deliveryOf(current.itemCode);
        if (current.delivery === undefined) {
          throw new Error(`${current.itemCode} attacked but has no DAMAGE delivery in the catalog`);
        }
        return;
      case 'StatusChanged':
      case 'HeroHealed':
        if (current !== undefined && owns(event.sourceItemId)) current.flashes = true;
        return;
      default:
        return;
    }
  });
  return index;
}
export function battleFx(replay: PublicReplay, catalog: FxCatalog): BattleFx {
  const lastTick = replay.ended.tick;
  const rings = cooldownTracks(replay, (code) => catalog.hasCooldown(code));
  const hits = byTick<EventOf<'AttackResolved'>>(lastTick);
  const pops = byTick<PopAtTick>(lastTick);
  const outOfStamina = byTick<EventOf<'OutOfStamina'>>(lastTick);
  const fires = activations(replay, (code) => catalog.deliveryOf(code));
  const buffs = byTick<Omit<BuffIcon, 'age'>>(lastTick);
  replay.events.forEach((event, key) => {
    if (event.type === 'AttackResolved') hits[event.tick].push({ key, event });
    if (event.type === 'StatusChanged' && event.delta > 0 && isBuff(event.statusType)) {
      const { side, statusType: status } = event;
      const slot = buffs[event.tick].filter(({ event: icon }) => icon.side === side).length;
      buffs[event.tick].push({ key, event: { key, side, status, slot } });
    }
    if (event.type === 'OutOfStamina') outOfStamina[event.tick].push({ key, event });
    for (const pop of popsOf(event, key)) pops[event.tick].push({ key: pop.key, event: pop });
  });
  const maxHp = { LEFT: replay.started.leftHero.maxHp, RIGHT: replay.started.rightHero.maxHp };
  const grids = { LEFT: replay.started.leftGrid, RIGHT: replay.started.rightGrid };
  return {
    hitsAt: (tick) =>
      recent(pops, tick, DAMAGE_NUMBER_TICKS).map(({ event, age }): HitPop => ({
        ...event,
        ticksSinceAttack: age,
      })),
    itemsAt(side, tick) {
      const bounceAge = new Map<InstanceId, number>();
      const flashAge = new Map<InstanceId, number>();
      const strikes = new Map<InstanceId, Strike>();
      for (const { event, age } of recent(fires, tick, STRIKE_TICKS).reverse()) {
        if (event.side !== side) continue;
        const id = event.itemInstanceId;
        if (event.delivery !== undefined) strikes.set(id, { delivery: event.delivery, age });
        else if (age < BOUNCE_TICKS) bounceAge.set(id, age);
        if (event.flashes && age < ITEM_FLASH_TICKS) flashAge.set(id, age);
      }
      const tired = new Set(
        recent(outOfStamina, tick, OUT_OF_STAMINA_TICKS)
          .filter(({ event }) => event.side === side)
          .map(({ event }) => event.itemInstanceId),
      );
      return new Map(
        grids[side].items.map(({ itemInstanceId: id }) => {
          const ringPermille = rings.ringPermilleAt(side, id, tick);
          const bounce = bounceAge.get(id);
          const flash = flashAge.get(id);
          const strike = strikes.get(id);
          const fx: ItemFx = {
            ...(ringPermille === undefined ? {} : { ringPermille }),
            ...(bounce === undefined ? {} : { bounceAge: bounce }),
            ...(flash === undefined ? {} : { flashAge: flash }),
            ...(strike === undefined ? {} : { strike }),
            outOfStamina: tired.has(id),
          };
          return [id, fx];
        }),
      );
    },
    critAt(tick) {
      const crit = recent(hits, tick, CRIT_FLASH_TICKS).find(({ event }) => event.isCrit);
      return crit === undefined
        ? undefined
        : { target: OTHER[crit.event.side], ticksSinceAttack: crit.age };
    },
    projectilesAt: (tick) =>
      recent(fires, tick, PROJECTILE_FLIGHT_TICKS + 1)
        .filter(({ event }) => event.delivery === 'RANGED' && !catalog.hasBeam(event.itemCode))
        .map(({ key, event, age }) => ({
          key,
          side: event.side,
          itemInstanceId: event.itemInstanceId,
          age,
        })),
    ghostsAt: (tick) =>
      recent(fires, tick, GHOST_TICKS)
        .filter(({ event }) => event.delivery !== undefined)
        .map(({ key, event, age }) => ({
          key,
          side: event.side,
          target: event.targetSide,
          itemInstanceId: event.itemInstanceId,
          age,
        })),
    buffIconsAt: (tick) =>
      recent(buffs, tick, BUFF_ICON_TICKS).map(({ event, age }) => ({ ...event, age })),
    heroHitsAt: (tick) =>
      recent(hits, tick, HERO_HIT_TICKS)
        .filter(({ event }) => !event.isMissed)
        .map(({ key, event, age }) => ({
          key,
          target: OTHER[event.side],
          attacker: event.side,
          age,
        })),
    shakeAt(tick) {
      let shake: Shake | undefined;
      for (const { event, age } of recent(hits, tick, SHAKE_TICKS)) {
        if (!event.isCrit) continue;
        if (shake !== undefined && shake.age < age) break;
        const level = trauma(event.blockAbsorbed + event.hpLost, maxHp[OTHER[event.side]]);
        if (shake === undefined || level > shake.trauma) shake = { trauma: level, age };
      }
      return shake;
    },
  };
}
