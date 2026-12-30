import type { BattleEvent, EventOf } from '../api/battle-replay';
import { SIDES, type InstanceId, type ItemCode, type Material, type Side } from '../api/contract';
import {
  damageVisual,
  type DamageVisual,
  type FxVoice,
  type ItemDef,
} from '../catalog/catalog-parser';
import type { Speed } from '../arena/replay/playback-clock';

export type SfxFamily =
  | 'HIT'
  | 'CRIT'
  | 'BLOCK'
  | 'BURN'
  | 'POISON'
  | 'HEAL'
  | 'VAMPIRISM'
  | 'THORNS'
  | 'COLD'
  | 'DIVINE_SHIELD'
  | 'REVIVE'
  | DamageVisual;
export type SfxSource =
  | { readonly tick: number; readonly family: SfxFamily }
  | {
      readonly tick: number;
      readonly family: 'ITEM';
      readonly itemCode: ItemCode;
      readonly voice: FxVoice;
    }
  | {
      readonly tick: number;
      readonly family: 'IMPACT';
      readonly material: Material;
      readonly eventIndex: number;
    };
export type SfxCue = SfxSource & { readonly step: number; readonly pitchRatio: number };
type ChainKey = SfxFamily | ItemCode | `IMPACT:${Material}`;
function chainKey(source: SfxSource): ChainKey {
  switch (source.family) {
    case 'ITEM':
      return source.itemCode;
    case 'IMPACT':
      return `IMPACT:${source.material}`;
    default:
      return source.family;
  }
}
export const CHAIN_GAP_TICKS = 3;
export const CHAIN_STEP_CAP = 12;
export const MAX_VOICES_PER_FRAME = 6;
const MERGING_SPEED: Speed = 4;
const GAINED_FAMILY: Partial<Record<EventOf<'StatusChanged'>['statusType'], SfxFamily>> = {
  BURN: 'BURN',
  POISON: 'POISON',
  COLD: 'COLD',
  BLOCK: 'BLOCK',
};
const TICKED_FAMILY: Readonly<Record<EventOf<'StatusTicked'>['statusType'], SfxFamily>> = {
  BURN: 'BURN',
  POISON: 'POISON',
  REGEN: 'HEAL',
};

function attackFamilies(
  event: EventOf<'AttackResolved'>,
  ownVoiceReplacesHit: boolean,
): SfxFamily[] {
  return [
    ...(event.isCrit ? (['CRIT'] as const) : ownVoiceReplacesHit ? [] : (['HIT'] as const)),
    ...(event.blockAbsorbed > 0 ? (['BLOCK'] as const) : []),
    ...(event.vampirismHealed > 0 ? (['VAMPIRISM'] as const) : []),
    ...(event.thornsReflected > 0 ? (['THORNS'] as const) : []),
    ...(event.divineShieldBroken ? (['DIVINE_SHIELD'] as const) : []),
  ];
}

function systemFamilies(
  event: Exclude<BattleEvent, EventOf<'AttackResolved' | 'ItemTriggered'>>,
): readonly SfxFamily[] {
  switch (event.type) {
    case 'StatusChanged': {
      const family = GAINED_FAMILY[event.statusType];
      return family !== undefined && event.delta > 0 ? [family] : [];
    }
    case 'StatusTicked':
      return [TICKED_FAMILY[event.statusType]];
    case 'HeroHealed':
      return ['HEAL'];
    case 'StaminaFrozen':
    case 'ItemFrozen':
      return ['COLD'];
    case 'HeroRevived':
      return ['REVIVE'];
    default:
      return [];
  }
}

type InstanceKey = `${Side}:${InstanceId}`;

function instanceKey(side: Side, id: InstanceId): InstanceKey {
  return `${side}:${id}`;
}

interface Fielded {
  readonly itemCodes: ReadonlyMap<InstanceKey, ItemCode>;
  readonly bags: ReadonlySet<InstanceKey>;
}

const NOTHING_FIELDED: Fielded = { itemCodes: new Map(), bags: new Set() };

function fielded(started: EventOf<'BattleStarted'>): Fielded {
  const grids = { LEFT: started.leftGrid, RIGHT: started.rightGrid };
  return {
    itemCodes: new Map(
      SIDES.flatMap((side) =>
        grids[side].items.map(
          ({ itemInstanceId, itemCode }) => [instanceKey(side, itemInstanceId), itemCode] as const,
        ),
      ),
    ),
    bags: new Set(
      SIDES.flatMap((side) =>
        grids[side].bags.map(({ bagInstanceId }) => instanceKey(side, bagInstanceId)),
      ),
    ),
  };
}

function fieldedItem(
  event: EventOf<'AttackResolved' | 'ItemTriggered'>,
  { itemCodes }: Fielded,
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
): ItemDef {
  const instance = instanceKey(event.side, event.itemInstanceId);
  const code = itemCodes.get(instance);
  if (code === undefined) {
    throw new Error(
      `${event.type} at tick ${event.tick}: ${instance} is not in the BattleStarted grids`,
    );
  }
  const item = itemDefOf(code);
  if (item === undefined) {
    throw new Error(`${event.type} at tick ${event.tick}: ${code} is not in the catalog`);
  }
  return item;
}
export function sfxSources(
  events: readonly BattleEvent[],
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
): readonly SfxSource[] {
  const instancesWithOwnVoice = new Set<InstanceKey>();
  let field = NOTHING_FIELDED;
  return events.flatMap((event, eventIndex): SfxSource[] => {
    const { tick } = event;
    const ofFamily = (family: SfxFamily): SfxSource => ({ tick, family });
    switch (event.type) {
      case 'BattleStarted':
        field = fielded(event);
        return [];
      case 'AttackResolved': {
        const { material } = fieldedItem(event, field, itemDefOf);
        if (event.isMissed) return [];
        const attacker = instanceKey(event.side, event.itemInstanceId);
        return [
          { tick, family: 'IMPACT', material, eventIndex },
          ...attackFamilies(event, instancesWithOwnVoice.has(attacker)).map(ofFamily),
        ];
      }
      case 'ItemTriggered': {
        const instance = instanceKey(event.side, event.itemInstanceId);
        const triggeredByBag = field.bags.has(instance);
        if (triggeredByBag) return [];
        const item = fieldedItem(event, field, itemDefOf);
        const visual = damageVisual(item);
        const visualFamily = visual === undefined ? [] : [ofFamily(visual)];
        if (item.fx === undefined) return visualFamily;
        instancesWithOwnVoice.add(instance);
        return [
          { tick, family: 'ITEM', itemCode: item.code, voice: item.fx.voice },
          ...visualFamily,
        ];
      }
      default:
        return systemFamilies(event).map(ofFamily);
    }
  });
}

export function chainPitchRatio(step: number): number {
  return 2 ** (Math.min(step, CHAIN_STEP_CAP) / 12);
}

/** Cues of ticks `fromTick..toTick` inclusive; chain steps count every source since tick 0. */
export function sfxCues(
  sources: readonly SfxSource[],
  fromTick: number,
  toTick: number,
): readonly SfxCue[] {
  const previous = new Map<ChainKey, { readonly tick: number; readonly step: number }>();
  const cues: SfxCue[] = [];
  for (const source of sources) {
    const { tick } = source;
    if (tick > toTick) break;
    const key = chainKey(source);
    const last = previous.get(key);
    const step = last !== undefined && tick - last.tick <= CHAIN_GAP_TICKS ? last.step + 1 : 0;
    previous.set(key, { tick, step });
    if (tick >= fromTick) cues.push({ ...source, step, pitchRatio: chainPitchRatio(step) });
  }
  return cues;
}

export function frameVoices(cues: readonly SfxCue[], speed: Speed): readonly SfxCue[] {
  const seen = new Set<string>();
  const kept =
    speed === MERGING_SPEED
      ? cues.filter((cue) => {
          const key = `${cue.tick}:${chainKey(cue)}`;
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        })
      : cues;
  return kept.slice(0, MAX_VOICES_PER_FRAME);
}

export interface CueWindow {
  readonly cues: readonly SfxCue[];
  readonly playedThrough: number;
}

export function frameCues(
  sources: readonly SfxSource[],
  playedThrough: number,
  frame: { readonly tick: number; readonly speed: Speed; readonly skippedTo?: number },
): CueWindow {
  if (frame.skippedTo !== undefined) return { cues: [], playedThrough: frame.skippedTo };
  if (frame.tick <= playedThrough) return { cues: [], playedThrough };
  return {
    cues: frameVoices(sfxCues(sources, playedThrough + 1, frame.tick), frame.speed),
    playedThrough: frame.tick,
  };
}
