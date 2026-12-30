import { ContractViolation, JsonReader } from '../api/json-reader';

export const AUDIO_CHANNELS = ['music', 'sfx', 'voice'] as const;
export type AudioChannel = (typeof AUDIO_CHANNELS)[number];
export const MAX_VOLUME = 100;
export type Volume = number & { readonly __brand: 'Volume' };

export function isVolume(value: number): value is Volume {
  return Number.isInteger(value) && value >= 0 && value <= MAX_VOLUME;
}

interface ChannelSetting {
  readonly volume: Volume;
  readonly muted: boolean;
}

export interface AudioSettings {
  readonly masterMuted: boolean;
  readonly channels: Readonly<Record<AudioChannel, ChannelSetting>>;
}

export type AudioStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;
export const AUDIO_STORAGE_KEY = 'meowmeta.audio.v1';
export const LEGACY_SFX_STORAGE_KEY = 'meowmeta.sfx';
const LEGACY_SFX_OFF = 'off';

function defaultChannel(volume: number): ChannelSetting {
  if (!isVolume(volume)) throw new Error(`default volume ${volume} is not in 0..${MAX_VOLUME}`);
  return { volume, muted: false };
}

export const DEFAULT_AUDIO_SETTINGS: AudioSettings = {
  masterMuted: false,
  channels: { music: defaultChannel(50), sfx: defaultChannel(80), voice: defaultChannel(80) },
};

function orDefault<T>(read: () => T, fallback: T): T {
  try {
    return read();
  } catch (error) {
    if (error instanceof ContractViolation) return fallback;
    throw error;
  }
}

function jsonOf(stored: string): unknown {
  try {
    return JSON.parse(stored);
  } catch (error) {
    if (error instanceof SyntaxError) return undefined;
    throw error;
  }
}

function channelSetting(field: JsonReader): ChannelSetting {
  return {
    volume: field.field('volume').brandedInt(isVolume, `an integer in 0..${MAX_VOLUME}`),
    muted: field.field('muted').boolean(),
  };
}

export function parseAudioSettings(stored: string | null): AudioSettings {
  if (stored === null) return DEFAULT_AUDIO_SETTINGS;
  return orDefault(() => {
    const root = new JsonReader(jsonOf(stored));
    const masterMuted = root.field('masterMuted').boolean();
    const channels = root.field('channels');
    const channel = (name: AudioChannel): ChannelSetting => {
      const field = channels.field(name);
      return orDefault(() => channelSetting(field), DEFAULT_AUDIO_SETTINGS.channels[name]);
    };
    return {
      masterMuted,
      channels: { music: channel('music'), sfx: channel('sfx'), voice: channel('voice') },
    };
  }, DEFAULT_AUDIO_SETTINGS);
}

export function saveAudioSettings(storage: AudioStorage, settings: AudioSettings): void {
  storage.setItem(AUDIO_STORAGE_KEY, JSON.stringify(settings));
}

export function loadAudioSettings(storage: AudioStorage): AudioSettings {
  const settings = parseAudioSettings(storage.getItem(AUDIO_STORAGE_KEY));
  const legacy = storage.getItem(LEGACY_SFX_STORAGE_KEY);
  if (legacy === null) return settings;
  storage.removeItem(LEGACY_SFX_STORAGE_KEY);
  if (legacy !== LEGACY_SFX_OFF) return settings;
  const muted: AudioSettings = { ...settings, masterMuted: true };
  saveAudioSettings(storage, muted);
  return muted;
}

export function isAudible(
  { masterMuted, channels }: AudioSettings,
  channel: AudioChannel,
): boolean {
  return !masterMuted && !channels[channel].muted;
}

export function channelGain(settings: AudioSettings, channel: AudioChannel): number {
  return isAudible(settings, channel) ? settings.channels[channel].volume / MAX_VOLUME : 0;
}

export function withChannel(
  settings: AudioSettings,
  channel: AudioChannel,
  change: Partial<ChannelSetting>,
): AudioSettings {
  return {
    ...settings,
    channels: { ...settings.channels, [channel]: { ...settings.channels[channel], ...change } },
  };
}
