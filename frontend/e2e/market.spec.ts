import {
  expect,
  test,
  type Locator,
  type Page,
  type Request,
  type Response,
} from '@playwright/test';
import { readFileSync } from 'node:fs';
import type { ClassCode, GridPoint } from '../src/app/api/contract';
import type { RunState } from '../src/app/api/run-state';
import {
  parseCatalog,
  sellRefund,
  type CatalogPiece,
  type GameCatalog,
} from '../src/app/catalog/catalog-parser';
import { FIGHT_COUNTDOWN_MS } from '../src/app/shop/fight-phase';
import { ROPE_HOLD_MS, ROPE_STRETCH_MAX_PX } from '../src/app/shop/market/rope-pull';
import { isBroke, type ShopkeeperMood } from '../src/app/shop/market/shopkeeper';
import { graphemesOf } from '../src/app/shop/market/typewriter';
import { assertFlatAncestors } from './support/flat-plane';
import {
  CHAOS_ROUND_1,
  CHAOS_ROUND_1_SHOP,
  pinnedSlot,
  TECH_ROUND_1,
  TECH_ROUND_1_FIRST_ROLL,
  TECH_ROUND_1_SHOP,
  type PinnedOffer,
} from './support/fixtures';
import { openFixtureRun, readRun, ROPE_ROLL_PX, runOf } from './support/run-flow';
import { shownInWholeGraphemes, typedLine, watchTypedLine } from './support/typed-line';
import { collectErrorsWithImages } from './support/page-errors';
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const RUN_PATH = /^\/api\/runs\/[0-9a-f-]{36}$/;
const ROLL_PATH = /\/shop\/roll$/;
const ROLL_COST = 2;
const CORD_PX = 80;
const QUIET_MS = 500;
const ENTER_TAP_MS = 100;
const COUNTDOWN_SLACK_MS = 150;
const CANCEL_QUIET_MS = 5_000;
const POP_CAT_ANCHOR: GridPoint = { x: 6, y: 2 };
const STALL_PARTS = [
  'shop-dock',
  'market-mat',
  'market-cage',
  'roll-button',
  'roll-tarp',
  'sell-zone',
  'sell-chalkboard',
  'money-tin',
  'shopkeeper',
  'fight-button',
] as const;
const TALK_MS = 2400;
const SHOPKEEPER_LINES_PATH = 'src/app/i18n/shopkeeper-lines.vi.json';
const near = (value: number, target: number, slack: number) => Math.abs(value - target) <= slack;
const REFUND_RATE_AT_REST = 'Trả 50% giá gốc';
const PRICE_FONT_SIZE = '20px';
const PRICE_TAG_SYMBOL_PX = 24;
const RESERVE_HIT_PX = 32;
const IDLE_MS = 20_000;
const SLEEPY_IMAGE_PATH = /\/assets\/ui\/market\/shopkeeper-sleepy\.webp$/;
const CENTRE_OF_STARTER_BACKPACK: GridPoint = { x: 3, y: 3 };
const CHEAP_REFUND_GOLD = 2;
const TECH_ROUND_1_FIRST_ROLL_BY_AREA: Record<Area, PinnedOffer> = {
  'market-mat': TECH_ROUND_1_FIRST_ROLL.driedFish,
  'market-cage': TECH_ROUND_1_FIRST_ROLL.huhCat,
};
interface Point {
  readonly x: number;
  readonly y: number;
}
type Area = 'market-mat' | 'market-cage';
declare global {
  interface Window {
    coinPaths: { first: string; last: string }[];
  }
}
function posted(page: Page, path: RegExp): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && path.test(new URL(response.url()).pathname),
  );
}
async function startRun(page: Page, classCode: ClassCode = 'CHAOS'): Promise<RunState> {
  await page.goto('/');
  const created = posted(page, /^\/api\/runs$/);
  await page.locator(`button[data-class-code="${classCode}"]`).click();
  await page.getByTestId('play-now-button').click();
  const run = await runOf(await created, 201);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return run;
}
async function openChaosFixture(page: Page): Promise<RunState> {
  const run = await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return run;
}
async function catalogOf(page: Page): Promise<GameCatalog> {
  const response = await page.request.get('/api/catalog');
  expect(response.status()).toBe(200);
  return parseCatalog(await response.json());
}
function pieceOf(catalog: GameCatalog, code: string): CatalogPiece {
  const piece = [...catalog.items.values(), ...catalog.bags.values()].find(
    (candidate) => candidate.code === code,
  );
  if (piece === undefined) throw new Error(`GET /api/catalog lists no ${code}`);
  return piece;
}
function isCat(piece: CatalogPiece): boolean {
  return piece.kind === 'ITEM' && piece.tags.includes('CAT');
}
function rollRequests(page: Page): Request[] {
  const seen: Request[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && ROLL_PATH.test(new URL(request.url()).pathname)) {
      seen.push(request);
    }
  });
  return seen;
}
async function centreOf(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`${locator} has no box`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}
function xy({ x, y }: Point): [number, number] {
  return [x, y];
}
async function cellCentre(page: Page, cell: GridPoint): Promise<Point> {
  return page.getByTestId('backpack-grid').evaluate((grid, { x, y }) => {
    const rect = grid.getBoundingClientRect();
    return {
      x: rect.left + grid.clientLeft + x * 64 + 32,
      y: rect.top + grid.clientTop + y * 64 + 32,
    };
  }, cell);
}
async function drag(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}
async function pullRope(page: Page, dy: number, release = true): Promise<void> {
  const rope = await centreOf(page.getByTestId('roll-button'));
  await page.mouse.move(rope.x, rope.y);
  await page.mouse.down();
  await page.mouse.move(rope.x, rope.y + dy, { steps: 6 });
  if (release) await page.mouse.up();
}
async function cordHeight(page: Page): Promise<number> {
  return page
    .getByTestId('roll-button')
    .locator('.roll-cord')
    .evaluate((cord) => cord.getBoundingClientRect().height);
}
async function expectGold(page: Page, gold: number): Promise<void> {
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${gold}`);
}
async function rewriteRun(page: Page, rewrite: (run: Record<string, unknown>) => void) {
  await page.route(
    (url) => RUN_PATH.test(url.pathname),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const response = await route.fetch();
      const run = await response.json();
      rewrite(run);
      return route.fulfill({ response, json: run });
    },
  );
  await page.reload();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}
function stallCodes(run: RunState): (string | undefined)[] {
  return run.shop.slots.map((slot) => slot.offer?.itemCode);
}
async function expectSlotsShow(page: Page, run: RunState): Promise<void> {
  for (const { slotIndex, offer } of run.shop.slots) {
    const slot = page.getByTestId(`shop-slot-${slotIndex}`);
    if (offer === undefined) {
      const sign = (await areaOfSlot(page, slotIndex)) === 'market-cage' ? 'Đã có chủ' : 'ĐÃ BÁN';
      await expect(slot.getByTestId('slot-sold')).toHaveText(sign);
    } else await expect(slot).toHaveAttribute('data-item-code', offer.itemCode);
  }
}
async function expectMood(page: Page, mood: ShopkeeperMood, timeout?: number): Promise<void> {
  await expect(page.getByTestId('shopkeeper')).toHaveAttribute('data-mood', mood, { timeout });
}
function bubbleOf(page: Page): Locator {
  return page.getByTestId('shopkeeper-bubble');
}
async function buyIntoStorage(page: Page, slotIndex: number): Promise<RunState> {
  const bought = posted(page, /\/shop\/buy$/);
  await drag(
    page,
    await centreOf(page.getByTestId(`shop-slot-${slotIndex}`)),
    await centreOf(page.getByTestId('storage-box')),
  );
  return runOf(await bought);
}
function isRare(rarity: string): boolean {
  return ['EPIC', 'LEGENDARY', 'GODLY', 'UNIQUE'].includes(rarity);
}
async function snap(page: Page, name: string): Promise<void> {
  await page.screenshot({ path: test.info().outputPath(`${name}.png`) });
}
function installCoinProbe(): void {
  window.coinPaths = [];
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (keyframes, options) {
    if (this instanceof HTMLElement && this.dataset['fx'] === 'coin' && Array.isArray(keyframes)) {
      window.coinPaths.push({
        first: String(keyframes[0]?.['transform']),
        last: String(keyframes.at(-1)?.['transform']),
      });
    }
    return animate.call(this, keyframes, options);
  };
}
function translateOf(transform: string): Point {
  const match = /translate\((-?\d+)px, (-?\d+)px\)/.exec(transform);
  if (match === null) throw new Error(`a coin frame without a translate: ${transform}`);
  return { x: Number(match[1]), y: Number(match[2]) };
}
function expectNear(actual: Point, expected: Point): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThanOrEqual(2);
  expect(Math.abs(actual.y - expected.y)).toBeLessThanOrEqual(2);
}
async function areaOfSlot(page: Page, slotIndex: number): Promise<Area | 'NONE'> {
  for (const area of ['market-mat', 'market-cage'] as const) {
    if ((await page.getByTestId(area).getByTestId(`shop-slot-${slotIndex}`).count()) === 1) {
      return area;
    }
  }
  return 'NONE';
}
async function expectInside(inner: Locator, outer: Locator): Promise<void> {
  const [a, b] = [await inner.boundingBox(), await outer.boundingBox()];
  if (a === null || b === null) throw new Error('both boxes must be on screen');
  expect(a.x).toBeGreaterThanOrEqual(b.x);
  expect(a.y).toBeGreaterThanOrEqual(b.y);
  expect(a.x + a.width).toBeLessThanOrEqual(b.x + b.width);
  expect(a.y + a.height).toBeLessThanOrEqual(b.y + b.height);
}
for (const viewport of VIEWPORTS) {
  test(`at ${viewport.width}×${viewport.height} the stall fits the viewport and cats sit in the cage`, async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await page.setViewportSize(viewport);
    const run = await openRolledTechFixture(page);
    for (const offer of Object.values(TECH_ROUND_1_FIRST_ROLL_BY_AREA))
      await pinnedSlot(page, offer);
    const catalog = await catalogOf(page);
    for (const testId of STALL_PARTS) {
      const box = await page.getByTestId(testId).boundingBox();
      if (box === null) throw new Error(`${testId} has no box`);
      expect(box.x, testId).toBeGreaterThanOrEqual(0);
      expect(box.y, testId).toBeGreaterThanOrEqual(0);
      expect(box.x + box.width, testId).toBeLessThanOrEqual(viewport.width);
      expect(box.y + box.height, testId).toBeLessThanOrEqual(viewport.height);
    }
    const [scrollWidth, clientWidth] = await page.evaluate(() => [
      document.documentElement.scrollWidth,
      document.documentElement.clientWidth,
    ]);
    expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
    const lefts: Record<Area, { slotIndex: number; left: number }[]> = {
      'market-mat': [],
      'market-cage': [],
    };
    for (const { slotIndex, offer } of run.shop.slots) {
      if (offer === undefined) continue;
      const area: Area = isCat(pieceOf(catalog, offer.itemCode)) ? 'market-cage' : 'market-mat';
      const slot = page.getByTestId(`shop-slot-${slotIndex}`);
      expect(await areaOfSlot(page, slotIndex), `slot ${slotIndex} ${offer.itemCode}`).toBe(area);
      await expectInside(slot, page.getByTestId(area));
      const box = await slot.boundingBox();
      if (box === null) throw new Error(`slot ${slotIndex} has no box`);
      expect(box.y).toBeGreaterThanOrEqual((viewport.height - 720) / 2 + 512);
      expect(box.y + box.height).toBeLessThanOrEqual((viewport.height - 720) / 2 + 712);
      lefts[area].push({ slotIndex, left: box.x });
    }
    for (const row of Object.values(lefts)) {
      const byLeft = [...row].sort((a, b) => a.left - b.left).map(({ slotIndex }) => slotIndex);
      expect(byLeft).toEqual(row.map(({ slotIndex }) => slotIndex));
    }
    await snap(page, `stall-${viewport.width}x${viewport.height}`);
    expect(errors).toEqual([]);
  });
}
test('the cage still shows when no offer is a cat, and fills with five cats', async ({ page }) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  const catalog = await catalogOf(page);
  const items = [...catalog.items.values()];
  const cats = items.filter((item) => item.tags.includes('CAT')).map(({ code }) => code);
  const goods = items.filter((item) => !item.tags.includes('CAT')).map(({ code }) => code);
  for (const [name, codes] of [
    ['cage-empty', goods],
    ['cage-full', cats],
  ] as const) {
    for (const viewport of VIEWPORTS) {
      await page.setViewportSize(viewport);
      await rewriteRun(page, (run) => {
        const shop = run['shop'] as { slots: { offer?: { itemCode: string } }[] };
        shop.slots.forEach((slot, index) => {
          if (slot.offer !== undefined) slot.offer.itemCode = codes[index % codes.length];
        });
      });
      const cage = page.getByTestId('market-cage');
      await expect(cage).toBeVisible();
      await expect(cage.locator('[data-slot]')).toHaveCount(name === 'cage-full' ? 5 : 0);
      const empty = cage.getByTestId('cage-empty');
      if (name === 'cage-empty') {
        await expect(empty).toHaveText('Mèo đi vắng');
        await expect(empty.getByTestId('cage-fish-bowl')).toHaveAttribute(
          'src',
          'assets/ui/market/fish-bowl.webp',
        );
      } else await expect(empty).toHaveCount(0);
      expect((await cage.boundingBox())?.width).toBeGreaterThanOrEqual(128);
      await snap(page, `${name}-${viewport.width}x${viewport.height}`);
      await page.unrouteAll();
    }
  }
  expect(errors).toEqual([]);
});
test('the Mèo đi vắng sign paints above the cage bars', async ({ page }) => {
  const errors = collectErrorsWithImages(page);
  await openTechFixture(page);
  const sign = page.getByTestId('market-cage').getByTestId('cage-empty-sign');
  await expect(sign).toHaveText('Mèo đi vắng');
  const topmost = await sign.evaluate((element) => {
    const cage = element.closest('[data-testid="market-cage"]');
    if (cage === null) throw new Error('the sign sits outside market-cage');
    const decor = [...cage.querySelectorAll<HTMLElement>('*')];
    for (const part of decor) part.style.pointerEvents = 'auto';
    const box = element.getBoundingClientRect();
    const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
    for (const part of decor) part.style.pointerEvents = '';
    return hit === element ? 'cage-empty-sign' : (hit?.className ?? 'nothing');
  });
  expect(topmost).toBe('cage-empty-sign');
  expect(errors).toEqual([]);
});
test.describe('the rope rolls', () => {
  test('a 48px pull costs 2g and rerolls every slot but the reserved one', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    const reserved = posted(page, /\/shop\/reserve$/);
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    const before = await runOf(await reserved);
    expect(before.shop.slots[0].reserved).toBe(true);
    const rolled = posted(page, ROLL_PATH);
    await pullRope(page, ROPE_ROLL_PX);
    const after = await runOf(await rolled);
    expect(after.gold).toBe(before.gold - ROLL_COST);
    expect(stallCodes(after)[0]).toBe(stallCodes(before)[0]);
    expect(after.shop.slots[0].reserved).toBe(true);
    await expectGold(page, after.gold);
    await expectSlotsShow(page, after);
    expect(errors).toEqual([]);
  });
  test('a click and a 30px pull send nothing, a 45px pull rolls once on release', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const run = await startRun(page);
    const requests = rollRequests(page);
    await page.getByTestId('roll-button').click();
    await expect(page.getByTestId('roll-hint')).toHaveText('Kéo xuống để bày lại');
    await pullRope(page, 30);
    await page.waitForTimeout(QUIET_MS);
    expect(requests).toHaveLength(0);
    await expectGold(page, run.gold);
    const rolled = posted(page, ROLL_PATH);
    await pullRope(page, 45);
    const after = await runOf(await rolled);
    expect(after.gold).toBe(run.gold - ROLL_COST);
    expect(requests).toHaveLength(1);
    await expectSlotsShow(page, after);
    expect(errors).toEqual([]);
  });
  test('below 2g with no free roll the rope is grey and sends nothing', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    await rewriteRun(page, (run) => {
      run['gold'] = 1;
      (run['shop'] as { freeRolls: number }).freeRolls = 0;
    });
    const rope = page.getByTestId('roll-button');
    await expect(rope).toHaveAttribute('aria-disabled', 'true');
    await expect(rope).toHaveAttribute('data-free-rolls', '0');
    const requests = rollRequests(page);
    const centre = await centreOf(rope);
    await page.mouse.click(centre.x, centre.y);
    await pullRope(page, ROPE_ROLL_PX);
    await rope.focus();
    await page.keyboard.press('Enter', { delay: ROPE_HOLD_MS + 100 });
    await page.waitForTimeout(QUIET_MS);
    expect(requests).toHaveLength(0);
    await expectGold(page, 1);
    expect(errors).toEqual([]);
  });
  test('tapping Enter on the focused rope sends nothing, holding it 400ms rolls once', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const run = await startRun(page);
    const requests = rollRequests(page);
    await page.getByTestId('roll-button').focus();
    await page.keyboard.press('Enter', { delay: ENTER_TAP_MS });
    await page.waitForTimeout(QUIET_MS);
    expect(requests).toHaveLength(0);
    const rolled = posted(page, ROLL_PATH);
    await page.keyboard.press('Enter', { delay: ROPE_HOLD_MS + ENTER_TAP_MS });
    expect((await runOf(await rolled)).gold).toBe(run.gold - ROLL_COST);
    await page.waitForTimeout(QUIET_MS);
    expect(requests).toHaveLength(1);
    expect(errors).toEqual([]);
  });
});
test.describe('the ĐÁNH! countdown', () => {
  const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
  function battleRequests(page: Page): Request[] {
    const seen: Request[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST' && BATTLES_PATH.test(new URL(request.url()).pathname)) {
        seen.push(request);
      }
    });
    return seen;
  }
  async function pressFightAt(page: Page): Promise<number> {
    await page.getByTestId('fight-button').click();
    return page.evaluate(() => performance.now());
  }
  test('reduced motion still counts 3000ms with nothing animating, locks the grid, then posts', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await openChaosFixture(page);
    const requests = battleRequests(page);
    await page.mouse.move(0, 0);
    const pressedAt = await pressFightAt(page);
    await expect(page.getByTestId('fight-countdown')).toHaveText('Hủy · 3');
    await page.waitForTimeout(1_000);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    await page.mouse.move(...xy(await cellCentre(page, POP_CAT_ANCHOR)));
    await page.mouse.down();
    await expect(page.getByTestId('held-piece')).toHaveCount(0);
    await page.mouse.up();
    await expect(page.getByTestId('fight-countdown')).toHaveText('Hủy · 1');
    expect(requests).toHaveLength(0);
    await expect(page.getByTestId('arena-screen')).toBeVisible({ timeout: FIGHT_COUNTDOWN_MS });
    const sentAfterMs = await page.evaluate(
      (pressed) =>
        performance
          .getEntriesByType('resource')
          .filter(({ name }) => /\/battles$/.test(new URL(name).pathname))
          .map(({ startTime }) => startTime - pressed),
      pressedAt,
    );
    expect(sentAfterMs).toHaveLength(1);
    expect(sentAfterMs[0]).toBeGreaterThanOrEqual(FIGHT_COUNTDOWN_MS - COUNTDOWN_SLACK_MS);
    expect(sentAfterMs[0]).toBeLessThanOrEqual(FIGHT_COUNTDOWN_MS + COUNTDOWN_SLACK_MS);
    expect(requests).toHaveLength(1);
    expect(errors).toEqual([]);
  });
  for (const [how, cancel] of [
    ['a second press', (page: Page) => page.getByTestId('fight-button').click()],
    ['Esc', (page: Page) => page.keyboard.press('Escape')],
  ] as const) {
    test(`${how} at 1500ms sends nothing for 5s and leaves the run and the Shop as they were`, async ({
      page,
    }) => {
      const errors = collectErrorsWithImages(page);
      const run = await openChaosFixture(page);
      const before = await readRun(page, run.runId);
      const requests = battleRequests(page);
      await page.getByTestId('fight-button').click();
      await expect(page.getByTestId('fight-countdown')).toBeVisible();
      await page.waitForTimeout(FIGHT_COUNTDOWN_MS / 2);
      await cancel(page);
      await expect(page.getByTestId('fight-countdown')).toHaveCount(0);
      await expect(page.getByTestId('fight-button')).toHaveText('ĐÁNH!');
      await page.waitForTimeout(CANCEL_QUIET_MS);
      expect(requests).toHaveLength(0);
      expect(await readRun(page, run.runId)).toEqual(before);
      await page.mouse.move(...xy(await cellCentre(page, POP_CAT_ANCHOR)));
      await page.mouse.down();
      await expect(page.getByTestId('held-piece')).toHaveCount(1);
      await page.mouse.up();
      expect(errors).toEqual([]);
    });
  }
});
test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('the tarp opens the stall, sweeps on a roll under the reserved item, and the cord stretches to 48px', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await openChaosFixture(page);
    const tarp = page.getByTestId('roll-tarp');
    await expect(tarp).toHaveAttribute('data-state', 'IDLE');
    expect(
      await page
        .locator('[data-ambient="string-lights"] .string-lights-on')
        .evaluate((lights) => getComputedStyle(lights).backgroundImage),
    ).toContain('string-lights-on.webp');
    const reserved = posted(page, /\/shop\/reserve$/);
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    await reserved;
    await pullRope(page, 30, false);
    expect(await cordHeight(page)).toBe(CORD_PX + 30);
    const rope = await centreOf(page.getByTestId('roll-button'));
    await page.mouse.move(rope.x, rope.y + 80, { steps: 4 });
    expect(await cordHeight(page)).toBe(CORD_PX + ROPE_STRETCH_MAX_PX);
    const rolled = posted(page, ROLL_PATH);
    await page.mouse.up();
    await rolled;
    await expect(tarp).toHaveAttribute('data-state', 'SWEEP');
    expect(
      await tarp
        .locator('.tarp-sheet')
        .evaluate((sheet) => sheet.getAnimations().map(({ playState }) => playState)),
    ).toContain('running');
    await snap(page, 'tarp-mid-sweep');
    const slot = page.getByTestId('shop-slot-0');
    await expect(slot).toBeVisible();
    const [slotZ, tarpZ] = await Promise.all([
      slot.evaluate((element) => Number(getComputedStyle(element).zIndex)),
      tarp.evaluate((element) => Number(getComputedStyle(element).zIndex)),
    ]);
    expect(slotZ).toBeGreaterThan(tarpZ);
    expect(await tarp.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('none');
    const rolledSlot = page.locator('[data-reserved="false"][data-item-code]').first();
    const grabbed = await centreOf(rolledSlot);
    await page.mouse.move(grabbed.x, grabbed.y);
    await page.mouse.down();
    await expect(page.getByTestId('held-sprite')).toBeVisible();
    await page.mouse.move(grabbed.x, grabbed.y + 4);
    await page.mouse.up();
    await expect(tarp).toHaveAttribute('data-state', 'IDLE');
    expect(errors).toEqual([]);
  });
  test('a buy flies coins from the HUD into the money tin and a sale flies them back out', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await page.addInitScript(installCoinProbe);
    await openChaosFixture(page);
    const offer = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.driedFish);
    const tin = await centreOf(page.getByTestId('money-tin'));
    const icon = await centreOf(page.getByTestId('hud-gold-icon'));
    const bought = posted(page, /\/shop\/buy$/);
    await drag(page, await centreOf(offer), await centreOf(page.getByTestId('storage-box')));
    expect((await bought).status()).toBe(200);
    await expect.poll(() => page.evaluate(() => window.coinPaths.length)).toBeGreaterThan(0);
    for (const { first, last } of await page.evaluate(() => window.coinPaths)) {
      expectNear(translateOf(first), icon);
      expectNear(translateOf(last), tin);
    }
    await page.evaluate(() => (window.coinPaths.length = 0));
    const sold = posted(page, /\/shop\/sell$/);
    await drag(
      page,
      await cellCentre(page, POP_CAT_ANCHOR),
      await centreOf(page.getByTestId('sell-zone')),
    );
    expect((await sold).status()).toBe(200);
    await expect.poll(() => page.evaluate(() => window.coinPaths.length)).toBeGreaterThan(0);
    for (const { first, last } of await page.evaluate(() => window.coinPaths)) {
      expectNear(translateOf(first), tin);
      expectNear(translateOf(last), icon);
    }
    expect(errors).toEqual([]);
  });
});
test('the chalkboard and the Bán +Xg label show the F-05 refund only while an owned item is over the basket', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const run = await openChaosFixture(page);
  const catalog = await catalogOf(page);
  const placed = run.backpack.items.find(
    ({ anchor }) => anchor.x === POP_CAT_ANCHOR.x && anchor.y === POP_CAT_ANCHOR.y,
  );
  if (placed === undefined) throw new Error('CHAOS starts with no item at (6,2)');
  const refund = sellRefund(pieceOf(catalog, placed.itemCode));
  const board = page.getByTestId('sell-chalkboard');
  await expect(board).toHaveText(REFUND_RATE_AT_REST);
  const from = await cellCentre(page, POP_CAT_ANCHOR);
  const basket = await centreOf(page.getByTestId('sell-zone'));
  const sellPreview = page.getByTestId('sell-preview');
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x + 8, from.y + 8, { steps: 2 });
  await expect(page.getByTestId('held-piece')).toHaveCount(1);
  await expect(sellPreview).toHaveCount(0);
  await page.mouse.move(basket.x, basket.y, { steps: 8 });
  await expect(board).toHaveText(`Dì trả ${refund}g`);
  await expect(sellPreview).toHaveText(`Bán +${refund}g`);
  await expect(page.getByTestId('sell-zone')).toHaveAttribute('data-sell', 'REFUND');
  const sold = posted(page, /\/shop\/sell$/);
  await page.mouse.up();
  const after = await runOf(await sold);
  expect(after.gold).toBe(run.gold + refund);
  await expect(board).toHaveText(REFUND_RATE_AT_REST);
  await expect(sellPreview).toHaveCount(0);
  const offer = await centreOf(await pinnedSlot(page, CHAOS_ROUND_1_SHOP.rareArmorOnSale));
  await page.mouse.move(offer.x, offer.y);
  await page.mouse.down();
  await page.mouse.move(basket.x, basket.y, { steps: 8 });
  await expect(page.getByTestId('sell-zone')).toHaveAttribute('data-sell', 'NOT_OWNED');
  await expect(board).toHaveText('');
  await expect(sellPreview).toHaveCount(0);
  await page.mouse.move(offer.x, offer.y, { steps: 8 });
  await page.mouse.up();
  expect(errors).toEqual([]);
});
test('every drag and drop target sits on a flat plane', async ({ page }) => {
  const errors = collectErrorsWithImages(page);
  await openTechFixture(page);
  for (const testId of ['backpack-grid', 'storage-box', 'sell-zone', 'roll-button']) {
    await assertFlatAncestors(page.getByTestId(testId));
  }
  await assertFlatAncestors(page.locator('[data-testid^="shop-slot-"]'));
  const slot = await pinnedSlot(page, TECH_ROUND_1_SHOP.driedFish);
  const from = await centreOf(slot);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(from.x, from.y - 200, { steps: 4 });
  await assertFlatAncestors(page.getByTestId('held-piece'));
  await page.mouse.move(from.x, from.y, { steps: 4 });
  await page.mouse.up();
  expect(errors).toEqual([]);
});
async function starterCorners(page: Page, run: RunState): Promise<GridPoint[]> {
  const catalog = await catalogOf(page);
  const bag = run.backpack.bags.find(({ bagCode }) => bagCode === 'STARTER_BACKPACK');
  if (bag === undefined) throw new Error('the run has no STARTER_BACKPACK');
  const cells = pieceOf(catalog, bag.bagCode).cells;
  const right = bag.anchor.x + Math.max(...cells.map(({ dx }) => dx));
  const bottom = bag.anchor.y + Math.max(...cells.map(({ dy }) => dy));
  return [
    { x: bag.anchor.x, y: bag.anchor.y },
    { x: right, y: bag.anchor.y },
    { x: bag.anchor.x, y: bottom },
    { x: right, y: bottom },
  ];
}
async function openTechFixture(page: Page): Promise<RunState> {
  const run = await openFixtureRun(page, TECH_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return run;
}
async function openRolledTechFixture(page: Page): Promise<RunState> {
  await openTechFixture(page);
  const rolled = posted(page, ROLL_PATH);
  await pullRope(page, ROPE_ROLL_PX);
  return runOf(await rolled);
}
for (const area of ['market-mat', 'market-cage'] as const) {
  test(`a 1×1 item dragged from ${area} lands on each corner of STARTER_BACKPACK`, async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const { slotIndex, itemCode } = TECH_ROUND_1_FIRST_ROLL_BY_AREA[area];
    expect(pieceOf(await catalogOf(page), itemCode).cells).toHaveLength(1);
    const probe = await openRolledTechFixture(page);
    for (const [index, corner] of (await starterCorners(page, probe)).entries()) {
      const run = index === 0 ? probe : await openRolledTechFixture(page);
      const offer = run.shop.slots[slotIndex].offer;
      expect(offer?.itemCode).toBe(itemCode);
      expect(offer?.price).toBeLessThanOrEqual(run.gold);
      const slot = page.getByTestId(area).getByTestId(`shop-slot-${slotIndex}`);
      await expect(slot).toHaveAttribute('data-item-code', itemCode);
      const bought = posted(page, /\/shop\/buy$/);
      await drag(page, await centreOf(slot), await cellCentre(page, corner));
      const response = await bought;
      expect(response.request().postDataJSON().destination).toEqual({
        type: 'GRID',
        anchor: corner,
        rotation: 0,
      });
      const after = await runOf(response);
      expect(
        after.backpack.items.some(
          (item) =>
            item.itemCode === itemCode && item.anchor.x === corner.x && item.anchor.y === corner.y,
        ),
      ).toBe(true);
    }
    expect(errors).toEqual([]);
  });
}
test.describe('with prefers-reduced-motion: reduce', () => {
  test('no tarp sweeps, the cord does not stretch, and nothing animates after 1s idle', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const run = await startRun(page);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );
    const tarp = page.getByTestId('roll-tarp');
    await expect(tarp).toHaveAttribute('data-state', 'IDLE');
    await expect(tarp.locator('.tarp-sheet')).toHaveCount(0);
    await pullRope(page, ROPE_ROLL_PX, false);
    expect(await cordHeight(page)).toBe(CORD_PX);
    const rolled = posted(page, ROLL_PATH);
    await page.mouse.up();
    expect((await runOf(await rolled)).gold).toBe(run.gold - ROLL_COST);
    await expect(tarp).toHaveAttribute('data-state', 'IDLE');
    await expect(tarp.locator('.tarp-sheet')).toHaveCount(0);
    await expectMood(page, 'sweep');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1_000);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Dì Tư Mèo (T4b)', () => {
  test('a buy makes her happy (wow for EPIC+), the bubble is polite, lets clicks through and clears after 2400ms', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const run = await openChaosFixture(page);
    const { slotIndex } = CHAOS_ROUND_1_SHOP.driedFish;
    await pinnedSlot(page, CHAOS_ROUND_1_SHOP.driedFish);
    const offer = run.shop.slots[slotIndex].offer;
    if (offer === undefined) throw new Error(`slot ${slotIndex} is empty`);
    const bubble = bubbleOf(page);
    await expect(bubble).toHaveAttribute('aria-live', 'polite');
    const after = await buyIntoStorage(page, slotIndex);
    const mood = isBroke(after) ? 'sad' : isRare(offer.rarity) ? 'wow' : 'happy';
    await expectMood(page, mood);
    await expect(bubble).not.toHaveText('');
    expect(
      await bubble.evaluate((element) => {
        const box = element.getBoundingClientRect();
        const under = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        return under !== null && !element.contains(under);
      }),
    ).toBe(true);
    await expectMood(page, 'idle', TALK_MS + 1_000);
    await expect(bubble).toHaveText('');
    expect(errors).toEqual([]);
  });
  test('an unpaid offer dragged onto open cells snaps back unbought and she scolds', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    await rewriteRun(page, (run) => {
      run['gold'] = 1;
      const shop = run['shop'] as {
        freeRolls: number;
        slots: { offer?: { itemCode: string; price: number } }[];
      };
      shop.freeRolls = 0;
      const first = shop.slots.find((slot) => slot.offer !== undefined)?.offer;
      if (first === undefined) throw new Error('the Round 1 stall is empty');
      first.itemCode = 'DRIED_FISH';
      first.price = 3;
    });
    const offer = page.locator('[data-item-code="DRIED_FISH"][data-slot]').first();
    const buys: Request[] = [];
    page.on('request', (request) => {
      if (request.method() === 'POST') buys.push(request);
    });
    await drag(page, await centreOf(offer), await cellCentre(page, CENTRE_OF_STARTER_BACKPACK));
    await expectMood(page, 'angry');
    await expect(bubbleOf(page)).toContainText('Ê, chưa trả tiền nha!');
    await page.waitForTimeout(QUIET_MS);
    expect(buys).toHaveLength(0);
    await expectGold(page, 1);
    await expect(page.getByTestId('held-piece')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
  test('the rope pulled without the gold for a Roll makes her angry', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    await rewriteRun(page, (run) => {
      run['gold'] = 1;
      (run['shop'] as { freeRolls: number }).freeRolls = 0;
    });
    const requests = rollRequests(page);
    await pullRope(page, ROPE_ROLL_PX);
    await expectMood(page, 'angry');
    expect(requests).toHaveLength(0);
    await expectGold(page, 1);
    expect(errors).toEqual([]);
  });
  test('right after the last Roll or buy that leaves no Roll and no offer affordable she is sad', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrorsWithImages(page);
    let run = await openChaosFixture(page);
    const catalog = await catalogOf(page);
    for (let step = 0; step < 16 && !isBroke(run); step++) {
      if (run.shop.freeRolls > 0 || run.gold >= run.shop.rollCost) {
        const rolled = posted(page, ROLL_PATH);
        await pullRope(page, ROPE_ROLL_PX);
        run = await runOf(await rolled);
        continue;
      }
      const cheapest = run.shop.slots.find(
        ({ offer }) =>
          offer !== undefined &&
          offer.price <= run.gold &&
          pieceOf(catalog, offer.itemCode).kind === 'ITEM',
      );
      if (cheapest === undefined) throw new Error('only a bag is affordable; cannot spend down');
      run = await buyIntoStorage(page, cheapest.slotIndex);
    }
    expect(isBroke(run)).toBe(true);
    await expectMood(page, 'sad');
    await expect(bubbleOf(page)).toContainText('Hết tiền rồi hả con?');
    expect(errors).toEqual([]);
  });
  test('selling a 2g-refund item makes her shrug, selling one above 2g makes her happy', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await openChaosFixture(page);
    const dear = CHAOS_ROUND_1_SHOP.rareArmorOnSale;
    await pinnedSlot(page, dear);
    const catalog = await catalogOf(page);
    expect(sellRefund(pieceOf(catalog, dear.itemCode))).toBeGreaterThan(CHEAP_REFUND_GOLD);
    const popCat = pieceOf(catalog, 'POP_CAT');
    expect(sellRefund(popCat)).toBeLessThanOrEqual(CHEAP_REFUND_GOLD);
    const soldCheap = posted(page, /\/shop\/sell$/);
    await drag(
      page,
      await cellCentre(page, POP_CAT_ANCHOR),
      await centreOf(page.getByTestId('sell-zone')),
    );
    expect((await soldCheap).status()).toBe(200);
    await expectMood(page, 'shrug');
    await expect(bubbleOf(page)).toContainText('Đồ này dì mua cho vui thôi');
    await buyIntoStorage(page, dear.slotIndex);
    await expectMood(page, 'idle', TALK_MS + 1_000);
    const sold = posted(page, /\/shop\/sell$/);
    await drag(
      page,
      await centreOf(page.getByTestId('storage-box').getByTestId('stored-entry').first()),
      await centreOf(page.getByTestId('sell-zone')),
    );
    expect((await sold).status()).toBe(200);
    await expectMood(page, 'happy');
    expect(errors).toEqual([]);
  });
  test('a Reserve makes her happy and the Roll after it makes her sweep', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    const reserved = posted(page, /\/shop\/reserve$/);
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    await expectMood(page, 'happy');
    await reserved;
    const rolled = posted(page, ROLL_PATH);
    await pullRope(page, ROPE_ROLL_PX);
    await expectMood(page, 'sweep');
    await rolled;
    expect(errors).toEqual([]);
  });
  test('hovering a Bird Eye Chili offer in a CHAOS run whispers a recipe hint without leaking Pop Cat when undiscovered', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page, 'CHAOS');
    await rewriteRun(page, (run) => {
      const shop = run['shop'] as { slots: { offer?: { itemCode: string } }[] };
      const offer = shop.slots.find((slot) => slot.offer !== undefined)?.offer;
      if (offer === undefined) throw new Error('the Round 1 stall is empty');
      offer.itemCode = 'BIRD_EYE_CHILI';
    });
    await page.locator('[data-item-code="BIRD_EYE_CHILI"][data-slot]').first().hover();
    await expectMood(page, 'whisper');
    await expect(bubbleOf(page)).not.toHaveText('');
    await expect(bubbleOf(page)).not.toContainText('Pop Cat');
    expect(errors).toEqual([]);
  });
  test('after 20s without input she dozes off, and the next move wakes her', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await page.clock.install();
    await startRun(page);
    await expectMood(page, 'idle');
    await page.clock.fastForward(IDLE_MS);
    await expectMood(page, 'sleepy');
    await page.mouse.move(10, 10);
    await expectMood(page, 'idle');
    expect(errors).toEqual([]);
  });
  test('a mood that comes and goes while its image is still loading fails no image request', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    const isSleepyImage = (request: Request) => SLEEPY_IMAGE_PATH.test(request.url());
    const settled = Promise.race([
      page.waitForEvent('requestfinished', isSleepyImage),
      page.waitForEvent('requestfailed', isSleepyImage),
    ]);
    const held = Promise.withResolvers<void>();
    await page.route(SLEEPY_IMAGE_PATH, async (route) => {
      await held.promise;
      await route.continue();
    });
    await page.clock.install();
    await startRun(page);
    await page.clock.fastForward(IDLE_MS);
    await expectMood(page, 'sleepy');
    await page.mouse.move(10, 10);
    await expectMood(page, 'idle');
    held.resolve();
    const request = await settled;
    expect(request.failure()).toBeNull();
    expect(errors).toEqual([]);
  });
  test('buying a cat leaves Đã có chủ in its cage compartment', async ({ page }) => {
    const errors = collectErrorsWithImages(page);
    await openRolledTechFixture(page);
    const { slotIndex } = TECH_ROUND_1_FIRST_ROLL.huhCat;
    await pinnedSlot(page, TECH_ROUND_1_FIRST_ROLL.huhCat);
    const cage = page.getByTestId('market-cage');
    await expect(cage.getByTestId(`shop-slot-${slotIndex}`)).toHaveCount(1);
    await buyIntoStorage(page, slotIndex);
    await expect(cage.getByTestId(`shop-slot-${slotIndex}`).getByTestId('slot-sold')).toHaveText(
      'Đã có chủ',
    );
    await expect(cage.getByTestId('cage-empty')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
  test('a run that lost its last battle opens the stall on a sad LOST_LAST line (V7)', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    await rewriteRun(page, (run) => {
      const economy = run['economy'] as { winStreak: number; lossStreak: number };
      economy.winStreak = 0;
      economy.lossStreak = 1;
    });
    await expectMood(page, 'sad');
    const lines: unknown = JSON.parse(readFileSync(SHOPKEEPER_LINES_PATH, 'utf8'));
    const lostLast: unknown = Reflect.get(Object(lines), 'LOST_LAST');
    if (!Array.isArray(lostLast)) throw new Error(`${SHOPKEEPER_LINES_PATH} has no LOST_LAST`);
    expect(lostLast).toContain((await bubbleOf(page).textContent())?.trim());
    expect(errors).toEqual([]);
  });
  test.describe('typing her lines (V7)', () => {
    test.use({ reducedMotion: 'no-preference' });
    test('a line of n graphemes types in n / 30 s ± 100ms, whole graphemes only, and the bubble holds 2400ms after the last one', async ({
      page,
    }) => {
      const errors = collectErrorsWithImages(page);
      await startRun(page);
      await watchTypedLine(page);
      await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
      const line = await typedLine(page);
      expect(near(line.typedInMs, line.typingMs, 100), JSON.stringify(line)).toBe(true);
      expect(line.samples.length).toBeGreaterThan(graphemesOf(line.line).length / 2);
      expect(shownInWholeGraphemes(line)).toBe(true);
      await page.waitForTimeout(TALK_MS - 600);
      await expectMood(page, 'happy');
      await expect(bubbleOf(page)).toHaveText(line.line);
      await expectMood(page, 'idle', 1_600);
      await expect(bubbleOf(page)).toHaveText('');
      expect(errors).toEqual([]);
    });
    test('a pointerdown on an item while she types shows the whole line in that frame, and the item is lifted', async ({
      page,
    }) => {
      const errors = collectErrorsWithImages(page);
      await startRun(page);
      const popCat = await cellCentre(page, POP_CAT_ANCHOR);
      await page.evaluate(() => {
        const seen: { atDown: string | undefined; atFrame: string | undefined }[] = [];
        Object.assign(window, { untypedAtPointerDown: seen });
        const untyped = () =>
          document.querySelector('[data-testid="shopkeeper-untyped"]')?.textContent ?? undefined;
        let atDown: string | undefined;
        window.addEventListener('pointerdown', () => (atDown = untyped()), { capture: true });
        window.addEventListener('pointerdown', () =>
          requestAnimationFrame(() => seen.push({ atDown, atFrame: untyped() })),
        );
      });
      await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
      await expectMood(page, 'happy');
      await page.mouse.move(...xy(popCat));
      await page.mouse.down();
      await page.mouse.move(popCat.x + 8, popCat.y + 8, { steps: 2 });
      await expect(page.getByTestId('held-piece')).toHaveCount(1);
      const downs: { atDown?: string; atFrame?: string }[] = await page.evaluate(() =>
        Reflect.get(window, 'untypedAtPointerDown'),
      );
      const onItem = downs.at(-1);
      expect(onItem?.atDown, JSON.stringify(downs)).not.toBe('');
      expect(onItem?.atDown).toBeDefined();
      expect(onItem?.atFrame).toBe('');
      await page.mouse.move(...xy(popCat), { steps: 2 });
      await page.mouse.up();
      await expect(page.getByTestId('held-piece')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  });
  test.describe('with motion', () => {
    test.use({ reducedMotion: 'no-preference' });
    test('she breathes in steps, cats bob out of phase, nudge 2px and meow on hover, and the door swings when one is lifted', async ({
      page,
    }) => {
      const errors = collectErrorsWithImages(page);
      await startRun(page);
      const catalog = await catalogOf(page);
      const cats = [...catalog.items.values()].filter(isCat).map(({ code }) => code);
      await rewriteRun(page, (run) => {
        const shop = run['shop'] as { slots: { offer?: { itemCode: string } }[] };
        shop.slots.forEach((slot, index) => {
          if (slot.offer !== undefined) slot.offer.itemCode = cats[index % cats.length];
        });
      });
      const breath = await page
        .getByTestId('shopkeeper')
        .getByTestId('shopkeeper-breath')
        .evaluate((sprite) => {
          const style = getComputedStyle(sprite);
          return { name: style.animationName, timing: style.animationTimingFunction };
        });
      expect(breath.name).toBe('shopkeeper-breathe');
      expect(breath.timing).toContain('steps');
      const cage = page.getByTestId('market-cage');
      const bobs = await cage.getByTestId('slot-figure').evaluateAll((figures) =>
        figures.map((figure) => {
          const style = getComputedStyle(figure);
          return { name: style.animationName, delay: style.animationDelay };
        }),
      );
      expect(bobs.length).toBeGreaterThan(1);
      expect(bobs.every(({ name }) => name === 'cat-bob')).toBe(true);
      expect(new Set(bobs.map(({ delay }) => delay)).size).toBe(bobs.length);
      const cat = cage.locator('[data-slot][data-item-code]').first();
      await cat.hover();
      await expect(cat.getByTestId('cat-meow')).toHaveText('meo?');
      await expect
        .poll(() => cat.locator('.skin').evaluate((skin) => getComputedStyle(skin).transform))
        .toBe('matrix(1, 0, 0, 1, 0, 2)');
      const door = cage.getByTestId('cage-door');
      await expect(door).toHaveAttribute('data-door', 'SHUT');
      const from = await centreOf(cat);
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y - 200, { steps: 4 });
      await expect(door).toHaveAttribute('data-door', 'OPEN');
      expect(await door.evaluate((element) => element.getAnimations().length)).toBeGreaterThan(0);
      await assertFlatAncestors(page.locator('[data-testid^="shop-slot-"]'));
      await page.mouse.move(from.x, from.y, { steps: 4 });
      await page.mouse.up();
      await expect(door).toHaveAttribute('data-door', 'SHUT');
      expect(errors).toEqual([]);
    });
  });
  test('with prefers-reduced-motion: reduce she and the cats hold still, her mood still changes, and nothing animates after 1s', async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await startRun(page);
    const catalog = await catalogOf(page);
    const cats = [...catalog.items.values()].filter(isCat).map(({ code }) => code);
    await rewriteRun(page, (run) => {
      const shop = run['shop'] as { slots: { offer?: { itemCode: string } }[] };
      shop.slots.forEach((slot, index) => {
        if (slot.offer !== undefined) slot.offer.itemCode = cats[index % cats.length];
      });
    });
    expect(
      await page
        .getByTestId('shopkeeper')
        .getByTestId('shopkeeper-breath')
        .evaluate((sprite) => getComputedStyle(sprite).animationName),
    ).toBe('none');
    const bobs = await page
      .getByTestId('market-cage')
      .getByTestId('slot-figure')
      .evaluateAll((figures) => figures.map((figure) => getComputedStyle(figure).animationName));
    expect(bobs.length).toBeGreaterThan(0);
    expect(bobs.every((name) => name === 'none')).toBe(true);
    await page.getByTestId('shop-slot-0').getByTestId('reserve-button').click();
    await expectMood(page, 'happy');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1_000);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(errors).toEqual([]);
  });
});
test('the chalkboard explains itself on hover (not while holding) and the money tin stays quiet', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  await expect(page.getByTestId('sell-chalkboard-label')).toHaveText('Giá thu');
  await expect(page.getByTestId('sell-chalkboard')).toHaveText(REFUND_RATE_AT_REST);
  const shopText = await page.getByTestId('shop-screen').innerText();
  expect(shopText.match(/thu mua/gi)).toHaveLength(1);
  await expect(page.getByTestId('money-tin-label')).toHaveText('Lon tiền');
  await page.getByTestId('sell-chalkboard').hover();
  await expect(page.getByTestId('sell-chalkboard-tooltip')).toHaveText(
    'Thả món đã mua vào thúng để bán, dì trả 50% giá gốc',
  );
  await page.getByTestId('money-tin').hover();
  await expect(page.getByTestId('sell-chalkboard-tooltip')).toHaveCount(0);
  await expect(page.getByTestId('money-tin-tooltip')).toHaveCount(0);
  const from = await cellCentre(page, POP_CAT_ANCHOR);
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  const to = await centreOf(page.getByTestId('sell-chalkboard'));
  await page.mouse.move(to.x, to.y, { steps: 6 });
  await expect(page.getByTestId('held-sprite')).toBeVisible();
  await expect(page.getByTestId('sell-chalkboard-tooltip')).toHaveCount(0);
  await page.mouse.move(from.x, from.y, { steps: 6 });
  await page.mouse.up();
  expect(errors).toEqual([]);
});
test('Bày lại is a pennant flag attached to the lantern rope above the money tin', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  const tag = page.getByTestId('roll-button').locator('.roll-tag');
  const flag = () => tag.evaluate((element) => getComputedStyle(element).backgroundImage);
  expect(await flag()).toMatch(/\/assets\/ui\/market\/roll-flag\.webp"\)$/);
  const tagBox = await tag.boundingBox();
  const tinBox = await page.getByTestId('money-tin').boundingBox();
  if (tagBox === null || tinBox === null) throw new Error('Bày lại or money-tin has no box');
  expect(tagBox.y + tagBox.height).toBeLessThan(tinBox.y);
  await page.mouse.move(tagBox.x + tagBox.width / 2, tagBox.y + tagBox.height / 2);
  await expect.poll(flag).toMatch(/\/assets\/ui\/market\/roll-flag-hover\.webp"\)$/);
  expect(errors).toEqual([]);
});
test('every stall offer shows its 24px rarity symbol, a 20px price, a 32px Giữ hàng button and the footprint of its cells, all inside the stall', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const run = await startRun(page);
  const catalog = await catalogOf(page);
  for (const { slotIndex, offer } of run.shop.slots) {
    if (offer === undefined) continue;
    const slot = page.getByTestId(`shop-slot-${slotIndex}`);
    const symbol = slot.getByTestId('slot-rarity');
    await expect(symbol).toHaveAttribute(
      'src',
      `assets/ui/rarity-${offer.rarity.toLowerCase()}-24.webp`,
    );
    expect(await symbol.evaluate((image: HTMLImageElement) => image.decode())).toBeUndefined();
    expect(
      await symbol.evaluate((image: HTMLImageElement) => {
        const { width, height } = image.getBoundingClientRect();
        return [width, height, image.naturalWidth, image.naturalHeight];
      }),
    ).toEqual(Array(4).fill(PRICE_TAG_SYMBOL_PX));
    await expect(slot.getByTestId('slot-price')).toHaveCSS('font-size', PRICE_FONT_SIZE);
    const reserve = await slot.getByTestId('reserve-button').boundingBox();
    expect(reserve?.width).toBeGreaterThanOrEqual(RESERVE_HIT_PX);
    expect(reserve?.height).toBeGreaterThanOrEqual(RESERVE_HIT_PX);
    for (const part of await slot.locator('*').all()) {
      if (await part.isVisible()) await expectInside(part, page.getByTestId('shop-dock'));
    }
    const cells = pieceOf(catalog, offer.itemCode).cells;
    const map = slot.getByTestId('slot-footprint');
    await expect(map).toHaveAttribute(
      'data-columns',
      String(Math.max(...cells.map((c) => c.dx)) + 1),
    );
    await expect(map).toHaveAttribute('data-rows', String(Math.max(...cells.map((c) => c.dy)) + 1));
    await expect(map.locator('[data-occupied="true"]')).toHaveCount(cells.length);
  }
  expect(errors).toEqual([]);
});
