import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator } from '@playwright/test';
import { goldenBattle } from './support/golden-battle';
import { collectErrorsWithImages } from './support/page-errors';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const HERO = { width: 160, height: 240 } as const;
const MAX_PANEL_WIDTH = 430;
const BREATH_DURATION = '1.2s';
const SPEEDS = ['1x', '2x', '4x'] as const;
const GOLDEN_STATUS_ICONS = 2;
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
  test(`the Battle shows two breathing class heroes beside the Hero panels at ${viewport.width}×${viewport.height}`, async ({
    page,
  }) => {
    const errors = collectErrorsWithImages(page);
    await page.setViewportSize(viewport);
    await page.goto('/');
    const classIcon = page.locator('button[data-class-code="TECH"] img');
    await expect(classIcon).toHaveAttribute('src', 'assets/sprites/TECH.png');
    await page.locator('button[data-class-code="TECH"]').click();
    await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
    const battle = page.waitForResponse(
      (response) =>
        response.request().method() === 'POST' &&
        /\/api\/runs\/[0-9a-f-]{36}\/battles$/.test(response.url()),
    );
    await page.getByTestId('fight-button').click();
    const reply: { events: [{ type: 'BattleStarted'; rightHero: { classCode: string } }] } = await (
      await battle
    ).json();
    const [started] = reply.events;
    expect(started.type).toBe('BattleStarted');
    await expect(page.getByTestId('arena-screen')).toHaveAttribute('data-state', 'PLAYING');

    const left = page.locator('[data-testid="hero-character"][data-side="LEFT"]');
    const right = page.locator('[data-testid="hero-character"][data-side="RIGHT"]');
    await expect(left.getByRole('img')).toHaveAttribute('src', 'assets/sprites/heroes/TECH.png');
    await expect(right.getByRole('img')).toHaveAttribute(
      'src',
      `assets/sprites/heroes/${started.rightHero.classCode}.png`,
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
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await page.getByTestId('fight-button').click();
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
