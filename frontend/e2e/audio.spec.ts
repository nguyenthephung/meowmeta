import { expect, test, type Page } from '@playwright/test';
import { AUDIO_STORAGE_KEY, type AudioChannel } from '../src/app/audio/audio-settings';
import type { CueId } from '../src/app/audio/audio-manifest';
import {
  FIXTURE_DURATION_MS,
  FIXTURE_GAIN_PERMILLE,
  fileCueJson,
  synthManifest,
  withCue,
  withoutCue,
} from '../src/app/audio/testing/manifest-fixture';
import type { BattleOutcome } from '../src/app/api/battle-replay';
import {
  BLIP_HEAD_SECONDS,
  MAX_BLIPS_PER_SECOND,
  graphemesOf,
} from '../src/app/shop/market/typewriter';
import {
  DISTINCT_VOLUMES,
  seedAudioSettings,
  serveAudioFiles,
  serveManifest,
  wavFile,
  withMuted,
} from './support/audio-fixture';
import {
  audioContextStates,
  audioParams,
  audioStarts,
  channelGains,
  probeAudio,
  type ProbeParam,
  type ProbeStart,
} from './support/audio-probe';
import { CHAOS_ROUND_1, CHAOS_VICTORY_CHOICE_ROUND_10, LAST_ROUND } from './support/fixtures';
import { typedLine, watchTypedLine, type TypedLine } from './support/typed-line';
import {
  collectErrors,
  continueFromRoundResult,
  openFixtureRun,
  startFight,
  type FixtureRun,
} from './support/run-flow';

const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const CROSSFADE_MS = 800;
const FADE_SLACK_MS = 50;
const LEVEL = FIXTURE_GAIN_PERMILLE / 1000;
const DUCK_LEVEL = 0.4;
const DUCK_ATTACK_MS = 150;
const DUCK_RELEASE_MS = 300;
const NOT_FOUND =
  'console: Failed to load resource: the server responded with a status of 404 (Not Found)';
const cueFileError = (cueId: CueId, path: string) =>
  expect.stringContaining(`audio cue ${cueId}: assets/audio/${path} did not load or decode`);
const WINNER_OF: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'LEFT',
  LOSS: 'RIGHT',
  DRAW: 'DRAW',
};

const isLoopOf = (cueId: 'music.menu' | 'music.shop' | 'music.battle') => (start: ProbeStart) =>
  start.channel === 'music' && start.loop && start.bufferMs === FIXTURE_DURATION_MS[cueId];
const isStingerOf = (cueId: 'music.win' | 'music.lose') => (start: ProbeStart) =>
  start.channel === 'music' && !start.loop && start.bufferMs === FIXTURE_DURATION_MS[cueId];
const isStinger = (start: ProbeStart) =>
  isStingerOf('music.win')(start) || isStingerOf('music.lose')(start);
const on = (channel: AudioChannel) => (start: ProbeStart) => start.channel === channel;
const BLIP_RATES = [0.9, 0.95, 1, 1.05, 1.1];
const isBlip = (start: ProbeStart) =>
  start.channel === 'voice' && start.playedMs === BLIP_HEAD_SECONDS * 1000;
const near = (value: number | undefined, target: number, slack: number) =>
  value !== undefined && Math.abs(value - target) <= slack;

async function startsWhere(page: Page, matches: (start: ProbeStart) => boolean) {
  return (await audioStarts(page)).filter(matches);
}

async function firstGesture(page: Page): Promise<void> {
  await page.mouse.click(4, 4);
  await expect.poll(() => audioContextStates(page)).toEqual(['running']);
}

async function openShop(page: Page, fixture: FixtureRun = CHAOS_ROUND_1): Promise<void> {
  await openFixtureRun(page, fixture);
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${fixture.round}`);
}

async function forceOutcome(page: Page, outcome: BattleOutcome): Promise<void> {
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const replay = await response.json();
    const events = replay.events.map((event: { type: string }) =>
      event.type === 'BattleEnded' ? { ...event, winner: WINNER_OF[outcome] } : event,
    );
    return route.fulfill({
      response,
      json: { ...replay, events, outcome, trophyDelta: outcome === 'WIN' ? 1 : 0, crafted: [] },
    });
  });
}

async function fightToResult(page: Page): Promise<void> {
  await startFight(page);
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  await expect.poll(() => startsWhere(page, isLoopOf('music.battle'))).toHaveLength(1);
  await page.getByTestId('skip-button').click();
  await expect(page.getByTestId('round-result')).toBeVisible();
}

function duckRamps(params: readonly ProbeParam[]): ProbeParam[] {
  return params.filter(
    ({ method, channel }) => method === 'linearRampToValueAtTime' && channel === 'music',
  );
}

test.describe('Audio manager (F-13, GDD 7.1.1 "Âm thanh")', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await seedAudioSettings(page);
    await serveManifest(page);
  });

  test('nothing sounds before the first gesture, then the loop of the screen starts within 1s', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const manifest = page.waitForResponse(/audio-manifest\.json$/);
    await page.goto('/');
    await expect(page.getByTestId('title-screen')).toBeVisible();
    expect((await manifest).status()).toBe(200);
    await page.waitForTimeout(300);
    expect(await audioContextStates(page)).toEqual([]);
    expect(await audioStarts(page)).toEqual([]);
    await firstGesture(page);
    await expect.poll(() => startsWhere(page, isLoopOf('music.menu'))).toHaveLength(1);
    const [menu] = await startsWhere(page, isLoopOf('music.menu'));
    const gestureAtMs = await page.evaluate(() => window.audioProbe.firstGestureAtMs);
    expect((menu?.atMs ?? Infinity) - (gestureAtMs ?? 0)).toBeLessThanOrEqual(1000);
    expect(await page.evaluate(() => window.audioProbe.resumes)).toBe(1);
    expect(errors).toEqual([]);
  });

  test('the panel shows the stored volumes, and a moved slider and a muted channel survive a reload', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openShop(page);
    await page.getByTestId('audio-settings-open').click();
    const panel = page.getByTestId('audio-settings');
    await expect(panel).toBeVisible();
    for (const [channel, volume] of [
      ['music', '50'],
      ['sfx', '70'],
      ['voice', '90'],
    ] as const) {
      await expect(page.getByTestId(`audio-volume-${channel}`)).toHaveValue(volume);
      await expect(page.getByTestId(`audio-mute-${channel}`)).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    }
    await page.getByTestId('audio-volume-music').fill('20');
    expect(await channelGains(page)).toMatchObject({ music: expect.closeTo(0.2, 4) });
    await page.getByTestId('audio-mute-voice').click();
    await expect(page.getByTestId('audio-mute-voice')).toHaveAttribute('aria-pressed', 'true');
    const stored = {
      masterMuted: false,
      channels: {
        music: { volume: 20, muted: false },
        sfx: { volume: 70, muted: false },
        voice: { volume: 90, muted: true },
      },
    };
    expect(
      JSON.parse(await page.evaluate((key) => localStorage.getItem(key) ?? '', AUDIO_STORAGE_KEY)),
    ).toEqual(stored);
    await page.keyboard.press('Escape');
    await expect(panel).toHaveCount(0);
    await page.reload();
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    await firstGesture(page);
    await expect
      .poll(() => channelGains(page))
      .toEqual({
        music: expect.closeTo(0.2, 4),
        sfx: expect.closeTo(0.7, 4),
        voice: 0,
      });
    await page.getByTestId('audio-settings-open').click();
    await expect(page.getByTestId('audio-volume-music')).toHaveValue('20');
    await expect(page.getByTestId('audio-mute-voice')).toHaveAttribute('aria-pressed', 'true');
    await page.mouse.click(640, 700);
    await expect(panel).toHaveCount(0);
    await page.getByTestId('audio-settings-open').click();
    await page.getByTestId('audio-settings-close').click();
    await expect(panel).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('a fresh profile opens the panel on music 50, sfx 80, voice 80 with nothing muted', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = collectErrors(page);
    await serveManifest(page);
    await openShop(page);
    await page.getByTestId('audio-settings-open').click();
    for (const [channel, volume] of [
      ['music', '50'],
      ['sfx', '80'],
      ['voice', '80'],
    ] as const) {
      await expect(page.getByTestId(`audio-volume-${channel}`)).toHaveValue(volume);
      await expect(page.getByTestId(`audio-mute-${channel}`)).toHaveAttribute(
        'aria-pressed',
        'false',
      );
    }
    expect(errors).toEqual([]);
    await context.close();
  });

  test('sfx-toggle mutes everything, keeps it after a reload, and takes over meowmeta.sfx = "off"', async ({
    browser,
  }) => {
    const context = await browser.newContext();
    const page = await context.newPage();
    const errors = collectErrors(page);
    await serveManifest(page);
    await page.addInitScript(() => {
      if (sessionStorage.getItem('seeded') !== null) return;
      sessionStorage.setItem('seeded', 'yes');
      localStorage.setItem('meowmeta.sfx', 'off');
    });
    await openShop(page);
    const toggle = page.getByTestId('sfx-toggle');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    await expect(toggle.locator('img')).toHaveAttribute('src', 'assets/ui/icon-sfx-off.webp');
    const keys = () =>
      page.evaluate((key) => {
        const stored: unknown = JSON.parse(localStorage.getItem(key) ?? 'null');
        const masterMuted =
          typeof stored === 'object' && stored !== null
            ? Reflect.get(stored, 'masterMuted')
            : undefined;
        return { legacy: localStorage.getItem('meowmeta.sfx'), masterMuted };
      }, AUDIO_STORAGE_KEY);
    expect(await keys()).toEqual({ legacy: null, masterMuted: true });
    await toggle.click();
    await expect(toggle).toHaveAttribute('aria-pressed', 'false');
    expect(await keys()).toEqual({ legacy: null, masterMuted: false });
    await toggle.click();
    await page.reload();
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    await expect(toggle).toHaveAttribute('aria-pressed', 'true');
    expect(errors).toEqual([]);
    await context.close();
  });

  test('Shop to Battle crossfades both loops in 800ms on equal-power curves with at most 2 loops running', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openShop(page);
    await firstGesture(page);
    await expect.poll(() => startsWhere(page, isLoopOf('music.shop'))).toHaveLength(1);
    const before = (await audioParams(page)).length;
    await startFight(page);
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await expect.poll(() => startsWhere(page, isLoopOf('music.battle'))).toHaveLength(1);
    const curves = (await audioParams(page))
      .slice(before)
      .filter(({ method, channel }) => method === 'setValueCurveAtTime' && channel === 'music');
    expect(curves).toHaveLength(2);
    const fadeOut = curves.find(({ last }) => last === 0);
    const fadeIn = curves.find(({ first }) => first === 0);
    expect(near(fadeOut?.first, LEVEL, 0.01), JSON.stringify(curves)).toBe(true);
    expect(near(fadeIn?.last, LEVEL, 0.001), JSON.stringify(curves)).toBe(true);
    for (const curve of [fadeOut, fadeIn]) {
      expect(near(curve?.durationMs, CROSSFADE_MS, FADE_SLACK_MS)).toBe(true);
      expect(curve?.delayMs).toBeLessThanOrEqual(FADE_SLACK_MS);
    }
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('round-result')).toBeVisible();
    await page.waitForTimeout(CROSSFADE_MS + 200);
    expect(await page.evaluate(() => window.audioProbe.maxRunningLoops)).toBeLessThanOrEqual(2);
    expect(await page.evaluate(() => window.audioProbe.runningLoops)).toBe(0);
    expect(
      await startsWhere(page, (start) => start.loop && start.channel === 'music'),
    ).toHaveLength(2);
    expect(errors).toEqual([]);
  });

  test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });
    async function typeReserveLine(page: Page, slotIndex: number): Promise<TypedLine> {
      await page.getByTestId(`shop-slot-${slotIndex}`).getByTestId('reserve-button').click();
      return typedLine(page);
    }
    test('a typed line ducks the music to 0.4 in 150ms, lets it back in 300ms once typed, and a pointerdown mid-line releases it at once (V7)', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await openShop(page);
      await firstGesture(page);
      await expect.poll(() => startsWhere(page, isLoopOf('music.shop'))).toHaveLength(1);
      await watchTypedLine(page);
      const gainsBefore = await channelGains(page);
      const before = (await audioParams(page)).length;
      const first = await typeReserveLine(page, 0);
      const releaseStartMs = (up: ProbeParam | undefined) =>
        (up?.atMs ?? 0) + (up?.delayMs ?? 0) - DUCK_RELEASE_MS;
      const typedRamps = duckRamps((await audioParams(page)).slice(before));
      expect(typedRamps, JSON.stringify(typedRamps)).toHaveLength(2);
      const [down, up] = typedRamps;
      expect(down?.last).toBeLessThanOrEqual(DUCK_LEVEL);
      expect(near(down?.delayMs, DUCK_ATTACK_MS, 50), JSON.stringify(typedRamps)).toBe(true);
      expect(up?.last).toBe(1);
      const releaseAfterMs = releaseStartMs(up) - first.shownAtMs;
      expect(near(releaseAfterMs, first.typingMs, 100), `${releaseAfterMs}`).toBe(true);
      expect(near(first.typedInMs, first.typingMs, 100), `${first.typedInMs}`).toBe(true);
      await page.waitForTimeout(DUCK_RELEASE_MS + 100);
      const beforeSecond = (await audioParams(page)).length;
      await page.getByTestId('shop-slot-1').getByTestId('reserve-button').click();
      await expect(page.getByTestId('shopkeeper-untyped')).not.toHaveText('');
      const clickedAtMs = await page.evaluate(() => performance.now());
      await page.mouse.click(4, 4);
      await expect(page.getByTestId('shopkeeper-untyped')).toHaveText('');
      const second = duckRamps((await audioParams(page)).slice(beforeSecond));
      expect(second, JSON.stringify(second)).toHaveLength(3);
      const release = second[2];
      expect(second[0]?.last).toBeLessThanOrEqual(DUCK_LEVEL);
      expect(release?.last).toBe(1);
      expect(near(release?.delayMs, DUCK_RELEASE_MS, 50), JSON.stringify(second)).toBe(true);
      expect(near(release?.atMs, clickedAtMs, 150), JSON.stringify(second)).toBe(true);
      await page.waitForTimeout(DUCK_RELEASE_MS + 100);
      expect(await channelGains(page)).toEqual(gainsBefore);
      expect(errors).toEqual([]);
    });
    test('a typed line starts at most 10 blips a second on voice, each the first 80ms of voice.cageMeow (V7)', async ({
      page,
    }) => {
      const errors = collectErrors(page);
      await openShop(page);
      await firstGesture(page);
      await expect.poll(() => startsWhere(page, isLoopOf('music.shop'))).toHaveLength(1);
      await watchTypedLine(page);
      const heard = (await audioStarts(page)).length;
      const line = await typeReserveLine(page, 0);
      const blips = (await audioStarts(page)).slice(heard).filter(isBlip);
      const voiced = graphemesOf(line.line).filter((grapheme) => grapheme.trim() !== '').length;
      expect(blips.length).toBeGreaterThanOrEqual(1);
      expect(blips.length).toBeLessThanOrEqual(Math.floor(voiced / 3));
      for (const { atMs } of blips) {
        const inOneSecond = blips.filter((blip) => blip.atMs >= atMs && blip.atMs < atMs + 1000);
        expect(inOneSecond.length, JSON.stringify(blips)).toBeLessThanOrEqual(MAX_BLIPS_PER_SECOND);
      }
      expect(blips[0]?.playbackRate).toBeCloseTo(0.9, 5);
      for (const { playbackRate, bufferMs } of blips) {
        expect(BLIP_RATES.some((rate) => near(playbackRate, rate, 1e-6))).toBe(true);
        expect(bufferMs).toBe(FIXTURE_DURATION_MS['voice.cageMeow']);
      }
      expect(errors).toEqual([]);
    });
  });
  test('with prefers-reduced-motion: reduce a line shows whole at once, starts 1 blip and does not duck the music (V7)', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openShop(page);
    await firstGesture(page);
    await expect.poll(() => startsWhere(page, isLoopOf('music.shop'))).toHaveLength(1);
    await watchTypedLine(page);
    const heard = (await audioStarts(page)).length;
    const before = (await audioParams(page)).length;
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    const line = await typedLine(page);
    expect(line.samples.every(({ untyped }) => untyped === '')).toBe(true);
    await page.waitForTimeout(300);
    expect((await audioStarts(page)).slice(heard).filter(isBlip)).toHaveLength(1);
    expect(duckRamps((await audioParams(page)).slice(before))).toEqual([]);
    expect(errors).toEqual([]);
  });
  test('a LOSS plays music.lose on the round result, the Game Over summary plays it once more and then music.menu; a reload plays only music.menu', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await forceOutcome(page, 'LOSS');
    await openShop(page, LAST_ROUND);
    await firstGesture(page);
    await fightToResult(page);
    await expect.poll(() => startsWhere(page, isStinger)).toHaveLength(1);
    await continueFromRoundResult(page);
    await expect(page.getByTestId('game-over-summary')).toBeVisible();
    await expect.poll(() => startsWhere(page, isLoopOf('music.menu'))).toHaveLength(1);
    const stingers = await startsWhere(page, isStingerOf('music.lose'));
    expect(stingers).toHaveLength(2);
    expect(await startsWhere(page, isStinger)).toHaveLength(2);
    const [menu] = await startsWhere(page, isLoopOf('music.menu'));
    const menuStartsAfterMs = (menu?.atMs ?? 0) + (menu?.delayMs ?? 0) - (stingers[1]?.atMs ?? 0);
    expect(
      near(menuStartsAfterMs, FIXTURE_DURATION_MS['music.lose'], 60),
      `${menuStartsAfterMs}`,
    ).toBe(true);
    await page.reload();
    await expect(page.getByTestId('game-over-summary')).toBeVisible();
    await firstGesture(page);
    await expect.poll(() => startsWhere(page, isLoopOf('music.menu'))).toHaveLength(1);
    const [menuAgain] = await startsWhere(page, isLoopOf('music.menu'));
    expect(menuAgain?.delayMs).toBeLessThanOrEqual(FADE_SLACK_MS);
    expect(await startsWhere(page, isStinger)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('a DRAW plays no stinger; STOP on the Victory choice plays music.win once on the Victory modal, then music.menu', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await forceOutcome(page, 'DRAW');
    await openShop(page);
    await firstGesture(page);
    await fightToResult(page);
    await continueFromRoundResult(page);
    await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
    const response = await page.request.post('/api/test-fixtures/runs', {
      data: CHAOS_VICTORY_CHOICE_ROUND_10,
      headers: { 'Idempotency-Key': crypto.randomUUID() },
    });
    const { runId } = await response.json();
    await page.evaluate((path) => {
      history.pushState({}, '', path);
      dispatchEvent(new PopStateEvent('popstate'));
    }, `/runs/${runId}`);
    await expect(page.getByTestId('victory-choice-modal')).toBeVisible();
    expect(await startsWhere(page, isStinger)).toEqual([]);
    await page.getByTestId('victory-stop').click();
    await expect(page.getByTestId('victory-modal')).toBeVisible();
    await expect.poll(() => startsWhere(page, isLoopOf('music.menu'))).toHaveLength(1);
    expect(await startsWhere(page, isStinger)).toHaveLength(1);
    expect(await startsWhere(page, isStingerOf('music.win'))).toHaveLength(1);
    const [menu] = await startsWhere(page, isLoopOf('music.menu'));
    expect(near(menu?.delayMs, FIXTURE_DURATION_MS['music.win'], 60), `${menu?.delayMs}`).toBe(
      true,
    );
    expect(errors).toEqual([]);
  });
});

test.describe('Muted channels start nothing', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await serveManifest(page);
  });

  async function pressShopButtons(page: Page): Promise<void> {
    await openShop(page);
    await firstGesture(page);
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    await page.getByTestId('recipe-book-button').click();
    await page.waitForTimeout(400);
  }

  test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });
    for (const muted of ['voice', 'master'] as const) {
      test(`${muted} muted: a line still types at 30 graphemes a second and starts 0 blips (V7)`, async ({
        page,
      }) => {
        const errors = collectErrors(page);
        await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, muted));
        await openShop(page);
        await firstGesture(page);
        await page.waitForTimeout(500);
        await watchTypedLine(page);
        await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
        const line = await typedLine(page);
        expect(near(line.typedInMs, line.typingMs, 100), `${line.typedInMs}`).toBe(true);
        expect(line.samples.some(({ typed, untyped }) => typed !== '' && untyped !== '')).toBe(
          true,
        );
        expect((await audioStarts(page)).filter(on('voice'))).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
  test('music muted: 0 start() on music while sfx still plays', async ({ page }) => {
    const errors = collectErrors(page);
    await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, 'music'));
    await pressShopButtons(page);
    const starts = await audioStarts(page);
    expect(starts.filter(on('music'))).toEqual([]);
    expect(starts.filter(on('sfx')).length).toBeGreaterThan(0);
    expect(starts.filter(({ channel }) => channel === 'unnamed' || channel === 'none')).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('sfx muted: 0 start() on sfx while the music still plays', async ({ page }) => {
    const errors = collectErrors(page);
    await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, 'sfx'));
    await pressShopButtons(page);
    const starts = await audioStarts(page);
    expect(starts.filter(on('sfx'))).toEqual([]);
    expect(starts.filter(isLoopOf('music.shop'))).toHaveLength(1);
    expect(starts.filter(({ channel }) => channel === 'unnamed' || channel === 'none')).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('master muted: 0 start() through the Shop, a 4x replay, the round result and Continue', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, 'master'));
    await forceOutcome(page, 'WIN');
    await pressShopButtons(page);
    await page.getByTestId('recipe-book-close').click();
    await expect(page.getByTestId('sfx-toggle')).toHaveAttribute('aria-pressed', 'true');
    await startFight(page);
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await expect(page.getByTestId('battle-controls').getByTestId('sfx-toggle')).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    await page.getByTestId('speed-4x').click();
    await page.waitForTimeout(600);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('round-result')).toBeVisible();
    await continueFromRoundResult(page);
    await page.waitForTimeout(300);
    expect(await audioContextStates(page)).toEqual(['running']);
    expect(await audioStarts(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('voice muted: /dev/audio starts 0 voices on voice, and 1 once it is unmuted', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, 'voice'));
    await page.goto('/dev/audio');
    const meow = page.locator('[data-testid="audio-preview-cue"][data-cue-id="voice.cageMeow"]');
    await meow.click();
    await page.waitForTimeout(300);
    expect(await audioStarts(page)).toEqual([]);
    await page.evaluate(([key, value]) => localStorage.setItem(key, value), [
      AUDIO_STORAGE_KEY,
      JSON.stringify(DISTINCT_VOLUMES),
    ] as const);
    await page.reload();
    await meow.click();
    await expect.poll(() => startsWhere(page, on('voice'))).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});

test.describe('Audio manifest', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await seedAudioSettings(page);
  });

  test('a manifest that misses a cue id opens no AudioContext, disables both buttons and leaves the Shop usable', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await serveManifest(page, withoutCue(synthManifest(), 'sfx.misplace'));
    await openShop(page);
    const toggle = page.getByTestId('sfx-toggle');
    await expect(toggle).toBeDisabled();
    await expect(toggle).toHaveAttribute('title', /^Manifest âm thanh lỗi: .*sfx\.misplace/);
    await expect(page.getByTestId('audio-settings-open')).toBeDisabled();
    await expect(page.getByTestId('audio-settings-open')).toHaveAttribute(
      'title',
      /^Manifest âm thanh lỗi: .*sfx\.misplace/,
    );
    const reserve = page.getByTestId('shop-slot-0').getByTestId('reserve-button');
    await reserve.click();
    await expect(reserve).toHaveAttribute('aria-pressed', 'true');
    await page.keyboard.press('b');
    await page.waitForTimeout(300);
    expect(await audioContextStates(page)).toEqual([]);
    expect(await audioStarts(page)).toEqual([]);
    expect(errors).toEqual([]);
  });

  test('files load in the GDD order, once each, from the paths of the manifest; a WIN starts music.win once and the Combat Log adds none', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const files: Readonly<Record<string, number>> = {
      'music/shop-new.ogg': 1200,
      'music/battle.ogg': 1300,
      'music/win.ogg': 400,
      'music/lose.ogg': 500,
      'sfx/coin-new.ogg': 110,
      'voice/meow.ogg': 130,
    };
    const loop = { loopStartMs: 0, loopEndMs: 1000 };
    let manifest = synthManifest();
    manifest = withCue(manifest, 'music.shop', {
      ...fileCueJson('music.shop', 'music/shop-new.ogg'),
      ...loop,
    });
    manifest = withCue(manifest, 'music.battle', {
      ...fileCueJson('music.battle', 'music/battle.ogg'),
      ...loop,
    });
    manifest = withCue(manifest, 'music.win', fileCueJson('music.win', 'music/win.ogg'));
    manifest = withCue(manifest, 'music.lose', fileCueJson('music.lose', 'music/lose.ogg'));
    manifest = withCue(manifest, 'sfx.coin', fileCueJson('sfx.coin', 'sfx/coin-new.ogg'));
    manifest = withCue(manifest, 'voice.cageMeow', fileCueJson('voice.cageMeow', 'voice/meow.ogg'));
    await serveManifest(page, manifest);
    const requested = await serveAudioFiles(page, (path) => {
      const durationMs = files[path];
      return durationMs === undefined ? undefined : wavFile(durationMs);
    });
    await forceOutcome(page, 'WIN');
    await openShop(page);
    await page.waitForTimeout(300);
    expect(requested).toEqual([]);
    await firstGesture(page);
    await expect
      .poll(() => startsWhere(page, (start) => start.loop && start.bufferMs === 1200))
      .toHaveLength(1);
    await expect.poll(() => requested).toHaveLength(3);
    expect(requested[0]).toBe('music/shop-new.ogg');
    expect([...requested].sort()).toEqual([
      'music/shop-new.ogg',
      'sfx/coin-new.ogg',
      'voice/meow.ogg',
    ]);
    await fightToResultOf(page, 1300);
    await expect.poll(() => [...requested].sort()).toEqual(Object.keys(files).sort());
    await expect
      .poll(() => startsWhere(page, (start) => !start.loop && start.bufferMs === 400))
      .toHaveLength(1);
    await page.getByTestId('round-result-log').click();
    await expect(page.getByTestId('combat-log')).toBeVisible();
    await page.getByTestId('combat-log-close').click();
    await page.getByTestId('round-result').click({ position: { x: 4, y: 4 } });
    await page.waitForTimeout(300);
    expect(
      await startsWhere(page, (start) => start.channel === 'music' && !start.loop),
    ).toHaveLength(1);
    expect(await page.evaluate(() => window.audioProbe.decodes)).toBe(6);
    expect(errors).toEqual([]);
  });

  test('a file that does not decode raises an error and its cue is skipped, while other cues play', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const cueId: CueId = 'sfx.coin';
    await serveManifest(
      page,
      withCue(synthManifest(), cueId, fileCueJson(cueId, 'sfx/broken.ogg')),
    );
    const requested = await serveAudioFiles(page, () => Buffer.from('this is not audio'));
    await page.goto('/dev/audio');
    await page.locator('[data-cue-id="sfx.misplace"]').click();
    await expect.poll(() => errors).toEqual([cueFileError(cueId, 'sfx/broken.ogg')]);
    const broken = page.locator(`[data-cue-id="${cueId}"]`);
    await expect(broken.getByTestId('audio-preview-detail')).toHaveText('sfx/broken.ogg');
    await broken.click();
    await expect
      .poll(() => errors)
      .toEqual([cueFileError(cueId, 'sfx/broken.ogg'), cueFileError(cueId, 'sfx/broken.ogg')]);
    await page.locator('[data-cue-id="sfx.misplace"]').click();
    await expect
      .poll(async () => (await startsWhere(page, on('sfx'))).map(({ bufferMs }) => bufferMs))
      .toEqual([FIXTURE_DURATION_MS['sfx.misplace'], FIXTURE_DURATION_MS['sfx.misplace']]);
    expect(await audioStarts(page)).toHaveLength(2);
    expect(requested).toEqual(['sfx/broken.ogg']);
    expect(errors).toEqual([
      cueFileError(cueId, 'sfx/broken.ogg'),
      cueFileError(cueId, 'sfx/broken.ogg'),
    ]);
  });
  test('a file the server does not have raises an error and its cue is skipped', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const cueId: CueId = 'music.win';
    await serveManifest(
      page,
      withCue(synthManifest(), cueId, fileCueJson(cueId, 'music/missing.ogg')),
    );
    const requested = await serveAudioFiles(page, () => undefined);
    await page.goto('/dev/audio');
    await page.locator(`[data-cue-id="${cueId}"]`).click();
    await expect.poll(() => errors).toEqual([NOT_FOUND, cueFileError(cueId, 'music/missing.ogg')]);
    await page.locator('[data-cue-id="music.lose"]').click();
    await expect
      .poll(async () => (await audioStarts(page)).map(({ bufferMs }) => bufferMs))
      .toEqual([FIXTURE_DURATION_MS['music.lose']]);
    expect(requested).toEqual(['music/missing.ogg']);
    expect(errors).toEqual([NOT_FOUND, cueFileError(cueId, 'music/missing.ogg')]);
  });
  test('a loop file the server does not have leaves the Shop without music, and the sfx files still load', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    let manifest = withCue(synthManifest(), 'music.shop', {
      ...fileCueJson('music.shop', 'music/missing.ogg'),
      loopStartMs: 0,
      loopEndMs: 1000,
    });
    manifest = withCue(manifest, 'sfx.coin', fileCueJson('sfx.coin', 'sfx/coin.ogg'));
    await serveManifest(page, manifest);
    const requested = await serveAudioFiles(page, (path) =>
      path === 'sfx/coin.ogg' ? wavFile(110) : undefined,
    );
    await openShop(page);
    await firstGesture(page);
    await expect.poll(() => requested).toEqual(['music/missing.ogg', 'sfx/coin.ogg']);
    await expect.poll(() => page.evaluate(() => window.audioProbe.decodesDone)).toBe(1);
    expect(await startsWhere(page, on('music'))).toEqual([]);
    expect(errors).toEqual([NOT_FOUND, cueFileError('music.shop', 'music/missing.ogg')]);
  });
  test('/dev/audio lists every cue by channel with its source, and plays one of each channel', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const manifest = withCue(synthManifest(), 'sfx.coin', fileCueJson('sfx.coin', 'sfx/coin.ogg'));
    await serveManifest(page, manifest);
    await serveAudioFiles(page, () => wavFile(110));
    await page.goto('/dev/audio');
    const rows = page.getByTestId('audio-preview-cue');
    await expect(rows).toHaveCount(Object.keys(manifest.cues).length);
    for (const [channel, count] of [
      ['music', 5],
      ['sfx', 2 + 9 * 2 * 2],
      ['voice', 1],
    ] as const) {
      await expect(
        page.locator(`[data-channel="${channel}"]`).getByTestId('audio-preview-cue'),
      ).toHaveCount(count);
    }
    const coin = page.locator('[data-cue-id="sfx.coin"]');
    await expect(coin).toHaveAttribute('data-source', 'FILE');
    await expect(coin.getByTestId('audio-preview-detail')).toHaveText('sfx/coin.ogg');
    await expect(coin.getByTestId('audio-preview-license')).toHaveText('CC0');
    await expect(coin.getByTestId('audio-preview-note')).toHaveCount(0);
    await expect(
      page.locator('[data-source="SYNTH_PLACEHOLDER"]').getByTestId('audio-preview-note'),
    ).toHaveText(Array.from({ length: Object.keys(manifest.cues).length - 1 }, () => 'tạm'));
    for (const cueId of ['music.win', 'sfx.coin', 'voice.cageMeow']) {
      await page.locator(`[data-cue-id="${cueId}"]`).click();
    }
    await expect
      .poll(async () => (await audioStarts(page)).map(({ channel }) => channel).sort())
      .toEqual(['music', 'sfx', 'voice']);
    expect(errors).toEqual([]);
  });
});

async function fightToResultOf(page: Page, battleLoopMs: number): Promise<void> {
  await startFight(page);
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  await expect
    .poll(() => startsWhere(page, (start) => start.loop && start.bufferMs === battleLoopMs))
    .toHaveLength(1);
  await page.getByTestId('skip-button').click();
  await expect(page.getByTestId('round-result')).toBeVisible();
}
