import { NAMED_CUE_IDS, parseAudioManifest, readAudioManifest } from './audio-manifest';
import {
  fileCueJson,
  foleyCueIds,
  synthCueJson,
  synthManifest,
  withCue,
  withoutCue,
} from './testing/manifest-fixture';

const GDD_EXAMPLE_CUES = {
  'music.shop': {
    source: 'FILE',
    channel: 'music',
    path: 'music/shop.mp3',
    gainPermille: 800,
    loopStartMs: 0,
    loopEndMs: 96000,
    license: 'CC0',
    sourceUrl: 'https://opengameart.org/content/town-theme-rpg',
  },
  'foley.METAL.HANDLE.0': {
    source: 'FILE',
    channel: 'sfx',
    path: 'sfx/foley/metal-handle-0.ogg',
    gainPermille: 1000,
    license: 'CC0',
    sourceUrl: 'https://kenney.nl/assets/rpg-audio',
  },
  'voice.cageMeow': {
    source: 'SYNTH_PLACEHOLDER',
    channel: 'voice',
    gainPermille: 700,
    synth: { wave: 'SINE', stepMs: 80, notesHz: [620, 780] },
    reason: 'Chưa có file mèo kêu có license đã kiểm',
  },
} as const;

function withGddExample() {
  const base = synthManifest();
  return { ...base, cues: { ...base.cues, ...GDD_EXAMPLE_CUES } };
}

const reasonOf = (json: unknown) => {
  const read = readAudioManifest(json);
  return read.kind === 'BROKEN' ? read.reason : undefined;
};

describe('parseAudioManifest', () => {
  it('reads the 8 named cues and 2 foley variants per material and group', () => {
    const { cues } = parseAudioManifest(synthManifest());
    expect([...cues.keys()]).toEqual([...NAMED_CUE_IDS, ...foleyCueIds(2)]);
    expect(cues.size).toBe(8 + 9 * 2 * 2);
  });

  it('reads the 3 cues of the GDD 7.1.1 example into the FILE and SYNTH_PLACEHOLDER variants', () => {
    const { cues } = parseAudioManifest(withGddExample());
    expect(cues.get('music.shop')).toEqual({
      source: 'FILE',
      channel: 'music',
      path: 'music/shop.mp3',
      gainPermille: 800,
      license: 'CC0',
      sourceUrl: 'https://opengameart.org/content/town-theme-rpg',
      attribution: undefined,
      loop: { startMs: 0, endMs: 96000 },
    });
    expect(cues.get('foley.METAL.HANDLE.0')).toMatchObject({
      source: 'FILE',
      path: 'sfx/foley/metal-handle-0.ogg',
      loop: undefined,
    });
    expect(cues.get('voice.cageMeow')).toEqual({
      source: 'SYNTH_PLACEHOLDER',
      channel: 'voice',
      gainPermille: 700,
      synth: { wave: 'SINE', stepMs: 80, notesHz: [620, 780] },
      reason: 'Chưa có file mèo kêu có license đã kiểm',
    });
  });

  it('accepts a third foley variant and a rest note', () => {
    const third = withCue(
      synthManifest(),
      'foley.WOOD.IMPACT.2',
      synthCueJson('foley.WOOD.IMPACT.2', 120),
    );
    const rest = withCue(third, 'sfx.coin', {
      ...synthCueJson('sfx.coin', 80),
      synth: { wave: 'NOISE', stepMs: 40, notesHz: [0, 2000, 40] },
    });
    expect(parseAudioManifest(rest).cues.size).toBe(8 + 9 * 2 * 2 + 1);
  });
});

describe('readAudioManifest names what is wrong with a broken manifest', () => {
  it('a missing named cue id', () => {
    expect(reasonOf(withoutCue(synthManifest(), 'music.lose'))).toContain('$.cues.music.lose');
  });

  it('a foley group with 1 variant, or with a gap', () => {
    expect(reasonOf(withoutCue(synthManifest(), 'foley.GLASS.HANDLE.1'))).toContain(
      '$.cues.foley.GLASS.HANDLE.1',
    );
    const gap = withCue(
      synthManifest(),
      'foley.CAT.IMPACT.3',
      synthCueJson('foley.CAT.IMPACT.3', 120),
    );
    expect(reasonOf(gap)).toContain('$.cues.foley.CAT.IMPACT.2');
  });

  it('a fourth foley variant', () => {
    const three = withCue(
      synthManifest(),
      'foley.CAT.IMPACT.2',
      synthCueJson('foley.CAT.IMPACT.2', 120),
    );
    const four = withCue(three, 'foley.CAT.IMPACT.3', synthCueJson('foley.CAT.IMPACT.3', 124));
    expect(reasonOf(four)).toContain('$.cues.foley.CAT.IMPACT.3');
  });

  it.each(['music.title', 'foley.PLASTIC.HANDLE.0', 'foley.METAL.DROP.0', 'foley.METAL.HANDLE.01'])(
    'the unknown cue id %s',
    (cueId) => {
      const base = synthManifest();
      const strange = { ...base, cues: { ...base.cues, [cueId]: synthCueJson('sfx.coin', 80) } };
      expect(reasonOf(strange)).toContain(cueId);
    },
  );

  it.each([
    ['not an object', 'nope'],
    ['another version', { ...synthManifest(), version: 2 }],
    [
      'a cue on the wrong channel',
      withCue(synthManifest(), 'sfx.coin', fileCueJson('voice.cageMeow', 'voice/coin.ogg')),
    ],
    [
      'a path outside its channel folder',
      withCue(synthManifest(), 'sfx.coin', fileCueJson('sfx.coin', 'music/coin.ogg')),
    ],
    [
      'a gain above 1000',
      withCue(synthManifest(), 'sfx.coin', { ...synthCueJson('sfx.coin', 80), gainPermille: 1001 }),
    ],
    [
      'a loop without loop points',
      withCue(synthManifest(), 'music.shop', fileCueJson('music.shop', 'music/shop.ogg')),
    ],
    [
      'a loop that ends before it starts',
      withCue(synthManifest(), 'music.shop', {
        ...fileCueJson('music.shop', 'music/shop.ogg'),
        loopStartMs: 500,
        loopEndMs: 500,
      }),
    ],
    [
      'loop points on a stinger',
      withCue(synthManifest(), 'music.win', {
        ...fileCueJson('music.win', 'music/win.ogg'),
        loopStartMs: 0,
        loopEndMs: 500,
      }),
    ],
    [
      'CC-BY-4.0 outside the music channel',
      withCue(synthManifest(), 'sfx.coin', {
        ...fileCueJson('sfx.coin', 'sfx/coin.ogg'),
        license: 'CC-BY-4.0',
        attribution: 'A',
      }),
    ],
    [
      'CC-BY-4.0 without an attribution',
      withCue(synthManifest(), 'music.win', {
        ...fileCueJson('music.win', 'music/win.ogg'),
        license: 'CC-BY-4.0',
      }),
    ],
    [
      'a SYNTH_PLACEHOLDER with a path',
      withCue(synthManifest(), 'sfx.coin', {
        ...synthCueJson('sfx.coin', 80),
        path: 'sfx/coin.ogg',
      }),
    ],
    [
      'a note below 40 Hz',
      withCue(synthManifest(), 'sfx.coin', {
        ...synthCueJson('sfx.coin', 80),
        synth: { wave: 'SINE', stepMs: 40, notesHz: [39] },
      }),
    ],
    [
      '33 notes',
      withCue(synthManifest(), 'sfx.coin', {
        ...synthCueJson('sfx.coin', 80),
        synth: { wave: 'SINE', stepMs: 40, notesHz: Array.from({ length: 33 }, () => 440) },
      }),
    ],
  ])('%s', (_, json) => {
    expect(readAudioManifest(json).kind).toBe('BROKEN');
  });

  it('accepts CC-BY-4.0 with an attribution on the music channel', () => {
    const attributed = withCue(synthManifest(), 'music.win', {
      ...fileCueJson('music.win', 'music/win.ogg'),
      license: 'CC-BY-4.0',
      attribution: 'Someone',
    });
    expect(readAudioManifest(attributed).kind).toBe('OK');
  });
});
