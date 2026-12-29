import { expect, test, type Browser, type Page } from '@playwright/test';
import { TECH_ROUND_1 } from './support/fixtures';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors, openFixtureRun, startFight } from './support/run-flow';
const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/v5-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const STRIKES_FROM_TICK = 12;
const STRIKES_TO_TICK = 60;
const DUSTER_SMASH_TICK = 18;
const ROUND_1_TO_TICK = 70;
async function record(
  browser: Browser,
  name: string,
  scene: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
    recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT },
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await scene(page);
  const video = page.video();
  await context.close();
  await video?.saveAs(`${REVIEW_DIR}/v5-${name}.webm`);
  await video?.delete();
  expect(errors).toEqual([]);
}
test.describe('V5 review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test('records Chổi Lông Gà and Dép Tổ Ong hits and Buff rings at 1x', async ({ browser }) => {
    test.setTimeout(45_000);
    await record(browser, 'strikes-and-buffs', async (page) => {
      await fightGolden(page, 'tech-vs-chaos');
      await reachTick(page, STRIKES_FROM_TICK);
      await reachTick(page, DUSTER_SMASH_TICK);
      await page.screenshot({ path: `${REVIEW_DIR}/v5-duster-smash.png` });
      await reachTick(page, STRIKES_TO_TICK, 30_000);
    });
  });
  test('records a TECH Round 1 battle with no DAMAGE.visual at 1x', async ({ browser }) => {
    test.setTimeout(45_000);
    await record(browser, 'tech-round-1', async (page) => {
      await openFixtureRun(page, TECH_ROUND_1);
      await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
      await startFight(page);
      await expect(page.getByTestId('arena-screen')).toBeVisible();
      await page.waitForFunction(
        (until) => {
          const arena = document.querySelector('[data-testid="arena-screen"]');
          return (
            arena?.getAttribute('data-state') === 'ENDED' ||
            Number(arena?.getAttribute('data-tick')) >= until
          );
        },
        ROUND_1_TO_TICK,
        { polling: 'raf', timeout: 30_000 },
      );
    });
  });
});
