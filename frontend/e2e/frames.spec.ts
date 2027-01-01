import { expect, test, type Locator, type Page } from '@playwright/test';
import { startFight } from './support/run-flow';
import { collectErrorsWithImages } from './support/page-errors';
import { screenPixels } from './support/screen-pixels';
interface Frame {
  readonly file: string;
  readonly slice: string;
  readonly width: string;
  readonly repeat: string;
}
const WOOD: Frame = { file: 'frame-wood.webp', slice: '16 fill', width: '16px', repeat: 'round' };
const PARCHMENT: Frame = { ...WOOD, file: 'frame-parchment.webp' };
const WELL: Frame = { file: 'frame-well.webp', slice: '8 fill', width: '8px', repeat: 'round' };
const HOLLOW_WOOD: Frame = { ...WOOD, slice: '16' };
const HOLLOW_WELL: Frame = { ...WELL, slice: '8' };
const TRANSPARENT = 'rgba(0, 0, 0, 0)';
const RIBBON: Frame = {
  file: 'ribbon-banner.webp',
  slice: '0 48 fill',
  width: '0 48px',
  repeat: 'round',
};
const SCENE = { width: 1280, height: 720 } as const;
const LARGE_VIEWPORT = { width: 1440, height: 900 } as const;
const SHOP_LAYOUT_1280 = {
  hud: [6, 0, 1268, 44],
  balo: [6, 46, 716, 468],
  grid: [16, 54, 580, 452],
  storage: [728, 48, 296, 258],
  dock: [0, 514, 1280, 200],
} as const;
const MARKET_BG = { width: 1312, height: 736 } as const;
const BACKDROP_SATURATE = 'saturate(0.65)';
const BACKDROP_DIM = 'rgba(24, 20, 37, 0.35)';
const GRID_CELL_PX = 64;
function fileOf(cssUrl: string): string {
  return /\/([^/"]+)"?\)$/.exec(cssUrl)?.[1] ?? cssUrl;
}
async function frameOf(locator: Locator): Promise<Frame> {
  const style = await locator.evaluate((element) => {
    const computed = getComputedStyle(element);
    return {
      source: computed.borderImageSource,
      slice: computed.borderImageSlice,
      width: computed.borderImageWidth,
      repeat: computed.borderImageRepeat,
    };
  });
  return {
    file: fileOf(style.source),
    slice: style.slice,
    width: style.width,
    repeat: style.repeat,
  };
}
async function backgroundOf(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).backgroundImage);
}
async function backgroundPositionOf(locator: Locator): Promise<string> {
  return locator.evaluate((element) => getComputedStyle(element).backgroundPosition);
}
async function rectOf(locator: Locator): Promise<readonly number[]> {
  const box = await locator.evaluate((element) => element.getBoundingClientRect().toJSON());
  return [box.x, box.y, box.width, box.height];
}
async function naturalSize(page: Page, src: string): Promise<readonly number[]> {
  return page.evaluate(async (src) => {
    const image = new Image();
    image.src = src;
    await image.decode();
    return [image.naturalWidth, image.naturalHeight];
  }, src);
}
async function expectNoHorizontalScroll(page: Page): Promise<void> {
  const [scrollWidth, clientWidth] = await page.evaluate(() => [
    document.documentElement.scrollWidth,
    document.documentElement.clientWidth,
  ]);
  expect(scrollWidth).toBeLessThanOrEqual(clientWidth);
}
async function expectSceneFrame(page: Page, scene: Locator, art: string): Promise<void> {
  expect(fileOf(await backgroundOf(scene))).toBe(art);
  expect(await naturalSize(page, `assets/ui/${art}`)).toEqual([SCENE.width, SCENE.height]);
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error('the frame checks need a fixed viewport');
  expect(await rectOf(scene)).toEqual([
    (viewport.width - SCENE.width) / 2,
    (viewport.height - SCENE.height) / 2,
    SCENE.width,
    SCENE.height,
  ]);
  await expectNoHorizontalScroll(page);
}
async function expectPageTileOutside(page: Page, scene: Locator): Promise<void> {
  await page.setViewportSize(LARGE_VIEWPORT);
  expect(
    fileOf(await page.locator('body').evaluate((b) => getComputedStyle(b).backgroundImage)),
  ).toBe('page-bg-tile.webp');
  const outsideIsBare = await scene.evaluate(
    (frame) => !frame.contains(document.elementFromPoint(40, 40)),
  );
  expect(outsideIsBare).toBe(true);
}
async function startRun(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}
async function expectMarketScene(page: Page, scene: Locator): Promise<void> {
  for (const layer of ['market-bg-far', 'market-bg-mid']) {
    const art = scene.locator(`[data-layer="${layer}"]`);
    expect(fileOf(await backgroundOf(art))).toBe(`${layer}.webp`);
    expect(await naturalSize(page, `assets/ui/market/${layer}.webp`)).toEqual([
      MARKET_BG.width,
      MARKET_BG.height,
    ]);
    const [left, top] = await rectOf(scene);
    expect(await rectOf(art)).toEqual([left - 16, top - 8, MARKET_BG.width, MARKET_BG.height]);
    expect(await art.evaluate((element) => getComputedStyle(element).filter)).toBe(
      BACKDROP_SATURATE,
    );
  }
  const dim = scene.locator('[data-layer="market-dim"]');
  expect(await dim.evaluate((element) => getComputedStyle(element).backgroundColor)).toBe(
    BACKDROP_DIM,
  );
  expect(await rectOf(dim)).toEqual(await rectOf(scene));
  const viewport = page.viewportSize();
  if (viewport === null) throw new Error('the frame checks need a fixed viewport');
  expect(await rectOf(scene)).toEqual([
    (viewport.width - SCENE.width) / 2,
    (viewport.height - SCENE.height) / 2,
    SCENE.width,
    SCENE.height,
  ]);
  await expectNoHorizontalScroll(page);
}
test('the Shop draws its blocks with the drawn frames on the market backdrop and leaves the Balo grid unfilled', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  const scene = page.getByTestId('shop-screen');
  await expectMarketScene(page, scene);
  const hud = page.locator('header[aria-label="HUD"]');
  const balo = page.locator('section[aria-label="Balo"]');
  const grid = page.getByTestId('backpack-grid');
  const storage = page.getByTestId('storage-box');
  const dock = page.getByTestId('dock-row');
  expect({
    hud: await rectOf(hud),
    balo: await rectOf(balo),
    grid: await rectOf(grid),
    storage: await rectOf(storage),
    dock: await rectOf(dock),
  }).toEqual(SHOP_LAYOUT_1280);
  expect(await grid.evaluate((g) => [g.clientWidth, g.clientHeight])).toEqual([576, 448]);
  expect((await rectOf(page.locator('[data-cell="0,0"]'))).slice(2)).toEqual([64, 64]);
  for (const block of [hud, storage]) {
    expect(await frameOf(block)).toEqual(WOOD);
  }
  const emptyStorageSlot = page.locator('li[aria-label="Ô trống"]').first();
  expect(fileOf(await backgroundOf(emptyStorageSlot))).toBe('pocket-patch-all.webp');
  expect(await backgroundPositionOf(emptyStorageSlot)).toBe('0px 0px');
  expect((await rectOf(emptyStorageSlot)).slice(2)).toEqual([GRID_CELL_PX, GRID_CELL_PX]);
  expect(await frameOf(balo)).toEqual(HOLLOW_WOOD);
  expect(await frameOf(grid)).toEqual(HOLLOW_WELL);
  for (const underGrid of [balo, grid, grid.locator('[data-layer="L1"]')]) {
    expect(await underGrid.evaluate((e) => getComputedStyle(e).backgroundColor)).toBe(TRANSPARENT);
    expect(await backgroundOf(underGrid)).toBe('none');
  }
  const pockets = page.getByTestId('pocket-tile');
  expect(await pockets.count()).toBeGreaterThan(0);
  for (const pocket of await pockets.all()) {
    expect(await pocket.evaluate((e) => getComputedStyle(e).opacity)).toBe('1');
    expect(fileOf(await backgroundOf(pocket))).toMatch(/^pocket-patch-(all|chaos)\.webp$/);
  }
  for (const well of [page.getByTestId('hud-gold'), page.getByTestId('storage-count')]) {
    expect(await frameOf(well)).toEqual(WELL);
  }
  expect(await backgroundOf(page.locator('[data-open="false"]').first())).toMatch(
    /^url\("[^"]*\/assets\/ui\/cell-locked\.webp"\)$/,
  );
  await expectPageTileOutside(page, scene);
  await expectMarketScene(page, scene);
  expect(errors).toEqual([]);
});
const SEAM_THREAD = { STARTER_BACKPACK: '#e4a672', CHAOS_POTTY_BAG: '#f77622' } as const;
const SEAM_INSET_PX = 2;
const SEAM_STRIP = { halfWidth: 8, top: 12, height: 40 } as const;
const SEAM_MIN_THREAD_PX = 10;
test('two bags side by side are stitched on both sides of their shared edge, and two cells of one bag have no seam between them (V9)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  const pocketAt = (x: number, y: number) =>
    page
      .getByTestId('pocket-tile')
      .and(
        page.locator(`[style*="left: ${x * GRID_CELL_PX}px"][style*="top: ${y * GRID_CELL_PX}px"]`),
      );
  const [inner, lastOfStarter, firstOfClassBag] = [pocketAt(4, 3), pocketAt(5, 3), pocketAt(6, 3)];
  await expect(inner).toHaveAttribute('data-bag-code', 'STARTER_BACKPACK');
  await expect(lastOfStarter).toHaveAttribute('data-bag-code', 'STARTER_BACKPACK');
  await expect(firstOfClassBag).toHaveAttribute('data-bag-code', 'CHAOS_POTTY_BAG');
  expect(await backgroundPositionOf(inner)).toBe('-192px -192px');
  expect(await backgroundPositionOf(lastOfStarter)).toBe('-64px -192px');
  expect(await backgroundPositionOf(firstOfClassBag)).toBe('-192px 0px');
  const stripLeftOf = async (cell: Locator): Promise<string[][]> => {
    const [left, top] = await rectOf(cell);
    if (left === undefined || top === undefined) throw new Error('a pocket tile is not laid out');
    const { halfWidth, height } = SEAM_STRIP;
    const pixels = await screenPixels(page, {
      x: left - halfWidth,
      y: top + SEAM_STRIP.top,
      width: 2 * halfWidth,
      height,
    });
    return Array.from({ length: 2 * halfWidth }, (_, column) =>
      Array.from({ length: height }, (_, row) => pixels[row * 2 * halfWidth + column] ?? ''),
    );
  };
  const threads: readonly string[] = Object.values(SEAM_THREAD);
  const threadPx = (column: readonly string[] | undefined, thread: string) =>
    (column ?? []).filter((colour) => colour === thread).length;
  const shared = await stripLeftOf(firstOfClassBag);
  const starterSide = shared[SEAM_STRIP.halfWidth - 1 - SEAM_INSET_PX];
  const classSide = shared[SEAM_STRIP.halfWidth + SEAM_INSET_PX];
  expect(threadPx(starterSide, SEAM_THREAD.STARTER_BACKPACK)).toBeGreaterThanOrEqual(
    SEAM_MIN_THREAD_PX,
  );
  expect(threadPx(classSide, SEAM_THREAD.CHAOS_POTTY_BAG)).toBeGreaterThanOrEqual(
    SEAM_MIN_THREAD_PX,
  );
  const withinOneBag = await stripLeftOf(lastOfStarter);
  expect(withinOneBag.flat().filter((colour) => threads.includes(colour))).toEqual([]);
  expect(errors).toEqual([]);
});
test('the Balo is the largest Shop work area and Storage Box slots match its 64px cell', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  const areaOf = async (locator: Locator) => {
    const [, , width, height] = await rectOf(locator);
    return width * height;
  };
  const balo = await areaOf(page.locator('section[aria-label="Balo"]'));
  for (const testId of ['storage-box', 'shop-dock', 'sell-zone']) {
    expect(balo, testId).toBeGreaterThan(await areaOf(page.getByTestId(testId)));
  }
  const gridCell = (await rectOf(page.locator('[data-cell="0,0"]'))).slice(2);
  expect(gridCell).toEqual([GRID_CELL_PX, GRID_CELL_PX]);
  for (const slot of await page.locator('[data-testid="storage-box"] li').all()) {
    expect((await rectOf(slot)).slice(2)).toEqual(gridCell);
  }
  expect(errors).toEqual([]);
});
test('the Battle and Combat Log sit on arena-bg with a well controls bar on top', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRun(page);
  await startFight(page);
  const arena = page.getByTestId('arena-screen');
  await expectSceneFrame(page, arena, 'arena-bg.webp');
  const controls = page.getByTestId('battle-controls');
  expect(await frameOf(controls)).toEqual(WELL);
  expect((await rectOf(controls))[3]).toBe(48);
  expect(await controls.evaluate((bar) => bar.clientHeight)).toBe(40);
  for (const panel of await page.getByTestId('hero-panel').all()) {
    expect(await frameOf(panel)).toEqual(PARCHMENT);
    const ribbon = panel.locator('.ribbon-banner');
    expect(await frameOf(ribbon)).toEqual(RIBBON);
    expect((await rectOf(ribbon))[3]).toBe(40);
  }
  await expectPageTileOutside(page, arena);
  await expectSceneFrame(page, arena, 'arena-bg.webp');
  await page.getByTestId('skip-button').click();
  await page.getByTestId('round-result-log').click();
  const log = page.getByTestId('combat-log');
  await expect(log).toBeVisible();
  expect(await frameOf(log)).toEqual(PARCHMENT);
  expect(await arena.evaluate((frame, log) => frame.contains(log), await log.elementHandle())).toBe(
    true,
  );
  expect(errors).toEqual([]);
});
