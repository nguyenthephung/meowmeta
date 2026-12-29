import type { BattleEvent, EventOf, PublicReplay } from '../../api/battle-replay';
import type { InstanceId, ItemCode, Side } from '../../api/contract';
import {
  damageVisual,
  type DamageVisual,
  type Fx,
  type ItemDef,
} from '../../catalog/catalog-parser';
import { isBuff } from '../status-row/status-row';
import type { ArenaBackpackView, BattleCellPx } from '../arena-backpack/arena-backpack-view';
import type { BattleLayout, StageRect } from '../battle-layout';
import type { StagePoint } from '../replay/fx-curves';
import type { EndesgaColor } from './particle';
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
        readonly kind: 'SMASH';
        readonly at: StagePoint;
        readonly size: Fx['size'];
        readonly color: EndesgaColor;
        readonly outline: EndesgaColor;
      }
    | { readonly kind: 'GLOW'; readonly tone: GlowTone; readonly at: StagePoint }
  );
export type GlowTone = 'BUFF' | 'BLOCK';
export type PresetEvent = VfxEvent & { readonly kind: 'PRESET' };
export interface VfxReplay {
  readonly started: Pick<PublicReplay['started'], 'seed'>;
  readonly events: readonly BattleEvent[];
}
export interface VfxItem {
  readonly anchor: StagePoint;
  readonly box: StageRect;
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
const UNSOURCED_SMASH = { size: 'MEDIUM', color: '#ffffff', outline: '#181425' } as const;
const SOURCED_SMASH_OUTLINE: EndesgaColor = '#ffffff';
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
      views[side].items.map(({ id, cells, box }): [InstanceId, VfxItem] => {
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
function itemOf(stage: VfxStage, side: Side, id: InstanceId): VfxItem {
  const item = stage.items[side].get(id);
  if (item === undefined) throw new Error(`replay names ${side} item ${id} missing from its grid`);
  return item;
}
export function vfxEvents(
  replay: VfxReplay,
  stage: VfxStage,
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
): readonly VfxEvent[] {
  const out: VfxEvent[] = [];
  const panel = (side: Side) => stage.heroPanel[side];
  let armed:
    | {
        readonly index: number;
        readonly event: EventOf<'ItemTriggered'>;
        readonly visual: DamageVisual;
      }
    | undefined;
  let trigger: EventOf<'ItemTriggered'> | undefined;
  const glows = new Map<string, VfxEvent & { readonly kind: 'GLOW' }>();
  replay.events.forEach((event, index) => {
    const spawn: Spawn = { index, tick: event.tick, seed: eventSeed(replay.started.seed, index) };
    const burst = (system: BurstSystem, over: StageRect) =>
      out.push({ ...spawn, kind: 'BURST', system, over });
    switch (event.type) {
      case 'ItemTriggered': {
        trigger = event;
        const def = itemDefOf(event.itemCode);
        const visual = def === undefined ? undefined : damageVisual(def);
        armed = visual === undefined ? undefined : { index, event, visual };
        if (def?.fx !== undefined) {
          out.push({
            ...spawn,
            kind: 'PRESET',
            fx: def.fx,
            from: itemOf(stage, event.side, event.itemInstanceId).anchor,
            over: panel(event.targetSide),
          });
        }
        return;
      }
      case 'StatusChanged': {
        const system = GAINED_SYSTEM[event.statusType];
        if (system !== undefined && event.delta > 0) burst(system, panel(event.side));
        const tone = glowToneOf(event);
        if (tone === undefined) return;
        const key = `${event.tick}:${event.side}`;
        const merged = glows.get(key);
        glows.set(
          key,
          merged === undefined
            ? { ...spawn, kind: 'GLOW', tone, at: pixelCentre(panel(event.side)) }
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
          over: itemOf(stage, event.side, event.itemInstanceId).box,
        });
        return;
      case 'AttackResolved': {
        const attacker = pixelCentre(panel(event.side));
        const defender = pixelCentre(panel(OTHER[event.side]));
        if (
          armed !== undefined &&
          armed.event.side === event.side &&
          armed.event.itemInstanceId === event.itemInstanceId
        ) {
          out.push({
            index: armed.index,
            tick: armed.event.tick,
            seed: eventSeed(replay.started.seed, armed.index),
            kind: 'BEAM',
            visual: armed.visual,
            from: itemOf(stage, event.side, event.itemInstanceId).anchor,
            to: defender,
          });
          armed = undefined;
        }
        if (event.vampirismHealed > 0) {
          out.push({ ...spawn, kind: 'FLIGHT', system: 'VAMPIRISM', from: defender, to: attacker });
        }
        if (event.thornsReflected > 0) {
          out.push({ ...spawn, kind: 'FLIGHT', system: 'THORNS', from: defender, to: attacker });
        }
        if (event.divineShieldBroken) burst('DIVINE_SHIELD', panel(OTHER[event.side]));
        if (!event.isMissed) {
          const source =
            trigger !== undefined &&
            trigger.side === event.side &&
            trigger.itemInstanceId === event.itemInstanceId
              ? itemDefOf(trigger.itemCode)?.fx
              : undefined;
          out.push({
            ...spawn,
            kind: 'SMASH',
            at: pixelCentre(stage.healthBar[OTHER[event.side]]),
            ...(source === undefined
              ? UNSOURCED_SMASH
              : { size: source.size, color: source.color, outline: SOURCED_SMASH_OUTLINE }),
          });
        }
        return;
      }
      default:
        return;
    }
  });
  return [...out, ...glows.values()].sort((a, b) => a.index - b.index);
}
