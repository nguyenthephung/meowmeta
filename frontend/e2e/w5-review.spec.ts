import { expect, test, type Page } from '@playwright/test';
import { CHAOS_ROUND_1, CHAOS_VICTORY_CHOICE_ROUND_10 } from './support/fixtures';
import { collectErrorsWithImages } from './support/page-errors';
import {
  fightToRoundResult,
  openFixtureRun,
  settleRoundResult,
  type FixtureRun,
} from './support/run-flow';

const REVIEW_DIR = process.env['REVIEW_DIR'];
const REVIEW_STAGE = process.env['REVIEW_STAGE'] ?? 'after';
const CLASS_ORDER = ['CHAOS', 'RICH', 'EMO', 'TECH'] as const;
const LAST_ROUND: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 0,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
async function shot(page: Page, scene: string): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
  await page.screenshot({ path: `${REVIEW_DIR}/${REVIEW_STAGE}-${scene}.png` });
}

test.describe('W5 review capture (class select, round result, run end)', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to write review screenshots');
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  test('class select with each class in view', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await page.goto('/');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    for (const classCode of CLASS_ORDER) {
      await page.mouse.move(640, 700);
      await shot(page, `class-select-${classCode}`);
      await page.getByTestId('switch-hero-button').click();
    }
    await page.locator('button[data-class-code="RICH"]').hover();
    await shot(page, 'class-select-hover-RICH');
    expect(errors).toEqual([]);
  });

  test('round result of Round 1', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrorsWithImages(page);
    await openFixtureRun(page, CHAOS_ROUND_1);
    await fightToRoundResult(page);
    await settleRoundResult(page);
    await page.mouse.move(640, 700);
    await shot(page, 'round-result');
    expect(errors).toEqual([]);
  });

  test('Victory modal and Game Over summary', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrorsWithImages(page);
    await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
    await page.getByTestId('victory-stop').click();
    await expect(page.getByTestId('victory-modal')).toBeVisible();
    await shot(page, 'run-end-victory');
    await openFixtureRun(page, LAST_ROUND);
    await fightToRoundResult(page);
    await page.getByTestId('round-result-continue').click();
    await expect(page.getByTestId('game-over-summary')).toBeVisible();
    await shot(page, 'run-end-game-over');
    expect(errors).toEqual([]);
  });
});
