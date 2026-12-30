import { realCatalog } from '../../testing/catalog-fixture';
import { goldenReplay } from '../../testing/replay-fixture';
import { MATERIALS, isRunId, type Material } from '../api/contract';
import { foleyCueOf, foleyVariants, parseAudioManifest, type FoleyGroup } from './audio-manifest';
import {
  FOLEY_TABLE,
  SHOP_FOLEY_ACTIONS,
  ShopRoundFoleyCounter,
  foleyCue,
  type FoleyAction,
  type FoleyVariants,
} from './foley';
import { sfxCues, sfxSources } from './sfx-cues';
import { fileCueJson, foleyCueIds, synthManifest, withCue } from './testing/manifest-fixture';

const always =
  (count: number): FoleyVariants =>
  () =>
    count;
const variantOf = (index: number, variants: FoleyVariants): number | undefined =>
  foleyCueOf(foleyCue('METAL', 'PLACE', index, variants).cueId)?.variant;

describe('foleyCue', () => {
  it('walks a group of 3 variants as 0, 1, 2, 0', () => {
    expect([0, 1, 2, 3].map((index) => variantOf(index, always(3)))).toEqual([0, 1, 2, 0]);
  });
  it('walks a group of 2 variants as 0, 1, 0, 1', () => {
    expect([0, 1, 2, 3].map((index) => variantOf(index, always(2)))).toEqual([0, 1, 0, 1]);
  });
  it('asks for the variant count of its own material and group', () => {
    const asked: [Material, FoleyGroup][] = [];
    const variants: FoleyVariants = (material, group) => {
      asked.push([material, group]);
      return material === 'GLASS' && group === 'IMPACT' ? 3 : 2;
    };
    expect(foleyCue('GLASS', 'HIT', 5, variants).cueId).toBe('foley.GLASS.IMPACT.2');
    expect(foleyCue('GLASS', 'SELL', 5, variants).cueId).toBe('foley.GLASS.HANDLE.1');
    expect(asked).toEqual([
      ['GLASS', 'IMPACT'],
      ['GLASS', 'HANDLE'],
    ]);
  });
  it.each<[FoleyAction, FoleyGroup, number, number, string | undefined]>([
    ['PICK_UP', 'HANDLE', 1.12, 0.7, undefined],
    ['PLACE', 'HANDLE', 0.94, 1, undefined],
    ['MISPLACE', 'HANDLE', 0.8, 0.8, 'sfx.misplace'],
    ['SELL', 'HANDLE', 1, 0.9, 'sfx.coin'],
    ['HIT', 'IMPACT', 1, 1, undefined],
  ])(
    '%s plays the %s group at rate %d and gain %d with companion %s (GDD 7.1.1)',
    (action, group, playbackRate, gain, companion) => {
      for (const material of MATERIALS) {
        expect(foleyCue(material, action, 0, always(2))).toEqual({
          cueId: `foley.${material}.${group}.0`,
          playbackRate,
          gain,
          companion,
        });
      }
    },
  );
  it('covers the 5 actions of the GDD table and no other', () => {
    expect(Object.keys(FOLEY_TABLE)).toEqual([...SHOP_FOLEY_ACTIONS, 'HIT']);
  });
});

describe('foleyVariants', () => {
  it('counts the variants each group has in the manifest', () => {
    const third = 'foley.WOOD.IMPACT.2';
    const manifest = parseAudioManifest(
      withCue(synthManifest(), third, fileCueJson(third, 'sfx/foley/wood-impact-2.ogg')),
    );
    expect(foleyVariants(manifest, 'WOOD', 'IMPACT')).toBe(3);
    expect(foleyVariants(manifest, 'WOOD', 'HANDLE')).toBe(2);
  });
});

describe('a replay run twice', () => {
  const manifest = parseAudioManifest({
    version: 1,
    cues: {
      ...synthManifest().cues,
      ...Object.fromEntries(
        foleyCueIds(3).map((cueId) => [
          cueId,
          fileCueJson(cueId, `sfx/foley/${cueId.toLowerCase().replaceAll('.', '-')}.ogg`),
        ]),
      ),
    },
  });
  const replay = goldenReplay('emo-vs-tech');
  const lastTick = replay.events.at(-1)?.tick ?? 0;
  function impactFiles(): [number, string][] {
    const sources = sfxSources(replay.events, (code) => realCatalog.items.get(code));
    return sfxCues(sources, 0, lastTick).flatMap((cue): [number, string][] => {
      if (cue.family !== 'IMPACT') return [];
      const { cueId } = foleyCue(cue.material, 'HIT', cue.eventIndex, (material, group) =>
        foleyVariants(manifest, material, group),
      );
      const file = manifest.cues.get(cueId);
      if (file?.source !== 'FILE') throw new Error(`${cueId} is not a file cue of the fixture`);
      return [[cue.tick, file.path]];
    });
  }
  it('gives the same (tick, file) list, one file per attack that landed', () => {
    const first = impactFiles();
    const landed = replay.events.filter(
      (event) => event.type === 'AttackResolved' && !event.isMissed,
    );
    expect(landed.length).toBeGreaterThan(0);
    expect(first).toHaveLength(landed.length);
    expect(new Set(first.map(([, file]) => file)).size).toBeGreaterThan(1);
    expect(impactFiles()).toEqual(first);
  });
});

describe('ShopRoundFoleyCounter', () => {
  const runId = '0b6d2c1e-8f3a-4e5b-9a7c-1d2e3f4a5b6c';
  const otherRunId = '7f9a3c52-1d4e-4b8a-9c3f-2e6d8b1a0c47';
  if (!isRunId(runId) || !isRunId(otherRunId)) throw new Error('fixture run ids must be UUIDs');
  it('counts the foley actions of a Round from 0', () => {
    const index = new ShopRoundFoleyCounter();
    const round = { runId, round: 3 };
    expect([index.next(round), index.next(round), index.next(round)]).toEqual([0, 1, 2]);
  });
  it('starts again from 0 in the next Round and in another run', () => {
    const index = new ShopRoundFoleyCounter();
    index.next({ runId, round: 3 });
    index.next({ runId, round: 3 });
    expect(index.next({ runId, round: 4 })).toBe(0);
    expect(index.next({ runId, round: 4 })).toBe(1);
    expect(index.next({ runId: otherRunId, round: 4 })).toBe(0);
  });
});
