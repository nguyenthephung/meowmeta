import type { BattleEvent, PublicReplay, EventOf } from '../../api/battle-replay';
import { SIDES, type InstanceId, type ItemCode, type Side, type Tick } from '../../api/contract';
import type { Delivery } from '../../catalog/catalog-parser';
import { cooldownTracks } from '../replay/cooldown-track';
import {
  DAMAGE_NUMBER_TICKS,
  HERO_HIT_TICKS,
  SHAKE_TICKS,
  STATUS_EXPIRE_PX,
  STATUS_FLIGHT_TICKS,
  STATUS_NUMBER_TICKS,
  STATUS_POP_PX,
  hitGrade,
  statusFxTick,
  strikeAgeAt,
  trauma,
  traumaPermille,
  type HitGrade,
  type StrikeDelivery,
} from '../replay/fx-curves';
import { hpAfterEachEvent, type ShownStatus } from '../replay/replay-frames';
import { isDebuff, type DebuffStatus } from '../status-row/status-row';
import type { EndesgaColor } from '../vfx/particle';
import type { RarityTier } from '../vfx/signature';
export const OUT_OF_STAMINA_TICKS = 6;
export const CRIT_FLASH_TICKS = 2;
export const DEBUFF_FLASH_TICKS = 2;
export const MAX_FLYING_STATUS_ICONS = 6;
const GRADE_WEIGHT: Readonly<Record<HitGrade, number>> = { LIGHT: 0, MEDIUM: 1, HEAVY: 2 };
const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };
interface Pop {
  readonly key: number;
  readonly index: number;
  readonly target: Side;
  readonly ticksSinceAttack: number;
  readonly hpAfter: number;
  readonly order: number;
}
export type HitPop = Pop &
  (
    | {
        readonly kind: 'HIT';
        readonly amount: number;
        readonly hpLost: number;
        readonly isCrit: boolean;
        readonly grade: HitGrade;
      }
    | { readonly kind: 'MISS' }
    | { readonly kind: 'HEAL'; readonly amount: number }
    | { readonly kind: 'FATIGUE'; readonly amount: number }
  );
type WithoutAge<P> = P extends HitPop ? Omit<P, 'ticksSinceAttack'> : never;
type PopAtTick = WithoutAge<HitPop>;
type PopSeed = PopAtTick extends infer P ? (P extends PopAtTick ? Omit<P, 'order'> : never) : never;
export interface Strike {
  readonly delivery: StrikeDelivery;
  readonly age: number;
}
export interface ItemFx {
  readonly ringPermille?: number;
  readonly frozen: boolean;
  readonly strike?: Strike;
  readonly outOfStamina: boolean;
}
export interface CritHit {
  readonly target: Side;
  readonly ticksSinceAttack: number;
}
export interface StrikeGhost {
  readonly key: number;
  readonly side: Side;
  readonly target: Side;
  readonly itemInstanceId: InstanceId;
  readonly age: -1 | 0;
}
export interface HeroHit {
  readonly attacker: Side;
  readonly age: number;
  readonly grade: HitGrade;
}
export interface Shake {
  readonly trauma: number;
  readonly age: number;
}
export type StatusSource =
  | { readonly kind: 'ITEM'; readonly side: Side; readonly itemInstanceId: InstanceId }
  | { readonly kind: 'BAG' }
  | { readonly kind: 'NONE' };
export interface StatusIconFlight {
  readonly key: number;
  readonly side: Side;
  readonly status: ShownStatus;
  readonly source: StatusSource;
  readonly age: number;
  readonly lapsedInFlight: boolean;
}
export interface StatusNumber {
  readonly key: number;
  readonly status: ShownStatus;
  readonly amount: number;
  readonly age: number;
}
export interface StatusFx {
  readonly popAge: ReadonlyMap<ShownStatus, number>;
  readonly expireAge: ReadonlyMap<ShownStatus, number>;
  readonly numbers: readonly StatusNumber[];
  readonly debuffFlash?: DebuffStatus;
}
export const NO_STATUS_FX: StatusFx = { popAge: new Map(), expireAge: new Map(), numbers: [] };
export interface BattleFx {
  hitsAt(tick: Tick): readonly HitPop[];
  itemsAt(side: Side, tick: Tick): ReadonlyMap<InstanceId, ItemFx>;
  critAt(tick: Tick): CritHit | undefined;
  ghostsAt(tick: Tick): readonly StrikeGhost[];
  heroHitAt(side: Side, tick: Tick): HeroHit | undefined;
  statusAt(side: Side, tick: Tick): StatusFx;
  statusIconsAt(tick: Tick): readonly StatusIconFlight[];
  shakeAt(tick: Tick): Shake | undefined;
  tierAt(tick: Tick): TierFx;
}
export interface TierLook {
  readonly tier: RarityTier;
  readonly color: EndesgaColor;
}
export interface FxCatalog {
  hasCooldown(code: ItemCode): boolean;
  deliveryOf(code: ItemCode): Delivery | undefined;
  tierOf(code: ItemCode): TierLook | undefined;
}
export interface TierFx {
  readonly panelRim: Readonly<Partial<Record<Side, EndesgaColor>>>;
  readonly heroOutline: Readonly<Partial<Record<Side, EndesgaColor>>>;
  readonly dim: boolean;
}
export const NO_TIER_FX: TierFx = { panelRim: {}, heroOutline: {}, dim: false };
export const HERO_OUTLINE_TICKS = 4;
interface Activation {
  readonly side: Side;
  readonly itemInstanceId: InstanceId;
  readonly itemCode: ItemCode;
  readonly targetSide: Side;
  readonly tick: number;
  readonly look: TierLook | undefined;
  delivery: StrikeDelivery;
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
function popsOf(
  event: BattleEvent,
  index: number,
  hp: Readonly<Record<Side, number>>,
  gradeOf: (event: EventOf<'AttackResolved'>) => HitGrade,
): PopSeed[] {
  const at = (target: Side, slot = 0) => ({
    key: 2 * index + slot,
    index,
    target,
    hpAfter: hp[target],
  });
  switch (event.type) {
    case 'AttackResolved': {
      const target = OTHER[event.side];
      if (event.isMissed) return [{ kind: 'MISS', ...at(target) }];
      return [
        {
          kind: 'HIT',
          ...at(target),
          amount: event.blockAbsorbed + event.hpLost,
          hpLost: event.hpLost,
          isCrit: event.isCrit,
          grade: gradeOf(event),
        },
        ...(event.vampirismHealed === 0
          ? []
          : [{ kind: 'HEAL' as const, ...at(event.side, 1), amount: event.vampirismHealed }]),
      ];
    }
    case 'HeroHealed':
      return event.hpHealed === 0
        ? []
        : [{ kind: 'HEAL', ...at(event.side), amount: event.hpHealed }];
    case 'FatigueTicked':
      return [
        ...(event.leftDamage === 0
          ? []
          : [{ kind: 'FATIGUE' as const, ...at('LEFT'), amount: event.leftDamage }]),
        ...(event.rightDamage === 0
          ? []
          : [{ kind: 'FATIGUE' as const, ...at('RIGHT', 1), amount: event.rightDamage }]),
      ];
    default:
      return [];
  }
}
function activations(replay: PublicReplay, catalog: FxCatalog): ByTick<Activation> {
  const index = byTick<Activation>(replay.ended.tick);
  let current: Activation | undefined;
  replay.events.forEach((event, key) => {
    if (event.type === 'ItemTriggered') {
      current = {
        side: event.side,
        itemInstanceId: event.itemInstanceId,
        itemCode: event.itemCode,
        targetSide: event.targetSide,
        tick: event.tick,
        look: catalog.tierOf(event.itemCode),
        delivery: 'NONE',
      };
      index[event.tick].push({ key, event: current });
      return;
    }
    if (
      event.type !== 'AttackResolved' ||
      current === undefined ||
      current.itemInstanceId !== event.itemInstanceId ||
      current.side !== event.side
    ) {
      return;
    }
    const delivery = catalog.deliveryOf(current.itemCode);
    if (delivery === undefined) {
      throw new Error(`${current.itemCode} attacked but has no DAMAGE delivery in the catalog`);
    }
    current.delivery = delivery;
  });
  return index;
}
type Gain = Omit<StatusIconFlight, 'age' | 'lapsedInFlight'>;
type Ticked = Omit<StatusNumber, 'age'> & { readonly side: Side };
interface Lapse {
  readonly side: Side;
  readonly status: ShownStatus;
}
type Grids = Readonly<Record<Side, PublicReplay['started']['leftGrid']>>;
function statusSources(grids: Grids): ReadonlyMap<string, StatusSource> {
  const sources = new Map<string, StatusSource>();
  const field = (id: InstanceId, source: StatusSource) => {
    if (sources.has(id))
      throw new Error(`instance ${id} is fielded twice in the BattleStarted grids`);
    sources.set(id, source);
  };
  for (const side of SIDES) {
    for (const { itemInstanceId } of grids[side].items) {
      field(itemInstanceId, { kind: 'ITEM', side, itemInstanceId });
    }
    for (const { bagInstanceId } of grids[side].bags) field(bagInstanceId, { kind: 'BAG' });
  }
  return sources;
}
function statusSourceOf(
  event: EventOf<'StatusChanged'>,
  sources: ReadonlyMap<string, StatusSource>,
): StatusSource {
  const { sourceItemId } = event;
  if (sourceItemId === undefined) return { kind: 'NONE' };
  const source = sources.get(sourceItemId);
  if (source === undefined) {
    throw new Error(
      `StatusChanged at tick ${event.tick}: source ${sourceItemId} is not in the BattleStarted grids`,
    );
  }
  return source;
}
function tickedAmount(event: EventOf<'StatusTicked'>): number {
  return event.statusType === 'REGEN' ? event.hpHealed : event.hpLost + event.blockAbsorbed;
}
export function battleFx(replay: PublicReplay, catalog: FxCatalog): BattleFx {
  const lastTick = replay.ended.tick;
  const rings = cooldownTracks(replay, (code) => catalog.hasCooldown(code));
  const hits = byTick<EventOf<'AttackResolved'>>(lastTick);
  const pops = byTick<PopAtTick>(lastTick);
  const outOfStamina = byTick<EventOf<'OutOfStamina'>>(lastTick);
  const fires = activations(replay, catalog);
  const gains = byTick<Gain>(lastTick);
  const lapses = byTick<Lapse>(lastTick);
  const ticked = byTick<Ticked>(lastTick);
  const maxHp = { LEFT: replay.started.leftHero.maxHp, RIGHT: replay.started.rightHero.maxHp };
  const grids = { LEFT: replay.started.leftGrid, RIGHT: replay.started.rightGrid };
  const sources = statusSources(grids);
  const hpAfter = hpAfterEachEvent(replay);
  const gradeOf = (event: EventOf<'AttackResolved'>): HitGrade =>
    hitGrade(
      traumaPermille(event.blockAbsorbed + event.hpLost, maxHp[OTHER[event.side]]),
      event.isCrit,
    );
  const fxSlot = (tick: number) => Math.min(lastTick, statusFxTick(tick));
  replay.events.forEach((event, key) => {
    if (event.type === 'AttackResolved') hits[event.tick].push({ key, event });
    if (event.type === 'OutOfStamina') outOfStamina[event.tick].push({ key, event });
    if (event.type === 'StatusChanged' && event.statusType !== 'BLOCK') {
      const { side, statusType: status } = event;
      if (event.delta > 0) {
        gains[fxSlot(event.tick)].push({
          key,
          event: { key, side, status, source: statusSourceOf(event, sources) },
        });
      }
      if (event.newTotal === 0) lapses[fxSlot(event.tick)].push({ key, event: { side, status } });
    }
    if (event.type === 'StatusTicked' && tickedAmount(event) > 0) {
      const { side, statusType: status } = event;
      ticked[event.tick].push({ key, event: { key, side, status, amount: tickedAmount(event) } });
    }
    const here = pops[event.tick];
    for (const pop of popsOf(event, key, hpAfter[key], gradeOf)) {
      const order = here.filter(({ event: other }) => other.target === pop.target).length;
      here.push({ key: pop.key, event: { ...pop, order } });
    }
  });
  const firesByItem = new Map<string, Activation[]>();
  for (const atTick of fires) {
    for (const { event } of atTick) {
      const itemKey = `${event.side}:${event.itemInstanceId}`;
      firesByItem.set(itemKey, [...(firesByItem.get(itemKey) ?? []), event]);
    }
  }
  const strikeOf = (side: Side, id: InstanceId, tick: Tick): Strike | undefined => {
    const fired = firesByItem.get(`${side}:${id}`) ?? [];
    const age = strikeAgeAt(
      fired.map((activation) => activation.tick),
      tick,
    );
    if (age === undefined) return undefined;
    const activation = fired.find((candidate) => candidate.tick === tick - age);
    return activation === undefined ? undefined : { delivery: activation.delivery, age };
  };
  return {
    hitsAt: (tick) =>
      recent(pops, tick, DAMAGE_NUMBER_TICKS).map(({ event, age }): HitPop => ({
        ...event,
        ticksSinceAttack: age,
      })),
    itemsAt(side, tick) {
      const tired = new Set(
        recent(outOfStamina, tick, OUT_OF_STAMINA_TICKS)
          .filter(({ event }) => event.side === side)
          .map(({ event }) => event.itemInstanceId),
      );
      return new Map(
        grids[side].items.map(({ itemInstanceId: id }) => {
          const ringPermille = rings.ringPermilleAt(side, id, tick);
          const strike = strikeOf(side, id, tick);
          const fx: ItemFx = {
            ...(ringPermille === undefined ? {} : { ringPermille }),
            frozen: rings.frozenAt(side, id, tick),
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
    ghostsAt(tick) {
      const cast = (at: number, age: -1 | 0): StrikeGhost[] =>
        (fires[at] ?? [])
          .filter(({ event }) => event.delivery !== 'NONE')
          .map(({ key, event }) => ({
            key,
            side: event.side,
            target: event.targetSide,
            itemInstanceId: event.itemInstanceId,
            age,
          }));
      return [...cast(tick, 0), ...cast(tick + 1, -1)].sort((a, b) => a.key - b.key);
    },
    heroHitAt(side, tick) {
      let newest: HeroHit | undefined;
      for (const { event, age } of recent(hits, tick, HERO_HIT_TICKS)) {
        if (event.isMissed || OTHER[event.side] !== side) continue;
        const grade = gradeOf(event);
        if (
          newest === undefined ||
          age < newest.age ||
          (age === newest.age && GRADE_WEIGHT[grade] > GRADE_WEIGHT[newest.grade])
        ) {
          newest = { attacker: event.side, age, grade };
        }
      }
      return newest;
    },
    statusAt(side, tick) {
      const popAge = new Map<ShownStatus, number>();
      for (const { event, age } of recent(gains, tick, STATUS_POP_PX.length).reverse()) {
        if (event.side === side) popAge.set(event.status, age);
      }
      const expireAge = new Map<ShownStatus, number>();
      for (const { event, age } of recent(lapses, tick, STATUS_EXPIRE_PX.length).reverse()) {
        if (event.side === side) expireAge.set(event.status, age);
      }
      const flash = recent(gains, tick, DEBUFF_FLASH_TICKS).find(
        ({ event }) => event.side === side && isDebuff(event.status),
      )?.event.status;
      return {
        popAge,
        expireAge,
        numbers: recent(ticked, tick, STATUS_NUMBER_TICKS)
          .filter(({ event }) => event.side === side)
          .map(({ event: { key, status, amount }, age }) => ({ key, status, amount, age })),
        ...(flash !== undefined && isDebuff(flash) ? { debuffFlash: flash } : {}),
      };
    },
    statusIconsAt: (tick) =>
      recent(gains, tick, STATUS_FLIGHT_TICKS)
        .map(({ event, age }) => ({
          ...event,
          age,
          lapsedInFlight: recent(lapses, tick, age + 1).some(
            (lapse) =>
              lapse.key > event.key &&
              lapse.event.side === event.side &&
              lapse.event.status === event.status,
          ),
        }))
        .sort((a, b) => a.key - b.key)
        .slice(0, MAX_FLYING_STATUS_ICONS),
    tierAt(tick) {
      const panelRim: Partial<Record<Side, EndesgaColor>> = {};
      const heroOutline: Partial<Record<Side, EndesgaColor>> = {};
      for (const { event, age } of recent(fires, tick, HERO_OUTLINE_TICKS).reverse()) {
        if (event.look === undefined) continue;
        const { tier, color } = event.look;
        if (tier.outlinesOwner) heroOutline[event.side] = color;
        if (tier.rimsEnemyPanel && age === 0) panelRim[OTHER[event.side]] ??= color;
      }
      const dim = [tick - 1, tick, tick + 1].some((at) =>
        (fires[at] ?? []).some(({ event }) => event.look?.tier.streaks === true),
      );
      return { panelRim, heroOutline, dim };
    },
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
