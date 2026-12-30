import { expect, test, type Locator, type Page } from '@playwright/test';
import { RARITIES, type Rarity } from '../src/app/api/contract';
import { parseCatalog } from '../src/app/catalog/catalog-parser';
import { RARITY_NAMES } from '../src/app/i18n/strings.vi';
import { CHAOS_ROUND_1 } from './support/fixtures';
import { assertFlatAncestors } from './support/flat-plane';
import { collectErrorsWithImages } from './support/page-errors';
import { openFixtureRun } from './support/run-flow';
import { screenPixels } from './support/screen-pixels';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const STALL_SLOTS = 5;
const GRID_FRAME = { width: 576, height: 448 } as const;
const AWNING_BAND = { top: 60, bottom: 150 } as const;
const MAX_AWNING_CONTRAST = 2;
const DIM = 'rgba(24, 20, 37, 0.5)';
const PARCHMENT = 'rgb(234, 212, 170)';
const NUMBER_FONT_SIZE = '20px';
const HUD_ROW_PX = 44;
const PRICE_TAG_CAP_PX = 12;
const RUN_PATH = /^\/api\/runs\/[0-9a-f-]{36}$/;
const RARITY_COLOUR: Readonly<Record<Rarity, string>> = {
  COMMON: 'rgb(139, 155, 180)',
  RARE: 'rgb(0, 153, 219)',
  EPIC: 'rgb(181, 80, 136)',
  LEGENDARY: 'rgb(247, 118, 34)',
  GODLY: 'rgb(228, 59, 68)',
  UNIQUE: 'rgb(44, 232, 245)',
};

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}

async function rectOf(locator: Locator): Promise<Rect> {
  return locator.evaluate((element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

async function openShop(page: Page): Promise<void> {
  await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await expect(page.getByTestId('crate-lid')).toHaveCount(0);
}

function relativeLuminance(colour: string): number {
  const linear = (channel: number) => {
    const share = channel / 255;
    return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4;
  };
  const rgb = parseInt(colour.slice(1), 16);
  return (
    0.2126 * linear((rgb >> 16) & 0xff) +
    0.7152 * linear((rgb >> 8) & 0xff) +
    0.0722 * linear(rgb & 0xff)
  );
}

function percentile(ascending: readonly number[], percent: number): number {
  const rank = (percent / 100) * (ascending.length - 1);
  const below = ascending[Math.floor(rank)] ?? 0;
  const above = ascending[Math.ceil(rank)] ?? below;
  return below + (above - below) * (rank - Math.floor(rank));
}

/** The audit figure of W-12: WCAG contrast between the 95th and the 5th percentile of relative luminance. */
function intrinsicContrast(colours: readonly string[]): number {
  const luminances = colours.map(relativeLuminance).sort((a, b) => a - b);
  return (percentile(luminances, 95) + 0.05) / (percentile(luminances, 5) + 0.05);
}

for (const viewport of VIEWPORTS) {
  test(`at ${viewport.width}×${viewport.height} the tooltip of every stall slot opens above the stall, clear of every slot and inside the viewport (W-09)`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    const errors = collectErrorsWithImages(page);
    await openShop(page);
    const slots = page.locator('[data-testid^="shop-slot-"]');
    await expect(slots).toHaveCount(STALL_SLOTS);
    const slotRects = await Promise.all((await slots.all()).map((slot) => rectOf(slot)));
    const stall = await rectOf(page.getByTestId('shop-dock'));
    for (let slotIndex = 0; slotIndex < STALL_SLOTS; slotIndex++) {
      const slot = page.getByTestId(`shop-slot-${slotIndex}`);
      await slot.hover();
      const tooltip = page.getByTestId('item-tooltip');
      await expect(tooltip).toHaveAttribute(
        'data-item-code',
        (await slot.getAttribute('data-item-code')) ?? '',
      );
      const rect = await rectOf(tooltip);
      for (const other of slotRects) expect(overlaps(rect, other), `slot ${slotIndex}`).toBe(false);
      expect(rect.bottom).toBeLessThanOrEqual(stall.top);
      expect(rect.left).toBeGreaterThanOrEqual(stall.left);
      expect(rect.right).toBeLessThanOrEqual(stall.right);
      expect(rect.top).toBeGreaterThanOrEqual(0);
      expect(rect.right).toBeLessThanOrEqual(viewport.width);
      await page.mouse.move(1, 1);
      await expect(tooltip).toHaveCount(0);
    }
    expect(errors).toEqual([]);
  });
}

test('a 50% night layer covers exactly the Backpack grid frame behind the interaction plane, and the awning band inside it reads at 2:1 or less (W-12)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openShop(page);
  const grid = page.getByTestId('backpack-grid');
  const dim = page.getByTestId('grid-dim');
  const frame = await grid.evaluate((element) => {
    const { left, top } = element.getBoundingClientRect();
    return {
      left: left + element.clientLeft,
      top: top + element.clientTop,
      right: left + element.clientLeft + element.clientWidth,
      bottom: top + element.clientTop + element.clientHeight,
    };
  });
  expect([frame.right - frame.left, frame.bottom - frame.top]).toEqual([
    GRID_FRAME.width,
    GRID_FRAME.height,
  ]);
  expect(await rectOf(dim)).toEqual(frame);
  await expect(dim).toHaveCSS('background-color', DIM);
  await expect(dim).toHaveCSS('pointer-events', 'none');
  expect(
    await dim.evaluate((layer) => {
      const plane = document.querySelector('[data-testid="backpack-grid"]');
      return (
        plane !== null &&
        layer.parentElement === plane.parentElement &&
        (layer.compareDocumentPosition(plane) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0
      );
    }),
  ).toBe(true);
  await assertFlatAncestors(grid);
  expect(frame.top).toBeLessThanOrEqual(AWNING_BAND.top);
  const band = await screenPixels(page, {
    x: frame.left,
    y: AWNING_BAND.top,
    width: GRID_FRAME.width,
    height: AWNING_BAND.bottom - AWNING_BAND.top,
  });
  const contrast = intrinsicContrast(band);
  test.info().annotations.push({
    type: 'awning band contrast inside the grid frame',
    description: `${contrast.toFixed(2)}:1`,
  });
  expect(contrast).toBeLessThanOrEqual(MAX_AWNING_CONTRAST);
  expect(errors).toEqual([]);
});

test('the Round income chip is written at 20px and the HUD still fits one row (W-13, B01)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openShop(page);
  const chip = page.getByTestId('income-breakdown');
  await expect(chip).toHaveCSS('font-size', NUMBER_FONT_SIZE);
  for (const part of await chip.locator('span').all()) {
    await expect(part).toHaveCSS('font-size', NUMBER_FONT_SIZE);
  }
  await expect(page.getByTestId('new-run-button')).toHaveCSS('font-size', '16px');
  const hud = page.locator('header').filter({ has: chip });
  const row = await rectOf(hud);
  expect(row.bottom - row.top).toBe(HUD_ROW_PX);
  expect(await hud.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  const groups = await Promise.all(
    ['hud-left', 'hud-centre', 'hud-right'].map((testId) => rectOf(page.getByTestId(testId))),
  );
  groups.forEach((group, index) => {
    expect(group.left).toBeGreaterThanOrEqual(row.left);
    expect(group.right).toBeLessThanOrEqual(row.right);
    for (const other of groups.slice(index + 1)) expect(overlaps(group, other)).toBe(false);
  });
  for (const child of await hud.locator('[data-testid]').all()) {
    if (!(await child.isVisible())) continue;
    const rect = await rectOf(child);
    expect(rect.left).toBeGreaterThanOrEqual(row.left);
    expect(rect.right).toBeLessThanOrEqual(row.right);
    expect(rect.top).toBeGreaterThanOrEqual(row.top);
    expect(rect.bottom).toBeLessThanOrEqual(row.bottom);
  }
  expect(errors).toEqual([]);
});

test('the tooltip writes every Rarity in parchment with its symbol and a 2px underline in the colour of that Rarity (W-14)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openShop(page);
  const offered = await page
    .locator('[data-testid="market-mat"] article[data-item-code]')
    .first()
    .getAttribute('data-item-code');
  if (offered === null) throw new Error('the mat has no offer');
  let rarity: Rarity | undefined;
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch();
    const catalog = await response.json();
    const items = catalog.items.map((item: { code: string }) =>
      item.code === offered && rarity !== undefined ? { ...item, rarity } : item,
    );
    return route.fulfill({ response, json: { ...catalog, items } });
  });
  const underlines: string[] = [];
  for (rarity of RARITIES) {
    await openShop(page);
    const card = page.locator(`article[data-item-code="${offered}"]`).first();
    await card.hover();
    const line = page.getByTestId('tooltip-rarity');
    await expect(line).toHaveAttribute('data-rarity', rarity);
    await expect(line).toHaveText(RARITY_NAMES[rarity]);
    await expect(line).toHaveCSS('color', PARCHMENT);
    await expect(line).toHaveCSS('border-bottom-width', '2px');
    await expect(line).toHaveCSS('border-bottom-style', 'solid');
    await expect(line).toHaveCSS('border-bottom-color', RARITY_COLOUR[rarity]);
    underlines.push(await line.evaluate((element) => getComputedStyle(element).borderBottomColor));
    const symbol = page.getByTestId('tooltip-rarity-symbol');
    await expect(symbol).toHaveAttribute('src', `assets/ui/rarity-${rarity.toLowerCase()}.png`);
    expect(
      await symbol.evaluate((image: HTMLImageElement) => {
        const { width, height } = image.getBoundingClientRect();
        return [width, height];
      }),
    ).toEqual([16, 16]);
    await page.mouse.move(1, 1);
  }
  expect(new Set(underlines).size).toBe(RARITIES.length);
  expect(underlines[RARITIES.indexOf('RARE')]).not.toBe(underlines[RARITIES.indexOf('UNIQUE')]);
  expect(errors).toEqual([]);
});

test('the recipe book of a new CHAOS run reads "Đã khám phá 0/26" and lists a recipe of an owned item first (W-15)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await page.getByTestId('recipe-book-button').click();
  const book = page.getByTestId('recipe-book');
  await expect(book.getByRole('heading')).toContainText('Đã khám phá 0/26');
  await expect(book.getByTestId('recipe-book-entry')).toHaveCount(26);
  const owned = book
    .getByTestId('recipe-book-entry')
    .first()
    .locator('[data-testid="recipe-book-ingredient"][data-owned="true"]');
  await expect(owned).toHaveCount(1);
  expect(['POP_CAT', 'HONEYCOMB_SANDAL']).toContain(await owned.getAttribute('data-item-code'));
  await expect(owned.getByTestId('recipe-book-owned')).toHaveText('đang có');
  const flags = await book
    .getByTestId('recipe-book-entry')
    .evaluateAll((entries) =>
      entries.map((entry) => entry.querySelector('[data-owned="true"]') !== null),
    );
  expect(flags.lastIndexOf(true)).toBeLessThan(flags.indexOf(false));
  expect(errors).toEqual([]);
});

test('the dearest catalog item on sale keeps both prices inside its price tag, clear of the Giữ hàng button (W-08)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const catalog = parseCatalog(await (await page.request.get('/api/catalog')).json());
  const [dearest] = [...catalog.items.values()].sort((a, b) => b.price - a.price);
  if (dearest === undefined) throw new Error('the catalog has no item');
  const salePrice = Math.floor(dearest.price / 2);
  expect(`${dearest.price}${salePrice}`).toHaveLength(4);
  await page.route(
    (url) => RUN_PATH.test(url.pathname),
    async (route) => {
      if (route.request().method() !== 'GET') return route.fallback();
      const response = await route.fetch();
      const run = await response.json();
      run.shop.slots[0].offer = {
        itemCode: dearest.code,
        rarity: dearest.rarity,
        price: salePrice,
        onSale: true,
      };
      return route.fulfill({ response, json: run });
    },
  );
  await openShop(page);
  const slot = page.getByTestId('shop-slot-0');
  await expect(slot).toHaveAttribute('data-item-code', dearest.code);
  await expect(slot.getByTestId('slot-list-price')).toHaveText(`${dearest.price}g`);
  await expect(slot.getByTestId('slot-price')).toHaveText(`${salePrice}g`);
  const tag = await rectOf(slot.locator('.price-tag'));
  const reserve = await rectOf(slot.getByTestId('reserve-button'));
  expect(tag.right).toBeLessThanOrEqual(reserve.left);
  for (const testId of ['slot-list-price', 'slot-price']) {
    const text = await rectOf(slot.getByTestId(testId));
    expect(text.left).toBeGreaterThanOrEqual(tag.left + PRICE_TAG_CAP_PX);
    expect(text.right).toBeLessThanOrEqual(tag.right - PRICE_TAG_CAP_PX);
  }
  const prices = await Promise.all(
    ['slot-list-price', 'slot-price'].map((testId) => rectOf(slot.getByTestId(testId))),
  );
  expect(prices[0]?.right).toBeLessThanOrEqual(prices[1]?.left ?? 0);
  expect(errors).toEqual([]);
});
