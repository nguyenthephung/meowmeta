import { MATERIALS } from '../../api/contract';
import { FOLEY_GROUPS, NAMED_CUE_IDS, channelOfCue, foleyCueId } from '../audio-manifest';
import type { CueId, NamedCueId } from '../audio-manifest';

export type CueJson = Readonly<Record<string, unknown>>;

export interface ManifestJson {
  readonly version: number;
  readonly cues: Readonly<Record<string, CueJson>>;
}

const FIXTURE_NOTE_HZ = 220;

export const FIXTURE_DURATION_MS: Readonly<Record<NamedCueId, number>> = {
  'music.menu': 2000,
  'music.shop': 2200,
  'music.battle': 2400,
  'music.win': 600,
  'music.lose': 900,
  'sfx.coin': 80,
  'sfx.misplace': 90,
  'voice.cageMeow': 100,
};

const FIXTURE_NOTES = 2;
const FOLEY_FIRST_STEP_MS = 60;
export const FIXTURE_GAIN_PERMILLE = 800;

export function synthCueJson(cueId: CueId, durationMs: number): CueJson {
  return {
    source: 'SYNTH_PLACEHOLDER',
    channel: channelOfCue(cueId),
    gainPermille: FIXTURE_GAIN_PERMILLE,
    synth: {
      wave: 'SINE',
      stepMs: durationMs / FIXTURE_NOTES,
      notesHz: Array.from({ length: FIXTURE_NOTES }, () => FIXTURE_NOTE_HZ),
    },
    reason: 'fixture',
  };
}

export function fileCueJson(cueId: CueId, path: string): CueJson {
  return {
    source: 'FILE',
    channel: channelOfCue(cueId),
    path,
    gainPermille: FIXTURE_GAIN_PERMILLE,
    license: 'CC0',
    sourceUrl: 'https://example.test/fixture',
  };
}

export function foleyCueIds(variants: number): CueId[] {
  return MATERIALS.flatMap((material) =>
    FOLEY_GROUPS.flatMap((group) =>
      Array.from({ length: variants }, (_, variant) => foleyCueId({ material, group, variant })),
    ),
  );
}

export function synthManifest(): ManifestJson {
  const named = NAMED_CUE_IDS.map(
    (cueId) => [cueId, synthCueJson(cueId, FIXTURE_DURATION_MS[cueId])] as const,
  );
  const foley = foleyCueIds(2).map(
    (cueId, index) => [cueId, synthCueJson(cueId, (FOLEY_FIRST_STEP_MS + index) * 2)] as const,
  );
  return { version: 1, cues: Object.fromEntries([...named, ...foley]) };
}

export function withCue(manifest: ManifestJson, cueId: CueId, cue: CueJson): ManifestJson {
  return { ...manifest, cues: { ...manifest.cues, [cueId]: cue } };
}

export function withoutCue(manifest: ManifestJson, cueId: CueId): ManifestJson {
  return {
    ...manifest,
    cues: Object.fromEntries(Object.entries(manifest.cues).filter(([key]) => key !== cueId)),
  };
}
