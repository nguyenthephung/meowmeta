import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { isItemCode } from '../src/app/api/contract';
import { FINISHER_MS_PER_TICK, FINISHER_TICKS } from '../src/app/arena/replay/playback-clock';
import { foleyCueOf, type CueId } from '../src/app/audio/audio-manifest';
import type { ShopFoleyAction } from '../src/app/audio/foley';
import { FIXTURE_GAIN_PERMILLE } from '../src/app/audio/testing/manifest-fixture';
import { MAX_VOICES_PER_FRAME } from '../src/app/audio/sfx-cues';
import { parseCatalog, type GameCatalog } from '../src/app/catalog/catalog-parser';
import { goldenBattle } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import {
  DISTINCT_VOLUMES,
  seedAudioSettings,
  serveManifest,
  serveSfxFiles,
  sfxFileManifest,
  sfxFilesDecoded,
  withMuted,
} from './support/audio-fixture';
import { audioStarts, probeAudio, type ProbeStart } from './support/audio-probe';
import {
  CHAOS_ROUND_1,
  CHAOS_ROUND_1_SHOP,
  TECH_ROUND_1,
  TECH_ROUND_1_FIRST_ROLL,
  pinnedSlot,
} from './support/fixtures';
import {
  collectErrors,
  openFixtureRun,
  pullRope,
  runOf,
  startFight,
  type FixtureRun,
} from './support/run-flow';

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

const ROUND_18: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 9,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
const LONG_TASK_MS = 50;
const ITEM_VOICE_LOWPASS_HZ = 2000;
const CAGE_HOVERS = 5;
const CAGE_HOVER_GAP_MS = 100;
const SFX_FILES = sfxFileManifest();

interface Point {
  readonly x: number;
  readonly y: number;
}

interface PlayedFile {
  readonly cueId: CueId;
  readonly playbackRate: number;
  readonly gain: number;
}

const FIXTURE_VARIANTS = 2;
const FIXTURE_GAIN = FIXTURE_GAIN_PERMILLE / 1000;
const HANDLE_SHAPE: Readonly<Record<ShopFoleyAction, Pick<PlayedFile, 'playbackRate' | 'gain'>>> = {
  PICK_UP: { playbackRate: 1.12, gain: 0.7 },
  PLACE: { playbackRate: 0.94, gain: 1 },
  MISPLACE: { playbackRate: 0.8, gain: 0.8 },
  SELL: { playbackRate: 1, gain: 0.9 },
};
const hundredths = (value: number): number => Math.round(value * 100) / 100;
const companion = (cueId: 'sfx.coin' | 'sfx.misplace'): PlayedFile => ({
  cueId,
  playbackRate: 1,
  gain: FIXTURE_GAIN,
});

declare global {
  interface Window {
    sfxLongTasks: { start: number; duration: number }[];
  }
}

function installLongTaskProbe(): void {
  window.sfxLongTasks = [];
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      window.sfxLongTasks.push({ start: startTime, duration });
    }
  }).observe({ type: 'longtask', buffered: true });
}

async function centreOf(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('the locator has no box');
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

async function cellCentre(page: Page, cell: Point): Promise<Point> {
  return page.getByTestId('backpack-grid').evaluate((grid, { x, y }) => {
    const rect = grid.getBoundingClientRect();
    return {
      x: rect.left + grid.clientLeft + x * 64 + 32,
      y: rect.top + grid.clientTop + y * 64 + 32,
    };
  }, cell);
}

function mutation(page: Page, path: string): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(path),
  );
}

async function catalogOf(page: Page): Promise<GameCatalog> {
  const response = await page.request.get('/api/catalog');
  expect(response.status()).toBe(200);
  return parseCatalog(await response.json());
}

function cueIdOfFixtureFileLength(bufferMs: number | undefined): CueId {
  const cueId = bufferMs === undefined ? undefined : SFX_FILES.cueIdOfMs.get(bufferMs);
  if (cueId === undefined) {
    throw new Error(`a decoded buffer of ${bufferMs}ms is no file of the fixture manifest`);
  }
  return cueId;
}
function decodedSfxStarts(starts: readonly ProbeStart[]): PlayedFile[] {
  return starts
    .filter(({ channel, decoded }) => channel === 'sfx' && decoded)
    .map(({ bufferMs, playbackRate, levelGain }) => {
      if (playbackRate === undefined || levelGain === undefined) {
        throw new Error(`a decoded buffer of ${bufferMs}ms started with no rate or no gain`);
      }
      return {
        cueId: cueIdOfFixtureFileLength(bufferMs),
        playbackRate: hundredths(playbackRate),
        gain: hundredths(levelGain),
      };
    });
}

test.describe('Material foley from files (GDD 7.1.1, F-13)', () => {
  test.beforeEach(async ({ page }) => {
    await probeAudio(page);
    await seedAudioSettings(page);
    await serveSfxFiles(page, SFX_FILES);
  });

  test('pick up, valid drop, wrong drop and sell each start one foley file of the item material', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const run = await openFixtureRun(page, CHAOS_ROUND_1);
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    const catalog = await catalogOf(page);
    const materialOf = (code: string) => {
      const piece = isItemCode(code) ? catalog.piece(code) : undefined;
      if (piece === undefined) throw new Error(`${code} is not in GET /api/catalog`);
      return piece.material;
    };
    const { driedFish } = CHAOS_ROUND_1_SHOP;
    const popCat = run.backpack.items.find(({ itemCode }) => itemCode === 'POP_CAT');
    if (popCat === undefined) throw new Error('the CHAOS fixture run starts with POP_CAT');
    const food = materialOf(driedFish.itemCode);
    const cat = materialOf(popCat.itemCode);
    expect(food).not.toBe(cat);
    let actions = 0;
    const foleyOf = (material: typeof food, action: ShopFoleyAction): PlayedFile => ({
      cueId: `foley.${material}.HANDLE.${actions++ % FIXTURE_VARIANTS}`,
      playbackRate: HANDLE_SHAPE[action].playbackRate,
      gain: hundredths(FIXTURE_GAIN * HANDLE_SHAPE[action].gain),
    });
    const nowhere = await centreOf(page.getByTestId('hud-round'));
    await page.mouse.click(nowhere.x, nowhere.y);
    await sfxFilesDecoded(page, SFX_FILES);
    let heard = (await audioStarts(page)).length;
    const sinceLast = async (): Promise<ProbeStart[]> => {
      const starts = await audioStarts(page);
      const fresh = starts.slice(heard);
      heard = starts.length;
      return fresh;
    };

    const stall = await centreOf(await pinnedSlot(page, driedFish));
    await page.mouse.move(stall.x, stall.y);
    await page.mouse.down();
    expect(decodedSfxStarts(await sinceLast())).toEqual([foleyOf(food, 'PICK_UP')]);

    const storage = await centreOf(page.getByTestId('storage-box'));
    const bought = mutation(page, '/shop/buy');
    await page.mouse.move(storage.x, storage.y, { steps: 8 });
    await page.mouse.up();
    const afterBuy = await runOf(await bought);
    await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${afterBuy.gold}`);
    const placed = await sinceLast();
    expect(decodedSfxStarts(placed)).toEqual([foleyOf(food, 'PLACE'), companion('sfx.coin')]);
    expect(
      placed.filter(({ channel, decoded }) => channel === 'sfx' && !decoded),
      'the fx.voice of the bought item goes through one 2000 Hz low-pass',
    ).toEqual([expect.objectContaining({ lowpassHz: ITEM_VOICE_LOWPASS_HZ })]);

    const onGrid = await cellCentre(page, popCat.anchor);
    await page.mouse.move(onGrid.x, onGrid.y);
    await page.mouse.down();
    await page.mouse.move(nowhere.x, nowhere.y, { steps: 8 });
    expect(decodedSfxStarts(await sinceLast())).toEqual([foleyOf(cat, 'PICK_UP')]);
    await page.mouse.up();
    expect(decodedSfxStarts(await sinceLast())).toEqual([
      foleyOf(cat, 'MISPLACE'),
      companion('sfx.misplace'),
    ]);

    const sellZone = await centreOf(page.getByTestId('sell-zone'));
    await page.mouse.move(onGrid.x, onGrid.y);
    await page.mouse.down();
    await page.mouse.move(sellZone.x, sellZone.y, { steps: 8 });
    expect(decodedSfxStarts(await sinceLast())).toEqual([foleyOf(cat, 'PICK_UP')]);
    const sold = mutation(page, '/shop/sell');
    await page.mouse.up();
    const afterSell = await runOf(await sold);
    await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${afterSell.gold}`);
    expect(decodedSfxStarts(await sinceLast())).toEqual([
      foleyOf(cat, 'SELL'),
      companion('sfx.coin'),
    ]);
    expect(errors).toEqual([]);
  });

  test(`${CAGE_HOVERS} hovers of one cage compartment within 1s meow at most twice on the voice channel`, async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openFixtureRun(page, TECH_ROUND_1);
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    const rolled = mutation(page, '/shop/roll');
    await pullRope(page);
    expect((await rolled).status()).toBe(200);
    const { huhCat } = TECH_ROUND_1_FIRST_ROLL;
    const compartment = page
      .getByTestId('market-cage')
      .getByTestId(`shop-slot-${huhCat.slotIndex}`);
    await expect(compartment).toHaveAttribute('data-item-code', huhCat.itemCode);
    const inCage = await centreOf(compartment);
    const nowhere = await centreOf(page.getByTestId('hud-round'));
    await page.mouse.move(nowhere.x, nowhere.y);
    const heard = (await audioStarts(page)).length;
    const began = Date.now();
    for (let hover = 0; hover < CAGE_HOVERS; hover++) {
      await page.mouse.move(inCage.x, inCage.y);
      await page.mouse.move(nowhere.x, nowhere.y);
      await page.waitForTimeout(CAGE_HOVER_GAP_MS);
    }
    expect(Date.now() - began).toBeLessThanOrEqual(1000);
    const meows = (await audioStarts(page))
      .slice(heard)
      .filter(({ channel, playedMs }) => channel === 'voice' && playedMs === undefined);
    expect(meows.length).toBeGreaterThanOrEqual(1);
    expect(meows.length).toBeLessThanOrEqual(2);
    expect(errors).toEqual([]);
  });

  test(`a 4x replay of a Round 18 battle starts at most ${MAX_VOICES_PER_FRAME} voices a frame, with IMPACT files and no long task over ${LONG_TASK_MS}ms`, async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await page.addInitScript(installLongTaskProbe);
    await openFixtureRun(page, ROUND_18);
    await expect(page.getByTestId('hud-round')).toHaveText('Round 18');
    await startFight(page);
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await sfxFilesDecoded(page, SFX_FILES);
    await page.getByTestId('speed-4x').click();
    const heard = (await audioStarts(page)).length;
    const fourX = await page.evaluate(() => performance.now());
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    const voices = (await audioStarts(page))
      .slice(heard)
      .filter(({ channel }) => channel === 'sfx');
    const perFrame = new Map<number, number>();
    for (const { frame } of voices) {
      if (frame !== undefined) perFrame.set(frame, (perFrame.get(frame) ?? 0) + 1);
    }
    expect(perFrame.size).toBeGreaterThan(0);
    expect(Math.max(...perFrame.values())).toBeLessThanOrEqual(MAX_VOICES_PER_FRAME);
    const groups = decodedSfxStarts(voices).map(({ cueId }) => foleyCueOf(cueId)?.group);
    expect(groups.length).toBeGreaterThan(0);
    expect(groups.every((group) => group === 'IMPACT')).toBe(true);
    const longTasks = await page.evaluate(() => window.sfxLongTasks);
    expect(
      longTasks.filter(({ start, duration }) => start >= fourX && duration > LONG_TASK_MS),
    ).toEqual([]);
    expect(errors).toEqual([]);
  });
});

test.describe('Master mute', () => {
  test('starts nothing through a whole 4x replay', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await probeAudio(page);
    await seedAudioSettings(page, withMuted(DISTINCT_VOLUMES, 'master'));
    await serveSfxFiles(page, SFX_FILES);
    await fightGolden(page, WON);
    await page.getByTestId('speed-4x').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    expect(await audioStarts(page)).toEqual([]);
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
