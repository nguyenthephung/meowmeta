import { expect, test, type Browser } from '@playwright/test';
import { parseBattleReplay, type BattleOutcome } from '../../src/app/api/battle-replay';
import {
  CHAOS_ROUND_1,
  CHAOS_VICTORY_CHOICE_ROUND_10,
  LAST_ROUND,
  NINE_TROPHIES_ROUND_10,
} from '../support/fixtures';
import { collectErrors, openFixtureRun, startFight, type FixtureRun } from '../support/run-flow';
import { REVIEW_DIR } from './review-dir';

const WIN_ATTEMPTS = 8;
const RAW_VIDEO_DIR = '/tmp/e2e/v6-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const BATTLE_WATCH_MS = 1500;
const RESULT_WATCH_MS = 2000;

async function recordUntil(
  browser: Browser,
  name: string,
  wanted: readonly BattleOutcome[],
  fixture: FixtureRun,
): Promise<void> {
  for (let attempt = 1; attempt <= WIN_ATTEMPTS; attempt += 1) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'no-preference',
      recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await openFixtureRun(page, fixture);
    const reply = await startFight(page);
    const { outcome } = parseBattleReplay(await reply.json());
    await page.waitForTimeout(BATTLE_WATCH_MS);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('round-result')).toBeVisible();
    await page.waitForTimeout(RESULT_WATCH_MS);
    const kept = wanted.includes(outcome);
    if (kept) {
      await page.screenshot({ path: `${REVIEW_DIR}/v6-${name}.png` });
      await page.getByTestId('round-result-continue').click();
      await page.waitForTimeout(RESULT_WATCH_MS);
    }
    const video = page.video();
    await context.close();
    if (kept) await video?.saveAs(`${REVIEW_DIR}/v6-${name}.webm`);
    await video?.delete();
    expect(errors).toEqual([]);
    if (kept) return;
  }
  throw new Error(
    `no ${wanted.join(' or ')} in ${WIN_ATTEMPTS} battles of ${JSON.stringify(fixture)}`,
  );
}
test.describe('V6 review clips', () => {
  test('records a won and a lost round result', async ({ browser }) => {
    test.setTimeout(150_000);
    await recordUntil(browser, 'round-win', ['WIN'], CHAOS_ROUND_1);
    await recordUntil(browser, 'round-loss', ['LOSS'], NINE_TROPHIES_ROUND_10);
  });
  test('records the last round result and the Game Over summary', async ({ browser }) => {
    test.setTimeout(60_000);
    await recordUntil(browser, 'game-over', ['WIN', 'LOSS', 'DRAW'], LAST_ROUND);
  });
  test('records the Victory modal', async ({ browser }) => {
    test.setTimeout(30_000);
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'no-preference',
      recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
    await page.getByTestId('victory-stop').click();
    await expect(page.getByTestId('victory-modal')).toBeVisible();
    await page.waitForTimeout(RESULT_WATCH_MS);
    await page.screenshot({ path: `${REVIEW_DIR}/v6-victory.png` });
    const video = page.video();
    await context.close();
    await video?.saveAs(`${REVIEW_DIR}/v6-victory.webm`);
    await video?.delete();
    expect(errors).toEqual([]);
  });
});
