import { expect, type Locator } from '@playwright/test';
export interface DepthLeak {
  readonly ancestor: string;
  readonly property: string;
  readonly value: string;
}
function depthLeaks(target: Element): DepthLeak[] {
  const leaks: DepthLeak[] = [];
  const name = (element: Element): string => {
    const testId = element.getAttribute('data-testid');
    if (testId !== null) return `${element.tagName.toLowerCase()}[data-testid="${testId}"]`;
    const label = element.getAttribute('aria-label');
    if (label !== null) return `${element.tagName.toLowerCase()}[aria-label="${label}"]`;
    return `${element.tagName.toLowerCase()}.${[...element.classList].join('.')}`;
  };
  for (let node = target.parentElement; node !== null; node = node.parentElement) {
    const style = getComputedStyle(node);
    const flat: readonly [string, string, boolean][] = [
      ['transform', style.transform, style.transform === 'none'],
      ['translate', style.translate, style.translate === 'none'],
      ['rotate', style.rotate, style.rotate === 'none'],
      ['scale', style.scale, style.scale === 'none'],
      ['perspective', style.perspective, style.perspective === 'none'],
      ['filter', style.filter, style.filter === 'none'],
      ['contain', style.contain, !/\b(paint|layout|strict|content)\b/.test(style.contain)],
      ['will-change', style.willChange, !/\btransform\b/.test(style.willChange)],
    ];
    for (const [property, value, ok] of flat) {
      if (!ok) leaks.push({ ancestor: name(node), property, value });
    }
  }
  return leaks;
}
/** GDD 7.1 "Mặt phẳng thao tác" (phase-5 R1): no ancestor of a drag or drop target may lift it off z = 0. */
export async function assertFlatAncestors(locator: Locator): Promise<void> {
  const targets = await locator.all();
  expect(targets.length, `${locator} matches no element`).toBeGreaterThan(0);
  for (const target of targets) {
    expect(await target.evaluate(depthLeaks), `ancestors of ${locator}`).toEqual([]);
  }
}
