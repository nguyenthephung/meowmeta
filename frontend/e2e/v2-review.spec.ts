import { writeFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { probeAudio, audioStarts } from './support/audio-probe';
import { CHAOS_ROUND_1 } from './support/fixtures';
import { collectErrors, openFixtureRun, startFight } from './support/run-flow';

const REVIEW_DIR = process.env['REVIEW_DIR'];

test.describe('V2 review shots with the committed audio manifest', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to take review shots');
  test.use({ viewport: { width: 1280, height: 720 }, reducedMotion: 'no-preference' });

  test('the audio settings panel in the Shop and in the Battle', async ({ page }) => {
    const errors = collectErrors(page);
    await openFixtureRun(page, CHAOS_ROUND_1);
    await page.getByTestId('audio-settings-open').click();
    await expect(page.getByTestId('audio-settings')).toBeVisible();
    await page.screenshot({ path: `${REVIEW_DIR}/v2-shop-audio-settings.png` });
    await page.getByTestId('audio-settings-close').click();
    await startFight(page);
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await expect(page.locator('[data-ambient="curtain"]')).toHaveCount(0);
    await page.getByTestId('battle-controls').getByTestId('audio-settings-open').click();
    await expect(page.getByTestId('audio-settings')).toBeVisible();
    await page.screenshot({ path: `${REVIEW_DIR}/v2-battle-audio-settings.png` });
    expect(errors).toEqual([]);
  });

  test('/dev/audio lists the committed manifest and every FILE cue decodes', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await probeAudio(page);
    await page.goto('/dev/audio');
    const rows = page.getByTestId('audio-preview-cue');
    await expect(rows.first()).toBeVisible();
    await expect(page.getByTestId('audio-preview-broken')).toHaveCount(0);
    const cues = await rows.evaluateAll((buttons) =>
      buttons.map((button) => ({
        cueId: button.getAttribute('data-cue-id') ?? '',
        source: button.getAttribute('data-source') ?? '',
      })),
    );
    for (const { cueId } of cues) {
      const before = (await audioStarts(page)).length;
      await page.locator(`[data-cue-id="${cueId}"]`).click();
      await expect.poll(async () => (await audioStarts(page)).length).toBe(before + 1);
    }
    const failed = await page
      .locator('[data-source="FILE"]')
      .filter({ has: page.getByTestId('audio-preview-note') })
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-cue-id')));
    await page.screenshot({ path: `${REVIEW_DIR}/v2-dev-audio.png`, fullPage: true });
    const placeholders = cues.filter(({ source }) => source === 'SYNTH_PLACEHOLDER');
    writeFileSync(
      `${REVIEW_DIR}/v2-manifest-cues.txt`,
      [
        `cues: ${cues.length}`,
        `FILE cues that fell back to a synthesized sound: ${failed.join(', ') || 'none'}`,
        `SYNTH_PLACEHOLDER (${placeholders.length}):`,
        ...placeholders.map(({ cueId }) => `- ${cueId}`),
        '',
      ].join('\n'),
    );
    expect(failed).toEqual([]);
    expect(errors).toEqual([]);
  });
});
