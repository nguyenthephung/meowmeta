import type { BattleEvent, EventOf } from '../api/battle-replay';
import type { ItemCode } from '../api/contract';
import type { DamageVisual } from '../catalog/catalog-parser';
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
export interface SfxSource {
  readonly tick: number;
  readonly family: SfxFamily;
}
export interface SfxCue extends SfxSource {
  readonly step: number;
  readonly pitchRatio: number;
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

function attackFamilies(event: EventOf<'AttackResolved'>): SfxFamily[] {
  if (event.isMissed) return [];
  return [
    event.isCrit ? 'CRIT' : 'HIT',
    ...(event.blockAbsorbed > 0 ? (['BLOCK'] as const) : []),
    ...(event.vampirismHealed > 0 ? (['VAMPIRISM'] as const) : []),
    ...(event.thornsReflected > 0 ? (['THORNS'] as const) : []),
    ...(event.divineShieldBroken ? (['DIVINE_SHIELD'] as const) : []),
  ];
}

function familiesOf(
  event: BattleEvent,
  visualOf: (code: ItemCode) => DamageVisual | undefined,
): readonly SfxFamily[] {
  switch (event.type) {
    case 'AttackResolved':
      return attackFamilies(event);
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
      const visual = visualOf(event.itemCode);
      return visual === undefined ? [] : [visual];
    }
    default:
      return [];
  }
}

export function sfxSources(
  events: readonly BattleEvent[],
  visualOf: (code: ItemCode) => DamageVisual | undefined,
): readonly SfxSource[] {
  return events.flatMap((event) =>
    familiesOf(event, visualOf).map((family) => ({ tick: event.tick, family })),
  );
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
  const previous = new Map<SfxFamily, { readonly tick: number; readonly step: number }>();
  const cues: SfxCue[] = [];
  for (const { tick, family } of sources) {
    if (tick > toTick) break;
    const last = previous.get(family);
    const step = last !== undefined && tick - last.tick <= CHAIN_GAP_TICKS ? last.step + 1 : 0;
    previous.set(family, { tick, step });
    if (tick >= fromTick) cues.push({ tick, family, step, pitchRatio: chainPitchRatio(step) });
  }
  return cues;
}

export function frameVoices(cues: readonly SfxCue[], speed: Speed): readonly SfxCue[] {
  const seen = new Set<string>();
  const kept =
    speed === MERGING_SPEED
      ? cues.filter(({ tick, family }) => {
          const key = `${tick}:${family}`;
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
