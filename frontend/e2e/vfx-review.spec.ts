import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import type { Schemas } from '../src/app/api/contract';
import { goldenBattle, type GoldenName } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors } from './support/run-flow';
const REVIEW_DIR = process.env['REVIEW_DIR'];
const LEAD_IN_TICKS = 6;
const CLIP_TICKS = 12;
const FAST_FORWARD_FROM_TICK = 10;
const RAW_VIDEO_DIR = '/tmp/e2e/t6-raw-video';
const REPO_ITEMS = join(__dirname, '..', '..', 'catalog', 'items.json');
type GoldenEvent = Schemas['BattleEvent'];
interface Clip {
  readonly system: string;
  readonly golden: GoldenName;
  readonly shows: (event: GoldenEvent) => boolean;
}
const gained = (status: string) => (event: GoldenEvent) =>
  event.type === 'StatusChanged' && event.statusType === status && event.delta > 0;
const triggered = (code: string) => (event: GoldenEvent) =>
  event.type === 'ItemTriggered' && event.itemCode === code;
const CLIPS: readonly Clip[] = [
  { system: 'burn', golden: 'zero-day-vs-supreme-gigachad', shows: gained('BURN') },
  { system: 'poison', golden: 'emo-vs-tech', shows: gained('POISON') },
  {
    system: 'heal',
    golden: 'overclocker-vs-immortal-hat',
    shows: (event) => event.type === 'HeroHealed',
  },
  {
    system: 'vampirism',
    golden: 'zero-day-vs-supreme-gigachad',
    shows: (event) => event.type === 'AttackResolved' && event.vampirismHealed > 0,
  },
  { system: 'block', golden: 'overclocker-vs-immortal-hat', shows: gained('BLOCK') },
  {
    system: 'thorns',
    golden: 'overclocker-vs-immortal-hat',
    shows: (event) => event.type === 'AttackResolved' && event.thornsReflected > 0,
  },
  { system: 'cold', golden: 'emo-vs-tech', shows: gained('COLD') },
  {
    system: 'frost',
    golden: 'zero-day-vs-supreme-gigachad',
    shows: (event) => event.type === 'ItemFrozen',
  },
  {
    system: 'divine-shield',
    golden: 'overclocker-vs-immortal-hat',
    shows: (event) => event.type === 'AttackResolved' && event.divineShieldBroken,
  },
  {
    system: 'revive',
    golden: 'zero-day-vs-supreme-gigachad',
    shows: (event) => event.type === 'HeroRevived',
  },
  {
    system: 'laser',
    golden: 'zero-day-vs-supreme-gigachad',
    shows: triggered('GALAXY_NYAN_CAT'),
  },
  {
    system: 'lightning',
    golden: 'zero-day-vs-supreme-gigachad',
    shows: triggered('ELECTRIC_FEATHER_DUSTER'),
  },
];
function clipTicks({ golden, shows, system }: Clip): {
  readonly from: number;
  readonly to: number;
} {
  const { events } = goldenBattle(golden);
  const event = events.find(shows);
  const lastTick = events.at(-1)?.tick;
  if (event === undefined || lastTick === undefined)
    throw new Error(`${golden} never shows ${system}`);
  return { from: event.tick, to: Math.min(event.tick + CLIP_TICKS, lastTick) };
}
async function withWorkingTreeItems(page: Page): Promise<void> {
  const items = JSON.parse(readFileSync(REPO_ITEMS, 'utf8'));
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch();
    return route.fulfill({ response, json: { ...(await response.json()), items } });
  });
}
test.describe('VFX review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test.use({ reducedMotion: 'no-preference' });
  for (const clip of CLIPS) {
    test(`records ${clip.system}`, async ({ browser }) => {
      test.setTimeout(45_000);
      const context = await browser.newContext({
        viewport: { width: 1280, height: 720 },
        reducedMotion: 'no-preference',
        recordVideo: { dir: RAW_VIDEO_DIR, size: { width: 1280, height: 720 } },
      });
      const page = await context.newPage();
      const errors = collectErrors(page);
      await withWorkingTreeItems(page);
      await fightGolden(page, clip.golden);
      const { from, to } = clipTicks(clip);
      if (from > FAST_FORWARD_FROM_TICK) {
        await page.getByTestId('speed-4x').click();
        await reachTick(page, from - LEAD_IN_TICKS);
        await page.getByTestId('speed-1x').click();
      }
      await reachTick(page, from + 1, 30_000);
      await page.screenshot({ path: `${REVIEW_DIR}/t6-${clip.system}.png` });
      await reachTick(page, to, 30_000);
      const video = page.video();
      await context.close();
      await video?.saveAs(`${REVIEW_DIR}/t6-${clip.system}.webm`);
      await video?.delete();
      expect(errors).toEqual([]);
    });
  }
});
