import { expect, test, type Locator, type Page } from '@playwright/test';
import { startFight } from './support/run-flow';
import { isItemCode, type ItemCode } from '../src/app/api/contract';
import { parseRunState } from '../src/app/api/run-state';
import { parseCatalog, type GameCatalog, type ItemDef } from '../src/app/catalog/catalog-parser';
import { RARITY_NAMES } from '../src/app/i18n/strings.vi';
import { footprint } from '../src/app/shop/piece-style';
const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const INJECTED_STORAGE = [
  { instanceId: 'e2etooltipchili', itemCode: 'BIRD_EYE_CHILI' },
  { instanceId: 'e2etooltipflame', itemCode: 'POP_CAT_FLAMETHROWER' },
] as const;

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

async function loadCatalog(page: Page): Promise<GameCatalog> {
  const response = await page.request.get('/api/catalog');
  expect(response.status()).toBe(200);
  return parseCatalog(await response.json());
}

function code(value: string): ItemCode {
  if (!isItemCode(value)) throw new Error(`not an ItemCode: ${value}`);
  return value;
}

function itemOf(catalog: GameCatalog, value: string): ItemDef {
  const item = catalog.items.get(code(value));
  if (item === undefined) throw new Error(`catalog has no item ${value}`);
  return item;
}

function discoveredRecipeLines(catalog: GameCatalog, item: ItemDef): string[] {
  return catalog.recipes.flatMap(({ primary, secondary, result }) => {
    if (result.code === item.code) return [`Ghép từ ${primary.name.vi} + ${secondary.name.vi}`];
    if (primary.code === item.code) return [`Ghép với ${secondary.name.vi} → ${result.name.vi}`];
    if (secondary.code === item.code) return [`Ghép với ${primary.name.vi} → ${result.name.vi}`];
    return [];
  });
}
async function discoverEveryRecipe(page: Page): Promise<void> {
  const codes = (await loadCatalog(page)).recipes.map((recipe) => recipe.code);
  await page.addInitScript(
    (known) => localStorage.setItem('meowmeta.discoveredRecipes.v1', JSON.stringify(known)),
    codes,
  );
}
async function startRun(page: Page): Promise<string> {
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  const runId = /\/runs\/([0-9a-f-]{36})$/.exec(page.url())?.[1];
  if (runId === undefined) throw new Error(`no run id in ${page.url()}`);
  return runId;
}

async function readRun(page: Page, runId: string): Promise<unknown> {
  const response = await page.request.get(`/api/runs/${runId}`);
  expect(response.status()).toBe(200);
  return response.json();
}

async function injectStorage(page: Page): Promise<void> {
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    run.backpack.storage.push(...INJECTED_STORAGE);
    return route.fulfill({ response, json: run });
  });
  await page.reload();
  await expect(page.getByTestId('stored-entry')).toHaveCount(INJECTED_STORAGE.length);
}

async function expectInsideViewport(page: Page, locator: Locator): Promise<void> {
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error('the viewport checks need a fixed viewport');
  const box = await locator.evaluate((element) => element.getBoundingClientRect().toJSON());
  expect(box.left).toBeGreaterThanOrEqual(0);
  expect(box.top).toBeGreaterThanOrEqual(0);
  expect(box.right).toBeLessThanOrEqual(viewport.width);
  expect(box.bottom).toBeLessThanOrEqual(viewport.height);
}

function seconds(thousandths: number): string {
  return (thousandths / 1000).toFixed(1);
}

async function expectItemTooltip(page: Page, item: ItemDef, recipeLines: readonly string[]) {
  const tooltip = page.getByTestId('item-tooltip');
  await expect(tooltip).toHaveCount(1);
  await expect(tooltip).toHaveAttribute('data-item-code', item.code);
  expect(
    await tooltip.evaluate((element) => getComputedStyle(element).borderImageSource),
  ).toContain('/assets/ui/frame-tooltip.webp');
  const { columns, rows } = footprint(item.cells);
  await expect(tooltip.getByTestId('tooltip-name')).toHaveText(item.name.vi);
  await expect(tooltip.getByTestId('tooltip-rarity')).toHaveText(RARITY_NAMES[item.rarity]);
  await expect(tooltip.getByTestId('tooltip-tags')).toHaveText(item.tags.join(' · '));
  await expect(tooltip.getByTestId('tooltip-price')).toHaveText(`Giá ${item.price}g`);
  await expect(tooltip.getByTestId('tooltip-footprint')).toHaveText(`Ô ${columns}×${rows}`);
  const cooldown = tooltip.getByTestId('tooltip-cooldown');
  if (item.cooldownMs === undefined) await expect(cooldown).toHaveCount(0);
  else await expect(cooldown).toHaveText(`Hồi chiêu ${seconds(item.cooldownMs)} giây`);
  const stamina = tooltip.getByTestId('tooltip-stamina');
  if (item.staminaCostMilli === undefined) await expect(stamina).toHaveCount(0);
  else await expect(stamina).toHaveText(`Tốn ${seconds(item.staminaCostMilli)} Thể lực`);
  const starSlots = tooltip.getByTestId('tooltip-star-slots');
  if (item.starSlots.length === 0) {
    await expect(starSlots).toHaveCount(0);
  } else {
    const accepted = [...new Set(item.starSlots.flatMap((slot) => slot.accepts))];
    await expect(starSlots).toHaveText(`${item.starSlots.length} ô ★ nhận ${accepted.join(', ')}`);
  }
  await expect(tooltip.getByTestId('tooltip-effect')).toHaveCount(item.effects.length);
  await expect(tooltip.getByTestId('tooltip-recipe')).toHaveText([...recipeLines]);
  await expectInsideViewport(page, tooltip);
  return tooltip;
}

test('hovering an item in the grid, the Storage Box and the Shop shows its full catalog tooltip', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await discoverEveryRecipe(page);
  await startRun(page);
  const catalog = await loadCatalog(page);
  await injectStorage(page);
  const popCat = itemOf(catalog, 'POP_CAT');
  const chili = itemOf(catalog, 'BIRD_EYE_CHILI');
  const flamethrower = itemOf(catalog, 'POP_CAT_FLAMETHROWER');
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await page
      .locator('[data-testid="backpack-item"][data-item-code="POP_CAT"] > div')
      .first()
      .hover();
    const gridTooltip = await expectItemTooltip(
      page,
      popCat,
      discoveredRecipeLines(catalog, popCat),
    );
    await expect(gridTooltip.getByTestId('tooltip-stars')).toHaveText(
      new RegExp(`^\\d+/${popCat.starSlots.length} ★ đang khớp$`),
    );
    await page.locator('[data-testid="stored-entry"][data-item-code="BIRD_EYE_CHILI"]').hover();
    await expectItemTooltip(page, chili, discoveredRecipeLines(catalog, chili));
    await page
      .locator('[data-testid="stored-entry"][data-item-code="POP_CAT_FLAMETHROWER"]')
      .hover();
    await expectItemTooltip(page, flamethrower, discoveredRecipeLines(catalog, flamethrower));
    const card = page.locator('[data-testid="shop-dock"] article[data-item-code]').first();
    const offered = await card.getAttribute('data-item-code');
    if (offered === null) throw new Error('the first shop card has no item');
    await card.hover();
    const shopTooltip = page.getByTestId('item-tooltip');
    await expect(shopTooltip).toHaveAttribute('data-item-code', offered);
    const piece = catalog.piece(code(offered));
    if (piece === undefined) throw new Error(`catalog has no piece ${offered}`);
    await expect(shopTooltip.getByTestId('tooltip-name')).toHaveText(piece.name.vi);
    await expectInsideViewport(page, shopTooltip);
    await page.mouse.move(1, 1);
    await expect(shopTooltip).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the Công thức button lists every catalog recipe without touching the run', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await discoverEveryRecipe(page);
  const runId = await startRun(page);
  const catalog = await loadCatalog(page);
  const before = await readRun(page, runId);
  const button = page.getByTestId('recipe-book-button');
  const book = page.getByTestId('recipe-book');
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    await button.click();
    await expect(book).toBeVisible();
    const entries = book.getByTestId('recipe-book-entry');
    await expect(entries).toHaveCount(catalog.recipes.length);
    const { backpack } = parseRunState(before);
    const owned = new Set([...backpack.items, ...backpack.storage].map(({ itemCode }) => itemCode));
    const usesOwnedItem = ({ primary, secondary }: (typeof catalog.recipes)[number]) =>
      owned.has(primary.code) || owned.has(secondary.code);
    const ownedFirst = [
      ...catalog.recipes.filter(usesOwnedItem),
      ...catalog.recipes.filter((recipe) => !usesOwnedItem(recipe)),
    ];
    expect(ownedFirst.map(({ code }) => code)).not.toEqual(catalog.recipes.map(({ code }) => code));
    await expect(entries).toHaveCount(ownedFirst.length);
    expect(
      await entries.evaluateAll((rows) => rows.map((row) => row.getAttribute('data-recipe-code'))),
    ).toEqual(ownedFirst.map(({ code }) => code));
    for (const [index, { primary, secondary, result }] of ownedFirst.entries()) {
      const entry = entries.nth(index);
      await expect(entry.getByTestId('recipe-book-ingredient-name')).toHaveText([
        primary.name.vi,
        secondary.name.vi,
      ]);
      await expect(entry.getByTestId('recipe-book-result')).toHaveText(result.name.vi);
    }
    await expect(book.getByTestId('recipe-book-progress')).toHaveText(
      `Đã khám phá ${catalog.recipes.length}/${catalog.recipes.length}`,
    );
    const widths = await book
      .locator('img')
      .evaluateAll((images: HTMLImageElement[]) =>
        Promise.all(images.map((image) => image.decode().then(() => image.naturalWidth))),
      );
    expect(widths).toHaveLength(catalog.recipes.length * 3);
    expect(widths.every((width) => width > 0)).toBe(true);
    await expectInsideViewport(page, book);
    await page.keyboard.press('Escape');
    await expect(book).toHaveCount(0);
    await button.click();
    await expect(book).toBeVisible();
    await page.mouse.click(4, 4);
    await expect(book).toHaveCount(0);
    await button.click();
    await book.getByTestId('recipe-book-close').click();
    await expect(book).toHaveCount(0);
  }
  expect(await readRun(page, runId)).toEqual(before);
  await startFight(page);
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  await expect(button).toHaveCount(0);
  await expect(book).toHaveCount(0);
  expect(errors).toEqual([]);
});
