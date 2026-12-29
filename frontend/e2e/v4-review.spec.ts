import { expect, test, type Browser, type Page } from '@playwright/test';
import { FIGHT_COUNTDOWN_MS } from '../src/app/shop/fight-phase';
import { ROPE_HINT_MS } from '../src/app/shop/market/rope-pull';
import { CHAOS_ROUND_1 } from './support/fixtures';
import { collectErrors, openFixtureRun, pullRope, startFight } from './support/run-flow';
const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/v4-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const LEAD_IN_MS = 600;
const SHORT_PULL_PX = 24;
const ROLL_PULL_PX = 45;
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
  await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await page.waitForTimeout(LEAD_IN_MS);
  await scene(page);
  const video = page.video();
  await context.close();
  await video?.saveAs(`${REVIEW_DIR}/v4-${name}.webm`);
  await video?.delete();
  expect(errors).toEqual([]);
}
test.describe('V4 review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test('records the ĐÁNH! countdown, a cancel and a full count', async ({ browser }) => {
    test.setTimeout(45_000);
    await record(browser, 'fight-countdown', async (page) => {
      const fight = page.getByTestId('fight-button');
      await fight.hover();
      await fight.click();
      await page.waitForTimeout(FIGHT_COUNTDOWN_MS / 2);
      await fight.click();
      await expect(fight).toHaveText('ĐÁNH!');
      await page.waitForTimeout(LEAD_IN_MS);
      await startFight(page);
      await expect(page.getByTestId('arena-screen')).toBeVisible();
      await page.waitForTimeout(LEAD_IN_MS);
    });
  });
  test('records the rope: a click hint, a short pull and a Roll pull', async ({ browser }) => {
    test.setTimeout(45_000);
    await record(browser, 'rope-pull', async (page) => {
      await page.getByTestId('roll-button').click();
      await expect(page.getByTestId('roll-hint')).toBeVisible();
      await page.waitForTimeout(ROPE_HINT_MS);
      await pullRope(page, SHORT_PULL_PX);
      await page.waitForTimeout(LEAD_IN_MS);
      const box = await page.getByTestId('roll-button').boundingBox();
      if (box === null) throw new Error('the roll rope is not laid out');
      const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x, y + ROLL_PULL_PX, { steps: 12 });
      await page.waitForTimeout(LEAD_IN_MS / 2);
      const rolled = page.waitForResponse((response) => response.url().endsWith('/shop/roll'));
      await page.mouse.up();
      expect((await rolled).status()).toBe(200);
      await page.waitForTimeout(LEAD_IN_MS * 2);
    });
  });
});
