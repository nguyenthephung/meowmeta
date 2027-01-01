import { expect, test, type Locator, type Page } from '@playwright/test';
import { CLASS_CODES, type ClassCode, type Schemas } from '../src/app/api/contract';
import { MAX_HEARTS } from '../src/app/api/contract-limits';
import { collectErrorsWithImages } from './support/page-errors';

const VIEWED_LIFT_PX = 12;
const HOVER_LIFT_PX = 6;
const EMBER = 'rgb(254, 174, 52)';
const DIMMED = 'brightness(0.6)';
const ARROW_PX = 16;
const LOGO_FONT_SIZE = '28px';
const LOGO_MIN_HEIGHT_PX = 72;
const FONT_SIZES_PX = [16, 20, 28];
const STATS_LINE = '92 món · 30 công thức · 12 thánh vật';
const CREATE_RUN_PATH = '/api/runs';

type Catalog = Schemas['Catalog'];

function banner(page: Page, classCode: ClassCode): Locator {
  return page.locator(`button[data-class-code="${classCode}"]`);
}

async function topOf(locator: Locator): Promise<number> {
  return locator.evaluate((element) => element.getBoundingClientRect().top);
}

async function openClassSelect(page: Page): Promise<void> {
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();
  await page.mouse.move(640, 700);
}

async function view(page: Page, classCode: ClassCode): Promise<void> {
  for (let step = 0; step < CLASS_CODES.indexOf(classCode); step += 1) {
    await page.getByTestId('switch-hero-button').click();
  }
  await expect(banner(page, classCode)).toHaveAttribute('data-viewed', 'true');
  await page.mouse.move(640, 700);
}

for (const viewed of CLASS_CODES) {
  test(`the ${viewed} banner in view stands 12px above the other three under an arrow, inside a 2px ember border, and the others are drawn dark (W-17)`, async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await openClassSelect(page);
    await view(page, viewed);
    const others = CLASS_CODES.filter((code) => code !== viewed);
    const restTops = await Promise.all(others.map((code) => topOf(banner(page, code))));
    expect(new Set(restTops).size).toBe(1);
    const [restTop] = restTops;
    if (restTop === undefined) throw new Error('no banner at rest');
    expect(await topOf(banner(page, viewed))).toBe(restTop - VIEWED_LIFT_PX);
    await expect(banner(page, viewed)).toHaveCSS('border-top-width', '2px');
    await expect(banner(page, viewed)).toHaveCSS('border-top-style', 'solid');
    for (const side of ['top', 'right', 'bottom', 'left']) {
      await expect(banner(page, viewed)).toHaveCSS(`border-${side}-color`, EMBER);
    }
    await expect(banner(page, viewed)).toHaveCSS('filter', 'none');
    for (const code of others) {
      await expect(banner(page, code)).toHaveCSS('filter', DIMMED);
      await expect(banner(page, code)).not.toHaveAttribute('data-viewed');
      await expect(banner(page, code)).not.toHaveCSS('border-top-color', EMBER);
    }
    const arrow = page.getByTestId('class-select-arrow');
    await expect(arrow).toHaveCount(1);
    await expect(banner(page, viewed).getByTestId('class-select-arrow')).toHaveCount(1);
    await expect(arrow).toHaveAttribute('src', 'assets/ui/select-arrow.webp');
    const [arrowBox, bannerBox] = await Promise.all([
      arrow.boundingBox(),
      banner(page, viewed).boundingBox(),
    ]);
    if (arrowBox === null || bannerBox === null) throw new Error('the arrow is not laid out');
    expect([arrowBox.width, arrowBox.height]).toEqual([ARROW_PX, ARROW_PX]);
    expect(arrowBox.y + arrowBox.height).toBeLessThanOrEqual(bannerBox.y);
    expect(arrowBox.x + arrowBox.width / 2).toBe(bannerBox.x + bannerBox.width / 2);
    const heading = await page.locator('#class-select-title').boundingBox();
    expect(arrowBox.y).toBeGreaterThanOrEqual((heading?.y ?? 0) + (heading?.height ?? 0));

    const [hovered] = others;
    if (hovered === undefined) throw new Error('no other banner');
    await banner(page, hovered).hover();
    expect(await topOf(banner(page, hovered))).toBe(restTop - HOVER_LIFT_PX);
    await expect(banner(page, hovered)).toHaveCSS('filter', DIMMED);
    await banner(page, viewed).hover();
    expect(await topOf(banner(page, viewed))).toBe(restTop - VIEWED_LIFT_PX);
    expect(await topOf(banner(page, hovered))).toBe(restTop);
    expect(errors).toEqual([]);
  });
}

async function expectViewed(page: Page, classCode: ClassCode): Promise<void> {
  await expect(banner(page, classCode)).toHaveAttribute('data-viewed', 'true');
  await expect(banner(page, classCode)).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('button[data-viewed]')).toHaveCount(1);
  await expect(page.locator('button[data-class-code][aria-pressed="true"]')).toHaveCount(1);
  await expect(page.getByTestId('starter-kit')).toHaveAttribute('data-class-code', classCode);
}
test('clicking a banner makes that class the viewed one with 0 API requests (QW5)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openClassSelect(page);
  await expectViewed(page, 'CHAOS');
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/')) apiRequests.push(`${request.method()} ${pathname}`);
  });
  for (const classCode of ['RICH', 'TECH', 'EMO'] as const) {
    await banner(page, classCode).click();
    await expectViewed(page, classCode);
  }
  await expect(page).toHaveURL('/');
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});
test('→, ← and "Đổi Mèo" step through the 4 classes in banner order and wrap, with 0 API requests (V8)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openClassSelect(page);
  await expectViewed(page, 'CHAOS');
  const apiRequests: string[] = [];
  page.on('request', (request) => {
    const { pathname } = new URL(request.url());
    if (pathname.startsWith('/api/')) apiRequests.push(`${request.method()} ${pathname}`);
  });
  const forward: ClassCode[] = ['RICH', 'EMO', 'TECH', 'CHAOS'];
  const backward: ClassCode[] = ['TECH', 'EMO', 'RICH', 'CHAOS'];
  for (const classCode of forward) {
    await page.keyboard.press('ArrowRight');
    await expectViewed(page, classCode);
  }
  for (const classCode of backward) {
    await page.keyboard.press('ArrowLeft');
    await expectViewed(page, classCode);
  }
  for (const classCode of forward) {
    await page.getByTestId('switch-hero-button').click();
    await expectViewed(page, classCode);
  }
  expect(apiRequests).toEqual([]);
  expect(errors).toEqual([]);
});
test('"VÀO CHỢ NGAY!" sends exactly one POST /api/runs with the class in view (V8)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openClassSelect(page);
  await expectViewed(page, 'CHAOS');
  await page.keyboard.press('ArrowLeft');
  await expectViewed(page, 'TECH');
  const created: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === CREATE_RUN_PATH) {
      created.push(request.postData() ?? '');
    }
  });
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await expect(page.getByTestId('hud-class')).toContainText('TECH');
  expect(created.map((body) => JSON.parse(body))).toEqual([{ classCode: 'TECH' }]);
  expect(errors).toEqual([]);
});
test('the figures are one plain line under the tagline, outside any pixel-well (W-19)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openClassSelect(page);
  const line = page.getByText(STATS_LINE, { exact: true });
  await expect(line).toHaveCount(1);
  expect(await line.evaluate((element) => element.closest('.pixel-well'))).toBeNull();
  await expect(line).toHaveCSS('font-size', '16px');
  await expect(line).toHaveCSS('border-image-source', 'none');
  await expect(line).toHaveCSS('background-image', 'none');
  const tagline = await page.locator('header .ribbon-banner').boundingBox();
  const box = await line.boundingBox();
  expect(box?.y).toBeGreaterThanOrEqual((tagline?.y ?? 0) + (tagline?.height ?? 0));
  await expect(page.getByTestId('title-screen').locator('.pixel-well img')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('one starter frame lists the class Bag and every starter item of the class in view, each sprite beside its name, with no empty cell (W-20)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const catalog: Catalog = await (await page.request.get('/api/catalog')).json();
  const nameOf = new Map(
    [...catalog.items, ...catalog.bags].map(({ code, name }) => [code, name.vi]),
  );
  await openClassSelect(page);
  await expect(page.getByTestId('starter-kit')).toHaveCount(1);
  await expect(page.getByTestId('hero-profile')).toHaveCount(0);
  for (const classCode of CLASS_CODES) {
    const heroClass = catalog.classes.find(({ code }) => code === classCode);
    if (heroClass === undefined) throw new Error(`${classCode} is not in the catalog`);
    const kit = page.getByTestId('starter-kit');
    await expect(kit).toHaveAttribute('data-class-code', classCode);
    await expect(kit.getByTestId('starter-kit-class')).toHaveText(heroClass.name.vi);
    const codes = [heroClass.starterBag, ...heroClass.starterItems];
    const pieces = kit.getByTestId('starter-kit-piece');
    await expect(pieces).toHaveCount(1 + heroClass.starterItems.length);
    await expect(kit.getByTestId('starter-kit-sprite')).toHaveCount(codes.length);
    await expect(kit.locator('.pocket-tile')).toHaveCount(0);
    for (const [index, code] of codes.entries()) {
      const piece = pieces.nth(index);
      await expect(piece).toHaveAttribute('data-item-code', code);
      const sprite = piece.getByTestId('starter-kit-sprite');
      await expect(sprite).toHaveAttribute('src', `assets/sprites/${code}.webp`);
      expect(await sprite.evaluate((image: HTMLImageElement) => image.decode())).toBeUndefined();
      const name = piece.getByTestId('starter-kit-name');
      await expect(name).toHaveText(nameOf.get(code) ?? '');
      const [spriteBox, nameBox] = await Promise.all([sprite.boundingBox(), name.boundingBox()]);
      if (spriteBox === null || nameBox === null) throw new Error(`${code} is not laid out`);
      expect(nameBox.x).toBeGreaterThanOrEqual(spriteBox.x + spriteBox.width);
      expect(nameBox.y).toBeLessThan(spriteBox.y + spriteBox.height);
      expect(nameBox.y + nameBox.height).toBeGreaterThan(spriteBox.y);
    }
    await page.getByTestId('switch-hero-button').click();
  }
  expect(errors).toEqual([]);
});

type Bag = Catalog['bags'][number];
function ascending(numbers: readonly number[]): number[] {
  return [...numbers].sort((a, b) => a - b);
}
function numbersWrittenIn(text: string): number[] {
  return ascending((text.match(/\d+(?:\.\d+)?/g) ?? []).map(Number));
}
function passiveNumbersOf(bag: Bag): number[] {
  const untold = (kind: string, type: string): never => {
    throw new Error(
      `${bag.code}: the class select test does not know how ${kind} ${type} is written`,
    );
  };
  return ascending(
    bag.effects.flatMap((effect) => {
      const trigger = effect.trigger;
      const condition = (effect.conditions ?? []).map((held) =>
        held.type === 'BAG_ITEM_COUNT_AT_LEAST' ? held.count : untold('condition', held.type),
      );
      const actions = effect.actions.map((action) => {
        switch (action.type) {
          case 'SPEED_MODIFIER':
          case 'STAR_EFFECT_AMPLIFY':
            return action.permille / 10;
          case 'GAIN_STATUS':
          case 'APPLY_STATUS':
            return action.stacks;
          case 'GOLD':
          case 'HEAL':
            return action.amount;
          default:
            return untold('action', action.type);
        }
      });
      switch (trigger.type) {
        case 'PASSIVE':
        case 'BATTLE_START':
        case 'SHOP_START':
          return [...condition, ...actions];
        case 'EVERY_MS':
          return [trigger.intervalMs / 1000, ...condition, ...actions];
        default:
          return untold('trigger', trigger.type);
      }
    }),
  );
}
test('the starter frame writes the Máu, Tim, Round 1 gold, interest cap and Bag passive numbers that /api/catalog holds for the class in view', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const catalog: Catalog = await (await page.request.get('/api/catalog')).json();
  const { heroHp, economy } = catalog.rules;
  const roundOneGold = economy.roundGold.base + Math.min(1, economy.roundGold.roundCap);
  await openClassSelect(page);
  for (const classCode of CLASS_CODES) {
    const heroClass = catalog.classes.find(({ code }) => code === classCode);
    if (heroClass === undefined) throw new Error(`the catalog has no class ${classCode}`);
    const bag = catalog.bags.find(({ code }) => code === heroClass.starterBag);
    if (bag === undefined) throw new Error(`${classCode} has no starter Bag in the catalog`);
    const kit = page.getByTestId('starter-kit');
    await expect(kit).toHaveAttribute('data-class-code', classCode);
    await expect(kit.getByTestId('starter-kit-hp')).toHaveText(
      `${heroHp.base} Máu · ${MAX_HEARTS} Tim`,
    );
    const interestCap = economy.interest.classCap[classCode] ?? economy.interest.cap;
    await expect(kit.getByTestId('starter-kit-gold')).toHaveText(
      interestCap > 0
        ? `${roundOneGold}g đầu trận · Lãi tối đa ${interestCap}g`
        : `${roundOneGold}g đầu trận`,
    );
    const passive = (await kit.getByTestId('starter-kit-passive').textContent()) ?? '';
    const told = passiveNumbersOf(bag);
    expect(told.length, bag.code).toBeGreaterThan(0);
    expect(numbersWrittenIn(passive), `${bag.code}: "${passive.trim()}"`).toEqual(told);
    await page.getByTestId('switch-hero-button').click();
  }
  expect(errors).toEqual([]);
});
test('the logo is 28px text scaled to at least 72px, and the screen uses exactly the three font sizes (W-21)', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await openClassSelect(page);
  const logo = page.getByRole('heading', { level: 1 });
  await expect(logo).toHaveText('MeowMeta');
  await expect(logo).toHaveCSS('font-size', LOGO_FONT_SIZE);
  await expect(logo).toHaveCSS('transform', 'matrix(3, 0, 0, 3, 0, 0)');
  const box = await logo.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(LOGO_MIN_HEIGHT_PX);
  const tagline = await page.locator('header .ribbon-banner').boundingBox();
  expect((box?.y ?? 0) + (box?.height ?? 0)).toBeLessThanOrEqual(tagline?.y ?? 0);
  const sizes = await page.getByTestId('title-screen').evaluate((screen) => {
    const found = new Set<number>();
    const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const owner = node.parentElement;
      if (owner !== null && node.textContent?.trim() && owner.checkVisibility()) {
        found.add(parseFloat(getComputedStyle(owner).fontSize));
      }
    }
    return [...found].sort((a, b) => a - b);
  });
  expect(sizes).toEqual(FONT_SIZES_PX);
  expect(errors).toEqual([]);
});
