import { expect, test, type Locator, type Page } from '@playwright/test';
import { CHAOS_ROUND_1, CHAOS_ROUND_1_SHOP, pinnedSlot } from './support/fixtures';
import { openFixtureRun } from './support/run-flow';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const PLACED_SHADOW = 'drop-shadow(rgb(62, 39, 49) 0px 2px 0px)';
const ITEM_OUTLINE_RGB = 'rgb(192, 203, 220)';
const ITEM_OUTLINE_OFFSETS = ['1px 0px', '-1px 0px', '0px 1px', '0px -1px'] as const;
const DROP_SHADOW = /drop-shadow\((rgb\([^)]*\)) (-?\d+px -?\d+px) (\d+px)\)/g;
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const OUTLINED_STORED_ITEM = { instanceId: 'e2eoutlinesunglasses', itemCode: 'COOL_SUNGLASSES' };
const BAG_MODE_MAX_TOP_GAP_PX = 16;
const OFF_PALETTE_BACKING =
  '[data-testid="stored-entry"] { background: rgb(255, 0, 255) !important; }';
const ONE_DECIMAL = /^\d+\.\d$/;
const MOTE_LIMIT = 8;
const AMBIENT = '[data-ambient]';
const RARITIES = ['common', 'rare', 'epic', 'legendary', 'godly', 'unique'] as const;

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

const TRACK_RECREATED = 'NG0956';
const CURTAIN_MOUNT = { pointerEvents: 'none', animationDuration: '0.25s' };
type CurtainMount = typeof CURTAIN_MOUNT;
function collectWarnings(page: Page, code: string): string[] {
  const warnings: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'warning' && message.text().includes(code)) {
      warnings.push(message.text());
    }
  });
  return warnings;
}
async function recordCurtainMounts(page: Page): Promise<CurtainMount[]> {
  const mounts: CurtainMount[] = [];
  await page.exposeFunction('recordCurtainMount', (mount: CurtainMount) => mounts.push(mount));
  await page.addInitScript(() => {
    new MutationObserver((changes) => {
      for (const node of changes.flatMap((change) => [...change.addedNodes])) {
        if (!(node instanceof HTMLElement) || node.dataset['ambient'] !== 'curtain') continue;
        const half = node.firstElementChild;
        if (half === null) throw new Error('scene curtain mounted without its halves');
        const record = Reflect.get(window, 'recordCurtainMount') as (mount: CurtainMount) => void;
        record({
          pointerEvents: getComputedStyle(node).pointerEvents,
          animationDuration: getComputedStyle(half).animationDuration,
        });
      }
    }).observe(document, { childList: true, subtree: true });
  });
  return mounts;
}
async function startRun(page: Page): Promise<void> {
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
}

async function expectNoScrollbars(page: Page): Promise<void> {
  for (const viewport of VIEWPORTS) {
    await page.setViewportSize(viewport);
    const root = await page.evaluate(() => {
      const { scrollWidth, clientWidth, scrollHeight, clientHeight } = document.documentElement;
      return { scrollWidth, clientWidth, scrollHeight, clientHeight };
    });
    expect(root.scrollWidth, `${viewport.width}×${viewport.height}`).toBeLessThanOrEqual(
      root.clientWidth,
    );
    expect(root.scrollHeight, `${viewport.width}×${viewport.height}`).toBeLessThanOrEqual(
      root.clientHeight,
    );
  }
  await page.setViewportSize(VIEWPORTS[0]);
}

async function styleOf(locator: Locator, property: string): Promise<string> {
  return locator.evaluate(
    (element, name) => getComputedStyle(element).getPropertyValue(name),
    property,
  );
}

async function expectItemOutline(sprite: Locator): Promise<void> {
  const filter = await styleOf(sprite, 'filter');
  const shadows = [...filter.matchAll(DROP_SHADOW)];
  expect(shadows.map(([whole]) => whole).join(' '), 'nothing but drop-shadows').toBe(filter);
  expect(shadows.map(([, colour, offset, blur]) => [colour, offset, blur])).toEqual(
    ITEM_OUTLINE_OFFSETS.map((offset) => [ITEM_OUTLINE_RGB, offset, '0px']),
  );
  expect(await sprite.evaluate((leaf) => leaf.childElementCount)).toBe(0);
}
async function expectNoFilterBetween(sprite: Locator, owner: string): Promise<void> {
  const filters = await sprite.evaluate((leaf, owner) => {
    const found: string[] = [];
    for (let node = leaf.parentElement; node !== null; node = node.parentElement) {
      const filter = getComputedStyle(node).filter;
      if (filter !== 'none') found.push(`${node.tagName}: ${filter}`);
      if (node.matches(owner)) break;
    }
    return found;
  }, owner);
  expect(filters).toEqual([]);
}
async function injectStoredItem(page: Page): Promise<void> {
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    run.backpack.storage.push(OUTLINED_STORED_ITEM);
    return route.fulfill({ response, json: run });
  });
  await page.reload();
}
interface OutlineProbe {
  readonly outlinePixels: number;
  readonly offColour: readonly string[];
  readonly detached: number;
}
async function probeOutline(page: Page, shots: readonly string[]): Promise<OutlineProbe> {
  return page.evaluate(async ([bare, plain, outlined]) => {
    const decode = async (base64: string) => {
      const image = new Image();
      image.src = `data:image/png;base64,${base64}`;
      await image.decode();
      const canvas = document.createElement('canvas');
      canvas.width = image.naturalWidth;
      canvas.height = image.naturalHeight;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (context === null) throw new Error('no 2d canvas');
      context.drawImage(image, 0, 0);
      return {
        width: canvas.width,
        height: canvas.height,
        data: context.getImageData(0, 0, canvas.width, canvas.height).data,
      };
    };
    const [a, b, c] = await Promise.all([bare, plain, outlined].map(decode));
    const differs = (x: Uint8ClampedArray, y: Uint8ClampedArray, at: number) =>
      x[at] !== y[at] || x[at + 1] !== y[at + 1] || x[at + 2] !== y[at + 2];
    const sprite = (px: number, py: number) =>
      px >= 0 &&
      py >= 0 &&
      px < a.width &&
      py < a.height &&
      differs(a.data, b.data, (py * a.width + px) * 4);
    let outlinePixels = 0;
    let detached = 0;
    const offColour = new Set<string>();
    for (let y = 0; y < c.height; y += 1) {
      for (let x = 0; x < c.width; x += 1) {
        const at = (y * c.width + x) * 4;
        if (!differs(b.data, c.data, at)) continue;
        outlinePixels += 1;
        const rgb = `rgb(${c.data[at]}, ${c.data[at + 1]}, ${c.data[at + 2]})`;
        if (rgb !== 'rgb(192, 203, 220)') offColour.add(rgb);
        const touches = [-1, 0, 1].some((dy) => [-1, 0, 1].some((dx) => sprite(x + dx, y + dy)));
        if (!touches) detached += 1;
      }
    }
    return { outlinePixels, offColour: [...offColour], detached };
  }, shots);
}
async function leaveBattle(page: Page): Promise<void> {
  await page.getByTestId('skip-button').click();
  await page.getByTestId('combat-log-close').click();
  await expect(page.getByTestId('shop-screen')).toBeVisible();
}

test('the Shop and Battle never scroll at 1280×720 or 1440×900', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  await expectNoScrollbars(page);
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  await expectNoScrollbars(page);
  expect(errors).toEqual([]);
});

test('text and sprites cannot be selected or dragged, and the pixel cursors are set', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  expect(await styleOf(page.locator('body'), 'user-select')).toBe('none');
  expect(await styleOf(page.getByTestId('hud-round'), 'user-select')).toBe('none');
  const sprite = page.getByTestId('item-sprite').first();
  expect(await styleOf(sprite, '-webkit-user-drag')).toBe('none');
  expect(await styleOf(page.locator('body'), 'cursor')).toMatch(
    /^url\("[^"]*\/assets\/ui\/cursor-default\.png"\) 0 0, auto$/,
  );
  const placedCell = page.locator('[data-testid="backpack-item"] > div').first();
  expect(await styleOf(placedCell, 'cursor')).toMatch(
    /^url\("[^"]*\/assets\/ui\/cursor-grab\.png"\) 15 18, grab$/,
  );
  const card = page.locator('article[data-item-code]').first();
  expect(await styleOf(card, 'cursor')).toMatch(/cursor-grab\.png/);
  const box = await placedCell.boundingBox();
  if (box === null) throw new Error('the first placed item cell has no box');
  const origin = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
  await page.mouse.move(origin.x, origin.y);
  await page.mouse.down();
  await page.mouse.move(origin.x - 40, origin.y + 200, { steps: 4 });
  await expect(page.getByTestId('held-piece')).toHaveCount(1);
  expect(await styleOf(page.getByTestId('shop-screen'), 'cursor')).toMatch(/cursor-grab\.png/);
  await page.mouse.move(origin.x, origin.y, { steps: 4 });
  await page.mouse.up();
  await expect(page.getByTestId('held-piece')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('the HUD fullscreen button toggles fullscreen and mirrors it in aria-pressed', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  const button = page.getByTestId('fullscreen-button');
  await expect(button).toBeVisible();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  const hud = await page.locator('header[aria-label="HUD"]').boundingBox();
  const own = await button.boundingBox();
  if (hud === null || own === null) throw new Error('the HUD or its fullscreen button has no box');
  expect(own.x + own.width).toBeLessThanOrEqual(hud.x + hud.width);
  expect(hud.x + hud.width - (own.x + own.width)).toBeLessThanOrEqual(16);
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
  expect(await page.evaluate(() => document.fullscreenElement === document.documentElement)).toBe(
    true,
  );
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'false');
  expect(errors).toEqual([]);
});

test('placed items drop the rarity border for the #c0cbdc outline while stall items keep their rarity cloth', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  const items = page.getByTestId('backpack-item');
  expect(await items.count()).toBeGreaterThan(0);
  for (const cell of await page.locator('[data-testid="backpack-item"] > div').all()) {
    expect(
      await cell.evaluate((element) => {
        const style = getComputedStyle(element);
        return [
          style.borderTopWidth,
          style.borderRightWidth,
          style.borderBottomWidth,
          style.borderLeftWidth,
        ];
      }),
    ).toEqual(['0px', '0px', '0px', '0px']);
  }
  for (const sprite of await page.getByTestId('item-sprite').all()) {
    await expectItemOutline(sprite);
    expect(await styleOf(sprite, 'image-rendering')).toBe('pixelated');
  }
  for (const slot of await page.locator('article[data-item-code]').all()) {
    await expect(slot.getByTestId('slot-cloth')).toHaveAttribute(
      'src',
      /^assets\/ui\/market\/cloth-(common|rare|epic|legendary|godly|unique)\.png$/,
    );
  }
  expect(errors).toEqual([]);
});

test('Balo and Storage Box items wear the 1px #c0cbdc outline on the sprite leaf only', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  await injectStoredItem(page);
  const stored = page.locator(
    `[data-testid="stored-entry"][data-item-code="${OUTLINED_STORED_ITEM.itemCode}"]`,
  );
  await expect(stored).toBeVisible();
  for (const sprite of await page.getByTestId('item-sprite').all()) {
    await expectItemOutline(sprite);
    await expectNoFilterBetween(sprite, '[data-testid="backpack-grid"]');
  }
  for (const sprite of await page.getByTestId('stored-sprite').all()) {
    await expectItemOutline(sprite);
    await expectNoFilterBetween(sprite, '[data-testid="storage-box"]');
  }
  for (const sprite of await page.getByTestId('slot-sprite').all()) {
    expect(await styleOf(sprite, 'filter')).toBe('none');
  }
  const sprite = stored.getByTestId('stored-sprite');
  const shoot = async (css: string) => {
    const tag = await page.addStyleTag({ content: `${OFF_PALETTE_BACKING} ${css}` });
    const shot = (await stored.screenshot({ animations: 'disabled' })).toString('base64');
    await tag.evaluate((element: HTMLStyleElement) => element.remove());
    return shot;
  };
  const leaf = '[data-testid="stored-sprite"]';
  const probe = await probeOutline(page, [
    await shoot(`${leaf} { visibility: hidden !important; }`),
    await shoot(`${leaf} { filter: none !important; }`),
    await shoot(`${leaf} { visibility: visible; }`),
  ]);
  expect(await sprite.isVisible()).toBe(true);
  expect(probe.outlinePixels).toBeGreaterThan(0);
  expect(probe.offColour).toEqual([]);
  expect(probe.detached).toBe(0);
  expect(errors).toEqual([]);
});
test('the Chế độ Túi toggle sits inside the Balo frame by its top edge and names its state', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await startRun(page);
  const balo = await page.locator('section[aria-label="Balo"]').boundingBox();
  const toggle = page.getByTestId('bag-mode-toggle');
  const box = await toggle.boundingBox();
  if (balo === null || box === null) throw new Error('the Balo or its toggle has no box');
  expect(box.x).toBeGreaterThanOrEqual(balo.x);
  expect(box.x + box.width).toBeLessThanOrEqual(balo.x + balo.width);
  expect(box.y).toBeGreaterThanOrEqual(balo.y);
  expect(box.y - balo.y).toBeLessThanOrEqual(BAG_MODE_MAX_TOP_GAP_PX);
  await expect(toggle).toHaveAccessibleName('Chế độ Túi: Tắt');
  await expect(page.getByTestId('bag-mode-state')).toHaveText('Tắt');
  await toggle.click();
  await expect(toggle).toHaveAttribute('aria-pressed', 'true');
  await expect(toggle).toHaveAccessibleName('Chế độ Túi: Bật');
  await expect(page.getByTestId('bag-mode-state')).toHaveText('Bật');
  expect(errors).toEqual([]);
});
test('Battle backpacks drop the rarity border for a hard shadow', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  const items = page.getByTestId('arena-item');
  expect(await items.count()).toBeGreaterThan(0);
  const rarityEdges = await page.evaluate((rarities) => {
    const colours = new Set(
      rarities.map((rarity) =>
        getComputedStyle(document.documentElement)
          .getPropertyValue(`--color-rarity-${rarity}`)
          .trim(),
      ),
    );
    const probe = document.createElement('i');
    document.body.append(probe);
    const rgb = new Set(
      [...colours].map((colour) => {
        probe.style.color = colour;
        return getComputedStyle(probe).color;
      }),
    );
    probe.remove();
    return [...document.querySelectorAll('[data-testid="arena-item"] *')].filter((element) => {
      const style = getComputedStyle(element);
      return ['top', 'right', 'bottom', 'left'].some(
        (side) =>
          style.getPropertyValue(`border-${side}-width`) !== '0px' &&
          rgb.has(style.getPropertyValue(`border-${side}-color`)),
      );
    }).length;
  }, RARITIES);
  expect(rarityEdges).toBe(0);
  for (const sprite of await page.getByTestId('arena-item-sprite').all()) {
    expect(await styleOf(sprite, 'filter')).toBe(PLACED_SHADOW);
    expect(await styleOf(sprite, 'image-rendering')).toBe('pixelated');
  }
  expect(await page.getByTestId('arena-item-sprite').count()).toBe(await items.count());
  expect(errors).toEqual([]);
});

test('locked cells stay faint until Bag Mode shows the lattice', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  const locked = page.locator('[data-open="false"]').first();
  const opacity = async () => Number(await styleOf(locked, 'opacity'));
  expect(await opacity()).toBeLessThan(0.5);
  await page.getByTestId('bag-mode-toggle').click();
  await expect(page.getByTestId('bag-mode-toggle')).toHaveAttribute('aria-pressed', 'true');
  await expect.poll(opacity).toBe(1);
  await page.getByTestId('bag-mode-toggle').click();
  await expect(page.getByTestId('bag-mode-toggle')).toHaveAttribute('aria-pressed', 'false');
  await expect.poll(opacity).toBeLessThan(0.5);
  expect(errors).toEqual([]);
});

test('the Live Build Stats show at most one decimal', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  for (const stat of ['stat-dps', 'stat-stamina-use', 'stat-stamina-regen']) {
    await expect(page.getByTestId(stat).locator('strong')).toHaveText(ONE_DECIMAL);
  }
  expect(errors).toEqual([]);
});

test('reduced motion renders no atmosphere or scene curtain', async ({ page }) => {
  const errors = collectErrors(page);
  await startRun(page);
  await expect(page.locator(AMBIENT)).toHaveCount(0);
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('arena-screen')).toBeVisible();
  await expect(page.locator(AMBIENT)).toHaveCount(0);
  await leaveBattle(page);
  await expect(page.locator(AMBIENT)).toHaveCount(0);
  expect(errors).toEqual([]);
});

test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });

  test('the Shop atmosphere ignores the pointer and stays out of the FX budget', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await startRun(page);
    const ambient = page.locator(AMBIENT);
    await expect(page.locator('[data-ambient="vignette"]')).toHaveCount(1);
    await expect(page.locator('[data-ambient="lamp"]').first()).toBeAttached();
    const motes = await page.locator('[data-ambient="mote"]').count();
    expect(motes).toBeGreaterThan(0);
    expect(motes).toBeLessThanOrEqual(MOTE_LIMIT);
    for (const node of await ambient.all()) {
      expect(await styleOf(node, 'pointer-events')).toBe('none');
      expect(await node.getAttribute('data-fx')).toBeNull();
    }
    await expect(page.locator('[data-fx]')).toHaveCount(0);
    expect(await page.getByTestId('fx-layer').evaluate((layer) => layer.childElementCount)).toBe(0);
    const backpackCell = page.locator('[data-cell="6,2"]').first();
    const box = await backpackCell.boundingBox();
    if (box === null) throw new Error('cell 6,2 has no box');
    const hit = await page.evaluate(
      ({ x, y }) => document.elementFromPoint(x, y)?.closest('[data-ambient]') ?? null,
      { x: box.x + box.width / 2, y: box.y + box.height / 2 },
    );
    expect(hit).toBeNull();
    expect(errors).toEqual([]);
  });

  test('FIGHT! and the return to the Shop each play one curtain that never blocks the switch', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    const trackRecreations = collectWarnings(page, TRACK_RECREATED);
    const mounts = await recordCurtainMounts(page);
    await startRun(page);
    const curtain = page.locator('[data-ambient="curtain"]');
    await expect(curtain).toHaveCount(0);
    await page.getByTestId('fight-button').click();
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await expect.poll(() => mounts.length).toBe(1);
    await expect(curtain).toHaveCount(0);
    await page.getByTestId('skip-button').click();
    await page.getByTestId('combat-log-close').click();
    await expect(page.getByTestId('shop-screen')).toBeVisible();
    await expect.poll(() => mounts.length).toBe(2);
    expect(mounts).toEqual([CURTAIN_MOUNT, CURTAIN_MOUNT]);
    await expect(curtain).toHaveCount(0);
    expect(trackRecreations).toEqual([]);
    expect(errors).toEqual([]);
  });
});
const GHOST_RGB = { valid: 'rgb(99, 199, 77)', invalid: 'rgb(228, 59, 68)' } as const;
const STORAGE_CAPACITY = 12;
interface CellBox {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
async function boxOf(locator: Locator): Promise<CellBox> {
  return locator.evaluate((element) => {
    const { left, top, right, bottom } = element.getBoundingClientRect();
    return { left, top, right, bottom };
  });
}
async function gridCellsBox(page: Page, cells: readonly string[]): Promise<CellBox> {
  const boxes = await Promise.all(
    cells.map((cell) =>
      boxOf(page.locator(`[data-testid="backpack-grid"] [data-layer="L1"] [data-cell="${cell}"]`)),
    ),
  );
  return {
    left: Math.min(...boxes.map(({ left }) => left)),
    top: Math.min(...boxes.map(({ top }) => top)),
    right: Math.max(...boxes.map(({ right }) => right)),
    bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
  };
}
async function hoverGridCell(page: Page, cell: string): Promise<void> {
  const box = await boxOf(
    page.locator(`[data-testid="backpack-grid"] [data-layer="L1"] [data-cell="${cell}"]`),
  );
  await page.mouse.move((box.left + box.right) / 2, (box.top + box.bottom) / 2, { steps: 4 });
}
async function expectGridGhost(
  page: Page,
  verdict: keyof typeof GHOST_RGB,
  cells: readonly string[],
): Promise<void> {
  const ghost = page.getByTestId('ghost');
  await expect(ghost).toHaveAttribute('data-ghost', verdict);
  const drawn = ghost.locator('[data-cell]');
  expect(
    await drawn.evaluateAll((nodes) => nodes.map((node) => node.getAttribute('data-cell'))),
  ).toEqual(cells);
  const ghostBox = await drawn.evaluateAll((nodes) => {
    const rects = nodes.map((node) => node.getBoundingClientRect());
    return {
      left: Math.min(...rects.map(({ left }) => left)),
      top: Math.min(...rects.map(({ top }) => top)),
      right: Math.max(...rects.map(({ right }) => right)),
      bottom: Math.max(...rects.map(({ bottom }) => bottom)),
    };
  });
  expect(ghostBox).toEqual(await gridCellsBox(page, cells));
  for (const cell of await drawn.all()) {
    expect(await styleOf(cell, 'border-top-color')).toBe(GHOST_RGB[verdict]);
  }
}
async function expectStorageGhost(
  page: Page,
  verdict: keyof typeof GHOST_RGB,
  target: Locator,
): Promise<void> {
  const ghost = page.getByTestId('storage-ghost');
  await expect(ghost).toHaveAttribute('data-ghost', verdict);
  expect(await boxOf(ghost)).toEqual(await boxOf(target));
  expect(await styleOf(ghost, 'border-top-color')).toBe(GHOST_RGB[verdict]);
}
async function holdArmor(page: Page): Promise<void> {
  const slot = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.rareArmorOnSale);
  const from = await slot.boundingBox();
  if (from === null) throw new Error('the armor offer has no box');
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await expect(page.getByTestId('held-piece')).toHaveAttribute('data-item-code', 'CARDBOARD_ARMOR');
}
test('the drag preview covers exactly its target cells in the Balo and the Storage Box, green when the drop lands and red when it snaps back', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openFixtureRun(page, CHAOS_ROUND_1);
  await holdArmor(page);
  await hoverGridCell(page, '3,3');
  await expectGridGhost(page, 'valid', ['3,3', '4,3', '3,4', '4,4']);
  await hoverGridCell(page, '6,2');
  await expectGridGhost(page, 'invalid', ['6,2', '7,2', '6,3', '7,3']);
  await hoverGridCell(page, '8,6');
  await expectGridGhost(page, 'invalid', ['8,6']);
  const storage = page.getByTestId('storage-box');
  const storageBox = await boxOf(storage);
  await page.mouse.move(
    (storageBox.left + storageBox.right) / 2,
    (storageBox.top + storageBox.bottom) / 2,
    {
      steps: 4,
    },
  );
  await expect(page.getByTestId('ghost')).toHaveCount(0);
  await expectStorageGhost(page, 'valid', storage.locator('li[aria-label="Ô trống"]').first());
  await expect(page.getByTestId('held-sprite')).toBeVisible();
  await page.mouse.move(storageBox.left - 200, storageBox.top - 20, { steps: 4 });
  await expect(page.getByTestId('storage-ghost')).toHaveCount(0);
  await page.mouse.up();
  expect(errors).toEqual([]);
});
test('a full Storage Box turns its whole slot grid red under a held offer', async ({ page }) => {
  const errors = collectErrors(page);
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    run.backpack.storage = Array.from({ length: STORAGE_CAPACITY }, (_, index) => ({
      instanceId: `e2efullfish${index}`,
      itemCode: 'DRIED_FISH',
    }));
    return route.fulfill({ response, json: run });
  });
  await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('storage-count')).toHaveText(
    `${STORAGE_CAPACITY}/${STORAGE_CAPACITY}`,
  );
  await holdArmor(page);
  const storage = page.getByTestId('storage-box');
  const storageBox = await boxOf(storage);
  await page.mouse.move(
    (storageBox.left + storageBox.right) / 2,
    (storageBox.top + storageBox.bottom) / 2,
    {
      steps: 4,
    },
  );
  await expectStorageGhost(page, 'invalid', storage.locator('ul'));
  await page.mouse.move(storageBox.left - 200, storageBox.top - 20, { steps: 4 });
  await page.mouse.up();
  expect(errors).toEqual([]);
});
