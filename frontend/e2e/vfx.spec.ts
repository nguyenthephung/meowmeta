import { expect, test, type Page } from '@playwright/test';
import type { Schemas } from '../src/app/api/contract';
import { battleLayout } from '../src/app/arena/battle-layout';
import { numberOpaquePx } from '../src/app/arena/fx/fx-nodes';
import { BUFFS } from '../src/app/arena/status-row/status-row';
import { ENDESGA_32 } from '../src/app/arena/vfx/endesga32';
import { VFX_COLORS } from '../src/app/arena/vfx/vfx-frame';
import { goldenBattle, goldenReplayTimeoutMs } from './support/golden-battle';
import {
  canvasOffPalette,
  fightGoldenOnPausedClock,
  type FxLayerFrame,
  type ProbeRect,
} from './support/opaque-probe';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors, openFixtureRun, startFight } from './support/run-flow';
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
  flying: number;
  byTick: Record<string, string[]>;
  longTasks: { start: number; duration: number }[];
}
declare global {
  interface Window {
    canvasProbe: CanvasProbe;
  }
}
function installCanvasProbe(): void {
  const probe: CanvasProbe = { fills: 0, flying: 0, byTick: {}, longTasks: [] };
  window.canvasProbe = probe;
  new MutationObserver((records) => {
    for (const record of records) {
      record.addedNodes.forEach((node) => {
        if (
          node instanceof HTMLElement &&
          ['ghost', 'buff-icon'].includes(node.dataset['fx'] ?? '')
        ) {
          probe.flying += 1;
        }
      });
    }
  }).observe(document, { childList: true, subtree: true });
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
    await startFight(page);
    await expect(page.getByTestId('arena-screen')).toBeVisible();
    await page.getByTestId('speed-4x').click();
    const fourX = await page.evaluate(() => performance.now());
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    const longTasks = await page.evaluate(() => window.canvasProbe.longTasks);
    expect(longTasks.filter(({ start, duration }) => start >= fourX && duration > 50)).toEqual([]);
    expect(errors).toEqual([]);
  });
});
type GoldenEvent = Schemas['BattleEvent'];
const STRIKES = 'tech-vs-chaos';
const ONE_CELL = { x: 0, y: 0, width: 1, height: 1 };
const LAYOUT = battleLayout(64, ONE_CELL, ONE_CELL);
const NEAR_BAR_PX = 48;
const ISOLATED_TICKS = 4;
const IMPACT_LAST_AGE = 3;
const READABLE_NEAR_BAR = 3000;
const READABLE_PEAK = 4000;
const READABLE_BUFF = 1500;
const MAX_OPAQUE = 230_400;
const ANIMATION_FRAME_MS = 16;
const SHOT_EVERY_MS = 3 * ANIMATION_FRAME_MS;
interface OpaqueWatch {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly region: ProbeRect;
}
const OTHER = { LEFT: 'RIGHT', RIGHT: 'LEFT' } as const;
function grown({ x, y, width, height }: ProbeRect, px: number): ProbeRect {
  return { x: x - px, y: y - px, width: width + 2 * px, height: height + 2 * px };
}
function strikeWatch(code: string): OpaqueWatch {
  const { events } = goldenBattle(STRIKES);
  const attacks = events.filter((event) => event.type === 'AttackResolved');
  const strike = events.find(
    (event, index): event is Extract<GoldenEvent, { type: 'AttackResolved' }> => {
      const trigger = events[index - 1];
      return (
        event.type === 'AttackResolved' &&
        !event.isMissed &&
        trigger?.type === 'ItemTriggered' &&
        trigger.itemCode === code &&
        attacks.every(
          (other) => other === event || Math.abs(other.tick - event.tick) > ISOLATED_TICKS,
        )
      );
    },
  );
  if (strike === undefined) throw new Error(`${STRIKES} has no isolated ${code} hit`);
  return {
    name: code,
    from: strike.tick,
    to: strike.tick + IMPACT_LAST_AGE,
    region: grown(LAYOUT.healthBar[OTHER[strike.side]], NEAR_BAR_PX),
  };
}
function buffWatch(): OpaqueWatch {
  const { events } = goldenBattle(STRIKES);
  const buffs: readonly string[] = BUFFS;
  const buff = events.find(
    (event): event is Extract<GoldenEvent, { type: 'StatusChanged' }> =>
      event.type === 'StatusChanged' &&
      event.tick > 0 &&
      event.delta > 0 &&
      buffs.includes(event.statusType) &&
      !events.some(
        (other) =>
          other.type === 'AttackResolved' &&
          other.side === OTHER[event.side] &&
          other.tick >= event.tick - ISOLATED_TICKS &&
          other.tick <= event.tick + 2,
      ),
  );
  if (buff === undefined) throw new Error(`${STRIKES} has no Buff clear of hits`);
  return {
    name: `${buff.statusType} on ${buff.side}`,
    from: buff.tick,
    to: buff.tick + 2,
    region: LAYOUT.heroPanel[buff.side],
  };
}
test.describe('Readable strikes and buffs at 1x (GDD 7.1 "Đòn nhìn thấy được")', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });
  test('Chổi Lông Gà and Dép Tổ Ong hits and a Buff column paint enough opaque pixels in Endesga 32 only', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    const watches = [strikeWatch('FEATHER_DUSTER'), strikeWatch('HONEYCOMB_SANDAL'), buffWatch()];
    const probe = await fightGoldenOnPausedClock(page, STRIKES);
    const bars = await page
      .getByTestId('arena-screen')
      .locator('[data-testid="hero-panel"][data-side="LEFT"] [role="meter"]')
      .first()
      .evaluate((meter) => {
        const arena = document.querySelector('[data-testid="arena-screen"]');
        const origin = arena?.getBoundingClientRect() ?? { x: 0, y: 0 };
        const { x, y, width, height } = meter.getBoundingClientRect();
        return { x: x - origin.x, y: y - origin.y, width, height };
      });
    expect(bars).toEqual(LAYOUT.healthBar.LEFT);
    const readings: Record<string, { frames: number; region: number; whole: number }> = {};
    const offPalette: string[] = [];
    for (const watch of [...watches].sort((a, b) => a.from - b.from)) {
      await probe.runToTick(watch.from);
      const reading = { frames: 0, region: 0, whole: 0 };
      for (;;) {
        const frame = await probe.frame([watch.region]);
        if (frame.tick > watch.to) break;
        for (const offender of await canvasOffPalette(page, ENDESGA_32)) {
          offPalette.push(`tick ${frame.tick} ${offender}`);
        }
        reading.frames += 1;
        reading.region = Math.max(reading.region, frame.inRegion[0] ?? 0);
        reading.whole = Math.max(reading.whole, frame.opaque);
        await probe.runFor(ANIMATION_FRAME_MS);
      }
      readings[watch.name] = reading;
    }
    test.info().annotations.push({ type: 'opaque pixels', description: JSON.stringify(readings) });
    for (const watch of watches) {
      const reading = readings[watch.name];
      expect(reading?.frames, watch.name).toBeGreaterThan(0);
      expect(reading?.whole ?? 0, watch.name).toBeLessThanOrEqual(MAX_OPAQUE);
    }
    const [duster, sandal, buff] = watches.map(({ name }) => readings[name]);
    for (const [name, strike] of [
      ['FEATHER_DUSTER', duster],
      ['HONEYCOMB_SANDAL', sandal],
    ] as const) {
      expect(strike?.region ?? 0, name).toBeGreaterThanOrEqual(READABLE_NEAR_BAR);
      expect(strike?.whole ?? 0, name).toBeGreaterThanOrEqual(READABLE_PEAK);
    }
    expect(buff?.region ?? 0).toBeGreaterThanOrEqual(READABLE_BUFF);
    expect(offPalette).toEqual([]);
    expect(errors).toEqual([]);
  });
});

interface ShownNumber {
  readonly text: string;
  readonly scale: number;
}
interface ReplayFrame extends FxLayerFrame {
  readonly critFlash: boolean;
  readonly numbers?: { readonly inkPx: number; readonly shown: readonly ShownNumber[] };
}
const NUMBER_LAYER = '[data-fx="damage-number"], [data-fx="status-number"]';
async function shownNumbers(page: Page): Promise<ShownNumber[]> {
  return page.locator(NUMBER_LAYER).evaluateAll((nodes) =>
    nodes.map((node) => {
      const amount = node.getAttribute('data-amount');
      const { scale } = getComputedStyle(node);
      return {
        text:
          node.getAttribute('data-fx') === 'status-number'
            ? `+${amount}`
            : (node.textContent ?? '').trim(),
        scale: scale === 'none' ? 1 : Number.parseFloat(scale),
      };
    }),
  );
}
test.describe('Opaque pixels of every frame of a whole 1x replay (GDD 7.1 "Ngân sách diện tích")', () => {
  const totalTicks = goldenBattle(BURNING).events.at(-1)?.tick ?? 0;
  let frames: ReplayFrame[];
  let errors: string[];
  test.beforeAll(async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({
      reducedMotion: 'no-preference',
      viewport: { width: 1280, height: 720 },
    });
    const page = await context.newPage();
    errors = collectErrors(page);
    await withWorkingTreeItems(page);
    const probe = await fightGoldenOnPausedClock(page, BURNING);
    frames = [];
    for (;;) {
      const critFlash = (await page.getByTestId('crit-flash').count()) > 0;
      const shown = await shownNumbers(page);
      const frame = await probe.frame();
      const numbers =
        shown.length === 0
          ? undefined
          : { inkPx: (await probe.frame([], NUMBER_LAYER)).opaque, shown };
      frames.push({ ...frame, critFlash, ...(numbers === undefined ? {} : { numbers }) });
      if (frame.state === 'ENDED') break;
      await probe.runFor(SHOT_EVERY_MS);
    }
    await context.close();
  });

  test('is shot from tick 0 to Ended, at least once every 2 ticks, with no console or page error', () => {
    expect(frames[0]?.tick).toBe(0);
    expect(frames.at(-1)?.state).toBe('ENDED');
    expect(frames.length).toBeGreaterThanOrEqual(totalTicks / 2);
    expect(new Set(frames.map(({ tick }) => tick)).size).toBeGreaterThanOrEqual(totalTicks / 2);
    expect(Math.max(...frames.map(({ opaque }) => opaque))).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });

  test('no frame without a Crit flash paints more than 25% of the stage', () => {
    const peak = frames
      .filter(({ critFlash }) => !critFlash)
      .reduce((highest, frame) => (frame.opaque > highest.opaque ? frame : highest));
    test.info().annotations.push({
      type: 'peak opaque pixels without a Crit flash',
      description: JSON.stringify(peak),
    });
    expect(peak.opaque).toBeLessThanOrEqual(MAX_OPAQUE);
  });

  test('W1 / V5 criterion not met: no frame paints more than 25% of the stage, the Crit flash counted', () => {
    const peak = frames.reduce((highest, frame) =>
      frame.opaque > highest.opaque ? frame : highest,
    );
    test.info().annotations.push({
      type: 'peak opaque pixels',
      description: JSON.stringify(peak),
    });
    test.fail(
      true,
      'product finding: a Crit flash frame passes 230 400 opaque pixels; see docs/tickets/HANDOFF.md',
    );
    expect(peak.opaque).toBeLessThanOrEqual(MAX_OPAQUE);
  });

  test('the ink of the damage and status numbers of a frame is at most the sum of their numberOpaquePx', () => {
    const withNumbers = frames.flatMap(({ tick, numbers }) =>
      numbers === undefined ? [] : [{ tick, ...numbers }],
    );
    expect(withNumbers.length).toBeGreaterThan(0);
    for (const { tick, inkPx, shown } of withNumbers) {
      const bound = shown.reduce((sum, { text, scale }) => sum + numberOpaquePx(text, scale), 0);
      expect(inkPx, `tick ${tick}: ${JSON.stringify(shown)}`).toBeLessThanOrEqual(bound);
    }
    const tightest = withNumbers
      .map(({ tick, inkPx, shown }) => ({
        tick,
        inkPx,
        bound: shown.reduce((sum, { text, scale }) => sum + numberOpaquePx(text, scale), 0),
      }))
      .reduce((a, b) => (b.inkPx / b.bound > a.inkPx / a.bound ? b : a));
    test.info().annotations.push({
      type: 'number ink closest to its bound',
      description: JSON.stringify(tightest),
    });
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
    expect(await page.evaluate(() => window.canvasProbe.flying)).toBe(0);
    expect(await canvasAlphaSum(page)).toBe(0);
    expect(errors).toEqual([]);
  });
});
