import type { Page } from '@playwright/test';
import {
  AUDIO_STORAGE_KEY,
  isVolume,
  withChannel,
  type AudioChannel,
  type AudioSettings,
  type Volume,
} from '../../src/app/audio/audio-settings';
import type { CueId } from '../../src/app/audio/audio-manifest';
import {
  fileCueJson,
  foleyCueIds,
  synthManifest,
  type ManifestJson,
} from '../../src/app/audio/testing/manifest-fixture';

const MANIFEST_ROUTE = '**/assets/audio/audio-manifest.json';
const WAV_RATE = 8000;
const WAV_HEADER_BYTES = 44;
const PCM_FORMAT = 1;
const MONO = 1;
const BYTES_PER_SAMPLE = 2;

export async function serveManifest(
  page: Page,
  manifest: ManifestJson = synthManifest(),
): Promise<void> {
  await page.route(MANIFEST_ROUTE, (route) => route.fulfill({ json: manifest }));
}

export function wavFile(durationMs: number): Buffer {
  const samples = Math.round((durationMs * WAV_RATE) / 1000);
  const dataBytes = samples * BYTES_PER_SAMPLE;
  const wav = Buffer.alloc(WAV_HEADER_BYTES + dataBytes);
  wav.write('RIFF', 0, 'ascii');
  wav.writeUInt32LE(WAV_HEADER_BYTES - 8 + dataBytes, 4);
  wav.write('WAVEfmt ', 8, 'ascii');
  wav.writeUInt32LE(16, 16);
  wav.writeUInt16LE(PCM_FORMAT, 20);
  wav.writeUInt16LE(MONO, 22);
  wav.writeUInt32LE(WAV_RATE, 24);
  wav.writeUInt32LE(WAV_RATE * BYTES_PER_SAMPLE, 28);
  wav.writeUInt16LE(BYTES_PER_SAMPLE, 32);
  wav.writeUInt16LE(8 * BYTES_PER_SAMPLE, 34);
  wav.write('data', 36, 'ascii');
  wav.writeUInt32LE(dataBytes, 40);
  for (let sample = 0; sample < samples; sample++) {
    const value = Math.round(8000 * Math.sin((2 * Math.PI * 440 * sample) / WAV_RATE));
    wav.writeInt16LE(value, WAV_HEADER_BYTES + sample * BYTES_PER_SAMPLE);
  }
  return wav;
}

/** Serves every request under `assets/audio/<folder>/` and returns the paths asked for, in order. */
export async function serveAudioFiles(
  page: Page,
  bodyOf: (path: string) => Buffer | undefined,
): Promise<string[]> {
  const requested: string[] = [];
  await page.route(/\/assets\/audio\/(music|sfx|voice)\//, (route) => {
    const path = new URL(route.request().url()).pathname.replace('/assets/audio/', '');
    requested.push(path);
    const body = bodyOf(path);
    return body === undefined
      ? route.fulfill({ status: 404, body: 'missing' })
      : route.fulfill({ status: 200, contentType: 'audio/wav', body });
  });
  return requested;
}

const SFX_FILE_FIRST_MS = 40;
const SFX_FILE_STEP_MS = 5;

export interface SfxFiles {
  readonly manifest: ManifestJson;
  readonly msOfPath: ReadonlyMap<string, number>;
  readonly cueIdOfMs: ReadonlyMap<number, CueId>;
}

/** Every foley cue, `sfx.coin` and `sfx.misplace` as a FILE of its own length, so a buffer's duration names its cue. */
export function sfxFileManifest(): SfxFiles {
  const cueIds: CueId[] = [...foleyCueIds(2), 'sfx.coin', 'sfx.misplace'];
  const files = cueIds.map((cueId, index) => ({
    cueId,
    path: `sfx/${cueId.toLowerCase().replaceAll('.', '-')}.ogg`,
    ms: SFX_FILE_FIRST_MS + index * SFX_FILE_STEP_MS,
  }));
  const base = synthManifest();
  return {
    manifest: {
      ...base,
      cues: {
        ...base.cues,
        ...Object.fromEntries(files.map(({ cueId, path }) => [cueId, fileCueJson(cueId, path)])),
      },
    },
    msOfPath: new Map(files.map(({ path, ms }) => [path, ms])),
    cueIdOfMs: new Map(files.map(({ cueId, ms }) => [ms, cueId])),
  };
}

/** Serves the manifest and the files of `sfxFileManifest`. */
export async function serveSfxFiles(page: Page, files: SfxFiles): Promise<void> {
  await serveManifest(page, files.manifest);
  await serveAudioFiles(page, (path) => {
    const ms = files.msOfPath.get(path);
    return ms === undefined ? undefined : wavFile(ms);
  });
}

/** Resolves once the page has decoded every file of `sfxFileManifest`, which starts at the first gesture. */
export async function sfxFilesDecoded(page: Page, files: SfxFiles): Promise<void> {
  await page.waitForFunction(
    (count) => window.audioProbe.decodesDone >= count,
    files.msOfPath.size,
  );
}

function volumeOf(value: number): Volume {
  if (!isVolume(value)) throw new Error(`${value} is not a volume`);
  return value;
}

export const DISTINCT_VOLUMES: AudioSettings = {
  masterMuted: false,
  channels: {
    music: { volume: volumeOf(50), muted: false },
    sfx: { volume: volumeOf(70), muted: false },
    voice: { volume: volumeOf(90), muted: false },
  },
};

export function withMuted(settings: AudioSettings, muted: 'master' | AudioChannel): AudioSettings {
  return muted === 'master'
    ? { ...settings, masterMuted: true }
    : withChannel(settings, muted, { muted: true });
}

/** Stores `settings` before the app starts, only when the page has no audio settings yet. */
export async function seedAudioSettings(
  page: Page,
  settings: AudioSettings = DISTINCT_VOLUMES,
): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, value);
    },
    [AUDIO_STORAGE_KEY, JSON.stringify(settings)] as const,
  );
}
