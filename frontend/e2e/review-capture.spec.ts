import { expect, test, type Locator, type Page } from '@playwright/test';
import { CHAOS_ROUND_1, CHAOS_ROUND_1_SHOP, pinnedSlot } from './support/fixtures';
import { collectErrorsWithImages } from './support/page-errors';
import { openFixtureRun } from './support/run-flow';

const REVIEW_DIR = process.env['REVIEW_DIR'];
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
] as const;
const MID_BATTLE_TICK = 30;
const VICTORY_CHOICE_FIXTURE = {
  classCode: 'CHAOS',
  round: 10,
  trophies: 10,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
} as const;

interface Point {
  readonly x: number;
  readonly y: number;
}

async function centreOf(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`${locator} has no box`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

async function settle(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    await Promise.all(finite.map((animation) => animation.finished.catch(() => undefined)));
  });
}

async function capture(page: Page, screen: string): Promise<void> {
  const { width, height } = page.viewportSize() ?? { width: 0, height: 0 };
  await page.screenshot({ path: `${REVIEW_DIR}/${screen}-${width}x${height}.png` });
}

test.describe('review capture', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to write review screenshots');
  test.use({ reducedMotion: 'no-preference' });

  for (const viewport of VIEWPORTS) {
    test.describe(`${viewport.width}x${viewport.height}`, () => {
      test.use({ viewport });

      test('Shop, a held item, and a battle in progress', async ({ page }) => {
        test.setTimeout(60_000);
        const errors = collectErrorsWithImages(page);
        await openFixtureRun(page, CHAOS_ROUND_1);
        const slot = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.rareArmorOnSale);
        await settle(page);
        await capture(page, 'shop');

        const from = await centreOf(slot);
        await page.mouse.move(from.x, from.y);
        await page.mouse.down();
        const backpack = await centreOf(page.getByTestId('backpack-grid'));
        await page.mouse.move(backpack.x, backpack.y, { steps: 8 });
        await capture(page, 'shop-drag-backpack');
        const storage = await centreOf(page.getByTestId('storage-box'));
        await page.mouse.move(storage.x, storage.y, { steps: 8 });
        await capture(page, 'shop-drag-storage');
        await page.mouse.up();

        await page.locator('[data-testid="fight-button"]:enabled').click();
        const arena = page.getByTestId('arena-screen');
        await expect(arena).toBeVisible();
        await page.waitForFunction(
          (tick) =>
            Number(
              document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick'),
            ) >= tick,
          MID_BATTLE_TICK,
        );
        await expect(arena).not.toHaveAttribute('data-state', 'ENDED');
        await capture(page, 'battle');
        expect(errors).toEqual([]);
      });

      test('the end screen', async ({ page }) => {
        const errors = collectErrorsWithImages(page);
        await openFixtureRun(page, VICTORY_CHOICE_FIXTURE);
        await page.getByTestId('victory-stop').click();
        await expect(page.getByTestId('victory-modal')).toBeVisible();
        await settle(page);
        await capture(page, 'run-end');
        expect(errors).toEqual([]);
      });
    });
  }
});
