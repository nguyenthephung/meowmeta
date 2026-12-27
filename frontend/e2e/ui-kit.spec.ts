import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';
const VIETNAMESE_SAMPLE = 'Tổ Lái Trầm Cảm Chế Đạo Tư Bản Ớt Chỉ Thiên';
const SHOP_CARD = { width: 144, height: 112 } as const;
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const SOURCE_ROOT = join(__dirname, '..', 'src');
const RETIRED_GLYPHS = ['●', '♥', '🏆'] as const;
type ButtonSet = 'fight' | 'gold' | 'wood' | 'blue';
type ButtonState = 'idle' | 'hover' | 'pressed';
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
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'image') errors.push(`image failed: ${request.url()}`);
  });
  return errors;
}
async function startRun(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}
function fileOf(cssUrl: string): string {
  return /\/([^/"]+)"?\)$/.exec(cssUrl)?.[1] ?? cssUrl;
}
async function frameFile(locator: Locator): Promise<string> {
  return fileOf(await locator.evaluate((element) => getComputedStyle(element).borderImageSource));
}
async function rectOf(locator: Locator): Promise<readonly number[]> {
  const box = await locator.evaluate((element) => element.getBoundingClientRect().toJSON());
  return [box.x, box.y, box.width, box.height];
}
async function snap(locator: Locator, name: string): Promise<void> {
  await locator.screenshot({ path: test.info().outputPath(`${name}.png`) });
}
async function expectFlatButton(button: Locator): Promise<void> {
  const style = await button.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      boxShadow: computed.boxShadow,
      filter: computed.filter,
      translate: computed.translate,
    };
  });
  expect(style).toEqual({ boxShadow: 'none', filter: 'none', translate: 'none' });
}
async function expectButtonStates(
  page: Page,
  button: Locator,
  set: ButtonSet,
  name: string,
): Promise<void> {
  const expectState = async (state: ButtonState) => {
    expect(await frameFile(button)).toBe(`btn-${set}-${state}.png`);
    await expectFlatButton(button);
    await snap(button, `${name}-${state}`);
  };
  await page.mouse.move(0, 0);
  await expectState('idle');
  const before = await rectOf(button);
  await button.hover();
  await expectState('hover');
  await page.mouse.down();
  await expectState('pressed');
  expect(await rectOf(button)).toEqual(before);
  await page.mouse.move(0, 0);
  await page.mouse.up();
}
async function expectHudIcon(holder: Locator, icon: string, label: RegExp): Promise<void> {
  await expect(holder).toHaveAttribute('aria-label', label);
  const image = holder.locator(`img[src$="assets/ui/${icon}"]`);
  await expect(image).toHaveCount(1);
  await expect(image).toHaveAttribute('alt', '');
  expect(await image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(16);
  await expect(holder).toHaveText(/\d/);
}
interface Shadow {
  readonly source: string;
  readonly value: string;
}
function sourceFiles(dir: string): string[] {
  return readdirSync(dir).flatMap((entry) => {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(html|css|ts)$/.test(entry) && !entry.endsWith('.spec.ts') ? [path] : [];
  });
}
function shadowsIn(path: string): Shadow[] {
  const text = readFileSync(path, 'utf8');
  const declared = [...text.matchAll(/(?:box|text)-shadow:\s*([^;\]]+)[;\]]/g)].map((match) =>
    match[1].replaceAll('_', ' '),
  );
  const tailwindBox = [...text.matchAll(/\bshadow-\[([^\]]+)\]/g)].map((match) =>
    match[1].replaceAll('_', ' '),
  );
  const named = [
    ...text.matchAll(
      /(?<![\w-[])(?:text-)?shadow(?:-(?:2xs|xs|sm|md|lg|xl|2xl|inner))?(?![\w[:-])/g,
    ),
  ];
  return [
    ...declared.map((value) => ({ source: path, value })),
    ...tailwindBox.map((value) => ({ source: path, value })),
    ...named.map((match) => ({ source: path, value: `named utility ${match[0]}` })),
  ];
}
function layersOf(value: string): string[] {
  const layers: string[] = [];
  let depth = 0;
  let current = '';
  for (const char of value) {
    if (char === '(') depth += 1;
    if (char === ')') depth -= 1;
    if (char === ',' && depth === 0) {
      layers.push(current.trim());
      current = '';
    } else current += char;
  }
  return [...layers, current.trim()].filter((layer) => layer !== '' && layer !== 'none');
}
function blurOf(layer: string): number {
  if (layer.startsWith('named utility')) return Number.POSITIVE_INFINITY;
  const lengths = layer
    .replace(/var\([^)]*\)/g, '')
    .split(/\s+/)
    .filter((token) => /^-?\d*\.?\d+(px|rem|em)?$/.test(token));
  return Math.abs(Number.parseFloat(lengths[2] ?? '0'));
}
test('VT323 loads with its Vietnamese subset and dresses FIGHT!', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  const fonts = await page.evaluate(async (sample) => {
    await document.fonts.ready;
    let loadedVt323 = 0;
    document.fonts.forEach((face) => {
      if (face.family.replaceAll('"', '') === 'VT323' && face.status === 'loaded') loadedVt323 += 1;
    });
    return { covers: document.fonts.check('16px "VT323"', sample), loadedVt323 };
  }, VIETNAMESE_SAMPLE);
  expect(fonts.covers).toBe(true);
  expect(fonts.loadedVt323).toBeGreaterThanOrEqual(1);
  for (const testId of ['fight-button', 'hud-round', 'roll-button']) {
    expect(
      await page.getByTestId(testId).evaluate((element) => getComputedStyle(element).fontFamily),
    ).toMatch(/^"?VT323"?,/);
  }
  expect(
    await page
      .getByTestId('shop-message')
      .evaluate((element) => getComputedStyle(element).fontFamily),
  ).toMatch(/^"?Be Vietnam Pro"?,/);
  expect(errors).toEqual([]);
});
test('every Shop card is a 144×112 rarity card and the HUD counters use icons', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  const cards = page.getByTestId('shop-dock').locator('article[data-slot]');
  await expect(cards).not.toHaveCount(0);
  for (const card of await cards.all()) {
    const [, , width, height] = await rectOf(card);
    expect({ width, height }).toEqual(SHOP_CARD);
    const rarity = (await card.getByTestId('slot-rarity').innerText()).trim().toLowerCase();
    expect(await frameFile(card)).toBe(`card-${rarity}.png`);
  }
  await expectHudIcon(page.getByTestId('hud-gold'), 'icon-gold.png', /^Vàng \d+$/);
  await expectHudIcon(page.getByTestId('hud-hearts'), 'icon-heart.png', /^Tim \d+\/\d+$/);
  await expectHudIcon(page.getByTestId('hud-trophies'), 'icon-trophy.png', /^Cúp \d+\/\d+$/);
  await snap(page.getByTestId('dock-row'), 'shop-dock');
  expect(errors).toEqual([]);
});
test('a sale offer carries the badge-sale image with live -50% SALE text', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    for (const slot of run.shop.slots) {
      if (slot.offer !== undefined) slot.offer.onSale = slot.slotIndex === 0;
    }
    return route.fulfill({ response, json: run });
  });
  await page.reload();
  const card = page.locator('article[data-slot="0"]');
  const badge = page.getByTestId('slot-sale');
  await expect(badge).toHaveCount(1);
  await expect(card.getByTestId('slot-sale')).toHaveCount(1);
  await expect(badge).toHaveText('-50% SALE');
  expect(fileOf(await badge.evaluate((element) => getComputedStyle(element).backgroundImage))).toBe(
    'badge-sale.png',
  );
  expect((await rectOf(badge)).slice(2)).toEqual([56, 16]);
  await snap(card, 'shop-card-sale');
  expect(errors).toEqual([]);
});
test('the sell zone swaps to sell-zone-active while a held item is over it', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  const sell = page.getByTestId('sell-zone');
  expect(await frameFile(sell)).toBe('sell-zone.png');
  const catalog: { bags: readonly { code: string }[] } = await (
    await page.request.get('/api/catalog')
  ).json();
  const notBag = catalog.bags.map(({ code }) => `:not([data-item-code="${code}"])`).join('');
  const card = page.locator(`article[data-slot]${notBag}`).first();
  const cardBox = await card.boundingBox();
  const sellBox = await sell.boundingBox();
  if (cardBox === null || sellBox === null) throw new Error('card and sell zone need a box');
  await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + 30);
  await page.mouse.down();
  await page.mouse.move(sellBox.x + sellBox.width / 2, sellBox.y + sellBox.height / 2, {
    steps: 8,
  });
  await expect(sell).toHaveAttribute('data-sell', 'NOT_OWNED');
  expect(await frameFile(sell)).toBe('sell-zone-active.png');
  await snap(sell, 'sell-zone-active');
  await page.mouse.move(cardBox.x + cardBox.width / 2, cardBox.y + 30, { steps: 8 });
  await page.mouse.up();
  await expect(sell).toHaveAttribute('data-sell', 'IDLE');
  expect(await frameFile(sell)).toBe('sell-zone.png');
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('aria-label', 'Vàng 11');
  expect(errors).toEqual([]);
});
test('Shop buttons draw idle, hover and pressed images, and toggles switch set when on', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  await expectButtonStates(page, page.getByTestId('fight-button'), 'fight', 'fight');
  const roll = page.getByTestId('roll-button');
  await expectButtonStates(page, roll, 'gold', 'roll');
  const rollLabel = roll.getByText('Roll');
  const labelIdle = await rectOf(rollLabel);
  await roll.hover();
  await page.mouse.down();
  const labelPressed = await rectOf(rollLabel);
  expect(labelPressed[1] - labelIdle[1]).toBe(2);
  await page.mouse.move(0, 0);
  await page.mouse.up();
  const reserve = page.getByTestId('reserve-button').first();
  await expectButtonStates(page, reserve, 'wood', 'reserve-off');
  await reserve.click();
  await expect(reserve).toHaveAttribute('aria-pressed', 'true');
  await expectButtonStates(page, reserve, 'blue', 'reserve-on');
  const bagMode = page.getByTestId('bag-mode-toggle');
  await expectButtonStates(page, bagMode, 'wood', 'bag-mode-off');
  await bagMode.click();
  await expect(bagMode).toHaveAttribute('aria-pressed', 'true');
  await expectButtonStates(page, bagMode, 'blue', 'bag-mode-on');
  await expectButtonStates(page, page.getByTestId('recipe-book-button'), 'wood', 'recipe-book');
  expect(errors).toEqual([]);
});
test('Battle buttons draw their sets and a disabled button uses btn-disabled', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('arena-strip')).toBeVisible();
  await expect(page.getByTestId('speed-1x')).toHaveAttribute('aria-pressed', 'true');
  expect(await frameFile(page.getByTestId('speed-1x'))).toBe('btn-gold-idle.png');
  expect(await frameFile(page.getByTestId('speed-2x'))).toBe('btn-wood-idle.png');
  const openLog = page.getByTestId('open-log');
  await expect(openLog).toBeDisabled();
  await openLog.hover({ force: true });
  expect(await frameFile(openLog)).toBe('btn-disabled.png');
  await snap(openLog, 'open-log-disabled');
  await expectHudIcon(page.getByTestId('arena-trophies'), 'icon-trophy.png', /^Cúp \d+\/\d+$/);
  await expectHudIcon(page.getByTestId('arena-hearts'), 'icon-heart.png', /^Tim \d+\/\d+$/);
  await expectButtonStates(page, page.getByTestId('skip-button'), 'blue', 'skip');
  await page.getByTestId('skip-button').click();
  await expect(page.getByTestId('combat-log')).toBeVisible();
  expect(await frameFile(page.getByTestId('combat-log-close'))).toBe('btn-wood-idle.png');
  await snap(page.getByTestId('arena-screen'), 'combat-log');
  expect(errors).toEqual([]);
});
test('app sources keep every shadow hard and drop the retired glyph icons', () => {
  const files = [...sourceFiles(join(SOURCE_ROOT, 'app')), join(SOURCE_ROOT, 'styles.css')];
  const blurred = files
    .flatMap(shadowsIn)
    .filter(({ value }) => layersOf(value).some((layer) => blurOf(layer) > 0));
  expect(blurred).toEqual([]);
  const glyphs = files
    .filter((path) => path.endsWith('.html'))
    .filter((path) => RETIRED_GLYPHS.some((glyph) => readFileSync(path, 'utf8').includes(glyph)));
  expect(glyphs).toEqual([]);
});
