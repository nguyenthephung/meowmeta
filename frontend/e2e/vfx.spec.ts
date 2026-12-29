import { expect, test, type Page } from '@playwright/test';
import { VFX_COLORS } from '../src/app/arena/vfx/vfx-frame';
import { goldenBattle, goldenReplayTimeoutMs } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors, openFixtureRun } from './support/run-flow';
import { withWorkingTreeItems } from './support/working-tree-catalog';
const BURNING = 'zero-day-vs-supreme-gigachad';
const BURN_TICKS = 8;
const ROUND_18 = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 9,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
} as const;
interface CanvasProbe {
  fills: number;
  byTick: Record<string, string[]>;
  longTasks: { start: number; duration: number }[];
}
declare global {
  interface Window {
    canvasProbe: CanvasProbe;
  }
}
function installCanvasProbe(): void {
  const probe: CanvasProbe = { fills: 0, byTick: {}, longTasks: [] };
  window.canvasProbe = probe;
  const fillRect = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function (
    this: CanvasRenderingContext2D,
    ...args: Parameters<CanvasRenderingContext2D['fillRect']>
  ) {
    probe.fills += 1;
    const tick = document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick');
    const colours = (probe.byTick[tick ?? 'none'] ??= []);
    const colour = String(this.fillStyle);
    if (!colours.includes(colour)) colours.push(colour);
    return fillRect.apply(this, args);
  };
  new PerformanceObserver((list) => {
    for (const { startTime, duration } of list.getEntries()) {
      probe.longTasks.push({ start: startTime, duration });
    }
  }).observe({ type: 'longtask', buffered: true });
}
async function canvasAlphaSum(page: Page): Promise<number> {
  return page.getByTestId('vfx-canvas').evaluate(async (canvas: HTMLCanvasElement) => {
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('no 2D context');
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    let sum = 0;
    for (let i = 3; i < data.length; i += 4) sum += data[i] ?? 0;
    return sum;
  });
}
function burnTicks(): number[] {
  return goldenBattle(BURNING).events.flatMap((event) =>
    (event.type === 'StatusChanged' && event.statusType === 'BURN' && event.delta > 0) ||
    (event.type === 'StatusTicked' && event.statusType === 'BURN')
      ? [event.tick]
      : [],
  );
}
test.describe('Canvas VFX with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test.beforeEach(async ({ page }) => {
    await page.addInitScript(installCanvasProbe);
  });
  test('one 1280×720 canvas ignores the pointer, and a BURN tick at 1x draws embers in their colours', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await fightGolden(page, BURNING);
    const canvas = page.getByTestId('vfx-canvas');
    await expect(canvas).toHaveCount(1);
    expect(
      await canvas.evaluate((element: HTMLCanvasElement) => ({
        width: element.width,
        height: element.height,
        pointer: getComputedStyle(element).pointerEvents,
        smoothing: element.getContext('2d')?.imageSmoothingEnabled,
      })),
    ).toEqual({ width: 1280, height: 720, pointer: 'none', smoothing: false });
    await expect(page.getByTestId('battle-ended')).toBeVisible({
      timeout: goldenReplayTimeoutMs(BURNING),
    });
    const probe = await page.evaluate(() => window.canvasProbe);
    const embers: readonly string[] = VFX_COLORS.BURN;
    const burning = burnTicks().flatMap((tick) =>
      Array.from({ length: BURN_TICKS }, (_, age) => probe.byTick[String(tick + age)] ?? []),
    );
    expect(burnTicks().length).toBeGreaterThan(0);
    expect(burning.flat().some((colour) => embers.includes(colour))).toBe(true);
    expect(await canvasAlphaSum(page)).toBe(0);
    expect(errors).toEqual([]);
  });
  test('Skip clears the canvas to a total alpha of 0', async ({ page }) => {
    const errors = collectErrors(page);
    await fightGolden(page, BURNING);
    const [firstBurn] = burnTicks();
    await reachTick(page, (firstBurn ?? 0) + 1);
    expect(await page.evaluate(() => window.canvasProbe.fills)).toBeGreaterThan(0);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(await canvasAlphaSum(page)).toBe(0);
    expect(errors).toEqual([]);
  });
  test('a 4x replay of a Round 18 battle with every item fx has no long task over 50ms', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await openFixtureRun(page, ROUND_18);
    await expect(page.getByTestId('hud-round')).toHaveText('Round 18');
    await page.getByTestId('fight-button').click();
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await page.getByTestId('speed-4x').click();
    const fourX = await page.evaluate(() => performance.now());
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    const longTasks = await page.evaluate(() => window.canvasProbe.longTasks);
    expect(longTasks.filter(({ start, duration }) => start >= fourX && duration > 50)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
test.describe('Canvas VFX with prefers-reduced-motion: reduce', () => {
  test('draws 0 particles, 0 beams and 0 item fx through a whole replay', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await page.addInitScript(installCanvasProbe);
    await fightGolden(page, BURNING);
    await page.getByTestId('speed-4x').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible({
      timeout: goldenReplayTimeoutMs(BURNING),
    });
    expect(await page.evaluate(() => window.canvasProbe.fills)).toBe(0);
    expect(await canvasAlphaSum(page)).toBe(0);
    expect(errors).toEqual([]);
  });
});
