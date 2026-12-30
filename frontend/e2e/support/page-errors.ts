import type { Page, Request } from '@playwright/test';
import { collectErrors } from './run-flow';
/**
 * Console and page errors plus every failed image, except loads the main frame cancelled by navigating away.
 * Chromium reports those `net::ERR_ABORTED` failures before `framenavigated`, so navigations are counted when the main-frame navigation request starts.
 */
export function collectErrorsWithImages(page: Page): string[] {
  const errors = collectErrors(page);
  let navigations = 0;
  const navigationsAtStart = new WeakMap<Request, number>();
  page.on('request', (request) => {
    if (request.isNavigationRequest() && request.frame() === page.mainFrame()) navigations += 1;
    if (request.resourceType() === 'image') navigationsAtStart.set(request, navigations);
  });
  page.on('response', (response) => {
    if (response.request().resourceType() === 'image' && response.status() >= 400) {
      errors.push(`image ${response.status()}: ${response.url()}`);
    }
  });
  page.on('requestfailed', (request) => {
    if (request.resourceType() !== 'image') return;
    const started = navigationsAtStart.get(request);
    const abortedByNavigation =
      request.failure()?.errorText === 'net::ERR_ABORTED' &&
      started !== undefined &&
      navigations > started;
    if (!abortedByNavigation) errors.push(`image failed: ${request.url()}`);
  });
  return errors;
}
