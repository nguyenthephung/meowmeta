import { expect, test } from '@playwright/test';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrorsWithImages } from './support/page-errors';

const REVIEW_DIR = process.env['REVIEW_DIR'];
const REVIEW_STAGE = process.env['REVIEW_STAGE'] ?? 'after';
const SCENES = [
  { golden: 'tech-vs-chaos', tick: 30 },
  { golden: 'zero-day-vs-supreme-gigachad', tick: 45 },
] as const;

test.describe('W3 review capture (battle readability)', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to write review screenshots');
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  for (const { golden, tick } of SCENES) {
    test(`${golden} at tick ${tick}`, async ({ page }) => {
      test.setTimeout(60_000);
      const errors = collectErrorsWithImages(page);
      await fightGolden(page, golden);
      await reachTick(page, tick);
      await page.screenshot({ path: `${REVIEW_DIR}/${REVIEW_STAGE}-battle-${golden}.png` });
      const panel = await page.getByTestId('hero-panel').first().boundingBox();
      if (panel === null) throw new Error('no left Hero panel');
      await page.screenshot({
        path: `${REVIEW_DIR}/${REVIEW_STAGE}-hero-panel-${golden}.png`,
        clip: panel,
      });
      expect(errors).toEqual([]);
    });
  }
});
