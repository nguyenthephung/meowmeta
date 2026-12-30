import { expect, test, type Page } from '@playwright/test';
import { collectErrors } from './support/run-flow';
import { withWorkingTreeItems, workingTreeItems } from './support/working-tree-catalog';

const SAMPLES = ['POP_CAT', 'HONEYCOMB_SANDAL', 'PIGGY_BANK'] as const;

interface FxProbe {
  fills: number;
  starts: number;
}
declare global {
  interface Window {
    fxProbe: FxProbe;
  }
}
function installFxProbe(): void {
  const probe: FxProbe = { fills: 0, starts: 0 };
  window.fxProbe = probe;
  const fillRect = CanvasRenderingContext2D.prototype.fillRect;
  CanvasRenderingContext2D.prototype.fillRect = function (
    this: CanvasRenderingContext2D,
    ...args: Parameters<CanvasRenderingContext2D['fillRect']>
  ) {
    probe.fills += 1;
    return fillRect.apply(this, args);
  };
  for (const Source of [AudioScheduledSourceNode, AudioBufferSourceNode]) {
    const start = Source.prototype.start;
    Source.prototype.start = function (
      this: AudioScheduledSourceNode,
      ...args: Parameters<AudioScheduledSourceNode['start']>
    ) {
      probe.starts += 1;
      return start.apply(this, args);
    };
  }
}
const probe = (page: Page) => page.evaluate(() => ({ ...window.fxProbe }));
const itemButton = (page: Page, code: string) =>
  page.locator(`[data-testid="fx-preview-item"][data-item-code="${code}"]`);

async function openPreview(page: Page): Promise<void> {
  await page.addInitScript(installFxProbe);
  await withWorkingTreeItems(page);
  await page.goto('/dev/fx');
  await expect(page.getByTestId('fx-preview-item')).toHaveCount(workingTreeItems().length);
}

test.describe('fx preview page with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('lists every catalog item, and clicking 3 samples draws on the canvas and starts a voice', async ({
    page,
  }) => {
    const errors = collectErrors(page);
    await openPreview(page);
    const codes = await page
      .getByTestId('fx-preview-item')
      .evaluateAll((buttons) => buttons.map((button) => button.getAttribute('data-item-code')));
    expect(codes).toEqual(workingTreeItems().map(({ code }) => code));
    for (const code of SAMPLES) {
      const before = await probe(page);
      await itemButton(page, code).click();
      await expect(itemButton(page, code)).toHaveAttribute('aria-pressed', 'true');
      await expect(page.getByTestId('fx-preview-detail')).not.toBeEmpty();
      await expect.poll(async () => (await probe(page)).fills).toBeGreaterThan(before.fills);
      await expect.poll(async () => (await probe(page)).starts).toBeGreaterThan(before.starts);
    }
    expect(errors).toEqual([]);
  });
  test('muted, a click draws but starts 0 voices', async ({ page }) => {
    const errors = collectErrors(page);
    await page.addInitScript(() => localStorage.setItem('meowmeta.sfx', 'off'));
    await openPreview(page);
    await itemButton(page, 'POP_CAT').click();
    await expect.poll(async () => (await probe(page)).fills).toBeGreaterThan(0);
    expect((await probe(page)).starts).toBe(0);
    expect(errors).toEqual([]);
  });
});

test.describe('fx preview page with reduced motion', () => {
  test.use({ reducedMotion: 'reduce' });
  test('a click starts a voice and draws 0 particles', async ({ page }) => {
    const errors = collectErrors(page);
    await openPreview(page);
    await itemButton(page, 'HONEYCOMB_SANDAL').click();
    await expect.poll(async () => (await probe(page)).starts).toBeGreaterThan(0);
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        ),
    );
    expect((await probe(page)).fills).toBe(0);
    expect(errors).toEqual([]);
  });
});
