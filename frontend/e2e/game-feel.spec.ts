import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { EVOLUTION } from '../src/app/shop/fx/craft-evolution/craft-evolution';
import {
  CHAOS_ROUND_1,
  CHAOS_ROUND_1_FIRST_ROLL,
  CHAOS_ROUND_1_SHOP,
  pinnedSlot,
} from './support/fixtures';
import {
  continueFromRoundResult,
  openFixtureRun,
  pullRope,
  settleRoundResult,
  startFight,
} from './support/run-flow';

const EVIDENCE_DIR = join(__dirname, '..', '..', '.verify', 'phase-4.5', 'T3b');
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const FRAME_MS = 17;
const FX_NODE_LIMIT = 24;
const POP_CAT_ANCHOR = { x: 6, y: 2 };
const INJECTED_CHILI = 'e2efeelchili';
const CRAFTED_FLAME = 'e2efeelflame';
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const CRAFT_BUDGET_MS = 800;
const FIRST_CRAFT_BUDGET_MS = 1200;
const SMALLEST_PRICE_WITH_IN_BETWEEN_GOLD = 2;
const CHAOS_ROUND_ONE_GOLD = 7;

interface Point {
  readonly x: number;
  readonly y: number;
}

interface FxNode {
  readonly kind: string;
  readonly added: number;
  readonly removed: number | null;
  readonly pointerEvents: string;
}

interface FxFrame {
  readonly transform?: string;
  readonly opacity?: string | number;
  readonly gold?: string;
  readonly filter?: string;
}

interface FxAnimation {
  readonly target: string;
  readonly at: number;
  readonly delay: number;
  readonly duration: number;
  readonly easing: string;
  readonly frames: readonly FxFrame[];
}

interface FxLog {
  readonly nodes: FxNode[];
  readonly animations: FxAnimation[];
  readonly longTasks: { readonly start: number; readonly duration: number }[];
  maxLive: number;
  craftGrid?: readonly string[];
  banner?: { added: number; removed: number | null };
  live: number;
}

interface Sample {
  readonly t: number;
  readonly value: string | null;
}

interface GoldCount {
  readonly value: number;
  readonly end: number;
  readonly shown: readonly number[];
}

declare global {
  interface Window {
    fxLog: FxLog;
    samples: Sample[];
    goldCount: GoldCount | undefined;
    addedLeaves: AddedLeaf[];
  }
}

function installProbes(): void {
  const log: FxLog = { nodes: [], animations: [], longTasks: [], maxLive: 0, live: 0 };
  window.fxLog = log;
  const tracked = new Map<Node, { removed: number | null }>();
  const describe = (element: Element): string => {
    if (!(element instanceof HTMLElement)) return element.tagName;
    const holder = element.classList.contains('skin') ? element.closest('[data-slot]') : null;
    if (holder instanceof HTMLElement) return `slot:${holder.dataset['slot']}`;
    const { testid, fx, slot, anchor } = element.dataset;
    if (fx !== undefined) return `fx:${fx}`;
    if (slot !== undefined) return `slot:${slot}`;
    if (anchor !== undefined) return `item:${anchor}`;
    return testid ?? element.tagName;
  };
  const animate = Element.prototype.animate;
  Element.prototype.animate = function (keyframes, options) {
    const animation = animate.call(this, keyframes, options);
    const effect = animation.effect;
    if (effect instanceof KeyframeEffect) {
      const timing = effect.getComputedTiming();
      log.animations.push({
        target: describe(this),
        at: performance.now(),
        delay: Number(timing.delay),
        duration: Number(timing.duration),
        easing: String(effect.getTiming().easing),
        frames: effect.getKeyframes().map((frame) => ({
          transform: frame['transform'] as string | undefined,
          opacity: frame['opacity'] as string | undefined,
          gold: frame['--gold'] as string | undefined,
          filter: frame['filter'] as string | undefined,
        })),
      });
    }
    return animation;
  };
  new MutationObserver((records) => {
    const now = performance.now();
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (!(node instanceof HTMLElement) || node.dataset['fx'] === undefined) return;
        if (node.dataset['testid'] === 'evolution-banner') {
          log.banner = { added: now, removed: null };
          return;
        }
        if (node.dataset['fx'] === 'evolution-ghost' && log.craftGrid === undefined) {
          log.craftGrid = [...document.querySelectorAll('[data-testid="backpack-item"]')]
            .map(
              (item) =>
                `${item.getAttribute('data-item-code')}@${item.getAttribute('data-anchor')}`,
            )
            .sort();
        }
        const entry = {
          kind: node.dataset['fx'],
          added: now,
          removed: null,
          pointerEvents: getComputedStyle(node).pointerEvents,
        };
        tracked.set(node, entry);
        log.nodes.push(entry);
        log.live += 1;
        log.maxLive = Math.max(log.maxLive, log.live);
      });
      record.removedNodes.forEach((node) => {
        if (node instanceof HTMLElement && node.dataset['testid'] === 'evolution-banner') {
          if (log.banner !== undefined) log.banner.removed = now;
          return;
        }
        const entry = tracked.get(node);
        if (entry === undefined) return;
        entry.removed = now;
        log.live -= 1;
        tracked.delete(node);
      });
    }
  }).observe(document, { childList: true, subtree: true });
  new PerformanceObserver((list) => {
    for (const entry of list.getEntries()) {
      log.longTasks.push({ start: entry.startTime, duration: entry.duration });
    }
  }).observe({ type: 'longtask' });
}

function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

async function startRun(page: Page): Promise<void> {
  await page.addInitScript(installProbes);
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}

async function startFixtureRun(page: Page): Promise<void> {
  await page.addInitScript(installProbes);
  await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}

async function resetLog(page: Page): Promise<number> {
  return page.evaluate(() => {
    const log = window.fxLog;
    log.nodes.length = 0;
    log.animations.length = 0;
    log.longTasks.length = 0;
    log.maxLive = log.live;
    return performance.now();
  });
}

async function fxLog(page: Page): Promise<FxLog> {
  return page.evaluate(() => window.fxLog);
}

async function settleFx(page: Page): Promise<void> {
  await expect.poll(async () => (await fxLog(page)).live, { timeout: 2_000 }).toBe(0);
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

async function drag(page: Page, from: Point, to: Point): Promise<void> {
  await page.mouse.move(from.x, from.y);
  await page.mouse.down();
  await page.mouse.move(to.x, to.y, { steps: 8 });
  await page.mouse.up();
}

function mutation(page: Page, path: string): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname.endsWith(path),
  );
}

async function goldOf(response: Response): Promise<number> {
  expect(response.status()).toBe(200);
  const run: { gold: number } = await response.json();
  return run.gold;
}

async function shownGold(page: Page): Promise<{ value: number; shown: number }> {
  return page.getByTestId('hud-gold').evaluate((hud) => {
    const count = hud.querySelector('[data-testid="hud-gold-count"]');
    if (count === null) throw new Error('no gold counter');
    return {
      value: Number(hud.getAttribute('data-value')),
      shown: Number(getComputedStyle(count).getPropertyValue('--gold')),
    };
  });
}

async function buyIntoStorage(page: Page, card: Locator): Promise<Response> {
  const bought = mutation(page, '/shop/buy');
  await drag(page, await centreOf(card), await centreOf(page.getByTestId('storage-box')));
  return bought;
}

async function startSampling(page: Page, selector: string, property: string, ms: number) {
  await page.evaluate(
    ([selector, property, ms]) => {
      window.samples = [];
      const start = performance.now();
      const tick = () => {
        const element = document.querySelector(selector);
        window.samples.push({
          t: performance.now(),
          value: element === null ? null : getComputedStyle(element).getPropertyValue(property),
        });
        if (performance.now() - start < Number(ms)) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    },
    [selector, property, `${ms}`] as const,
  );
}

async function samples(page: Page): Promise<Sample[]> {
  return page.evaluate(() => window.samples);
}

function matrixOf(transform: string | null): {
  scale: number;
  angle: number;
  tx: number;
  ty: number;
} {
  if (transform === null || transform === 'none') return { scale: 1, angle: 0, tx: 0, ty: 0 };
  const values = /matrix\(([^)]+)\)/.exec(transform)?.[1].split(',').map(Number);
  if (values === undefined) throw new Error(`not a 2D matrix: ${transform}`);
  const [a, b, , , tx, ty] = values;
  return { scale: Math.hypot(a, b), angle: (Math.atan2(b, a) * 180) / Math.PI, tx, ty };
}

function coinsOf(log: FxLog): { nodes: FxNode[]; flights: FxAnimation[] } {
  return {
    nodes: log.nodes.filter(({ kind }) => kind === 'coin'),
    flights: log.animations.filter(({ target }) => target === 'fx:coin'),
  };
}

function expectCoins({ nodes, flights }: ReturnType<typeof coinsOf>, coins: number): void {
  expect(nodes).toHaveLength(coins);
  expect(flights).toHaveLength(coins);
  expect(flights.map(({ delay }) => delay)).toEqual(
    Array.from({ length: coins }, (_, coin) => coin * 40),
  );
  nodes.forEach((node, coin) => {
    expect(node.pointerEvents).toBe('none');
    expect(node.removed).not.toBeNull();
    const lifetime = (node.removed ?? 0) - node.added - flights[coin].delay;
    expect(flights[coin].duration).toBeGreaterThanOrEqual(400);
    expect(flights[coin].duration).toBeLessThanOrEqual(500);
    expect(lifetime).toBeGreaterThanOrEqual(400);
    expect(lifetime).toBeLessThanOrEqual(500 + FRAME_MS);
  });
}

function pathEnds(log: FxLog): { start: Point; end: Point } {
  const flight = log.animations.find(({ target }) => target === 'fx:coin');
  if (flight === undefined) throw new Error('no coin flew');
  const point = (frame: FxFrame | undefined) => {
    const [x, y] = /translate\((-?\d+)px, (-?\d+)px\)/.exec(frame?.transform ?? '')?.slice(1) ?? [];
    return { x: Number(x), y: Number(y) };
  };
  return { start: point(flight.frames[0]), end: point(flight.frames.at(-1)) };
}

function expectNear(actual: Point, expected: Point): void {
  expect(Math.abs(actual.x - expected.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(actual.y - expected.y)).toBeLessThanOrEqual(1);
}

function expectGoldBump(log: FxLog): void {
  const bump = log.animations.find(
    ({ target, frames }) => target === 'hud-gold-count' && frames[0]?.gold === undefined,
  );
  expect(bump?.duration).toBe(160);
  expect(bump?.frames.map(({ transform }) => transform)).toEqual([
    'scale(1)',
    'scale(1.25)',
    'scale(1)',
  ]);
}

async function captureGoldCount(page: Page): Promise<void> {
  await page.evaluate(() => {
    window.goldCount = undefined;
    const capture = (event: TransitionEvent) => {
      const count = event.target;
      if (
        event.propertyName !== '--gold' ||
        !(count instanceof HTMLElement) ||
        count.dataset['testid'] !== 'hud-gold-count'
      ) {
        return;
      }
      document.removeEventListener('transitionrun', capture, true);
      const transition = count
        .getAnimations()
        .find(
          (animation): animation is CSSTransition =>
            animation instanceof CSSTransition && animation.transitionProperty === '--gold',
        );
      const timing = transition?.effect?.getComputedTiming();
      if (transition === undefined || timing === undefined) throw new Error('no --gold transition');
      const end = Number(timing.endTime);
      const resumeAt = transition.currentTime ?? 0;
      transition.pause();
      const shown: number[] = [];
      for (const at of [
        ...Array.from({ length: Math.ceil(end / 10) }, (_, i) => i * 10),
        end - 1,
      ]) {
        transition.currentTime = at;
        shown.push(Number(getComputedStyle(count).getPropertyValue('--gold')));
      }
      transition.currentTime = resumeAt;
      transition.play();
      const hud = count.closest('[data-testid="hud-gold"]');
      window.goldCount = { value: Number(hud?.getAttribute('data-value')), end, shown };
    };
    document.addEventListener('transitionrun', capture, true);
  });
}

async function expectGoldCountsTo(page: Page, before: number, gold: number): Promise<void> {
  const handle = await page.waitForFunction(() => window.goldCount);
  const { value, end, shown } = (await handle.jsonValue()) as GoldCount;
  expect(value, 'data-value holds the server gold when the count starts').toBe(gold);
  expect(end).toBeLessThanOrEqual(400);
  expect(shown[0]).toBe(before);
  expect(shown.at(-1)).toBe(gold);
  const passes = shown.filter((shownGold) => shownGold !== before && shownGold !== gold);
  expect(
    passes.length,
    `the counter passes values between ${before} and ${gold}: ${shown.join(',')}`,
  ).toBeGreaterThan(0);
  for (const shownGold of shown) {
    expect(shownGold).toBeGreaterThanOrEqual(Math.min(before, gold));
    expect(shownGold).toBeLessThanOrEqual(Math.max(before, gold));
  }
}

interface AddedLeaf {
  readonly what: string;
  readonly box: readonly [number, number, number, number];
}
const UNDER_HUD_BAND = { widthPx: 400, belowHudPx: 96 };
const LIFT_WATCH_MS = 500;
async function watchAddedLeaves(page: Page): Promise<void> {
  await page.evaluate((watchMs) => {
    const added = new Set<Element>();
    const seen = new Map<string, AddedLeaf>();
    const observer = new MutationObserver((records) => {
      for (const { addedNodes } of records) {
        for (const node of addedNodes) {
          if (!(node instanceof Element)) continue;
          for (const element of [node, ...node.querySelectorAll('*')]) added.add(element);
        }
      }
    });
    observer.observe(document.body, { childList: true, subtree: true });
    const started = performance.now();
    const sample = (): void => {
      for (const element of added) {
        if (!element.isConnected || element.childElementCount > 0) continue;
        const { left, top, width, height } = element.getBoundingClientRect();
        if (width === 0 || height === 0 || element.closest('header') !== null) continue;
        const what =
          element.closest<HTMLElement>('[data-fx]')?.dataset['fx'] ??
          element.closest<HTMLElement>('[data-testid]')?.dataset['testid'] ??
          element.tagName;
        const box = [left, top, width, height].map(Math.round) as [number, number, number, number];
        seen.set(`${what}@${box.join(',')}`, { what, box });
      }
      window.addedLeaves = [...seen.values()];
      if (performance.now() - started < watchMs) requestAnimationFrame(sample);
      else observer.disconnect();
    };
    window.addedLeaves = [];
    requestAnimationFrame(sample);
  }, LIFT_WATCH_MS);
}
async function addedLeaves(page: Page): Promise<AddedLeaf[]> {
  await page.waitForTimeout(LIFT_WATCH_MS + 2 * FRAME_MS);
  return page.evaluate(() => window.addedLeaves);
}
async function underHud(page: Page, leaves: readonly AddedLeaf[]): Promise<AddedLeaf[]> {
  const hud = await page.locator('header').boundingBox();
  if (hud === null) throw new Error('the HUD has no box');
  const right = hud.x + UNDER_HUD_BAND.widthPx;
  const bottom = hud.y + hud.height + UNDER_HUD_BAND.belowHudPx;
  return leaves.filter(({ box: [left, top] }) => left < right && top < bottom);
}
async function footprintCentre(page: Page, anchor: Point): Promise<Point> {
  return page
    .locator(`[data-anchor="${anchor.x},${anchor.y}"] > [data-item-cell]`)
    .evaluateAll((cells) => {
      const rects = cells.map((cell) => cell.getBoundingClientRect());
      const left = Math.min(...rects.map((rect) => rect.left));
      const top = Math.min(...rects.map((rect) => rect.top));
      const right = Math.max(...rects.map((rect) => rect.right));
      const bottom = Math.max(...rects.map((rect) => rect.bottom));
      return { x: Math.round((left + right) / 2), y: Math.round((top + bottom) / 2) };
    });
}
async function snap(page: Page, name: string): Promise<void> {
  mkdirSync(EVIDENCE_DIR, { recursive: true });
  await page.screenshot({ path: join(EVIDENCE_DIR, `${name}.png`) });
}

async function injectChiliAndRecipeLine(page: Page): Promise<void> {
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    const popCat = run.backpack.items.find(
      ({ itemCode }: { itemCode: string }) => itemCode === 'POP_CAT',
    );
    run.backpack.items.push({
      itemInstanceId: INJECTED_CHILI,
      itemCode: 'BIRD_EYE_CHILI',
      anchor: { x: 5, y: 2 },
      rotation: 0,
    });
    run.backpack.recipeLinks = [
      {
        recipeCode: 'POP_CAT_FLAMETHROWER',
        primaryInstanceId: popCat.itemInstanceId,
        secondaryInstanceId: INJECTED_CHILI,
        color: 'GOLD',
        locked: false,
      },
    ];
    return route.fulfill({ response, json: run });
  });
  await page.reload();
  await expect(page.locator('line[data-link]').first()).toBeVisible();
}

async function craftAfterBattle(page: Page): Promise<string[]> {
  await injectChiliAndRecipeLine(page);
  let battled = false;
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const replay = await response.json();
    battled = true;
    return route.fulfill({
      response,
      json: {
        ...replay,
        crafted: [
          {
            recipeCode: 'POP_CAT_FLAMETHROWER',
            resultInstanceId: CRAFTED_FLAME,
            resultItemCode: 'POP_CAT_FLAMETHROWER',
            placedIn: 'GRID',
          },
        ],
      },
    });
  });
  let served: string[] = [];
  await page.route(RUN_PATH, async (route) => {
    if (!battled || route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    run.backpack.items = run.backpack.items.map(
      (item: { itemCode: string; itemInstanceId: string }) =>
        item.itemCode === 'POP_CAT'
          ? { ...item, itemCode: 'POP_CAT_FLAMETHROWER', itemInstanceId: CRAFTED_FLAME }
          : item,
    );
    run.backpack.recipeLinks = [];
    served = run.backpack.items
      .map(
        ({ itemCode, anchor }: { itemCode: string; anchor: Point }) =>
          `${itemCode}@${anchor.x},${anchor.y}`,
      )
      .sort();
    return route.fulfill({ response, json: run });
  });
  const read = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && RUN_PATH.test(new URL(response.url()).pathname),
  );
  await startFight(page);
  await page.getByTestId('skip-button').click();
  await read;
  await continueFromRoundResult(page);
  await expect(page.getByTestId('craft-line')).toHaveAttribute(
    'data-item-code',
    'POP_CAT_FLAMETHROWER',
  );
  await resetLog(page);
  await page.getByTestId('craft-overlay-close').click();
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  return served;
}
test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('a. Buy flies min(price, 5) coins from the HUD gold icon into the money tin and bumps the counter', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    const card = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.driedFish);
    const price = Number((await card.getByTestId('slot-price').innerText()).replace(/\D/g, ''));
    expect(price).toBeGreaterThanOrEqual(SMALLEST_PRICE_WITH_IN_BETWEEN_GOLD);
    expect(price).toBeLessThanOrEqual(CHAOS_ROUND_ONE_GOLD);
    const icon = await centreOf(page.getByTestId('hud-gold-icon'));
    const target = await centreOf(page.getByTestId('money-tin'));
    await resetLog(page);
    await captureGoldCount(page);
    const gold = await goldOf(await buyIntoStorage(page, card));
    expect(gold).toBe(CHAOS_ROUND_ONE_GOLD - price);
    expect((await shownGold(page)).value).toBe(gold);
    await page.waitForTimeout(120);
    await snap(page, 'a-buy-coins');
    await settleFx(page);
    const log = await fxLog(page);
    expectCoins(coinsOf(log), Math.min(price, 5));
    const { start, end } = pathEnds(log);
    expectNear(start, icon);
    expectNear(end, target);
    expectGoldBump(log);
    await expectGoldCountsTo(page, CHAOS_ROUND_ONE_GOLD, gold);
    expect(await shownGold(page)).toEqual({ value: gold, shown: gold });
    expect(errors).toEqual([]);
  });

  test('a. Sell flies min(refund, 5) coins from the money tin to the HUD, and a drag-buy during the flight succeeds', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    const fish = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.driedFish);
    const before = (await shownGold(page)).value;
    const sellZone = await centreOf(page.getByTestId('sell-zone'));
    const tin = await centreOf(page.getByTestId('money-tin'));
    const icon = await centreOf(page.getByTestId('hud-gold-icon'));
    await resetLog(page);
    await captureGoldCount(page);
    const sold = mutation(page, '/shop/sell');
    await drag(page, await cellCentre(page, POP_CAT_ANCHOR), sellZone);
    const gold = await goldOf(await sold);
    expect((await shownGold(page)).value).toBe(gold);
    const refund = gold - before;
    expect(refund).toBeGreaterThan(0);
    const sellCoins = Math.min(refund, 5);
    await expect.poll(async () => coinsOf(await fxLog(page)).nodes.length).toBe(sellCoins);
    await snap(page, 'a-sell-coins');
    const bought = await buyIntoStorage(page, fish);
    expect(bought.status()).toBe(200);
    await expect(page.getByTestId('stored-entry')).toHaveCount(1);
    await settleFx(page);
    const log = await fxLog(page);
    expect(log.nodes.every(({ pointerEvents }) => pointerEvents === 'none')).toBe(true);
    const { nodes, flights } = coinsOf(log);
    expectCoins(
      { nodes: nodes.slice(0, sellCoins), flights: flights.slice(0, sellCoins) },
      sellCoins,
    );
    const { start, end } = pathEnds(log);
    expectNear(start, tin);
    expectNear(end, icon);
    expectGoldBump(log);
    await expectGoldCountsTo(page, before, gold);
    expect(errors).toEqual([]);
  });

  test('a. the end-of-round reward flies min(gain, 5) coins from the Dock centre to the HUD and counts up', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await startRun(page);
    const before = (await shownGold(page)).value;
    await startFight(page);
    await page.getByTestId('skip-button').click();
    await settleRoundResult(page);
    await resetLog(page);
    await continueFromRoundResult(page);
    const craftClose = page.getByTestId('craft-overlay-close');
    const fight = page.locator('[data-testid="fight-button"]:enabled');
    await expect(craftClose.or(fight).first()).toBeVisible();
    if (await craftClose.isVisible()) {
      await resetLog(page);
      await craftClose.click();
    }
    await expect(fight).toBeVisible();
    const { value: after } = await shownGold(page);
    const gain = after - before;
    expect(gain).toBeGreaterThan(0);
    await page.waitForTimeout(150);
    await snap(page, 'a-reward-coins');
    await settleFx(page);
    const log = await fxLog(page);
    expectCoins(coinsOf(log), Math.min(gain, 5));
    const { start, end } = pathEnds(log);
    expectNear(start, await centreOf(page.getByTestId('shop-dock')));
    expectNear(end, await centreOf(page.getByTestId('hud-gold-icon')));
    expectGoldBump(log);
    const count = log.animations.find(({ frames }) => frames[0]?.gold !== undefined);
    expect(count?.frames.map(({ gold }) => Number(gold))).toEqual([before, after]);
    expect(count?.duration).toBeLessThanOrEqual(400);
    expect((await shownGold(page)).shown).toBe(after);
    expect(errors).toEqual([]);
  });

  test('b. the held item lifts with a hard shadow, tilts by velocity on integer degrees and settles to 0°', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const from = await cellCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - 40, from.y + 200, { steps: 4 });
    const lift = await page.getByTestId('held-lift').evaluate((element) => {
      const style = getComputedStyle(element);
      return { transform: style.transform, filter: style.filter };
    });
    const { scale } = matrixOf(lift.transform);
    expect(scale).toBeGreaterThanOrEqual(1.06);
    expect(scale).toBeLessThanOrEqual(1.08);
    expect(lift.filter).toBe('drop-shadow(rgb(62, 39, 49) 0px 4px 0px)');
    await resetLog(page);
    await page.mouse.move(from.x + 260, from.y + 200, { steps: 3 });
    const tilt = matrixOf(
      await page
        .getByTestId('held-tilt')
        .evaluate((element) => getComputedStyle(element).transform),
    ).angle;
    expect(tilt).toBeGreaterThan(0);
    expect(tilt).toBeLessThanOrEqual(8);
    expect(Math.abs(tilt - Math.round(tilt))).toBeLessThan(0.01);
    await snap(page, 'b-held-tilt');
    const settles = (await fxLog(page)).animations.filter(({ target }) => target === 'held-tilt');
    expect(settles.length).toBeGreaterThan(0);
    for (const { duration, easing } of settles) {
      expect(duration).toBe(150);
      expect(easing).toMatch(/^steps\(\d(, jump-end)?\)$/);
    }
    await page.waitForTimeout(150 + 2 * FRAME_MS);
    expect(
      await page
        .getByTestId('held-tilt')
        .evaluate((element) => getComputedStyle(element).transform),
    ).toBe('none');
    await page.mouse.move(from.x, from.y, { steps: 6 });
    await page.mouse.up();
    expect(errors).toEqual([]);
  });

  test('b. a valid drop squashes 1.12×0.88 → 0.94×1.06 → 1×1 in 180ms; an invalid drop shakes 3px twice', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const item = page.locator(`[data-anchor="${POP_CAT_ANCHOR.x},${POP_CAT_ANCHOR.y}"]`);
    const from = await cellCentre(page, POP_CAT_ANCHOR);
    await resetLog(page);
    await drag(page, from, from);
    await page.waitForTimeout(180 + 2 * FRAME_MS);
    const squash = (await fxLog(page)).animations.find(({ target }) => target === 'item:6,2');
    expect(squash?.duration).toBe(180);
    expect(squash?.frames.map(({ transform }) => transform)).toEqual([
      'scale(1.12, 0.88)',
      'scale(0.94, 1.06)',
      'scale(1, 1)',
    ]);
    await expect
      .poll(() => item.evaluate((element) => getComputedStyle(element).transform))
      .toBe('none');
    await resetLog(page);
    await startSampling(page, '[data-anchor="6,2"]', 'transform', 2_000);
    await drag(page, from, await centreOf(page.getByTestId('hud-round')));
    await page.waitForTimeout(300);
    const shake = (await fxLog(page)).animations.find(({ target }) => target === 'item:6,2');
    expect(shake?.duration).toBeLessThanOrEqual(200);
    expect(shake?.frames.map(({ transform }) => transform)).toEqual([
      'translateX(3px)',
      'translateX(-3px)',
      'translateX(3px)',
      'translateX(-3px)',
      'translateX(0px)',
    ]);
    const offsets = (await samples(page)).map(({ value }) => matrixOf(value).tx);
    for (const offset of offsets) expect(Number.isInteger(offset)).toBe(true);
    expect(Math.max(...offsets.map(Math.abs))).toBe(3);
    expect(offsets.at(-1)).toBeCloseTo(0);
    expect(await item.evaluate((element) => getComputedStyle(element).transform)).toBe('none');
    expect(errors).toEqual([]);
  });

  test('b. lifting a Balo item and putting it back paints nothing under the HUD: the item sign plays on the item cells', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    const from = await cellCentre(page, POP_CAT_ANCHOR);
    const centre = await footprintCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(from.x, from.y);
    await watchAddedLeaves(page);
    await page.mouse.down();
    const lifted = await addedLeaves(page);
    expect(lifted.map(({ what }) => what)).toContain('held-sprite');
    expect(await underHud(page, lifted)).toEqual([]);
    await watchAddedLeaves(page);
    await page.mouse.up();
    const landed = await addedLeaves(page);
    expect(await underHud(page, landed)).toEqual([]);
    const signs = landed.filter(({ what }) => what === 'item-sign');
    expect(signs.length).toBeGreaterThan(0);
    for (const { box } of signs) {
      const [left, top, width, height] = box;
      expect(Math.abs(left + width / 2 - centre.x)).toBeLessThanOrEqual(1);
      expect(Math.abs(top + height / 2 - centre.y)).toBeLessThanOrEqual(1);
    }
    expect(errors).toEqual([]);
  });
  test('b. R and right click rotate the ghost and state at once, then tween 120ms with ≤ 6° overshoot', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const from = await cellCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const over = await cellCentre(page, { x: 3, y: 3 });
    await page.mouse.move(over.x, over.y, { steps: 6 });
    await page.waitForTimeout(200);
    for (const [press, rotation] of [
      [() => page.keyboard.press('r'), '90'],
      [() => page.mouse.click(over.x, over.y, { button: 'right' }), '180'],
    ] as const) {
      const ghostBefore = await page
        .getByTestId('ghost')
        .locator('[data-cell]')
        .evaluateAll((cells) => cells.map((cell) => cell.getAttribute('data-cell')).join(' '));
      await resetLog(page);
      await startSampling(page, '[data-testid="held-turn"]', 'transform', 200);
      await press();
      const atPress = await page.evaluate(
        () =>
          new Promise<{ rotation: string | null; ghost: string }>((resolve) =>
            requestAnimationFrame(() =>
              resolve({
                rotation:
                  document
                    .querySelector('[data-testid="held-piece"]')
                    ?.getAttribute('data-rotation') ?? null,
                ghost: [...document.querySelectorAll('[data-testid="ghost"] [data-cell]')]
                  .map((cell) => cell.getAttribute('data-cell'))
                  .join(' '),
              }),
            ),
          ),
      );
      expect(atPress.rotation).toBe(rotation);
      expect(atPress.ghost).not.toBe(ghostBefore);
      await page.waitForTimeout(250);
      const turn = (await fxLog(page)).animations.find(({ target }) => target === 'held-turn');
      expect(turn?.duration).toBe(120);
      expect(turn?.frames[0]?.transform).toBe('rotate(-90deg)');
      const angles = (await samples(page)).map(({ value }) => matrixOf(value).angle);
      expect(Math.max(...angles)).toBeLessThanOrEqual(6 + 0.01);
      expect(angles.at(-1)).toBeCloseTo(0);
    }
    await page.mouse.move(from.x, from.y, { steps: 6 });
    await page.mouse.up();
    expect(errors).toEqual([]);
  });

  test('b. lit ★ pulses on steps() over 600ms, a new recipe line draws in 200ms, a hovered stall item lifts 4px and tilts ≤ 4° on its skin', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    await injectChiliAndRecipeLine(page);
    const matOffer = CHAOS_ROUND_1_SHOP.rareArmorOnSale;
    const card = await pinnedSlot(page, matOffer);
    const skin = card.locator('> .skin');
    await expect(
      page.getByTestId('market-mat').getByTestId(`shop-slot-${matOffer.slotIndex}`),
    ).toHaveCount(1);
    await expect(skin).not.toHaveAttribute('data-tilt', '3d');
    await expect(page.locator('[data-star]')).toHaveCount(0);
    const heldOrigin = await cellCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(heldOrigin.x, heldOrigin.y);
    await page.mouse.down();
    const star = await page
      .locator('[data-star="lit"]')
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          name: style.animationName,
          duration: style.animationDuration,
          timing: style.animationTimingFunction,
        };
      });
    await page.mouse.up();
    expect(star).toEqual({
      name: 'star-pulse',
      duration: '0.6s',
      timing: expect.stringMatching(/^steps\(/),
    });
    await page.waitForTimeout(200 + 2 * FRAME_MS);
    const line = await page
      .locator('line[data-link]')
      .first()
      .evaluate((element) => {
        const style = getComputedStyle(element);
        return {
          name: style.animationName,
          duration: style.animationDuration,
          offset: style.strokeDashoffset,
        };
      });
    expect(line).toEqual({ name: 'link-draw', duration: '0.2s', offset: '0px' });
    const box = await card.boundingBox();
    if (box === null) throw new Error(`slot ${matOffer.slotIndex} has no box`);
    await page.mouse.move(box.x + box.width - 4, box.y + box.height / 2);
    await page.waitForTimeout(150);
    expect(await card.evaluate((element) => getComputedStyle(element).transform)).toBe('none');
    const right = matrixOf(await skin.evaluate((element) => getComputedStyle(element).transform));
    expect(right.ty).toBe(-4);
    expect(right.angle).toBeGreaterThan(0);
    expect(right.angle).toBeLessThanOrEqual(4 + 0.01);
    await snap(page, 'b-star-line-hover');
    await page.mouse.move(box.x + 4, box.y + box.height / 2, { steps: 4 });
    await page.waitForTimeout(150);
    const left = matrixOf(await skin.evaluate((element) => getComputedStyle(element).transform));
    expect(left.angle).toBeLessThan(0);
    expect(left.angle).toBeGreaterThanOrEqual(-4 - 0.01);
    expect(errors).toEqual([]);
  });

  test('c. Roll pops 5 items in left to right after the tarp covers, stays under 24 FX nodes and 50ms tasks, and a new item buys at once', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    const start = await resetLog(page);
    const rolled = mutation(page, '/shop/roll');
    await pullRope(page);
    await goldOf(await rolled);
    const leftToRight = await page
      .getByTestId('shop-dock')
      .locator('article[data-slot]')
      .evaluateAll((slots) =>
        slots
          .map((slot) => ({
            slot: `slot:${slot.getAttribute('data-slot')}`,
            left: slot.getBoundingClientRect().left,
          }))
          .sort((a, b) => a.left - b.left)
          .map(({ slot }) => slot),
      );
    const rolledOffer = await pinnedSlot(page, CHAOS_ROUND_1_FIRST_ROLL.driedFish);
    const bought = await buyIntoStorage(page, rolledOffer);
    expect(bought.status()).toBe(200);
    await expect(page.getByTestId('stored-entry')).toHaveCount(1);
    await settleFx(page);
    const log = await fxLog(page);
    const ins = log.animations.filter(({ target }) => target.startsWith('slot:'));
    expect(ins.map(({ target }) => target)).toEqual(leftToRight);
    expect(ins.map(({ delay }) => delay)).toEqual([140, 180, 220, 260, 300]);
    for (const pop of ins) {
      expect(pop.duration).toBe(180);
      expect(pop.frames[0]).toMatchObject({
        transform: 'translateY(16px) scale(0.9)',
        opacity: '0',
      });
      expect(pop.easing).toBe('cubic-bezier(0.34, 1.56, 0.64, 1)');
    }
    expect(log.nodes.every(({ pointerEvents }) => pointerEvents === 'none')).toBe(true);
    expect(log.maxLive).toBeLessThanOrEqual(FX_NODE_LIMIT);
    expect(log.live).toBe(0);
    expect(log.longTasks.filter(({ start: at, duration }) => at >= start && duration > 50)).toEqual(
      [],
    );
    expect(errors).toEqual([]);
  });
  test('c. a first Auto-Craft evolves on the first-craft timeline: slide, flash, spin, colour, then the banner within 1200ms', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await startRun(page);
    const served = await craftAfterBattle(page);
    await page.waitForTimeout(500);
    await snap(page, 'c-auto-craft-evolution');
    await settleFx(page);
    await expect(page.getByTestId('evolution-banner')).toHaveCount(0, { timeout: 2_000 });
    const log = await fxLog(page);
    expect(log.craftGrid).toEqual(served);
    expect(served).toContain(`POP_CAT_FLAMETHROWER@${POP_CAT_ANCHOR.x},${POP_CAT_ANCHOR.y}`);
    const kinds = (kind: string) => log.nodes.filter((node) => node.kind === kind);
    expect(kinds('evolution-ghost')).toHaveLength(2);
    expect(kinds('evolution-flash')).toHaveLength(1);
    expect(kinds('evolution-result')).toHaveLength(1);
    const timed = (target: string) =>
      log.animations
        .filter((animation) => animation.target === target)
        .map(({ delay, duration }) => [delay, duration]);
    const { slide, flash, spin: spinPhase, colour } = EVOLUTION.FIRST_CRAFT;
    const phase = ({ startMs, durationMs }: { startMs: number; durationMs: number }) => [
      startMs,
      durationMs,
    ];
    expect(timed('fx:evolution-ghost')).toEqual([phase(slide), phase(slide)]);
    expect(timed('fx:evolution-flash')).toEqual([phase(flash)]);
    expect(timed('fx:evolution-result')).toEqual([phase(spinPhase), phase(colour)]);
    const spin = log.animations.find(
      ({ target, delay }) => target === 'fx:evolution-result' && delay === spinPhase.startMs,
    );
    expect(spin?.frames.map(({ transform }) => transform)).toEqual(
      Array.from({ length: 13 }, (_, step) => expect.stringContaining(`rotateY(${step * 30}deg)`)),
    );
    for (const { frames } of log.animations.filter(({ target }) =>
      target.startsWith('fx:evolution'),
    )) {
      for (const { filter } of frames) expect(filter ?? '').not.toMatch(/blur/);
    }
    const evolution = log.animations.filter(({ target }) => target.startsWith('fx:evolution'));
    const start = Math.min(...evolution.map(({ at }) => at));
    const end = Math.max(...evolution.map(({ at, delay, duration }) => at + delay + duration));
    expect(end - start).toBeLessThanOrEqual(CRAFT_BUDGET_MS);
    for (const node of log.nodes.filter(({ kind }) => kind.startsWith('evolution-'))) {
      expect(node.pointerEvents).toBe('none');
      expect(node.removed).not.toBeNull();
      expect((node.removed ?? 0) - node.added).toBeLessThanOrEqual(CRAFT_BUDGET_MS);
    }
    expect(log.banner?.removed).not.toBeNull();
    expect((log.banner?.removed ?? 0) - start).toBeLessThanOrEqual(FIRST_CRAFT_BUDGET_MS);
    expect(log.maxLive).toBeLessThanOrEqual(FX_NODE_LIMIT);
    expect(errors).toEqual([]);
  });
  test('c. evidence: a Roll caught mid-stagger', async ({ page }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const rolled = mutation(page, '/shop/roll');
    await pullRope(page);
    await rolled;
    await page.waitForTimeout(90);
    await snap(page, 'c-roll-stagger');
    await settleFx(page);
    expect(errors).toEqual([]);
  });
});

test.describe('with prefers-reduced-motion: reduce', () => {
  test('no coin, tilt, shake, squash or stagger plays, state shows at once and the lit ★ keeps its highlight', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startFixtureRun(page);
    expect(await page.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches)).toBe(
      true,
    );
    const card = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.driedFish);
    await resetLog(page);
    const gold = await goldOf(await buyIntoStorage(page, card));
    expect(await shownGold(page)).toEqual({ value: gold, shown: gold });
    const from = await cellCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x + 300, from.y + 200, { steps: 3 });
    expect(
      await page
        .getByTestId('held-tilt')
        .evaluate((element) => getComputedStyle(element).transform),
    ).toBe('none');
    await page.keyboard.press('r');
    await expect(page.getByTestId('held-piece')).toHaveAttribute('data-rotation', '90');
    await page.keyboard.press('r');
    await page.keyboard.press('r');
    await page.keyboard.press('r');
    await page.mouse.move(from.x, from.y, { steps: 4 });
    await page.mouse.up();
    await drag(page, from, await centreOf(page.getByTestId('hud-round')));
    const rolled = mutation(page, '/shop/roll');
    await pullRope(page);
    const afterRoll = await goldOf(await rolled);
    expect(await shownGold(page)).toEqual({ value: afterRoll, shown: afterRoll });
    const slot = await page.locator('article[data-item-code]').first().boundingBox();
    if (slot === null) throw new Error('no offer box');
    await page.mouse.move(slot.x + slot.width - 4, slot.y + 40);
    await page.waitForTimeout(150);
    expect(
      await page
        .locator('article[data-item-code]')
        .first()
        .evaluate((element) => getComputedStyle(element).transform),
    ).toBe('none');
    const log = await fxLog(page);
    expect(log.nodes).toEqual([]);
    expect(log.animations).toEqual([]);
    await injectChiliAndRecipeLine(page);
    await expect(page.locator('[data-star]')).toHaveCount(0);
    const heldOrigin = await cellCentre(page, POP_CAT_ANCHOR);
    await page.mouse.move(heldOrigin.x, heldOrigin.y);
    await page.mouse.down();
    const star = page.locator('[data-star="lit"]').first();
    await expect(star).toHaveClass(/fill-link-gold/);
    expect(await star.evaluate((element) => getComputedStyle(element).animationName)).toBe(
      'star-pulse',
    );
    await page.mouse.up();
    expect(errors).toEqual([]);
  });
  test('Auto-Craft shows the crafted result at once with no evolution, only a still new-recipe banner', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await startRun(page);
    const served = await craftAfterBattle(page);
    const grid = await page
      .getByTestId('backpack-item')
      .evaluateAll((items) =>
        items
          .map(
            (item) => `${item.getAttribute('data-item-code')}@${item.getAttribute('data-anchor')}`,
          )
          .sort(),
      );
    expect(grid).toEqual(served);
    const banner = page.getByTestId('evolution-banner');
    await expect(banner).toContainText('Công thức mới!');
    expect(await banner.evaluate((element) => element.getAnimations().length)).toBe(0);
    await expect(banner).toHaveCount(0, { timeout: 2_000 });
    const log = await fxLog(page);
    expect(log.nodes).toEqual([]);
    expect(log.animations).toEqual([]);
    expect(errors).toEqual([]);
  });
});
