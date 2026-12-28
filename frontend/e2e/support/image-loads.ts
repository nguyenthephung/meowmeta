import { expect, type Page, type Request } from '@playwright/test';
export type ExpectImagesLoaded = () => Promise<void>;
function nextFrames(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}
function undecodedImages(): string[] {
  return [...document.images]
    .filter((image) => image.currentSrc !== '' && image.naturalWidth === 0)
    .map((image) => image.currentSrc);
}
/** Call before navigating; the returned check waits until no image request is in flight and every sourced <img> decoded. */
export function trackImageLoads(page: Page): ExpectImagesLoaded {
  const inFlight = new Set<Request>();
  page.on('request', (request) => {
    if (request.resourceType() === 'image') inFlight.add(request);
  });
  const settle = (request: Request) => inFlight.delete(request);
  page.on('requestfinished', settle);
  page.on('requestfailed', settle);
  return async () => {
    await page.evaluate(nextFrames);
    await page.waitForFunction(() => [...document.images].every((image) => image.complete));
    await expect
      .poll(() => [...inFlight].map((request) => request.url()), {
        message: 'image requests still loading',
      })
      .toEqual([]);
    expect(await page.evaluate(undecodedImages), 'undecodable <img> sources').toEqual([]);
  };
}
