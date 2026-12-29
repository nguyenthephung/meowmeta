import type { BattleEvent, EventOf } from '../api/battle-replay';
import type { InstanceId, ItemCode, Material, Side } from '../api/contract';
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

function attackFamilies(event: EventOf<'AttackResolved'>, voicedHit: boolean): SfxFamily[] {
  if (event.isMissed) return [];
  return [
    ...(event.isCrit ? (['CRIT'] as const) : voicedHit ? [] : (['HIT'] as const)),
    ...(event.blockAbsorbed > 0 ? (['BLOCK'] as const) : []),
    ...(event.vampirismHealed > 0 ? (['VAMPIRISM'] as const) : []),
    ...(event.thornsReflected > 0 ? (['THORNS'] as const) : []),
    ...(event.divineShieldBroken ? (['DIVINE_SHIELD'] as const) : []),
  ];
}

function familiesOf(
  event: BattleEvent,
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
  voiced: ReadonlySet<string>,
): readonly SfxFamily[] {
  switch (event.type) {
    case 'AttackResolved':
      return attackFamilies(event, voiced.has(instanceKey(event.side, event.itemInstanceId)));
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
    case 'ItemTriggered': {
      const def = itemDefOf(event.itemCode);
      const visual = def === undefined ? undefined : damageVisual(def);
      return visual === undefined ? [] : [visual];
    }
    default:
      return [];
  }
}

function instanceKey(side: Side, id: InstanceId): string {
  return `${side}:${id}`;
}
function fielded(started: EventOf<'BattleStarted'>): ReadonlyMap<string, ItemCode> {
  const side = (name: Side, grid: EventOf<'BattleStarted'>['leftGrid']) =>
    grid.items.map(
      ({ itemInstanceId, itemCode }) => [instanceKey(name, itemInstanceId), itemCode] as const,
    );
  return new Map([...side('LEFT', started.leftGrid), ...side('RIGHT', started.rightGrid)]);
}
/**
 * An item with `fx` sounds its own `fx.voice` on ItemTriggered, which replaces the plain HIT of its attacks.
 * Every attack that lands also sounds the IMPACT foley of the attacking item's material.
 */
export function sfxSources(
  events: readonly BattleEvent[],
  itemDefOf: (code: ItemCode) => ItemDef | undefined,
): readonly SfxSource[] {
  const voiced = new Set<string>();
  let codes: ReadonlyMap<string, ItemCode> = new Map();
  return events.flatMap((event, eventIndex): SfxSource[] => {
    const own: SfxSource[] = [];
    if (event.type === 'BattleStarted') codes = fielded(event);
    if (event.type === 'AttackResolved' && !event.isMissed) {
      const code = codes.get(instanceKey(event.side, event.itemInstanceId));
      const material = code === undefined ? undefined : itemDefOf(code)?.material;
      if (material !== undefined) {
        own.push({ tick: event.tick, family: 'IMPACT', material, eventIndex });
      }
    }
    if (event.type === 'ItemTriggered') {
      const fx = itemDefOf(event.itemCode)?.fx;
      if (fx !== undefined) {
        voiced.add(instanceKey(event.side, event.itemInstanceId));
        own.push({ tick: event.tick, family: 'ITEM', itemCode: event.itemCode, voice: fx.voice });
      }
    }
    const systems = familiesOf(event, itemDefOf, voiced).map((family) => ({
      tick: event.tick,
      family,
    }));
    return [...own, ...systems];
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
