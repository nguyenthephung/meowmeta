import { expect, type Page } from '@playwright/test';
import { OPAQUE_FROM_ALPHA } from '../../src/app/arena/vfx/sprite-copy';
import { goldenBattle, type GoldenName } from './golden-battle';
import { startFight } from './run-flow';

export interface ProbeRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface FxLayerFrame {
  readonly tick: number;
  readonly state: string;
  readonly opaque: number;
  readonly translucent: number;
  readonly inRegion: readonly number[];
}
export interface FxLayerProbe {
  frame(regions?: readonly ProbeRect[], layer?: string): Promise<FxLayerFrame>;
  runFor(ms: number): Promise<void>;
  runToTick(tick: number): Promise<void>;
}

const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const STAGE = { width: 1280, height: 720 };
const CLOCK_FRAME_MS = 16;
const PAUSE_LEAD_MS = 1000;
const ARENA_WAIT_FRAMES = 400;
type Backdrop = 'black' | 'white';
export const DOM_FX_LAYER = '[data-fx], [data-fx] *, mm-crit-flash *';
export const WHOLE_FX_LAYER = `[data-testid="vfx-canvas"], ${DOM_FX_LAYER}`;

function isolateLayer({ layer, backdrop }: { layer: string; backdrop: string | undefined }): void {
  const id = 'fx-layer-probe';
  document.getElementById(id)?.remove();
  if (backdrop === undefined) return;
  const style = document.createElement('style');
  style.id = id;
  style.textContent = `
    html, body { background: ${backdrop} !important; }
    body * { visibility: hidden !important; }
    ${layer
      .split(',')
      .map((selector) => `body ${selector.trim()}`)
      .join(', ')} { visibility: visible !important; }
  `;
  document.head.append(style);
}

interface Shots {
  readonly black: string;
  readonly white: string;
  readonly regions: readonly ProbeRect[];
  readonly width: number;
  readonly height: number;
  readonly opaqueFromAlpha: number;
}

async function countLayerPixels({
  black,
  white,
  regions,
  width,
  height,
  opaqueFromAlpha,
}: Shots): Promise<Pick<FxLayerFrame, 'opaque' | 'translucent' | 'inRegion'>> {
  const pixelsOf = async (base64: string) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const context = new OffscreenCanvas(width, height).getContext('2d');
    if (context === null) throw new Error('no 2D context to decode a screenshot');
    context.drawImage(bitmap, 0, 0);
    return context.getImageData(0, 0, width, height).data;
  };
  const [onBlack, onWhite] = await Promise.all([pixelsOf(black), pixelsOf(white)]);
  let opaque = 0;
  let translucent = 0;
  const inRegion = regions.map(() => 0);
  for (let i = 0, pixel = 0; i < onBlack.length; i += 4, pixel++) {
    const showsThrough = Math.max(
      (onWhite[i] ?? 0) - (onBlack[i] ?? 0),
      (onWhite[i + 1] ?? 0) - (onBlack[i + 1] ?? 0),
      (onWhite[i + 2] ?? 0) - (onBlack[i + 2] ?? 0),
    );
    const alpha = 255 - showsThrough;
    if (alpha <= 0) continue;
    if (alpha < opaqueFromAlpha) {
      translucent++;
      continue;
    }
    opaque++;
    const x = pixel % width;
    const y = Math.floor(pixel / width);
    regions.forEach((region, k) => {
      if (
        x >= region.x &&
        x < region.x + region.width &&
        y >= region.y &&
        y < region.y + region.height
      ) {
        inRegion[k] = (inRegion[k] ?? 0) + 1;
      }
    });
  }
  return { opaque, translucent, inRegion };
}

export async function fightGoldenOnPausedClock(
  page: Page,
  name: GoldenName,
): Promise<FxLayerProbe> {
  expect(page.viewportSize()).toEqual(STAGE);
  const golden = goldenBattle(name);
  const decoder = await page.context().newPage();
  await page.bringToFront();
  await page.clock.install();
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    await page.clock.pauseAt((await page.evaluate(() => Date.now())) + PAUSE_LEAD_MS);
    return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await startFight(page);
  const arena = page.getByTestId('arena-screen');
  for (let frame = 0; frame < ARENA_WAIT_FRAMES && (await arena.count()) === 0; frame++) {
    await page.clock.runFor(CLOCK_FRAME_MS);
  }
  await expect(arena).toBeVisible();
  const tickNow = async () => Number(await arena.getAttribute('data-tick'));
  const shot = async (layer: string, backdrop: Backdrop) => {
    await page.evaluate(isolateLayer, { layer, backdrop });
    return (await page.screenshot({ type: 'png' })).toString('base64');
  };
  return {
    runFor: (ms) => page.clock.runFor(ms),
    async runToTick(tick) {
      while ((await tickNow()) < tick) {
        if ((await arena.getAttribute('data-state')) === 'ENDED') {
          throw new Error(`the replay ended before tick ${tick}`);
        }
        await page.clock.runFor(CLOCK_FRAME_MS);
      }
    },
    async frame(regions = [], layer = WHOLE_FX_LAYER) {
      const black = await shot(layer, 'black');
      const white = await shot(layer, 'white');
      await page.evaluate(isolateLayer, { layer, backdrop: undefined });
      const counted = await decoder.evaluate(countLayerPixels, {
        black,
        white,
        regions,
        ...STAGE,
        opaqueFromAlpha: OPAQUE_FROM_ALPHA,
      });
      return {
        tick: await tickNow(),
        state: (await arena.getAttribute('data-state')) ?? '',
        ...counted,
      };
    },
  };
}

export async function canvasOffPalette(page: Page, palette: readonly string[]): Promise<string[]> {
  return page.getByTestId('vfx-canvas').evaluate((canvas, colours) => {
    if (!(canvas instanceof HTMLCanvasElement)) throw new Error('vfx-canvas is not a canvas');
    const context = canvas.getContext('2d');
    if (context === null) throw new Error('vfx-canvas has no 2D context');
    const allowed = new Set(colours.map((hex) => Number.parseInt(hex.slice(1), 16)));
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    const offenders: string[] = [];
    for (let i = 0; i < data.length && offenders.length < 8; i += 4) {
      const alpha = data[i + 3] ?? 0;
      if (alpha === 0) continue;
      const rgb = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
      if (alpha === 255 && allowed.has(rgb)) continue;
      const pixel = i / 4;
      offenders.push(
        `(${pixel % canvas.width}, ${Math.floor(pixel / canvas.width)}) #${rgb.toString(16).padStart(6, '0')} alpha ${alpha}`,
      );
    }
    return offenders;
  }, palette);
}
