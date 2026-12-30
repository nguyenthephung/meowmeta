import { FX_WAVES, MATERIALS, type Material } from '../api/contract';
import { PERMILLE } from '../api/contract-limits';
import { ContractViolation, JsonReader } from '../api/json-reader';
import type { AudioChannel } from './audio-settings';
import type { Synth } from './synth';

const LOOP_CUE_IDS = ['music.menu', 'music.shop', 'music.battle'] as const;
export const STINGER_CUE_IDS = ['music.win', 'music.lose'] as const;

export const NAMED_CUE_IDS = [
  ...LOOP_CUE_IDS,
  ...STINGER_CUE_IDS,
  'sfx.coin',
  'sfx.misplace',
  'voice.cageMeow',
] as const;

export const FOLEY_GROUPS = ['HANDLE', 'IMPACT'] as const;
const FOLEY_VARIANTS = { min: 2, max: 3 } as const;
export type LoopCueId = (typeof LOOP_CUE_IDS)[number];
export type StingerCueId = (typeof STINGER_CUE_IDS)[number];
export type NamedCueId = (typeof NAMED_CUE_IDS)[number];
export type FoleyGroup = (typeof FOLEY_GROUPS)[number];
export type FoleyCueId = `foley.${Material}.${FoleyGroup}.${number}`;
export type CueId = NamedCueId | FoleyCueId;

interface FoleyCue {
  readonly material: Material;
  readonly group: FoleyGroup;
  readonly variant: number;
}

const LICENSES = ['CC0', 'CC-BY-4.0'] as const;
type AudioPath = string & { readonly __brand: 'AudioPath' };

interface LoopPoints {
  readonly startMs: number;
  readonly endMs: number;
}

interface CueLevel {
  readonly channel: AudioChannel;
  readonly gainPermille: number;
}

export type FileCue = CueLevel & {
  readonly source: 'FILE';
  readonly path: AudioPath;
  readonly license: (typeof LICENSES)[number];
  readonly sourceUrl: string;
  readonly attribution: string | undefined;
  readonly loop: LoopPoints | undefined;
};

type SynthCue = CueLevel & {
  readonly source: 'SYNTH_PLACEHOLDER';
  readonly synth: Synth;
  readonly reason: string;
};

export type Cue = FileCue | SynthCue;

export interface AudioManifest {
  readonly cues: ReadonlyMap<CueId, Cue>;
}

export type ManifestRead =
  | { readonly kind: 'OK'; readonly manifest: AudioManifest }
  | { readonly kind: 'BROKEN'; readonly reason: string };
const MANIFEST_VERSION = 1;
const MANIFEST_KEYS = ['$schema', 'version', 'cues'];
const FILE_CUE_KEYS = [
  'source',
  'channel',
  'path',
  'gainPermille',
  'license',
  'sourceUrl',
  'attribution',
  'loopStartMs',
  'loopEndMs',
];
const SYNTH_CUE_KEYS = ['source', 'channel', 'gainPermille', 'synth', 'reason'];
const SYNTH_KEYS = ['wave', 'stepMs', 'notesHz'];
const HTTPS_URL = /^https:\/\//;
const FILE_FORMATS: Readonly<Record<AudioChannel, string>> = {
  music: 'ogg|mp3',
  sfx: 'ogg',
  voice: 'ogg',
};
const MAX_LOOP_MS = 3_600_000;
const SYNTH_STEP_MS = { min: 40, max: 2000 } as const;
const SYNTH_NOTE_HZ = { min: 40, max: 2000 } as const;
const SYNTH_NOTES = { min: 1, max: 32 } as const;
const REST_HZ = 0;

const FOLEY_ID = new RegExp(
  `^foley\\.(${MATERIALS.join('|')})\\.(${FOLEY_GROUPS.join('|')})\\.(0|[1-9]\\d*)$`,
);

const NAMED: ReadonlySet<string> = new Set(NAMED_CUE_IDS);
const LOOPS: ReadonlySet<string> = new Set(LOOP_CUE_IDS);

export function isCueId(value: string): value is CueId {
  return NAMED.has(value) || FOLEY_ID.test(value);
}

export function foleyCueId({ material, group, variant }: FoleyCue): FoleyCueId {
  return `foley.${material}.${group}.${variant}`;
}

export function foleyCueOf(cueId: CueId): FoleyCue | undefined {
  const match = FOLEY_ID.exec(cueId);
  if (match === null) return undefined;
  const material = MATERIALS.find((candidate) => candidate === match[1]);
  const group = FOLEY_GROUPS.find((candidate) => candidate === match[2]);
  return material === undefined || group === undefined
    ? undefined
    : { material, group, variant: Number(match[3]) };
}

export function foleyVariants(
  { cues }: AudioManifest,
  material: Material,
  group: FoleyGroup,
): number {
  let variants = 0;
  while (cues.has(foleyCueId({ material, group, variant: variants }))) variants++;
  return variants;
}

export function channelOfCue(cueId: CueId): AudioChannel {
  if (cueId.startsWith('music.')) return 'music';
  return cueId.startsWith('voice.') ? 'voice' : 'sfx';
}

function synthOf(field: JsonReader): Synth {
  field.onlyKeys(SYNTH_KEYS);
  const note = (hz: JsonReader): number => {
    const value = hz.int({ min: REST_HZ, max: SYNTH_NOTE_HZ.max });
    return value === REST_HZ ? value : hz.int(SYNTH_NOTE_HZ);
  };
  return {
    wave: field.field('wave').oneOf(FX_WAVES),
    stepMs: field.field('stepMs').int(SYNTH_STEP_MS),
    notesHz: field.field('notesHz').array(note, SYNTH_NOTES),
  };
}

function loopOf(cueId: CueId, field: JsonReader): LoopPoints | undefined {
  if (!LOOPS.has(cueId)) {
    field.field('loopStartMs').absent();
    field.field('loopEndMs').absent();
    return undefined;
  }
  const startMs = field.field('loopStartMs').int({ min: 0, max: MAX_LOOP_MS });
  const endMs = field.field('loopEndMs').int({ min: startMs + 1, max: MAX_LOOP_MS });
  return { startMs, endMs };
}

function pathOf(field: JsonReader, channel: AudioChannel): AudioPath {
  const pattern = new RegExp(`^${channel}/[a-z0-9/-]+\\.(${FILE_FORMATS[channel]})$`);
  const isChannelFile = (path: string): path is AudioPath => pattern.test(path);
  return field.branded(isChannelFile, `a path matching ${pattern.source}`);
}

function fileCue(cueId: CueId, field: JsonReader, level: CueLevel): FileCue {
  field.onlyKeys(FILE_CUE_KEYS);
  const license = field.field('license').oneOf(level.channel === 'music' ? LICENSES : ['CC0']);
  const attribution =
    license === 'CC-BY-4.0'
      ? field.field('attribution').nonEmptyString()
      : field.optional('attribution', (text) => text.nonEmptyString());
  return {
    ...level,
    source: 'FILE',
    path: pathOf(field.field('path'), level.channel),
    license,
    sourceUrl: field.field('sourceUrl').matching(HTTPS_URL),
    attribution,
    loop: loopOf(cueId, field),
  };
}

function cueOf(cueId: CueId, field: JsonReader): Cue {
  const level: CueLevel = {
    channel: field.field('channel').oneOf([channelOfCue(cueId)]),
    gainPermille: field.field('gainPermille').int({ min: 0, max: PERMILLE }),
  };
  const source = field.field('source').oneOf(['FILE', 'SYNTH_PLACEHOLDER']);
  switch (source) {
    case 'FILE':
      return fileCue(cueId, field, level);
    case 'SYNTH_PLACEHOLDER':
      field.onlyKeys(SYNTH_CUE_KEYS);
      return {
        ...level,
        source,
        synth: synthOf(field.field('synth')),
        reason: field.field('reason').nonEmptyString(),
      };
  }
}

function missingCueId(cues: ReadonlyMap<CueId, Cue>): CueId | undefined {
  const missingNamed = NAMED_CUE_IDS.find((cueId) => !cues.has(cueId));
  if (missingNamed !== undefined) return missingNamed;
  for (const material of MATERIALS) {
    for (const group of FOLEY_GROUPS) {
      const variants = [...cues.keys()].filter((cueId) => {
        const foley = foleyCueOf(cueId);
        return foley?.material === material && foley.group === group;
      }).length;
      const expected = Math.max(variants, FOLEY_VARIANTS.min);
      for (let variant = 0; variant < expected; variant++) {
        const cueId = foleyCueId({ material, group, variant });
        if (!cues.has(cueId)) return cueId;
      }
    }
  }
  return undefined;
}

function surplusCueId(cues: ReadonlyMap<CueId, Cue>): CueId | undefined {
  return [...cues.keys()].find((cueId) => (foleyCueOf(cueId)?.variant ?? 0) >= FOLEY_VARIANTS.max);
}

export function parseAudioManifest(json: unknown): AudioManifest {
  const root = new JsonReader(json);
  root.onlyKeys(MANIFEST_KEYS);
  root.optional('$schema', (reference) => reference.string());
  root.field('version').oneOf([MANIFEST_VERSION]);
  const cues = new Map<CueId, Cue>(
    root.field('cues').entries((key, field) => {
      const cueId = new JsonReader(key, field.path).branded(isCueId, 'a known cue id');
      return [cueId, cueOf(cueId, field)];
    }),
  );
  const missing = missingCueId(cues);
  if (missing !== undefined) throw new ContractViolation(`$.cues.${missing}`, 'a cue', undefined);
  const surplus = surplusCueId(cues);
  if (surplus !== undefined) {
    throw new ContractViolation(
      `$.cues.${surplus}`,
      `at most ${FOLEY_VARIANTS.max} variants`,
      surplus,
    );
  }
  return { cues };
}

export function readAudioManifest(json: unknown): ManifestRead {
  try {
    return { kind: 'OK', manifest: parseAudioManifest(json) };
  } catch (error) {
    if (error instanceof ContractViolation) return { kind: 'BROKEN', reason: error.message };
    throw error;
  }
}
