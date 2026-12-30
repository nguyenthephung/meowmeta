import type { Page } from '@playwright/test';

export async function settleFiniteAnimations(page: Page): Promise<void> {
  await page.evaluate(async () => {
    await document.fonts.ready;
    const finite = document
      .getAnimations()
      .filter((animation) => animation.effect?.getTiming().iterations !== Infinity);
    const ignoreCancelledAnimation = (reason: unknown) => {
      if (reason instanceof DOMException && reason.name === 'AbortError') return;
      throw reason;
    };
    await Promise.all(
      finite.map((animation) => animation.finished.catch(ignoreCancelledAnimation)),
    );
  });
}
