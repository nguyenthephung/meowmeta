import { expect, test } from '@playwright/test';
import { FIXTURE_DURATION_MS } from '../src/app/audio/testing/manifest-fixture';
import { seedAudioSettings, serveManifest } from './support/audio-fixture';
import { audioContextStates, audioStarts, probeAudio } from './support/audio-probe';
import { collectErrors } from './support/run-flow';

// Playwright tracing snapshots the page with a user gesture, which lets an AudioContext run before any real input.
test.use({ trace: 'off' });

test.describe('Audio manager before the page has user activation (F-13, GDD 7.1.1 "Khởi tạo")', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await seedAudioSettings(page);
    await serveManifest(page);
  });

  test('Esc as the first key leaves the AudioContext suspended, and the next click resumes it', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const manifest = page.waitForResponse(/audio-manifest\.json$/);
    await page.goto('/');
    await manifest;
    await page.keyboard.press('Escape');
    await page.waitForTimeout(300);
    expect(await audioContextStates(page)).toEqual(['suspended']);
    await page.mouse.click(4, 4);
    await expect.poll(() => audioContextStates(page)).toEqual(['running']);
    await expect
      .poll(async () =>
        (await audioStarts(page)).filter(
          ({ loop, bufferMs }) => loop && bufferMs === FIXTURE_DURATION_MS['music.menu'],
        ),
      )
      .toHaveLength(1);
    expect(await page.evaluate(() => window.audioProbe.resumes)).toBe(2);
    expect(errors).toEqual([]);
  });
});
