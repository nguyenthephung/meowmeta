import { expect, test, type Page } from '@playwright/test';
import { FINISHER_MS_PER_TICK, FINISHER_TICKS } from '../src/app/arena/replay/playback-clock';
import { goldenBattle } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { seedAudioSettings, serveManifest } from './support/audio-fixture';
import { audioStarts, probeAudio } from './support/audio-probe';
import { collectErrors } from './support/run-flow';

const WON = 'zero-day-vs-supreme-gigachad';
const FINISHER_TOTAL_MS = FINISHER_TICKS * FINISHER_MS_PER_TICK;

const sfxStarts = async (page: Page) =>
  (await audioStarts(page)).filter(({ channel }) => channel === 'sfx').length;

function finisherFromTick(): number {
  const ended = goldenBattle(WON).events.at(-1);
  if (ended?.type !== 'BattleEnded' || ended.winner === 'DRAW') {
    throw new Error(`${WON} must end with a winner`);
  }
  return Math.max(1, ended.tick - (FINISHER_TICKS - 1));
}

function msFromTickToEnded(page: Page, fromTick: number): Promise<number> {
  return page.evaluate(
    (fromTick) =>
      new Promise<number>((resolve) => {
        let reachedAt: number | undefined;
        const step = () => {
          const now = performance.now();
          const tick = document
            .querySelector('[data-testid="arena-screen"]')
            ?.getAttribute('data-tick');
          if (reachedAt === undefined && Number(tick) >= fromTick) reachedAt = now;
          if (document.querySelector('[data-testid="battle-ended"]') !== null) {
            resolve(now - (reachedAt ?? now));
            return;
          }
          requestAnimationFrame(step);
        };
        step();
      }),
    fromTick,
  );
}

test.describe('Web Audio SFX', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await seedAudioSettings(page);
    await serveManifest(page);
  });

  test('a replay with sound starts voices', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page, WON);
    await page.getByTestId('speed-4x').click();
    const before = await sfxStarts(page);
    await expect.poll(async () => (await sfxStarts(page)) - before).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Finisher slow motion with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test(`plays the last ${FINISHER_TICKS} ticks of a won battle for at least ${FINISHER_TOTAL_MS}ms at 4x`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, WON);
    await page.getByTestId('speed-4x').click();
    const finisherMs = await msFromTickToEnded(page, finisherFromTick());
    expect(finisherMs).toBeGreaterThanOrEqual(FINISHER_TOTAL_MS);
    expect(errors).toEqual([]);
  });

  test('Skip jumps to the end without slow motion', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page, WON);
    await reachTick(page, 5);
    const measuring = msFromTickToEnded(page, finisherFromTick());
    await page.getByTestId('skip-button').click();
    expect(await measuring).toBeLessThan(FINISHER_MS_PER_TICK);
    expect(errors).toEqual([]);
  });
});

test.describe('Finisher with prefers-reduced-motion: reduce', () => {
  test('plays the last ticks at the chosen speed', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, WON);
    await page.getByTestId('speed-4x').click();
    const finisherMs = await msFromTickToEnded(page, finisherFromTick());
    expect(finisherMs).toBeLessThan(FINISHER_TOTAL_MS);
    expect(errors).toEqual([]);
  });
});
