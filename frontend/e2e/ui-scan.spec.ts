import { expect, test, type Locator, type Page } from '@playwright/test';
import {
  CHAOS_ROUND_1,
  CHAOS_ROUND_1_SHOP,
  CHAOS_VICTORY_CHOICE_ROUND_10,
  RICH_GODFATHER_ROUND_6,
  pinnedSlot,
} from './support/fixtures';
import { goldenBattle } from './support/golden-battle';
import { collectErrorsWithImages } from './support/page-errors';
import { openFixtureRun } from './support/run-flow';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1920, height: 1080 },
] as const;
const MID_BATTLE_TICK = 30;
const POP_CAT_ANCHOR = '6,2';
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const RULES = {
  minContrast: 4.5,
  minWellClearancePx: 4,
  tolerancePx: 1,
  minFontPx: 16,
  maxFontSizes: 3,
} as const;
type Rules = typeof RULES;
const CONTRAST_SCOPE = {
  U1: [
    'header[aria-label="HUD"]',
    '[data-testid="sell-label"]',
    '[data-testid="cage-empty"]',
    '[data-testid="fight-button"]',
    '[data-testid="new-run-button"]',
    '.btn-pixel:not(.btn-ember, .btn-blue, .btn-fight, :disabled)',
  ],
  U2: [
    '[data-testid="slot-price"]',
    '[data-slot]:not([data-held]) [data-testid="slot-sale"]',
    '[data-testid="sell-title"]',
    '[data-star]',
  ],
  U3: [
    '[data-testid="item-tooltip"]',
    '[data-testid="status-tooltip"]',
    '[data-testid="recipe-line-tooltip"]',
    '[data-testid="ghost"]',
    '[data-testid="storage-ghost"]',
    '[data-testid="sell-preview"]',
  ],
  U4: ['body'],
  U5: [],
} as const satisfies Record<`U${1 | 2 | 3 | 4 | 5}`, readonly string[]>;
const CONTRAST_SELECTORS: readonly string[] = Object.values(CONTRAST_SCOPE).flat();

interface Box {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
}
interface TextSample {
  readonly label: string;
  readonly inContrastScope: boolean;
  readonly box: Box;
  readonly color: string;
  readonly opacity: number;
  readonly outline: string | undefined;
  readonly fontFamily: string;
  readonly fontSizePx: number;
  readonly layout: readonly string[];
}
interface Scan {
  readonly layout: readonly string[];
  readonly contrast: readonly string[];
  readonly fonts: readonly string[];
}

const SCREENS = {
  shop: async (page: Page) => {
    await openFixtureRun(page, CHAOS_ROUND_1);
    await expect(page.getByTestId('shop-screen')).toBeVisible();
  },
  'shop with Subclass Ông Trùm Bảo Kê': async (page: Page) => {
    await openFixtureRun(page, RICH_GODFATHER_ROUND_6);
    await expect(page.getByTestId('hud-subclass')).toHaveText('Ông Trùm Bảo Kê');
  },
  'shop holding an unpaid offer over the sell basket': async (page: Page) => {
    await openFixtureRun(page, CHAOS_ROUND_1);
    const slot = await pinnedSlot(page, CHAOS_ROUND_1_SHOP.rareArmorOnSale);
    const from = await centreOf(slot);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const sell = page.getByTestId('sell-zone');
    const to = await centreOf(sell);
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(sell).toHaveAttribute('data-sell', 'NOT_OWNED');
    await expect(page.getByTestId('held-sprite')).toBeVisible();
    await expect(page.getByTestId('fight-button')).toBeEnabled();
  },
  'shop showing an item tooltip': async (page: Page) => {
    await openFixtureRun(page, CHAOS_ROUND_1);
    const item = page
      .locator(`[data-testid="backpack-item"][data-anchor="${POP_CAT_ANCHOR}"] > div`)
      .first();
    const { x, y } = await centreOf(item);
    await page.mouse.move(x, y, { steps: 4 });
    await expect(page.getByTestId('item-tooltip')).toBeVisible();
  },
  'shop holding an owned item over the sell basket': async (page: Page) => {
    await openFixtureRun(page, CHAOS_ROUND_1);
    const item = page
      .locator(`[data-testid="backpack-item"][data-anchor="${POP_CAT_ANCHOR}"] > div`)
      .first();
    const from = await centreOf(item);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    const to = await centreOf(page.getByTestId('sell-zone'));
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await expect(page.getByTestId('sell-preview')).toBeVisible();
  },
  'shop in Survival': async (page: Page) => {
    await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
    await page.getByTestId('victory-survival').click();
    await expect(page.getByTestId('hud-trophies')).toHaveText('Survival 11/18');
  },
  'battle in progress': async (page: Page) => {
    await openFixtureRun(page, CHAOS_ROUND_1);
    await page.getByTestId('fight-button').click();
    const arena = page.getByTestId('arena-screen');
    await expect(arena).toBeVisible();
    await page.waitForFunction(
      (tick) =>
        Number(document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick')) >=
        tick,
      MID_BATTLE_TICK,
    );
    await expect(arena).not.toHaveAttribute('data-state', 'ENDED');
  },
  'battle with a status tooltip open': async (page: Page) => {
    const golden = goldenBattle();
    await page.route(BATTLES_PATH, async (route) => {
      const response = await route.fetch();
      const real = await response.json();
      return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
    });
    await openFixtureRun(page, CHAOS_ROUND_1);
    await page.getByTestId('fight-button').click();
    const icon = page.getByTestId('status-icon').first();
    await icon.focus();
    await expect(icon.locator('xpath=..').getByTestId('status-tooltip')).toBeVisible();
  },
  'end screen': async (page: Page) => {
    await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
    await page.getByTestId('victory-stop').click();
    await expect(page.getByTestId('victory-modal')).toBeVisible();
  },
} as const satisfies Record<string, (page: Page) => Promise<void>>;

async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error(`${locator} has no box`);
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}

function collectTextSamples({
  rules,
  contrastSelectors,
}: {
  readonly rules: Rules;
  readonly contrastSelectors: readonly string[];
}): TextSample[] {
  const contrastScope = contrastSelectors.join(', ');
  const SKIPPED_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'OPTION']);
  const boxOf = (rect: DOMRect): Box => ({
    left: rect.left,
    top: rect.top,
    right: rect.right,
    bottom: rect.bottom,
  });
  const union = (boxes: readonly Box[]): Box | undefined =>
    boxes.length === 0
      ? undefined
      : {
          left: Math.min(...boxes.map(({ left }) => left)),
          top: Math.min(...boxes.map(({ top }) => top)),
          right: Math.max(...boxes.map(({ right }) => right)),
          bottom: Math.max(...boxes.map(({ bottom }) => bottom)),
        };
  const inside = (inner: Box, outer: Box) =>
    inner.left >= outer.left - rules.tolerancePx &&
    inner.top >= outer.top - rules.tolerancePx &&
    inner.right <= outer.right + rules.tolerancePx &&
    inner.bottom <= outer.bottom + rules.tolerancePx;
  const nameOf = (element: Element): string => {
    const owner = element.closest('[data-testid]');
    const testId = owner?.getAttribute('data-testid');
    return testId === null || testId === undefined
      ? element.tagName.toLowerCase()
      : `${testId}${owner === element ? '' : ` > ${element.tagName.toLowerCase()}`}`;
  };
  const isTransparent = (color: string) => color === 'transparent' || /,\s*0\)$/.test(color);
  const isDecorated = (style: CSSStyleDeclaration) =>
    style.borderImageSource !== 'none' ||
    style.backgroundImage !== 'none' ||
    !isTransparent(style.backgroundColor) ||
    (['Top', 'Right', 'Bottom', 'Left'] as const).some(
      (side) =>
        parseFloat(style.getPropertyValue(`border-${side.toLowerCase()}-width`)) > 0 &&
        style.getPropertyValue(`border-${side.toLowerCase()}-style`) !== 'none' &&
        !isTransparent(style.getPropertyValue(`border-${side.toLowerCase()}-color`)),
    );
  const paddingBoxOf = (element: Element): Box => {
    const rect = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return {
      left: rect.left + parseFloat(style.borderLeftWidth),
      top: rect.top + parseFloat(style.borderTopWidth),
      right: rect.right - parseFloat(style.borderRightWidth),
      bottom: rect.bottom - parseFloat(style.borderBottomWidth),
    };
  };
  const isOutOfFlow = (style: CSSStyleDeclaration) =>
    style.position === 'absolute' || style.position === 'fixed';
  const opacityOf = (element: Element) => {
    let opacity = 1;
    for (let node: Element | null = element; node !== null; node = node.parentElement) {
      opacity *= parseFloat(getComputedStyle(node).opacity);
    }
    return opacity;
  };
  const viewport: Box = { left: 0, top: 0, right: innerWidth, bottom: innerHeight };
  const generatedText = (element: Element) => {
    const content = getComputedStyle(element, '::after').content;
    return content !== 'none' && content !== 'normal' && content !== '""';
  };
  const tooltipBoxes = [...document.querySelectorAll('[role="tooltip"]')]
    .filter((tooltip) => tooltip.checkVisibility())
    .map((tooltip) => boxOf(tooltip.getBoundingClientRect()));
  const owners = new Set<Element>();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
    const parent = node.parentElement;
    if (parent !== null && node.textContent?.trim()) owners.add(parent);
  }
  for (const element of document.body.querySelectorAll('*')) {
    if (generatedText(element)) owners.add(element);
  }
  const samples: TextSample[] = [];
  for (const element of owners) {
    if (SKIPPED_TAGS.has(element.tagName) || element.closest('.sr-only') !== null) continue;
    if (!element.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const ranges = [...element.childNodes]
      .filter((child) => child.nodeType === Node.TEXT_NODE && child.textContent?.trim())
      .flatMap((child) => {
        const range = document.createRange();
        range.selectNodeContents(child);
        return [...range.getClientRects()].map(boxOf);
      });
    const own = boxOf(element.getBoundingClientRect());
    const style = getComputedStyle(element);
    const truncated =
      style.textOverflow === 'ellipsis' &&
      element.getAttribute('title')?.trim() === element.textContent?.trim();
    const padding = paddingBoxOf(element);
    const contentBox: Box = {
      left: padding.left + parseFloat(style.paddingLeft),
      top: padding.top + parseFloat(style.paddingTop),
      right: padding.right - parseFloat(style.paddingRight),
      bottom: padding.bottom - parseFloat(style.paddingBottom),
    };
    const textBox = truncated ? contentBox : (union(ranges) ?? own);
    if (textBox.right - textBox.left < 1 || textBox.bottom - textBox.top < 1) continue;
    if (!inside(textBox, viewport)) continue;
    const text = (element.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 40);
    const label = `${nameOf(element)} "${text}"`;
    const layout: string[] = [];
    const block = style.display !== 'inline' && style.display !== 'contents';
    if (block && !truncated && element.scrollWidth > element.clientWidth) {
      layout.push(`scrollWidth ${element.scrollWidth} > clientWidth ${element.clientWidth}`);
    }
    if (block && !inside(textBox, own)) layout.push('text spills out of its own box');
    if (!isOutOfFlow(style)) {
      for (let frame = element.parentElement; frame !== null; frame = frame.parentElement) {
        const frameStyle = getComputedStyle(frame);
        if (isDecorated(frameStyle) && !inside(textBox, paddingBoxOf(frame))) {
          layout.push(`text spills out of frame ${nameOf(frame)}`);
          break;
        }
        if (isOutOfFlow(frameStyle)) break;
      }
    }
    const hudWell = element.closest('header[aria-label="HUD"] .pixel-well');
    if (hudWell !== null) {
      const wellBox = paddingBoxOf(hudWell);
      const gap = Math.min(textBox.left - wellBox.left, wellBox.right - textBox.right);
      if (gap < rules.minWellClearancePx) {
        layout.push(`text ${gap.toFixed(1)}px from the pixel-well edge`);
      }
    }
    const underTooltip =
      element.closest('[role="tooltip"]') === null &&
      tooltipBoxes.some(
        (box) =>
          textBox.left < box.right &&
          box.left < textBox.right &&
          textBox.top < box.bottom &&
          box.top < textBox.bottom,
      );
    const shadowColors = style.textShadow.match(/(?:rgba?|oklab|oklch|color)\([^)]*\)/g) ?? [];
    samples.push({
      label,
      inContrastScope:
        !underTooltip && contrastScope !== '' && element.closest(contrastScope) !== null,
      box: textBox,
      color: element instanceof SVGElement ? style.fill : style.color,
      opacity: opacityOf(element),
      outline:
        element instanceof SVGElement && style.stroke !== 'none'
          ? style.stroke
          : shadowColors.length >= 4
            ? shadowColors[0]
            : undefined,
      fontFamily: style.fontFamily
        .split(',')[0]
        .trim()
        .replace(/^["']|["']$/g, ''),
      fontSizePx: parseFloat(style.fontSize),
      layout,
    });
  }
  return samples;
}

async function contrastFailures({
  samples,
  screenshot,
  minContrast,
}: {
  readonly samples: readonly TextSample[];
  readonly screenshot: string;
  readonly minContrast: number;
}): Promise<string[]> {
  const image = new Image();
  image.src = `data:image/png;base64,${screenshot}`;
  await image.decode();
  const canvas = document.createElement('canvas');
  canvas.width = image.naturalWidth;
  canvas.height = image.naturalHeight;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no 2d canvas');
  const rgbaOf = (css: string): [number, number, number, number] => {
    context.clearRect(0, 0, 1, 1);
    context.fillStyle = css;
    context.fillRect(0, 0, 1, 1);
    const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
    return [r, g, b, a / 255];
  };
  const fgOf = samples.map(({ color, opacity }) => {
    const [r, g, b, a] = rgbaOf(color);
    return { rgb: [r, g, b] as const, alpha: a * opacity };
  });
  const outlineOf = samples.map(({ outline }) =>
    outline === undefined ? undefined : rgbaOf(outline).slice(0, 3),
  );
  context.clearRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0);
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data;
  const channel = (value: number) => {
    const c = value / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  const luminance = (r: number, g: number, b: number) =>
    0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
  const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
  const failures: string[] = [];
  samples.forEach((sample, index) => {
    const { rgb, alpha } = fgOf[index];
    const outline = outlineOf[index];
    const ratios: number[] = [];
    const left = Math.max(0, Math.floor(sample.box.left));
    const right = Math.min(canvas.width, Math.ceil(sample.box.right));
    const top = Math.max(0, Math.floor(sample.box.top));
    const bottom = Math.min(canvas.height, Math.ceil(sample.box.bottom));
    for (let y = top; y < bottom; y += 1) {
      for (let x = left; x < right; x += 1) {
        const at = (y * canvas.width + x) * 4;
        const bg = outline ?? [pixels[at], pixels[at + 1], pixels[at + 2]];
        const fg = rgb.map((value, c) => alpha * value + (1 - alpha) * bg[c]);
        ratios.push(ratio(luminance(fg[0], fg[1], fg[2]), luminance(bg[0], bg[1], bg[2])));
      }
    }
    if (ratios.length === 0) return;
    ratios.sort((a, b) => a - b);
    const median = ratios[Math.floor(ratios.length / 2)];
    if (median < minContrast) failures.push(`${sample.label}: contrast ${median.toFixed(2)}:1`);
  });
  return failures;
}

const HIDE_TEXT_CSS = `*, *::before, *::after {
  color: transparent !important;
  -webkit-text-fill-color: transparent !important;
  text-shadow: none !important;
}
text, tspan {
  fill: transparent !important;
}`;
const HIDE_HELD_PIECE_CSS = `[data-testid="held-piece"] { visibility: hidden !important; }`;

async function scan(page: Page): Promise<Scan> {
  await page.evaluate(() => document.fonts.ready.then(() => undefined));
  const heldPiece = await page.addStyleTag({ content: HIDE_HELD_PIECE_CSS });
  const samples = await page.evaluate(collectTextSamples, {
    rules: RULES,
    contrastSelectors: CONTRAST_SELECTORS,
  });
  const hiddenText = await page.addStyleTag({ content: HIDE_TEXT_CSS });
  const screenshot = (await page.screenshot()).toString('base64');
  await hiddenText.evaluate((element: HTMLStyleElement) => element.remove());
  await heldPiece.evaluate((element: HTMLStyleElement) => element.remove());
  const contrast = await page.evaluate(contrastFailures, {
    samples: samples.filter(({ inContrastScope }) => inContrastScope),
    screenshot,
    minContrast: RULES.minContrast,
  });
  const sizes = new Set(samples.map(({ fontSizePx }) => fontSizePx));
  const families = new Set(samples.map(({ fontFamily }) => fontFamily));
  return {
    layout: samples.flatMap(({ label, layout }) => layout.map((fault) => `${label}: ${fault}`)),
    contrast,
    fonts: [
      ...samples
        .filter(({ fontSizePx }) => fontSizePx < RULES.minFontPx)
        .map(({ label, fontSizePx }) => `${label}: ${fontSizePx}px < ${RULES.minFontPx}px`),
      ...(sizes.size > RULES.maxFontSizes
        ? [`${sizes.size} font sizes: ${[...sizes].sort((a, b) => a - b).join('/')}px`]
        : []),
      ...(families.size > 1 ? [`${families.size} font families: ${[...families].join(', ')}`] : []),
    ],
  };
}

for (const viewport of VIEWPORTS) {
  test.describe(`${viewport.width}x${viewport.height}`, () => {
    test.use({ viewport });
    for (const [name, open] of Object.entries(SCREENS)) {
      test(`${name}: text fits its frame`, async ({ page }) => {
        const errors = collectErrorsWithImages(page);
        await open(page);
        expect((await scan(page)).layout).toEqual([]);
        expect(errors).toEqual([]);
      });
      test(`${name}: text in done tickets' scope reads at 4.5:1 on its real background`, async ({
        page,
      }) => {
        const errors = collectErrorsWithImages(page);
        await open(page);
        expect((await scan(page)).contrast).toEqual([]);
        expect(errors).toEqual([]);
      });
      test(`${name}: one font, at least 16px, at most 3 sizes (U4)`, async ({ page }) => {
        const errors = collectErrorsWithImages(page);
        await open(page);
        expect((await scan(page)).fonts).toEqual([]);
        expect(errors).toEqual([]);
      });
    }
  });
}
