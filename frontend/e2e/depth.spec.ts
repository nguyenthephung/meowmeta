import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import type { GridPoint } from '../src/app/api/contract';
import type { RunState } from '../src/app/api/run-state';
import { parseCatalog, type GameCatalog } from '../src/app/catalog/catalog-parser';
import { DEPTH_PERMILLE, depthShakePx } from '../src/app/arena/replay/fx-curves';
import { isBroke, type ShopkeeperMood } from '../src/app/shop/market/shopkeeper';
import { assertFlatAncestors } from './support/flat-plane';
import { runOf } from './support/run-flow';
const RUN_PATH = /^\/api\/runs\/[0-9a-f-]{36}$/;
const ROLL_PATH = /\/shop\/roll$/;
const BUY_PATH = /\/shop\/buy$/;
const PLACE_PATH = /\/grid\/place$/;
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const DISCOVERED_KEY = 'meowmeta.discoveredRecipes.v1';
const LID_GONE_MS = 400;
const FIRST_CRAFT_MS = 1200;
const KNOWN_CRAFT_MS = 800;
const INJECTED_CHILI = 'e2edepthchili';
const CRAFTED_FLAME = 'e2edepthflame';
const SECOND_POP_CAT = 'e2edepthpopcat';
const CRIT_TICK = 36;
const GOLDEN = join(
  __dirname,
  '..',
  '..',
  'backend',
  'battle-engine',
  'src',
  'test',
  'resources',
  'dev',
  'meowmeta',
  'engine',
  'golden',
  'chaos-vs-rich.json',
);
const MAX_RUNS_FOR_AN_OFFER = 12;
interface Point {
  readonly x: number;
  readonly y: number;
}
interface LidProbe {
  opened: number | undefined;
  removed: number | undefined;
}
interface EvolutionProbe {
  results: number;
  banners: number;
  firstAdded: number | undefined;
  lastRemoved: number | undefined;
}
interface DepthSample {
  readonly background: string;
  readonly plane: string;
  readonly panels: readonly string[];
}
declare global {
  interface Window {
    lidProbe: LidProbe;
    evolutionProbe: EvolutionProbe;
    depthSamples: DepthSample[];
  }
}
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.request().resourceType() === 'image' && response.status() >= 400) {
      errors.push(`image ${response.status()}: ${response.url()}`);
    }
  });
  return errors;
}
function posted(page: Page, path: RegExp): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && path.test(new URL(response.url()).pathname),
  );
}
function rollMood(before: RunState, after: RunState): ShopkeeperMood {
  if (isBroke(after)) return 'sad';
  return before.shop.freeRolls > 0 ? 'happy' : 'sweep';
}
async function startRun(page: Page): Promise<RunState> {
  await page.goto('/');
  const created = posted(page, /^\/api\/runs$/);
  await page.locator('button[data-class-code="CHAOS"]').click();
  const run = await runOf(await created, 201);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return run;
}
async function catalogOf(page: Page): Promise<GameCatalog> {
  const response = await page.request.get('/api/catalog');
  expect(response.status()).toBe(200);
  return parseCatalog(await response.json());
}
async function centreOf(locator: Locator): Promise<Point> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`${locator} has no box`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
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
async function gridBox(page: Page): Promise<string> {
  return page
    .getByTestId('backpack-grid')
    .evaluate((grid) => JSON.stringify(grid.getBoundingClientRect()));
}
async function layerTransform(page: Page, layer: 'market-bg-far' | 'market-bg-mid') {
  return page
    .locator(`[data-layer="${layer}"]`)
    .evaluate((element) => getComputedStyle(element).transform);
}
async function shopCorners(page: Page): Promise<Point[]> {
  const box = await page.getByTestId('shop-screen').boundingBox();
  if (box === null) throw new Error('the Shop screen has no box');
  const [left, top] = [Math.ceil(box.x) + 1, Math.ceil(box.y) + 1];
  const [right, bottom] = [Math.floor(box.x + box.width) - 2, Math.floor(box.y + box.height) - 2];
  return [
    { x: left, y: top },
    { x: right, y: top },
    { x: left, y: bottom },
    { x: right, y: bottom },
  ];
}
async function forceRareRoll(page: Page): Promise<{ readonly slotIndex: Promise<number> }> {
  const catalog = await catalogOf(page);
  const matItems = new Set(
    [...catalog.items.values()].filter(({ tags }) => !tags.includes('CAT')).map(({ code }) => code),
  );
  let chosen: (slotIndex: number) => void = () => undefined;
  const slotIndex = new Promise<number>((resolve) => (chosen = resolve));
  await page.route(ROLL_PATH, async (route) => {
    const response = await route.fetch();
    const run = await response.json();
    const slot = run.shop.slots.find(
      (candidate: { reserved: boolean; offer?: { itemCode: string } }) =>
        !candidate.reserved &&
        candidate.offer !== undefined &&
        [...matItems].some((code) => code === candidate.offer?.itemCode),
    );
    if (slot?.offer === undefined) throw new Error('the roll put no item on the mat');
    slot.offer.rarity = 'EPIC';
    chosen(slot.slotIndex);
    return route.fulfill({ response, json: run });
  });
  return { slotIndex };
}
function installLidProbe(): void {
  const probe: LidProbe = { opened: undefined, removed: undefined };
  window.lidProbe = probe;
  document.addEventListener(
    'animationstart',
    (event) => {
      if (event.animationName === 'crate-lid-open' && probe.opened === undefined) {
        probe.opened = performance.now();
      }
    },
    true,
  );
  new MutationObserver((records) => {
    for (const record of records) {
      record.removedNodes.forEach((node) => {
        if (node instanceof HTMLElement && node.dataset['testid'] === 'crate-lid') {
          probe.removed = performance.now();
        }
      });
    }
  }).observe(document, { childList: true, subtree: true });
}
async function freeStarterCells(page: Page, run: RunState): Promise<GridPoint[]> {
  const catalog = await catalogOf(page);
  const bag = run.backpack.bags.find(({ bagCode }) => bagCode === 'STARTER_BACKPACK');
  if (bag === undefined) throw new Error('the run has no STARTER_BACKPACK');
  const bagDef = catalog.bags.get(bag.bagCode);
  if (bagDef === undefined) throw new Error('GET /api/catalog lists no STARTER_BACKPACK');
  const taken = new Set(
    run.backpack.items.flatMap(({ itemCode, anchor }) =>
      (catalog.items.get(itemCode)?.cells ?? []).map(
        ({ dx, dy }) => `${anchor.x + dx},${anchor.y + dy}`,
      ),
    ),
  );
  return bagDef.cells
    .map(({ dx, dy }) => ({ x: bag.anchor.x + dx, y: bag.anchor.y + dy }))
    .filter(({ x, y }) => !taken.has(`${x},${y}`))
    .sort((a, b) => a.y - b.y || a.x - b.x);
}
async function runWithSingleCellOffer(
  page: Page,
): Promise<{ readonly run: RunState; readonly slotIndex: number }> {
  for (let attempt = 0; attempt < MAX_RUNS_FOR_AN_OFFER; attempt++) {
    const run = await startRun(page);
    const catalog = await catalogOf(page);
    const slot = run.shop.slots.find(({ offer }) => {
      if (offer === undefined || offer.price > run.gold) return false;
      return catalog.items.get(offer.itemCode)?.cells.length === 1;
    });
    if (slot !== undefined) return { run, slotIndex: slot.slotIndex };
  }
  throw new Error(`no fresh run offered an affordable 1×1 item in ${MAX_RUNS_FOR_AN_OFFER} tries`);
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
  await expect(page.locator('[data-star="lit"]').first()).toBeVisible();
}
async function craftPopCatFlamethrower(page: Page): Promise<void> {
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
    return route.fulfill({ response, json: run });
  });
  await page.getByTestId('fight-button').click();
  await page.getByTestId('skip-button').click();
  await page.getByTestId('combat-log-close').click();
  await expect(page.getByTestId('craft-line')).toHaveAttribute(
    'data-item-code',
    'POP_CAT_FLAMETHROWER',
  );
}
async function closeCraftOverlay(page: Page): Promise<void> {
  const read = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' && RUN_PATH.test(new URL(response.url()).pathname),
  );
  await page.getByTestId('craft-overlay-close').click();
  await read;
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
}
function installEvolutionProbe(): void {
  const probe: EvolutionProbe = {
    results: 0,
    banners: 0,
    firstAdded: undefined,
    lastRemoved: undefined,
  };
  window.evolutionProbe = probe;
  const kindOf = (node: Node) => {
    if (!(node instanceof HTMLElement)) return undefined;
    if (node.dataset['testid'] === 'evolution-banner') return 'banner';
    return node.dataset['fx']?.startsWith('evolution-') ? node.dataset['fx'] : undefined;
  };
  new MutationObserver((records) => {
    const now = performance.now();
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        const kind = kindOf(node);
        if (kind === undefined) return;
        probe.firstAdded ??= now;
        if (kind === 'banner') probe.banners += 1;
        if (kind === 'evolution-result') probe.results += 1;
      });
      record.removedNodes.forEach((node) => {
        if (kindOf(node) !== undefined) probe.lastRemoved = now;
      });
    }
  }).observe(document, { childList: true, subtree: true });
}
async function resetEvolutionProbe(page: Page): Promise<void> {
  await page.evaluate(() => {
    Object.assign(window.evolutionProbe, {
      results: 0,
      banners: 0,
      firstAdded: undefined,
      lastRemoved: undefined,
    });
  });
}
async function settledEvolution(page: Page): Promise<EvolutionProbe> {
  await expect(page.locator('[data-fx^="evolution-"]')).toHaveCount(0, { timeout: 3_000 });
  await expect(page.getByTestId('evolution-banner')).toHaveCount(0, { timeout: 3_000 });
  return page.evaluate(() => window.evolutionProbe);
}
function spanOf({ firstAdded, lastRemoved }: EvolutionProbe): number {
  if (firstAdded === undefined || lastRemoved === undefined) {
    throw new Error('no evolution node came and went');
  }
  return lastRemoved - firstAdded;
}
async function recipeBookResults(page: Page): Promise<Record<string, string>> {
  await page.getByTestId('recipe-book-button').click();
  const results = await page
    .getByTestId('recipe-book-entry')
    .evaluateAll((entries) =>
      Object.fromEntries(
        entries.map((entry) => [
          entry.getAttribute('data-recipe-code') ?? '?',
          entry.querySelector('[data-testid="recipe-book-result"]')?.textContent?.trim() ?? '',
        ]),
      ),
    );
  await page.getByTestId('recipe-book-close').click();
  return results;
}
async function storedDiscoveries(page: Page): Promise<string | null> {
  return page.evaluate((key) => localStorage.getItem(key), DISCOVERED_KEY);
}
function goldenEventsWithACrit(): object[] {
  const events: { type: string; tick: number; isCrit?: boolean }[] = JSON.parse(
    readFileSync(GOLDEN, 'utf8'),
  );
  return events.map((event) =>
    event.type === 'AttackResolved' && event.tick === CRIT_TICK
      ? { ...event, isCrit: true }
      : event,
  );
}
function sampleDepth(): void {
  window.depthSamples = [];
  const read = () => {
    const arena = document.querySelector('[data-testid="arena-screen"]');
    if (arena === null) return;
    if (arena.getAttribute('data-shaking') === 'true') {
      const style = (selector: string) =>
        getComputedStyle(document.querySelector(selector) ?? document.body).translate;
      window.depthSamples.push({
        background: style('[data-testid="arena-bg"]'),
        plane: style('[data-testid="arena-backpacks"]'),
        panels: [...document.querySelectorAll('mm-hero-panel')].map(
          (panel) => getComputedStyle(panel).translate,
        ),
      });
    }
    if (arena.getAttribute('data-state') !== 'ENDED') requestAnimationFrame(read);
  };
  requestAnimationFrame(read);
}
function pair(translate: string): Point {
  if (translate === 'none') return { x: 0, y: 0 };
  const [x, y = '0px'] = translate.split(' ');
  return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
}
test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('parallax moves only market-bg-far / mid; the grid stays on its pixel at all 4 corners', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const restingGrid = await gridBox(page);
    const restingFar = await layerTransform(page, 'market-bg-far');
    for (const corner of await shopCorners(page)) {
      await page.mouse.move(corner.x, corner.y);
      await expect.poll(() => layerTransform(page, 'market-bg-far')).not.toBe(restingFar);
      const mid = await layerTransform(page, 'market-bg-mid');
      expect(mid).toMatch(/^matrix\(1, 0, 0, 1, -?(16|15), -?(8|7)\)$/);
      expect(await gridBox(page)).toBe(restingGrid);
    }
    for (const testId of ['backpack-grid', 'storage-box', 'sell-zone', 'roll-button']) {
      await assertFlatAncestors(page.getByTestId(testId));
    }
    await assertFlatAncestors(page.locator('[data-testid^="shop-slot-"]'));
    expect(errors).toEqual([]);
  });
  test('with parallax at full lean, one 1×1 item lands on each of the 12 STARTER_BACKPACK cells', async ({
    page,
  }) => {
    test.setTimeout(180_000);
    const errors = collectErrors(page);
    const { run, slotIndex } = await runWithSingleCellOffer(page);
    const cells = await freeStarterCells(page, run);
    expect(cells).toHaveLength(12);
    const [corner] = await shopCorners(page);
    const restingFar = await layerTransform(page, 'market-bg-far');
    let landed = 0;
    let from = await centreOf(page.getByTestId(`shop-slot-${slotIndex}`));
    let path = BUY_PATH;
    for (const cell of cells) {
      await page.mouse.move(corner.x, corner.y);
      await expect.poll(() => layerTransform(page, 'market-bg-far')).not.toBe(restingFar);
      const sent = posted(page, path);
      await drag(page, from, await cellCentre(page, cell));
      const response = await sent;
      const body = response.request().postDataJSON();
      expect(path === BUY_PATH ? body.destination : body).toMatchObject({
        anchor: cell,
        rotation: 0,
      });
      const after = await runOf(response);
      const placed = after.backpack.items.find(
        ({ anchor }) => anchor.x === cell.x && anchor.y === cell.y,
      );
      expect(placed, `cell ${cell.x},${cell.y}`).toBeDefined();
      landed++;
      from = await cellCentre(page, cell);
      path = PLACE_PATH;
    }
    expect(landed).toBe(12);
    expect(errors).toEqual([]);
  });
  test('a rolled EPIC offer opens under a crate lid that leaves the DOM within 400ms; Dì Tư keeps the Roll mood', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await page.addInitScript(installLidProbe);
    const before = await startRun(page);
    const rare = await forceRareRoll(page);
    await page.evaluate(() => {
      window.lidProbe.opened = undefined;
      window.lidProbe.removed = undefined;
    });
    const rolled = posted(page, ROLL_PATH);
    await page.getByTestId('roll-button').click();
    const after = await runOf(await rolled);
    const lid = page.getByTestId(`shop-slot-${await rare.slotIndex}`).getByTestId('crate-lid');
    await expect(lid).toHaveAttribute('data-rarity', 'EPIC');
    expect(await lid.evaluate((element) => getComputedStyle(element).pointerEvents)).toBe('none');
    await expect(lid).toHaveCount(0, { timeout: 2_000 });
    const probe = await page.evaluate(() => window.lidProbe);
    expect(probe.opened).toBeDefined();
    expect(probe.removed).toBeDefined();
    expect((probe.removed ?? 0) - (probe.opened ?? 0)).toBeLessThanOrEqual(LID_GONE_MS);
    await expect(page.getByTestId('shopkeeper')).toHaveAttribute(
      'data-mood',
      rollMood(before, after),
    );
    await assertFlatAncestors(page.locator('[data-testid^="shop-slot-"]'));
    expect(errors).toEqual([]);
  });
  test('a pointerdown 50ms after the Roll lifts the lidded item in the next frame', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const rare = await forceRareRoll(page);
    const rolled = posted(page, ROLL_PATH);
    await page.getByTestId('roll-button').click();
    await rolled;
    const slotIndex = await rare.slotIndex;
    const slot = page.getByTestId(`shop-slot-${slotIndex}`);
    await expect(slot.getByTestId('crate-lid')).toHaveCount(1);
    const centre = await centreOf(slot);
    await page.waitForTimeout(50);
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    const next = await page.evaluate(
      (index) =>
        new Promise<{ held: boolean; lid: boolean }>((resolve) =>
          requestAnimationFrame(() =>
            resolve({
              held: document.querySelector('[data-testid="held-piece"]') !== null,
              lid:
                document.querySelector(
                  `[data-testid="shop-slot-${index}"] [data-testid="crate-lid"]`,
                ) !== null,
            }),
          ),
        ),
      slotIndex,
    );
    expect(next).toEqual({ held: true, lid: false });
    await page.mouse.move(centre.x, centre.y - 200, { steps: 4 });
    await assertFlatAncestors(page.getByTestId('held-piece'));
    await page.mouse.move(centre.x, centre.y, { steps: 4 });
    await page.mouse.up();
    expect(errors).toEqual([]);
  });
  test('hovering a rare offer tilts its .skin within ±6° in 3D and leaving drops it to none in the same frame', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const rare = await forceRareRoll(page);
    const rolled = posted(page, ROLL_PATH);
    await page.getByTestId('roll-button').click();
    await rolled;
    const slotIndex = await rare.slotIndex;
    const slot = page.getByTestId(`shop-slot-${slotIndex}`);
    await expect(slot.getByTestId('crate-lid')).toHaveCount(0, { timeout: 2_000 });
    const box = await slot.boundingBox();
    if (box === null) throw new Error(`slot ${slotIndex} has no box`);
    await page.mouse.move(box.x + box.width - 1, box.y + 1);
    const skin = slot.locator('.skin');
    await expect(skin).toHaveAttribute('data-tilt', '3d');
    await expect
      .poll(() => skin.evaluate((element) => element.style.transform))
      .toMatch(/^perspective\(600px\) translateY\(-4px\) rotateX\((5|6)deg\) rotateY\((5|6)deg\)$/);
    expect(await skin.evaluate((element) => getComputedStyle(element).transform)).toMatch(
      /^matrix3d\(/,
    );
    await page.mouse.move(box.x + box.width + 300, box.y - 200);
    const left = await page.evaluate(
      (index) =>
        new Promise<string>((resolve) =>
          requestAnimationFrame(() => {
            const skin = document.querySelector(`[data-testid="shop-slot-${index}"] .skin`);
            resolve(skin === null ? 'missing' : getComputedStyle(skin).transform);
          }),
        ),
      slotIndex,
    );
    expect(left).toBe('none');
    expect(errors).toEqual([]);
  });
  test('btn-pixel and the rope show the pressed state from pointerdown or Enter and spring back on release', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const fight = page.getByTestId('fight-button');
    const centre = await centreOf(fight);
    await page.mouse.move(centre.x, centre.y);
    await page.mouse.down();
    await expect(fight).toHaveAttribute('data-pressed', '');
    await page.mouse.move(centre.x, centre.y - 300);
    await expect(fight).not.toHaveAttribute('data-pressed', '');
    await page.mouse.up();
    const book = page.getByTestId('recipe-book-button');
    await book.focus();
    await page.keyboard.down('Enter');
    await expect(book).toHaveAttribute('data-pressed', '');
    await page.keyboard.up('Enter');
    await expect(book).not.toHaveAttribute('data-pressed', '');
    await page.keyboard.press('Escape');
    const rope = page.getByTestId('roll-button');
    const ropeCentre = await centreOf(rope);
    await page.mouse.move(ropeCentre.x, ropeCentre.y - 40);
    await page.mouse.down();
    await expect(rope).toHaveAttribute('data-pressed', '');
    await page.mouse.move(ropeCentre.x + 300, ropeCentre.y - 300);
    await expect(rope).not.toHaveAttribute('data-pressed', '');
    await page.mouse.up();
    expect(errors).toEqual([]);
  });
  test('F-07 in a fresh profile: ??? until crafted, evolution with banner ≤ 1200ms, then named; a repeat craft ≤ 800ms', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await page.addInitScript(installEvolutionProbe);
    await startRun(page);
    expect(await storedDiscoveries(page)).toBeNull();
    const fresh = await recipeBookResults(page);
    expect(Object.values(fresh).length).toBeGreaterThan(0);
    expect(Object.values(fresh).every((name) => name === '???')).toBe(true);
    await page
      .locator('[data-testid="backpack-item"][data-item-code="POP_CAT"]')
      .hover({ force: true });
    await expect(page.getByTestId('tooltip-recipe').first()).toHaveText(/→ \?\?\?$/);
    await craftPopCatFlamethrower(page);
    expect(await storedDiscoveries(page)).toBe('["POP_CAT_FLAMETHROWER"]');
    await resetEvolutionProbe(page);
    await closeCraftOverlay(page);
    await expect(page.getByTestId('evolution-banner')).toContainText('Pop Cat Phun Lửa');
    expect(
      await page
        .locator('[data-testid="backpack-item"][data-item-code="POP_CAT_FLAMETHROWER"]')
        .count(),
    ).toBe(1);
    const first = await settledEvolution(page);
    expect(first.results).toBe(1);
    expect(first.banners).toBe(1);
    expect(spanOf(first)).toBeLessThanOrEqual(FIRST_CRAFT_MS);
    const named = await recipeBookResults(page);
    expect(named['POP_CAT_FLAMETHROWER']).toBe('Pop Cat Phun Lửa');
    await page.unrouteAll({ behavior: 'wait' });
    await page.route(RUN_PATH, async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const response = await route.fetch();
      const run = await response.json();
      run.backpack.items.push({
        itemInstanceId: SECOND_POP_CAT,
        itemCode: 'POP_CAT',
        anchor: { x: 2, y: 2 },
        rotation: 0,
      });
      run.shop.slots[0].offer = {
        itemCode: 'BIRD_EYE_CHILI',
        rarity: 'COMMON',
        price: 4,
        onSale: false,
      };
      run.shop.slots[0].reserved = false;
      return route.fulfill({ response, json: run });
    });
    await page.reload();
    await page.getByTestId('shop-slot-0').hover();
    await expect(page.getByTestId('shopkeeper')).toHaveAttribute('data-mood', 'whisper');
    await expect(page.getByTestId('shopkeeper-bubble')).toContainText('Pop Cat Phun Lửa');
    await page.unrouteAll({ behavior: 'wait' });
    await startRun(page);
    await craftPopCatFlamethrower(page);
    await resetEvolutionProbe(page);
    await closeCraftOverlay(page);
    const repeat = await settledEvolution(page);
    expect(repeat.results).toBe(1);
    expect(repeat.banners).toBe(0);
    expect(spanOf(repeat)).toBeLessThanOrEqual(KNOWN_CRAFT_MS);
    await page.unrouteAll({ behavior: 'wait' });
    await page.evaluate((key) => localStorage.setItem(key, 'not json'), DISCOVERED_KEY);
    await page.reload();
    await expect(page.getByTestId('hud-round')).toBeVisible();
    const reset = await recipeBookResults(page);
    expect(Object.values(reset).every((name) => name === '???')).toBe(true);
    expect(await storedDiscoveries(page)).toBe('[]');
    expect(errors).toEqual([]);
  });
  test('battle depth shake: arena-bg moves sign(s) × floor((|s| × 500 + 500) / 1000) of the backpack offset', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    const events = goldenEventsWithACrit();
    const ended = events.at(-1) as { combatStatsSummary?: object } | undefined;
    await page.route(BATTLES_PATH, async (route) => {
      const response = await route.fetch();
      const real = await response.json();
      return route.fulfill({
        response,
        json: { ...real, events, summary: ended?.combatStatsSummary, crafted: [] },
      });
    });
    await startRun(page);
    await page.getByTestId('fight-button').click();
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await page.evaluate(sampleDepth);
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 20_000 });
    const samples = (await page.evaluate(() => window.depthSamples)).filter(
      ({ plane }) => plane !== 'none',
    );
    expect(samples.length).toBeGreaterThanOrEqual(3);
    for (const { background, plane, panels } of samples) {
      const s = pair(plane);
      expect(Number.isInteger(s.x) && Number.isInteger(s.y)).toBe(true);
      expect(pair(background)).toEqual({
        x: depthShakePx(s.x, DEPTH_PERMILLE.BACKGROUND),
        y: depthShakePx(s.y, DEPTH_PERMILLE.BACKGROUND),
      });
      for (const panel of panels) expect(pair(panel)).toEqual(s);
    }
    expect(errors).toEqual([]);
  });
});
test.describe('with prefers-reduced-motion: reduce', () => {
  test.use({ reducedMotion: 'reduce' });
  test('no lid, no tilt, parallax 0, the Roll mood kept, and nothing animates after 1s idle', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const before = await startRun(page);
    const restingGrid = await gridBox(page);
    const restingFar = await layerTransform(page, 'market-bg-far');
    for (const corner of await shopCorners(page)) {
      await page.mouse.move(corner.x, corner.y);
      expect(await layerTransform(page, 'market-bg-far')).toBe(restingFar);
      expect(await gridBox(page)).toBe(restingGrid);
    }
    expect(restingFar).toBe('matrix(1, 0, 0, 1, 0, 0)');
    const rare = await forceRareRoll(page);
    const rolled = posted(page, ROLL_PATH);
    await page.getByTestId('roll-button').click();
    const after = await runOf(await rolled);
    const slotIndex = await rare.slotIndex;
    const slot = page.getByTestId(`shop-slot-${slotIndex}`);
    await expect(slot.getByTestId('slot-cloth')).toHaveAttribute('data-rarity', 'EPIC');
    await expect(slot.getByTestId('crate-lid')).toHaveCount(0);
    await expect(page.getByTestId('shopkeeper')).toHaveAttribute(
      'data-mood',
      rollMood(before, after),
    );
    const box = await slot.boundingBox();
    if (box === null) throw new Error(`slot ${slotIndex} has no box`);
    await page.mouse.move(box.x + box.width - 1, box.y + 1);
    expect(
      await slot.locator('.skin').evaluate((element) => getComputedStyle(element).transform),
    ).toBe('none');
    await page.mouse.move(0, 0);
    await page.waitForTimeout(1_000);
    expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
    expect(errors).toEqual([]);
  });
  test('F-07 under reduced motion ends in the same state, with no evolution and a still banner', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await startRun(page);
    await craftPopCatFlamethrower(page);
    await closeCraftOverlay(page);
    await expect(page.locator('[data-fx^="evolution-"]')).toHaveCount(0);
    const banner = page.getByTestId('evolution-banner');
    await expect(banner).toContainText('Pop Cat Phun Lửa');
    expect(await banner.evaluate((element) => element.getAnimations().length)).toBe(0);
    await expect(banner).toHaveCount(0, { timeout: 2_000 });
    expect(
      await page
        .locator('[data-testid="backpack-item"][data-item-code="POP_CAT_FLAMETHROWER"]')
        .count(),
    ).toBe(1);
    expect(await storedDiscoveries(page)).toBe('["POP_CAT_FLAMETHROWER"]');
    expect(errors).toEqual([]);
  });
});
