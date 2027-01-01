import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator } from '@playwright/test';
import { startFight } from './support/run-flow';
import { goldenBattle } from './support/golden-battle';
import { collectErrorsWithImages } from './support/page-errors';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const HERO = { width: 160, height: 240 } as const;
const MAX_PANEL_WIDTH = 430;
const CONTROLS_FLOOR_Y = 120;
const HERO_CENTRE_BAND = { left: 400, right: 880 } as const;
const BACKPACK_ZONE = { width: 448, height: 448 } as const;
const BATTLE_CELL_PX = [64, 32] as const;
const COOLDOWN_SHADE = 'rgba(24, 20, 37, 0.35)';
const BREATH_DURATION = '1.2s';
const SPEEDS = ['1x', '2x', '4x'] as const;
const GOLDEN_STATUS_ICONS = 2;
const STACK_FONT_SIZE = '20px';
const EVIDENCE_DIR = join(__dirname, '..', '..', '.verify', 'phase-4.5', 'T3');

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
}

async function rectOf(locator: Locator): Promise<Rect> {
  return locator.evaluate((element) => {
    const { left, top, right, bottom, width, height } = element.getBoundingClientRect();
    return { left, top, right, bottom, width, height };
  });
}

function overlaps(a: Rect, b: Rect): boolean {
  return a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;
}

async function breathOf(hero: Locator): Promise<readonly string[]> {
  return hero
    .getByRole('img')
    .evaluate((image) => [
      getComputedStyle(image).animationName,
      getComputedStyle(image).animationDuration,
      getComputedStyle(image).animationTimingFunction,
      getComputedStyle(image).animationIterationCount,
    ]);
}

for (const viewport of VIEWPORTS) {
  test(`the Battle faces two breathing class heroes off in the centre, controls on top, Balo zones 448×448 at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    const classIcon = page.locator('button[data-class-code="TECH"] img');
    await expect(classIcon).toHaveAttribute('src', 'assets/sprites/TECH.webp');
    await page.locator('button[data-class-code="TECH"]').click();
    await page.getByTestId('play-now-button').click();
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    const battle = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/runs\/[0-9a-f-]{36}\/battles$/.test(response.url()),
    );
    await startFight(page);
    const reply: { events: [{ type: 'BattleStarted'; rightHero: { classCode: string } }] } = await (
      await battle
    ).json();
    const [started] = reply.events;
    expect(started.type).toBe('BattleStarted');
    await expect(page.getByTestId('arena-screen')).toHaveAttribute('data-state', 'PLAYING');

    const left = page.locator('[data-testid="hero-character"][data-side="LEFT"]');
    const right = page.locator('[data-testid="hero-character"][data-side="RIGHT"]');
    await expect(left.getByRole('img')).toHaveAttribute('src', 'assets/sprites/heroes/TECH.webp');
    await expect(right.getByRole('img')).toHaveAttribute(
      'src',
      `assets/sprites/heroes/${started.rightHero.classCode}.webp`,
    );
    for (const hero of [left, right]) {
      const size = await hero
        .getByRole('img')
        .evaluate((image: HTMLImageElement) => [
          image.naturalWidth,
          image.naturalHeight,
          getComputedStyle(image).imageRendering,
        ]);
      expect(size).toEqual([HERO.width, HERO.height, 'pixelated']);
    }

    const mirror = async (hero: Locator) =>
      hero.evaluate((element) => {
        const { scale, transform } = getComputedStyle(element);
        const scaleX = scale === 'none' ? 1 : Number(scale.split(' ')[0]);
        const transformX = transform === 'none' ? 1 : new DOMMatrix(transform).a;
        return scaleX * transformX;
      });
    expect(await mirror(left)).toBe(1);
    expect(await mirror(right)).toBe(-1);

    const panels = page.getByTestId('hero-panel');
    const boxes = {
      leftHero: await rectOf(left),
      rightHero: await rectOf(right),
      leftPanel: await rectOf(panels.nth(0)),
      rightPanel: await rectOf(panels.nth(1)),
    };
    for (const hero of [boxes.leftHero, boxes.rightHero]) {
      expect([hero.width, hero.height]).toEqual([HERO.width, HERO.height]);
    }
    for (const panel of [boxes.leftPanel, boxes.rightPanel]) {
      expect(panel.width).toBeLessThanOrEqual(MAX_PANEL_WIDTH);
    }
    const all = Object.entries(boxes);
    for (const [name, box] of all) {
      expect(
        box.left >= 0 &&
          box.top >= 0 &&
          box.right <= viewport.width &&
          box.bottom <= viewport.height,
        `${name} inside the viewport`,
      ).toBe(true);
    }
    const shade = page.getByTestId('cooldown-shade').first();
    await expect(shade).toBeAttached();
    const composite = await shade.evaluate((element, reference) => {
      const canvas = document.createElement('canvas');
      canvas.width = 1;
      canvas.height = 1;
      const context = canvas.getContext('2d', { willReadFrequently: true });
      if (context === null) throw new Error('no 2d canvas');
      const over = (backdrop: string, color: string) => {
        context.fillStyle = backdrop;
        context.fillRect(0, 0, 1, 1);
        context.fillStyle = color;
        context.fillRect(0, 0, 1, 1);
        return [...context.getImageData(0, 0, 1, 1).data];
      };
      const shadeColor = getComputedStyle(element).backgroundColor;
      return ['#000', '#fff'].map((backdrop) => [
        over(backdrop, shadeColor),
        over(backdrop, reference),
      ]);
    }, COOLDOWN_SHADE);
    for (const [shown, expected] of composite) expect(shown).toEqual(expected);
    for (const [i, [nameA, a]] of all.entries()) {
      for (const [nameB, b] of all.slice(i + 1)) {
        expect(overlaps(a, b), `${nameA} overlaps ${nameB}`).toBe(false);
      }
    }

    const breaths: (readonly string[])[] = [];
    for (const speed of SPEEDS) {
      await page.getByTestId(`speed-${speed}`).click();
      await expect(page.getByTestId(`speed-${speed}`)).toHaveAttribute('aria-pressed', 'true');
      breaths.push(await breathOf(left), await breathOf(right));
    }
    const [first] = breaths;
    expect(first[0]).toBe('hero-breathe');
    expect(first[1]).toBe(BREATH_DURATION);
    expect(first[2]).toMatch(/^steps\(/);
    expect(first[3]).toBe('infinite');
    expect(breaths.every((breath) => breath.join() === first.join())).toBe(true);

    mkdirSync(EVIDENCE_DIR, { recursive: true });
    await page.screenshot({
      path: join(EVIDENCE_DIR, `battle-${viewport.width}x${viewport.height}.png`),
    });
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    const stage = await rectOf(page.getByTestId('arena-screen'));
    const local = (rect: Rect) => ({
      left: rect.left - stage.left,
      top: rect.top - stage.top,
      right: rect.right - stage.left,
      bottom: rect.bottom - stage.top,
    });
    const controls = local(await rectOf(page.getByTestId('battle-controls')));
    expect([controls.top, controls.bottom]).toEqual([8, 56]);
    for (const child of await page.getByTestId('battle-controls').locator('*').all()) {
      if (await child.isVisible())
        expect(local(await rectOf(child)).bottom).toBeLessThan(CONTROLS_FLOOR_Y);
    }
    const centreX = (rect: Rect) => (local(rect).left + local(rect).right) / 2;
    const settled = {
      leftHero: await rectOf(left),
      rightHero: await rectOf(right),
      leftPanel: await rectOf(panels.nth(0)),
      rightPanel: await rectOf(panels.nth(1)),
    };
    expect([centreX(settled.leftHero), centreX(settled.rightHero)]).toEqual([544, 736]);
    for (const hero of [settled.leftHero, settled.rightHero]) {
      expect(centreX(hero)).toBeGreaterThanOrEqual(HERO_CENTRE_BAND.left);
      expect(centreX(hero)).toBeLessThanOrEqual(HERO_CENTRE_BAND.right);
      expect([local(hero).top, local(hero).bottom]).toEqual([216, 456]);
    }
    const zones = page.getByTestId('arena-backpack-zone');
    expect(
      await Promise.all(
        [zones.nth(0), zones.nth(1)].map(async (zone) => local(await rectOf(zone))),
      ),
    ).toEqual([
      { left: 16, top: 64, right: 464, bottom: 512 },
      { left: 816, top: 64, right: 1264, bottom: 512 },
    ]);
    expect(BACKPACK_ZONE.width * BACKPACK_ZONE.height).toBeGreaterThan(592 * 316);
    expect(BACKPACK_ZONE.height).toBeGreaterThan(316);
    expect([local(settled.leftPanel), local(settled.rightPanel)]).toEqual([
      { left: 16, top: 520, right: 446, bottom: 712 },
      { left: 834, top: 520, right: 1264, bottom: 712 },
    ]);
    const cellPx = Number(
      await page.getByTestId('arena-backpack').first().getAttribute('data-cell-px'),
    );
    expect(BATTLE_CELL_PX).toContain(cellPx);
    for (const backpack of await page.getByTestId('arena-backpack').all()) {
      expect(Number(await backpack.getAttribute('data-cell-px'))).toBe(cellPx);
      const zone = await rectOf(backpack.locator('xpath=../..'));
      const own = await rectOf(backpack);
      expect(own.left - zone.left).toBe(zone.right - own.right);
      expect(own.top - zone.top).toBe(zone.bottom - own.bottom);
    }
    for (const pocket of await page.getByTestId('arena-pocket').all()) {
      const { width, height } = await rectOf(pocket);
      expect([width, height]).toEqual([cellPx, cellPx]);
    }
    expect(errors).toEqual([]);
  });
}
test('every buff and debuff icon on the Hero panels explains itself on focus and on hover', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const golden = goldenBattle();
  await page.route(/\/api\/runs\/[0-9a-f-]{36}\/battles$/, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await startFight(page);
  const icons = page.getByTestId('status-icon');
  await expect(icons).toHaveCount(GOLDEN_STATUS_ICONS);
  const holder = (icon: Locator) => icon.locator('xpath=..');
  const first = icons.first();
  await first.hover({ force: true });
  await expect(holder(first).getByTestId('status-tooltip')).toBeVisible();
  await page.mouse.move(0, 0);
  await expect(holder(first).getByTestId('status-tooltip')).toBeHidden();
  for (const icon of await icons.all()) {
    const type = await icon.getAttribute('data-status');
    const tooltip = holder(icon).getByTestId('status-tooltip');
    await expect(icon).toHaveAttribute('tabindex', '0');
    await icon.focus();
    await expect(tooltip).toBeVisible();
    await expect(tooltip).toHaveAttribute('data-status', type ?? '');
    const [name, stacks] = await holder(icon).evaluate((element) =>
      ['status-tooltip-name', 'status-stacks'].map((testId) =>
        element.querySelector(`[data-testid="${testId}"]`)?.textContent?.trim(),
      ),
    );
    expect(name).toBe(`${type} ×${stacks}`);
    await expect(tooltip.getByTestId('status-tooltip-rule')).not.toBeEmpty();
    await icon.blur();
  }
  expect(errors).toEqual([]);
});
test('the Battle draws Bag cells from the stitched fabric atlas of the Shop and status stacks at 20px', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const golden = goldenBattle();
  await page.route(/\/api\/runs\/[0-9a-f-]{36}\/battles$/, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await startFight(page);
  await expect(page.getByTestId('status-icon')).toHaveCount(GOLDEN_STATUS_ICONS);
  for (const stacks of await page.getByTestId('status-stacks').all()) {
    await expect(stacks).toHaveCSS('font-size', STACK_FONT_SIZE);
  }
  const catalog: { bags: { code: string; classPool: string }[] } = await (
    await page.request.get('/api/catalog')
  ).json();
  const poolOf = new Map(catalog.bags.map(({ code, classPool }) => [code, classPool]));
  const backpacks = await page.getByTestId('arena-backpack').all();
  expect(backpacks).toHaveLength(2);
  for (const backpack of backpacks) {
    const cellPx = Number(await backpack.getAttribute('data-cell-px'));
    expect(BATTLE_CELL_PX).toContain(cellPx);
    const pockets = await backpack.getByTestId('arena-pocket').evaluateAll((cells) =>
      cells.map((cell) => {
        const { left, top } = cell.getBoundingClientRect();
        const style = getComputedStyle(cell);
        return {
          bagId: cell.getAttribute('data-bag-id'),
          bagCode: cell.getAttribute('data-bag-code') ?? '',
          left,
          top,
          image: style.backgroundImage,
          position: style.backgroundPosition,
          size: style.backgroundSize,
          rendering: style.imageRendering,
        };
      }),
    );
    expect(pockets.length).toBeGreaterThan(0);
    for (const pocket of pockets) {
      const sameBag = (dx: number, dy: number, bit: number) =>
        pockets.some(
          (other) =>
            other.bagId === pocket.bagId &&
            other.left === pocket.left + dx * cellPx &&
            other.top === pocket.top + dy * cellPx,
        )
          ? bit
          : 0;
      const mask = sameBag(0, -1, 1) + sameBag(1, 0, 2) + sameBag(0, 1, 4) + sameBag(-1, 0, 8);
      const pool = poolOf.get(pocket.bagCode)?.toLowerCase();
      expect(pool).toBeDefined();
      expect(pocket.image).toMatch(new RegExp(`/assets/ui/pocket-patch-${pool}\\.webp"\\)$`));
      expect(pocket.size).toBe(`${4 * cellPx}px ${4 * cellPx}px`);
      expect(pocket.position).toBe(`${-(mask % 4) * cellPx}px ${-Math.floor(mask / 4) * cellPx}px`);
      expect(pocket.rendering).toBe('pixelated');
    }
  }
  expect(errors).toEqual([]);
});
