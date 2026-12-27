import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { expect, test, type Locator, type Page } from '@playwright/test';

const VIEWPORTS = [
  { width: 1280, height: 720 },
  { width: 1440, height: 900 },
] as const;
const HERO = { width: 160, height: 240 } as const;
const MAX_PANEL_WIDTH = 430;
const BREATH_DURATION = '1.2s';
const SPEEDS = ['1x', '2x', '4x'] as const;
const EVIDENCE_DIR = join(__dirname, '..', '..', '.verify', 'phase-4.5', 'T3');

interface Rect {
  readonly left: number;
  readonly top: number;
  readonly right: number;
  readonly bottom: number;
  readonly width: number;
  readonly height: number;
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
  page.on('requestfailed', (request) => {
    if (request.resourceType() === 'image') errors.push(`image failed: ${request.url()}`);
  });
  return errors;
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
    const errors = collectErrors(page);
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
