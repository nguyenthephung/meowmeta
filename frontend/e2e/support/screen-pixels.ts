import type { Page } from '@playwright/test';
export interface Clip {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
/** Colours of a clip of the rendered page as `#rrggbb`, row by row from its top-left pixel. */
export async function screenPixels(page: Page, clip: Clip): Promise<string[]> {
  const png = (await page.screenshot({ clip })).toString('base64');
  return page.evaluate(async (png) => {
    const image = new Image();
    image.src = `data:image/png;base64,${png}`;
    await image.decode();
    const context = new OffscreenCanvas(image.width, image.height).getContext('2d');
    if (context === null) throw new Error('no 2D context to read a screenshot');
    context.drawImage(image, 0, 0);
    const { data } = context.getImageData(0, 0, image.width, image.height);
    const colours: string[] = [];
    for (let i = 0; i < data.length; i += 4) {
      const rgb = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
      colours.push(`#${rgb.toString(16).padStart(6, '0')}`);
    }
    return colours;
  }, png);
}
