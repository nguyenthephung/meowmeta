import { writeFileSync } from 'node:fs';
import type { Page } from '@playwright/test';
import type { Clip } from './screen-pixels';
import { reachTick } from './golden-fight';
const STRIP_SCALE = 2;
const LABEL_PX = 24;
export interface StripFrame {
  readonly label: string;
  readonly png: string;
}
/** One clip screenshot per tick from `fromTick` to `toTick` of a running replay, labelled with the tick it was taken on. */
export async function captureTicks(
  page: Page,
  clip: Clip,
  fromTick: number,
  toTick: number,
): Promise<StripFrame[]> {
  const frames: StripFrame[] = [];
  for (let tick = fromTick; tick <= toTick; tick++) {
    await reachTick(page, tick, 30_000);
    const png = (await page.screenshot({ clip })).toString('base64');
    frames.push({ label: `tick ${tick}`, png });
  }
  return frames;
}
/** Writes the frames side by side at 2× nearest-neighbour, each under its label, as one PNG. */
export async function saveStrip(
  page: Page,
  frames: readonly StripFrame[],
  path: string,
): Promise<void> {
  const dataUrl = await page.evaluate(
    async ({ frames, scale, labelPx }) => {
      const images = await Promise.all(
        frames.map(async ({ png }) => {
          const image = new Image();
          image.src = `data:image/png;base64,${png}`;
          await image.decode();
          return image;
        }),
      );
      const width = images.reduce((sum, image) => sum + image.width * scale + scale, 0);
      const height = Math.max(...images.map((image) => image.height)) * scale + labelPx;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext('2d');
      if (context === null) throw new Error('no 2D context for a review strip');
      context.imageSmoothingEnabled = false;
      context.fillStyle = '#181425';
      context.fillRect(0, 0, width, height);
      context.fillStyle = '#ead4aa';
      context.font = '16px monospace';
      let x = 0;
      images.forEach((image, k) => {
        context.fillText(frames[k]?.label ?? '', x + 4, 17);
        context.drawImage(image, x, labelPx, image.width * scale, image.height * scale);
        x += image.width * scale + scale;
      });
      return canvas.toDataURL('image/png');
    },
    { frames, scale: STRIP_SCALE, labelPx: LABEL_PX },
  );
  writeFileSync(path, Buffer.from(dataUrl.slice(dataUrl.indexOf(',') + 1), 'base64'));
}
