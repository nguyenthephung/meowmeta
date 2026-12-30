import type { BattleEvent, EventOf, PublicReplay } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side } from '../../api/contract';
import {
  damageVisual,
  type DamageVisual,
  type Fx,
  type ItemDef,
} from '../../catalog/catalog-parser';
import { CELL_PX } from '../../shop/piece-style';
import { isBuff } from '../status-row/status-row';
import type { ArenaBackpackView, BattleCellPx } from '../arena-backpack/arena-backpack-view';
import { healthCutEdge, type BattleLayout, type StageRect } from '../battle-layout';
import {
  hitGrade,
  statusFxTick,
  traumaPermille,
  type HitGrade,
  type StagePoint,
} from '../replay/fx-curves';
import { hpDrops } from '../replay/replay-frames';
import type { DotShape, EndesgaColor } from './particle';
import { RARITY_TIER, signatureOf } from './signature';
import type { SpriteRef } from './sprite-copy';
import { eventSeed } from './split-mix';
export type BurstSystem =
  'BURN' | 'POISON' | 'HEAL' | 'BLOCK' | 'COLD' | 'DIVINE_SHIELD' | 'REVIVE';
export type FlightSystem = 'VAMPIRISM' | 'THORNS';
interface Spawn {
  readonly index: number;
  readonly tick: number;
  readonly seed: bigint;
}
export type VfxEvent = Spawn &
  (
    | { readonly kind: 'BURST'; readonly system: BurstSystem; readonly over: StageRect }
    | {
        readonly kind: 'FLIGHT';
        readonly system: FlightSystem;
        readonly from: StagePoint;
        readonly to: StagePoint;
      }
    | { readonly kind: 'FROST'; readonly untilTick: number; readonly over: StageRect }
    | {
        readonly kind: 'BEAM';
        readonly visual: DamageVisual;
        readonly from: StagePoint;
        readonly to: StagePoint;
      }
    | {
        readonly kind: 'PRESET';
        readonly fx: Fx;
        readonly from: StagePoint;
        readonly over: StageRect;
      }
    | {
        readonly kind: 'AFTERIMAGE';
        readonly sprite: SpriteRef;
        readonly color: EndesgaColor;
        readonly count: number;
        readonly from: StagePoint;
        readonly to: StagePoint;
      }
    | {
        readonly kind: 'MUZZLE';
        readonly from: StagePoint;
        readonly aim: MuzzleAim;
        readonly color: EndesgaColor;
        readonly shape: DotShape;
      }
    | {
        readonly kind: 'IMPACT';
        readonly at: StagePoint;
        readonly size: Fx['size'];
        readonly color: EndesgaColor;
        readonly rays: RayPattern;
        readonly rings: number;
        readonly shards: number;
        readonly sprite?: SpriteRef;
      }
    | {
        readonly kind: 'STREAK';
        readonly color: EndesgaColor;
        readonly from: StagePoint;
        readonly to: StagePoint;
      }
    | {
        readonly kind: 'RIPPLE';
        readonly at: StagePoint;
        readonly color: EndesgaColor;
        readonly rings: number;
      }
    | { readonly kind: 'HP_EDGE'; readonly at: StagePoint }
    | { readonly kind: 'COLUMN'; readonly tone: GlowTone; readonly at: StagePoint }
  );
export type GlowTone = 'BUFF' | 'BLOCK';
export type MuzzleAim = 'LEFT' | 'RIGHT' | 'UP';
export type RayPattern = 'STRAIGHT_4' | 'DIAGONAL_4' | 'RAYS_8' | 'RAYS_6';
export const SHARDS_BY_GRADE: Readonly<Record<HitGrade, number>> = {
  LIGHT: 6,
  MEDIUM: 10,
  HEAVY: 16,
};
export const STREAK_TICKS = 2;
const MIDFIELD_X = 640;
export type PresetEvent = VfxEvent & { readonly kind: 'PRESET' };
export interface VfxReplay {
  readonly started: Pick<PublicReplay['started'], 'seed' | 'leftHero' | 'rightHero'>;
  readonly events: readonly BattleEvent[];
}
export interface VfxItem {
  readonly anchor: StagePoint;
  readonly box: StageRect;
  readonly sprite: SpriteRef;
}
export interface VfxStage {
  readonly heroPanel: Readonly<Record<Side, StageRect>>;
  readonly healthBar: Readonly<Record<Side, StageRect>>;
  readonly hero: Readonly<Record<Side, StageRect>>;
  readonly items: Readonly<Record<Side, ReadonlyMap<InstanceId, VfxItem>>>;
}
const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };
const TICKED_SYSTEM: Readonly<Record<EventOf<'StatusTicked'>['statusType'], BurstSystem>> = {
  BURN: 'BURN',
  POISON: 'POISON',
  REGEN: 'HEAL',
};
const GAINED_SYSTEM: Partial<Record<EventOf<'StatusChanged'>['statusType'], BurstSystem>> = {
  BURN: 'BURN',
  POISON: 'POISON',
  COLD: 'COLD',
  BLOCK: 'BLOCK',
};
const UNSOURCED_IMPACT = { size: 'MEDIUM', color: '#c0cbdc', rays: 'STRAIGHT_4' } as const;
function glowToneOf({ statusType, delta }: EventOf<'StatusChanged'>): GlowTone | undefined {
  if (delta <= 0) return undefined;
  if (statusType === 'BLOCK') return 'BLOCK';
  return isBuff(statusType) ? 'BUFF' : undefined;
}
export function pixelCentre({ x, y, width, height }: StageRect): StagePoint {
  return { x: Math.floor(x + width / 2), y: Math.floor(y + height / 2) };
}
export function vfxStage(
  layout: BattleLayout,
  views: Readonly<Record<Side, ArenaBackpackView>>,
  cellPx: BattleCellPx,
): VfxStage {
  const itemsOf = (side: Side): ReadonlyMap<InstanceId, VfxItem> => {
    const { x: left, y: top } = layout.backpack[side];
    return new Map(
      views[side].items.map(({ id, cells, box, sprite, rotation }): [InstanceId, VfxItem] => {
        const [anchor] = [...cells].sort((a, b) => a.y - b.y || a.x - b.x);
        if (anchor === undefined) throw new Error(`${side} item ${id} has no cells`);
        return [
          id,
          {
            anchor: {
              x: Math.floor(left + (anchor.x + 0.5) * cellPx),
              y: Math.floor(top + (anchor.y + 0.5) * cellPx),
            },
            box: {
              x: left + box.x * cellPx,
              y: top + box.y * cellPx,
              width: box.width * cellPx,
              height: box.height * cellPx,
            },
            sprite: {
              src: sprite.src,
              rotation,
              width: box.width * CELL_PX,
              height: box.height * CELL_PX,
            },
          },
        ];
      }),
    );
  };
  return {
    heroPanel: layout.heroPanel,
    healthBar: layout.healthBar,
    hero: layout.hero,
    items: { LEFT: itemsOf('LEFT'), RIGHT: itemsOf('RIGHT') },
  };
}
export function stageItem(stage: VfxStage, side: Side, id: InstanceId): VfxItem {
  const item = stage.items[side].get(id);
  if (item === undefined) throw new Error(`replay names ${side} item ${id} missing from its grid`);
  return item;
}
function muzzleOf(item: VfxItem, aim: MuzzleAim): StagePoint {
  const { x, y, width, height } = item.box;
  switch (aim) {
    case 'LEFT':
      return { x, y: Math.floor(y + height / 2) };
    case 'RIGHT':
      return { x: x + width, y: Math.floor(y + height / 2) };
    case 'UP':
      return { x: Math.floor(x + width / 2), y };
  }
}
interface Strikes {
  readonly attacking: ReadonlySet<number>;
  readonly triggerOf: ReadonlyMap<number, number>;
}
function strikesOf(events: readonly BattleEvent[]): Strikes {
  const attacking = new Set<number>();
  const triggerOf = new Map<number, number>();
  let trigger: { readonly index: number; readonly event: EventOf<'ItemTriggered'> } | undefined;
  events.forEach((event, index) => {
    if (event.type === 'ItemTriggered') trigger = { index, event };
    if (
      event.type === 'AttackResolved' &&
      trigger !== undefined &&
      trigger.event.side === event.side &&
      trigger.event.itemInstanceId === event.itemInstanceId
    ) {
      attacking.add(trigger.index);
      triggerOf.set(index, trigger.index);
    }
  });
  return { attacking, triggerOf };
}
export function vfxEvents(
  replay: VfxReplay,
  stage: VfxStage,
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
): readonly VfxEvent[] {
  const out: VfxEvent[] = [];
  const panel = (side: Side) => stage.heroPanel[side];
  const maxHp = { LEFT: replay.started.leftHero.maxHp, RIGHT: replay.started.rightHero.maxHp };
  const { attacking, triggerOf } = strikesOf(replay.events);
  const beamed = new Set<number>();
  const glows = new Map<string, VfxEvent & { readonly kind: 'COLUMN' }>();
  replay.events.forEach((event, index) => {
    const spawn: Spawn = { index, tick: event.tick, seed: eventSeed(replay.started.seed, index) };
    const burst = (system: BurstSystem, over: StageRect) =>
      out.push({ ...spawn, kind: 'BURST', system, over });
    switch (event.type) {
      case 'ItemTriggered': {
        const def = itemDefOf(event.itemCode);
        const fx = def?.fx;
        if (def === undefined || fx === undefined) return;
        const item = stageItem(stage, event.side, event.itemInstanceId);
        const attacks = attacking.has(index);
        const tier = RARITY_TIER[def.rarity];
        const bar = pixelCentre(stage.healthBar[event.targetSide]);
        if (attacks && tier.streaks && event.tick >= STREAK_TICKS) {
          out.push({
            ...spawn,
            tick: event.tick - STREAK_TICKS,
            kind: 'STREAK',
            color: fx.color,
            from: { x: MIDFIELD_X, y: bar.y },
            to: bar,
          });
        }
        if (attacks && event.tick > 0) {
          out.push({
            ...spawn,
            tick: event.tick - 1,
            kind: 'AFTERIMAGE',
            sprite: item.sprite,
            color: fx.color,
            count: tier.afterimages,
            from: item.anchor,
            to: bar,
          });
        }
        if (!attacks && tier.extraRings > 0) {
          out.push({
            ...spawn,
            kind: 'RIPPLE',
            at: pixelCentre(item.box),
            color: fx.color,
            rings: tier.extraRings,
          });
        }
        out.push({
          ...spawn,
          kind: 'PRESET',
          fx,
          from: item.anchor,
          over: panel(event.targetSide),
        });
        const aim = attacks ? OTHER[event.side] : 'UP';
        out.push({
          ...spawn,
          kind: 'MUZZLE',
          from: muzzleOf(item, aim),
          aim,
          color: fx.color,
          shape: signatureOf({ ...def, fx }).muzzle,
        });
        return;
      }
      case 'StatusChanged': {
        const system = GAINED_SYSTEM[event.statusType];
        if (system !== undefined && event.delta > 0) burst(system, panel(event.side));
        const tone = glowToneOf(event);
        if (tone === undefined) return;
        const tick = statusFxTick(event.tick);
        const key = `${tick}:${event.side}`;
        const merged = glows.get(key);
        glows.set(
          key,
          merged === undefined
            ? { ...spawn, tick, kind: 'COLUMN', tone, at: pixelCentre(panel(event.side)) }
            : { ...merged, tone: merged.tone === 'BUFF' ? 'BUFF' : tone },
        );
        return;
      }
      case 'StatusTicked':
        burst(TICKED_SYSTEM[event.statusType], panel(event.side));
        return;
      case 'HeroHealed':
        burst('HEAL', panel(event.side));
        return;
      case 'StaminaFrozen':
        burst('COLD', panel(event.side));
        return;
      case 'HeroRevived':
        burst('REVIVE', stage.hero[event.side]);
        return;
      case 'ItemFrozen':
        out.push({
          ...spawn,
          kind: 'FROST',
          untilTick: event.untilTick,
          over: stageItem(stage, event.side, event.itemInstanceId).box,
        });
        return;
      case 'AttackResolved': {
        const attacker = pixelCentre(panel(event.side));
        const defender = pixelCentre(panel(OTHER[event.side]));
        const triggerIndex = triggerOf.get(index);
        const trigger = triggerIndex === undefined ? undefined : replay.events[triggerIndex];
        const source = trigger?.type === 'ItemTriggered' ? itemDefOf(trigger.itemCode) : undefined;
        const visual = source === undefined ? undefined : damageVisual(source);
        if (
          triggerIndex !== undefined &&
          trigger !== undefined &&
          visual !== undefined &&
          !beamed.has(triggerIndex)
        ) {
          beamed.add(triggerIndex);
          out.push({
            index: triggerIndex,
            tick: trigger.tick,
            seed: eventSeed(replay.started.seed, triggerIndex),
            kind: 'BEAM',
            visual,
            from: stageItem(stage, event.side, event.itemInstanceId).anchor,
            to: defender,
          });
        }
        if (event.vampirismHealed > 0) {
          out.push({ ...spawn, kind: 'FLIGHT', system: 'VAMPIRISM', from: defender, to: attacker });
        }
        if (event.thornsReflected > 0) {
          out.push({ ...spawn, kind: 'FLIGHT', system: 'THORNS', from: defender, to: attacker });
        }
        if (event.divineShieldBroken) burst('DIVINE_SHIELD', panel(OTHER[event.side]));
        if (event.isMissed) return;
        const grade = hitGrade(
          traumaPermille(event.blockAbsorbed + event.hpLost, maxHp[OTHER[event.side]]),
          event.isCrit,
        );
        const sourced = source?.fx;
        const gradeRings = grade === 'LIGHT' ? 0 : 1;
        if (source === undefined || sourced === undefined) {
          out.push({
            ...spawn,
            kind: 'IMPACT',
            at: pixelCentre(stage.healthBar[OTHER[event.side]]),
            rings: gradeRings,
            ...UNSOURCED_IMPACT,
            shards: 0,
          });
          return;
        }
        const tier = RARITY_TIER[source.rarity];
        out.push({
          ...spawn,
          kind: 'IMPACT',
          at: pixelCentre(stage.healthBar[OTHER[event.side]]),
          rings: gradeRings + tier.extraRings,
          size: sourced.size,
          color: sourced.color,
          rays: signatureOf({ ...source, fx: sourced }).rays,
          shards: SHARDS_BY_GRADE[grade] + tier.extraShards,
          sprite: stageItem(stage, event.side, event.itemInstanceId).sprite,
        });
        return;
      }
      default:
        return;
    }
  });
  for (const drop of hpDrops(replay)) {
    const edge = healthCutEdge(stage.healthBar[drop.side], drop.hpAfter, maxHp[drop.side]);
    out.push({
      index: drop.index,
      tick: drop.tick,
      seed: eventSeed(replay.started.seed, drop.index),
      kind: 'HP_EDGE',
      at: { x: edge.x, y: Math.floor(edge.y + stage.healthBar[drop.side].height / 2) },
    });
  }
  return [...out, ...glows.values()].sort((a, b) => a.index - b.index);
}
