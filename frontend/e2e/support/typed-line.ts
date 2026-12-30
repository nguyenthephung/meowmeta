import { expect, type Page } from '@playwright/test';
import { graphemesOf, typingMs } from '../../src/app/shop/market/typewriter';
export interface TypedSample {
  readonly atMs: number;
  readonly typed: string;
  readonly untyped: string;
}
export interface TypedLine {
  readonly line: string;
  readonly samples: readonly TypedSample[];
  readonly shownAtMs: number;
  readonly typedInMs: number;
  readonly typingMs: number;
}
const BUBBLE_CLEAR_MS = 8_000;
/** Waits for the shopkeeper bubble to clear, then records its typed and untyped part each time either changes. */
export async function watchTypedLine(page: Page): Promise<void> {
  await expect(page.getByTestId('shopkeeper-bubble')).toHaveText('', { timeout: BUBBLE_CLEAR_MS });
  await page.evaluate(() => {
    const samples: { atMs: number; typed: string; untyped: string }[] = [];
    Object.assign(window, { typedSamples: samples });
    const bubble = document.querySelector('[data-testid="shopkeeper-bubble"]');
    if (bubble === null) throw new Error('the Shop has no shopkeeper-bubble');
    const part = (testId: string) => bubble.querySelector(`[data-testid="${testId}"]`)?.textContent;
    new MutationObserver(() => {
      const typed = part('shopkeeper-typed');
      const untyped = part('shopkeeper-untyped');
      if (typed == null || untyped == null) return;
      samples.push({ atMs: performance.now(), typed, untyped });
    }).observe(bubble, { subtree: true, childList: true, characterData: true });
  });
}
const typedSamples = (page: Page): Promise<TypedSample[]> =>
  page.evaluate(() => Reflect.get(window, 'typedSamples'));
/** Waits for the first line after `watchTypedLine` to be typed out, then returns its samples. */
export async function typedLine(page: Page): Promise<TypedLine> {
  await expect(page.getByTestId('shopkeeper-typed')).not.toHaveText('');
  await expect(page.getByTestId('shopkeeper-untyped')).toHaveText('');
  const line = await page.getByTestId('shopkeeper-typed').innerText();
  const samples = (await typedSamples(page)).filter(
    ({ typed, untyped }) => typed + untyped === line,
  );
  const first = samples[0];
  const whole = samples.find(({ untyped }) => untyped === '');
  if (first === undefined || whole === undefined) throw new Error(`"${line}" was never typed out`);
  return {
    line,
    samples,
    shownAtMs: first.atMs,
    typedInMs: whole.atMs - first.atMs,
    typingMs: typingMs(graphemesOf(line).length),
  };
}
export function shownInWholeGraphemes({ line, samples }: TypedLine): boolean {
  const graphemes = graphemesOf(line);
  return samples.every(
    ({ typed }) => graphemes.slice(0, graphemesOf(typed).length).join('') === typed,
  );
}
