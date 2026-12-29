import { expect, test, type Page } from '@playwright/test';
import { FINISHER_MS_PER_TICK, FINISHER_TICKS } from '../src/app/arena/replay/playback-clock';
import { goldenBattle, goldenReplayTimeoutMs } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors } from './support/run-flow';

const WON = 'zero-day-vs-supreme-gigachad';
const FINISHER_TOTAL_MS = FINISHER_TICKS * FINISHER_MS_PER_TICK;

interface AudioProbe {
  contexts: AudioContext[];
  resumes: number;
  starts: number;
}
declare global {
  interface Window {
    audioProbe: AudioProbe;
  }
}

function installAudioProbe(): void {
  const probe: AudioProbe = { contexts: [], resumes: 0, starts: 0 };
  window.audioProbe = probe;
  const Native = window.AudioContext;
  window.AudioContext = class extends Native {
    constructor(options?: AudioContextOptions) {
      super(options);
      probe.contexts.push(this);
    }
  };
  const resume = Native.prototype.resume;
  Native.prototype.resume = function (this: AudioContext) {
    probe.resumes += 1;
    return resume.call(this);
  };
  for (const Source of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const start = Source.prototype.start;
    Source.prototype.start = function (
      this: AudioScheduledSourceNode,
      ...args: Parameters<AudioScheduledSourceNode['start']>
    ) {
      probe.starts += 1;
      return start.apply(this, args);
    };
  }
}

const starts = (page: Page) => page.evaluate(() => window.audioProbe.starts);
const contextStates = (page: Page) =>
  page.evaluate(() => window.audioProbe.contexts.map(({ state }) => state));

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

async function muteFromHud(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  const toggle = page.getByTestId('sfx-toggle');
  await expect(toggle).toHaveAttribute('aria-pressed', 'false');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
}

test.describe('Web Audio SFX', () => {
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(installAudioProbe);
  });

  test('creates no AudioContext before the first gesture and runs one after the first click', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.goto('/');
    await expect(page.locator('button[data-class-code="CHAOS"]')).toBeVisible();
    expect(await contextStates(page)).toEqual([]);
    await page.locator('button[data-class-code="CHAOS"]').click();
    await expect.poll(() => contextStates(page)).toEqual(['running']);
    expect(await page.evaluate(() => window.audioProbe.resumes)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('a replay with sound starts voices', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page, WON);
    await page.getByTestId('speed-4x').click();
    const before = await starts(page);
    await expect(page.getByTestId('battle-ended')).toBeVisible({
      timeout: goldenReplayTimeoutMs(WON),
    });
    expect((await starts(page)) - before).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('Mute starts 0 voices through a whole replay and survives a reload', async ({ page }) => {
    const errors = collectErrors(page);
    await muteFromHud(page);
    expect(await page.evaluate(() => localStorage.getItem('meowmeta.sfx'))).toBe('off');
    await expect(page.getByTestId('sfx-toggle').locator('img')).toHaveAttribute(
      'src',
      'assets/ui/icon-sfx-off.png',
    );
    await page.reload();
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    await expect(page.getByTestId('sfx-toggle')).toHaveAttribute('aria-pressed', 'true');
    const before = await starts(page);
    await page.getByTestId('fight-button').click();
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await expect(page.getByTestId('battle-controls').getByTestId('sfx-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByTestId('speed-4x').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    expect((await starts(page)) - before).toBe(0);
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
