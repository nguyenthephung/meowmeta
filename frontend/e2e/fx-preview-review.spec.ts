import { expect, test } from '@playwright/test';
import { collectErrors } from './support/run-flow';
import { withWorkingTreeItems, workingTreeItems } from './support/working-tree-catalog';

const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/t6b-raw-video';
const SHOWN_MS = 900;
const SAMPLES = [
  'POP_CAT',
  'HONEYCOMB_SANDAL',
  'PIXEL_PIG_SPEAR',
  'POP_CAT_FLAMETHROWER',
  'TYCOON_BELUGA',
  'FOUR_LEAF_CLOVER',
  'POT_LID_SHIELD',
  'HUH_CAT',
] as const;

test.describe('fx preview review clip', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record the review clip');
  test('records a few items of /dev/fx', async ({ browser }) => {
    test.setTimeout(45_000);
    const context = await browser.newContext({
      viewport: { width: 1280, height: 720 },
      reducedMotion: 'no-preference',
      recordVideo: { dir: RAW_VIDEO_DIR, size: { width: 1280, height: 720 } },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await page.goto('/dev/fx');
    await expect(page.getByTestId('fx-preview-item')).toHaveCount(workingTreeItems().length);
    for (const code of SAMPLES) {
      await page.locator(`[data-testid="fx-preview-item"][data-item-code="${code}"]`).click();
      await page.waitForTimeout(SHOWN_MS / 3);
      if (code === SAMPLES[0]) await page.screenshot({ path: `${REVIEW_DIR}/t6b-fx-preview.png` });
      await page.waitForTimeout((2 * SHOWN_MS) / 3);
    }
    const video = page.video();
    await context.close();
    await video?.saveAs(`${REVIEW_DIR}/t6b-fx-preview.webm`);
    await video?.delete();
    expect(errors).toEqual([]);
  });
});
