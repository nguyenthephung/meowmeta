import {
  AUDIO_STORAGE_KEY,
  DEFAULT_AUDIO_SETTINGS,
  LEGACY_SFX_STORAGE_KEY,
  channelGain,
  loadAudioSettings,
  parseAudioSettings,
  type AudioStorage,
} from './audio-settings';

function memoryStorage(initial: Readonly<Record<string, string>>): AudioStorage & {
  readonly entries: Map<string, string>;
} {
  const entries = new Map(Object.entries(initial));
  return {
    entries,
    getItem: (key) => entries.get(key) ?? null,
    setItem: (key, value) => void entries.set(key, value),
    removeItem: (key) => void entries.delete(key),
  };
}

const stored = (value: unknown) => JSON.stringify(value);

const CUSTOM = {
  masterMuted: true,
  channels: {
    music: { volume: 20, muted: false },
    sfx: { volume: 0, muted: true },
    voice: { volume: 100, muted: false },
  },
};

describe('parseAudioSettings', () => {
  it('defaults to music 50, sfx 80, voice 80 with nothing muted when the key is absent', () => {
    expect(parseAudioSettings(null)).toEqual({
      masterMuted: false,
      channels: {
        music: { volume: 50, muted: false },
        sfx: { volume: 80, muted: false },
        voice: { volume: 80, muted: false },
      },
    });
  });

  it('keeps a well-formed value', () => {
    expect(parseAudioSettings(stored(CUSTOM))).toEqual(CUSTOM);
  });

  it.each(['{not json', '"off"', 'null', '[]', stored({ channels: CUSTOM.channels })])(
    'falls back to the defaults for %s',
    (broken) => {
      expect(parseAudioSettings(broken)).toEqual(DEFAULT_AUDIO_SETTINGS);
    },
  );

  it.each([150, -1, 12.5, '20'])(
    'resets only the channel whose volume is %s and keeps the others',
    (volume) => {
      const parsed = parseAudioSettings(
        stored({ ...CUSTOM, channels: { ...CUSTOM.channels, music: { volume, muted: true } } }),
      );
      expect(parsed).toEqual({
        ...CUSTOM,
        channels: { ...CUSTOM.channels, music: DEFAULT_AUDIO_SETTINGS.channels.music },
      });
    },
  );

  it('resets only the channel whose muted flag is not a boolean', () => {
    const parsed = parseAudioSettings(
      stored({ ...CUSTOM, channels: { ...CUSTOM.channels, voice: { volume: 30, muted: 'no' } } }),
    );
    expect(parsed.channels.voice).toEqual(DEFAULT_AUDIO_SETTINGS.channels.voice);
    expect(parsed.channels.music).toEqual(CUSTOM.channels.music);
    expect(parsed.masterMuted).toBe(true);
  });
});

describe('loadAudioSettings', () => {
  it('turns meowmeta.sfx = "off" into masterMuted once and removes the old key', () => {
    const storage = memoryStorage({ [LEGACY_SFX_STORAGE_KEY]: 'off' });
    expect(loadAudioSettings(storage)).toEqual({ ...DEFAULT_AUDIO_SETTINGS, masterMuted: true });
    expect(storage.entries.has(LEGACY_SFX_STORAGE_KEY)).toBe(false);
    expect(parseAudioSettings(storage.getItem(AUDIO_STORAGE_KEY)).masterMuted).toBe(true);
    expect(loadAudioSettings(storage).masterMuted).toBe(true);
  });

  it('keeps the stored channel volumes when it migrates the old key', () => {
    const storage = memoryStorage({
      [LEGACY_SFX_STORAGE_KEY]: 'off',
      [AUDIO_STORAGE_KEY]: stored({ ...CUSTOM, masterMuted: false }),
    });
    expect(loadAudioSettings(storage)).toEqual(CUSTOM);
  });

  it('only removes the old key when its value is not "off"', () => {
    const storage = memoryStorage({ [LEGACY_SFX_STORAGE_KEY]: 'on' });
    expect(loadAudioSettings(storage)).toEqual(DEFAULT_AUDIO_SETTINGS);
    expect([...storage.entries.keys()]).toEqual([]);
  });
});

describe('channelGain', () => {
  it('is volume / 100, and 0 when the channel or the master is muted', () => {
    const settings = parseAudioSettings(stored({ ...CUSTOM, masterMuted: false }));
    expect(channelGain(settings, 'music')).toBe(0.2);
    expect(channelGain(settings, 'sfx')).toBe(0);
    expect(channelGain(settings, 'voice')).toBe(1);
    expect(channelGain({ ...settings, masterMuted: true }, 'voice')).toBe(0);
  });
});
