import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { PREVIEW_TRIGGER_TICK } from '../src/app/dev/fx-preview/fx-preview-replay';
import { goldenBattle, goldenReplayTimeoutMs, type GoldenName } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { saveStrip, type StripFrame } from './support/review-strip';
import { collectErrors, openFixtureRun, type FixtureRun } from './support/run-flow';
import type { Clip } from './support/screen-pixels';
import { withWorkingTreeItems } from './support/working-tree-catalog';
const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/w2-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const ROUND_18: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 9,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
const GOLDENS: readonly GoldenName[] = ['tech-vs-chaos', 'zero-day-vs-supreme-gigachad'];
const TECH_1X_UNTIL_TICK = 70;
const STALL_TIERS = [
  { itemCode: 'DRIED_FISH', rarity: 'COMMON' },
  { itemCode: 'ENERGY_DRINK', rarity: 'RARE' },
  { itemCode: 'GRAB_JACKET', rarity: 'EPIC' },
  { itemCode: 'HOLY_CONICAL_HAT', rarity: 'LEGENDARY' },
  { itemCode: 'IMMORTAL_CONICAL_HAT', rarity: 'GODLY' },
] as const;
const GRID_TIERS = [
  'DRIED_FISH',
  'ENERGY_DRINK',
  'PEARL_YOGURT',
  'ROYAL_PEARL_COFFEE',
  'SPECIAL_NOODLE_PHO',
  'PYRO_CAT',
] as const;
const TRIGGER_TIERS = [
  ['COMMON', 'POP_CAT'],
  ['RARE', 'SMUDGE_CAT'],
  ['EPIC', 'EL_GATO'],
  ['LEGENDARY', 'NYAN_CAT'],
  ['GODLY', 'GIGACHAD_CAT'],
  ['UNIQUE', 'SUPREME_GIGACHAD_CAT'],
] as const;
const PREVIEW_STAGE: Clip = { x: 580, y: 60, width: 680, height: 540 };
const STALL_AND_GRID_MS = 6000;
async function scene(
  browser: Browser,
  video: string | undefined,
  play: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
    ...(video === undefined ? {} : { recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT } }),
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await withWorkingTreeItems(page);
  await play(page);
  const recorded = page.video();
  await context.close();
  if (video !== undefined) {
    await recorded?.saveAs(`${REVIEW_DIR}/${video}.webm`);
    await recorded?.delete();
  }
  expect(errors).toEqual([]);
}
async function previewTick(page: Page, tick: number): Promise<void> {
  await page.waitForFunction(
    (tick) =>
      Number(document.querySelector('[data-testid="fx-preview"]')?.getAttribute('data-tick')) ===
      tick,
    tick,
    { polling: 'raf', timeout: 10_000 },
  );
}
test.describe('W2 review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test.beforeAll(() => {
    if (REVIEW_DIR !== undefined) mkdirSync(REVIEW_DIR, { recursive: true });
  });
  for (const golden of GOLDENS) {
    test(`records ${golden} at 1x and 4x`, async ({ browser }) => {
      test.setTimeout(goldenReplayTimeoutMs(golden) + 60_000);
      await scene(browser, `w2-${golden}-1x`, async (page) => {
        await fightGolden(page, golden);
        const lastTick = goldenBattle(golden).events.at(-1)?.tick ?? 0;
        if (lastTick > TECH_1X_UNTIL_TICK) {
          await reachTick(page, TECH_1X_UNTIL_TICK, 30_000);
        } else {
          await expect(page.getByTestId('battle-ended')).toBeVisible({
            timeout: goldenReplayTimeoutMs(golden),
          });
        }
      });
      await scene(browser, `w2-${golden}-4x`, async (page) => {
        await fightGolden(page, golden);
        await page.getByTestId('speed-4x').click();
        await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 40_000 });
      });
    });
  }
  test('records the stall and the Storage Box holding one offer or item of each Rarity', async ({
    browser,
  }) => {
    test.setTimeout(60_000);
    await scene(browser, 'w2-stall-and-grid-tiers', async (page) => {
      await page.route(RUN_PATH, async (route) => {
        if (route.request().method() !== 'GET') return route.fallback();
        const response = await route.fetch();
        const run = await response.json();
        run.shop.slots.forEach((slot: { offer?: object }, index: number) => {
          const tier = STALL_TIERS[index];
          if (slot.offer !== undefined && tier !== undefined)
            slot.offer = { ...slot.offer, ...tier };
        });
        run.backpack.storage.push(
          ...GRID_TIERS.map((itemCode, index) => ({ instanceId: `tier${index}000`, itemCode })),
        );
        return route.fulfill({ response, json: run });
      });
      await openFixtureRun(page, ROUND_18);
      await expect(page.getByTestId('stored-entry')).toHaveCount(GRID_TIERS.length);
      await page.waitForTimeout(STALL_AND_GRID_MS);
      await page.screenshot({ path: `${REVIEW_DIR}/w2-stall-and-grid-tiers.png` });
    });
  });
  test('records one trigger per Rarity on the fx preview, and strips them side by side', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    await scene(browser, 'w2-trigger-tiers', async (page) => {
      await page.goto('/dev/fx');
      await expect(page.getByTestId('fx-preview-item')).toHaveCount(84);
      const strips = new Map<number, StripFrame[]>([
        [-1, []],
        [0, []],
        [2, []],
      ]);
      for (const [rarity, code] of TRIGGER_TIERS) {
        const button = page.locator(`[data-testid="fx-preview-item"][data-item-code="${code}"]`);
        await expect(button).toHaveAttribute('data-rarity', rarity);
        for (const [age, frames] of strips) {
          await button.click();
          await previewTick(page, PREVIEW_TRIGGER_TICK + age);
          const png = (await page.screenshot({ clip: PREVIEW_STAGE })).toString('base64');
          frames.push({
            label: `${rarity} ${code}, trigger tick ${age < 0 ? '−1' : `+${age}`}`,
            png,
          });
        }
        await button.click();
        await expect(page.getByTestId('fx-preview')).toHaveAttribute('data-state', 'ENDED');
      }
      for (const [age, frames] of strips) {
        const name = age < 0 ? 'before' : age === 0 ? 'trigger' : 'after';
        await saveStrip(page, frames, `${REVIEW_DIR}/w2-trigger-tiers-${name}.png`);
      }
    });
  });
});
