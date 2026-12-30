import { expect, test, type Page } from '@playwright/test';
import { CHAOS_ROUND_1, RICH_GODFATHER_ROUND_6 } from './support/fixtures';
import { collectErrorsWithImages } from './support/page-errors';
import { openFixtureRun } from './support/run-flow';

const REVIEW_DIR = process.env['REVIEW_DIR'];
const REVIEW_STAGE = process.env['REVIEW_STAGE'] ?? 'after';
const shot = (page: Page, scene: string) =>
  page.screenshot({ path: `${REVIEW_DIR}/${REVIEW_STAGE}-${scene}.png` });

async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
}

test.describe('W4 review capture (shop readability)', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to write review screenshots');
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  test('Shop at rest, slot tooltips, the recipe book and a held item', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrorsWithImages(page);
    await openFixtureRun(page, CHAOS_ROUND_1);
    await expect(page.getByTestId('crate-lid')).toHaveCount(0);
    await settle(page);
    await shot(page, 'shop-idle');
    for (const slot of [0, 4]) {
      await page.getByTestId(`shop-slot-${slot}`).hover();
      await expect(page.getByTestId('item-tooltip')).toBeVisible();
      await settle(page);
      await shot(page, `shop-tooltip-slot-${slot}`);
    }
    await page.mouse.move(640, 4);
    await page.getByTestId('recipe-book-button').click();
    await expect(page.getByTestId('recipe-book')).toBeVisible();
    await settle(page);
    await shot(page, 'shop-recipe-book');
    await page.getByTestId('recipe-book-close').click();
    const item = await page.getByTestId('backpack-item').first().boundingBox();
    const sell = await page.getByTestId('sell-zone').boundingBox();
    if (item === null || sell === null) throw new Error('no backpack item or sell zone');
    await page.mouse.move(item.x + 16, item.y + 16);
    await page.mouse.down();
    await page.mouse.move(sell.x + sell.width / 2, sell.y + sell.height / 2, { steps: 8 });
    await shot(page, 'shop-held-over-sell');
    await page.mouse.move(item.x + 16, item.y + 16, { steps: 8 });
    await page.mouse.up();
    expect(errors).toEqual([]);
  });

  test('Shop of Round 6', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await openFixtureRun(page, RICH_GODFATHER_ROUND_6);
    await expect(page.getByTestId('crate-lid')).toHaveCount(0);
    await settle(page);
    await shot(page, 'shop-round6');
    expect(errors).toEqual([]);
  });
});
