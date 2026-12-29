import { expect, test, type Locator, type Page } from '@playwright/test';
import { REST_CYCLE, restStepAt, type RestLook } from '../src/app/shop/rarity-rest';
import { PREVIEW_TRIGGER_TICK } from '../src/app/dev/fx-preview/fx-preview-replay';
import { CHAOS_ROUND_1, RICH_GODFATHER_ROUND_6 } from './support/fixtures';
import { assertFlatAncestors } from './support/flat-plane';
import { goldenBattle } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { collectErrors, openFixtureRun, type FixtureRun } from './support/run-flow';
import { screenPixels } from './support/screen-pixels';
import { withWorkingTreeItems, workingTreeItems } from './support/working-tree-catalog';

type Rarity = keyof typeof REST_CYCLE;
const TIERS: readonly Rarity[] = ['COMMON', 'RARE', 'EPIC', 'LEGENDARY', 'GODLY'];
const MAX_OPAQUE = 230_400;
const FX_NODE_LIMIT = 24;
const RUN_PATH = /\/api\/runs\/[0-9a-f-]{36}$/;
const ROUND_18: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 9,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
const TIER_PROBE_ITEM = 'EL_GATO';
const STORED = [
  { instanceId: 'stored0001', itemCode: 'PIXEL_PIG_SPEAR' },
  { instanceId: 'stored0002', itemCode: 'DRIED_FISH' },
];
const OUTLINE = '#c0cbdc';
const OUTLINE_RGB = 'rgb(192, 203, 220)';
const DROP_SHADOW = /drop-shadow\((rgb\([^)]+\)) (-?\d+px -?\d+px) (\d+px)\)/g;
const HIGH_RARITY = 'zero-day-vs-supreme-gigachad' as const;
const UNIQUE_TRIGGER = { tick: 41, owner: 'RIGHT', enemy: 'LEFT' };
const RARITY_OF = new Map(
  workingTreeItems().map((item) => [item.code, (item as { rarity?: Rarity }).rarity]),
);
function rarityOf(code: string | null): Rarity {
  const rarity = code === null ? undefined : RARITY_OF.get(code);
  if (rarity === undefined) throw new Error(`no rarity for ${code}`);
  return rarity;
}
async function rarityAnimations(scope: Locator): Promise<string[]> {
  return scope.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .map((animation) => (animation instanceof CSSAnimation ? animation.animationName : ''))
      .filter((name) => name.startsWith('rest-') || name.startsWith('stall-')),
  );
}
async function allAnimations(scope: Locator): Promise<number> {
  return scope.evaluate((element) => element.getAnimations({ subtree: true }).length);
}
async function stallAtRest(page: Page, fixture: FixtureRun): Promise<Locator[]> {
  await withWorkingTreeItems(page);
  await openFixtureRun(page, fixture);
  await expect(page.getByTestId('shop-slot-0')).toBeVisible();
  await expect(page.getByTestId('crate-lid')).toHaveCount(0);
  return page.locator('article[data-item-code]').all();
}
async function openGrid(page: Page): Promise<void> {
  await withWorkingTreeItems(page);
  await page.route(RUN_PATH, async (route) => {
    if (route.request().method() !== 'GET') return route.fallback();
    const response = await route.fetch();
    const run = await response.json();
    run.backpack.storage.push(...STORED);
    return route.fulfill({ response, json: run });
  });
  await openFixtureRun(page, RICH_GODFATHER_ROUND_6);
  await expect(page.getByTestId('stored-entry')).toHaveCount(STORED.length);
}

test.describe('fx preview signatures and tiers (GDD 7.1 "Chữ ký từng món", "Bậc Rarity khi kích hoạt")', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  test('the 84 items draw 84 different canvas frames one tick after their trigger, each listed with its Rarity', async ({
    page,
  }) => {
    test.setTimeout(120_000);
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await page.goto('/dev/fx');
    const items = page.getByTestId('fx-preview-item');
    await expect(items).toHaveCount(84);
    const listed = await items.evaluateAll((buttons) =>
      buttons.map((button) => [
        button.getAttribute('data-item-code'),
        button.querySelector('[data-testid="fx-preview-rarity"]')?.textContent?.trim(),
      ]),
    );
    for (const [code, rarity] of listed) expect(rarity, `${code}`).toBe(rarityOf(code ?? null));
    const hashes = await page.evaluate(async (ageOneTick) => {
      const main = document.querySelector<HTMLElement>('[data-testid="fx-preview"]');
      const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="vfx-canvas"]');
      const context = canvas?.getContext('2d');
      if (main === null || canvas === null || context === null || context === undefined) {
        throw new Error('no fx preview canvas');
      }
      const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
      const tick = () => Number(main.dataset['tick']);
      const seen: Record<string, number> = {};
      for (const button of document.querySelectorAll<HTMLElement>(
        '[data-testid="fx-preview-item"]',
      )) {
        button.click();
        do await frame();
        while (tick() >= ageOneTick);
        while (tick() < ageOneTick) await frame();
        await frame();
        const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
        let hash = 0x811c9dc5;
        for (const byte of data) hash = Math.imul(hash ^ byte, 0x01000193);
        seen[button.dataset['itemCode'] ?? ''] = hash >>> 0;
      }
      return seen;
    }, PREVIEW_TRIGGER_TICK + 1);
    expect(Object.keys(hashes)).toHaveLength(84);
    expect(new Set(Object.values(hashes)).size).toBe(84);
    expect(errors).toEqual([]);
  });
});

interface CanvasFrame {
  readonly tick: number;
  readonly opaque: number;
}
const ACTIVATION_TICKS = { from: PREVIEW_TRIGGER_TICK - 3, to: PREVIEW_TRIGGER_TICK + 4 };
const PREVIEW_PLAY_MS = 3000;
const FRAME_LIMIT = 400;

/**
 * Plays the item once on a paused `page.clock`, so every play paints the same frames 16ms apart.
 * Real `requestAnimationFrame` timing moves the frames inside a tick and changes the sum by more than one Rarity tier adds.
 */
async function canvasFramesOfOnePlay(page: Page, item: Locator): Promise<CanvasFrame[]> {
  await page.clock.pauseAt((await page.evaluate(() => Date.now())) + 1000);
  await item.click();
  await page.evaluate((frameLimit) => {
    const main = document.querySelector<HTMLElement>('[data-testid="fx-preview"]');
    const canvas = document.querySelector<HTMLCanvasElement>('[data-testid="vfx-canvas"]');
    const context = canvas?.getContext('2d');
    if (main === null || canvas === null || context === null || context === undefined) {
      throw new Error('no fx preview canvas');
    }
    const frames: { tick: number; opaque: number }[] = [];
    Object.assign(window, { tierFrames: frames });
    const sample = () => {
      const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
      let opaque = 0;
      for (let i = 3; i < data.length; i += 4) if ((data[i] ?? 0) !== 0) opaque++;
      frames.push({ tick: Number(main.dataset['tick']), opaque });
      if (main.dataset['state'] !== 'ENDED' && frames.length < frameLimit) {
        requestAnimationFrame(sample);
      }
    };
    requestAnimationFrame(sample);
  }, FRAME_LIMIT);
  await page.clock.runFor(PREVIEW_PLAY_MS);
  const frames: CanvasFrame[] = await page.evaluate(() => Reflect.get(window, 'tierFrames'));
  await page.clock.resume();
  await expect(page.getByTestId('fx-preview')).toHaveAttribute('data-state', 'ENDED');
  return frames;
}
function activationSum(frames: readonly CanvasFrame[]): number {
  return frames
    .filter(({ tick }) => tick >= ACTIVATION_TICKS.from && tick <= ACTIVATION_TICKS.to)
    .reduce((sum, { opaque }) => sum + opaque, 0);
}
async function tierFrames(page: Page): Promise<Record<string, CanvasFrame[]>> {
  let tier: Rarity = 'COMMON';
  await page.route('**/api/catalog', async (route) => {
    const response = await route.fetch();
    const items = workingTreeItems().map((item) =>
      item.code === TIER_PROBE_ITEM ? { ...item, rarity: tier } : item,
    );
    return route.fulfill({ response, json: { ...(await response.json()), items } });
  });
  await page.clock.install();
  const played: Record<string, CanvasFrame[]> = {};
  for (tier of TIERS) {
    await page.goto('/dev/fx');
    const item = page.locator(
      `[data-testid="fx-preview-item"][data-item-code="${TIER_PROBE_ITEM}"]`,
    );
    await expect(item).toHaveAttribute('data-rarity', tier);
    await item.click();
    await expect(page.getByTestId('fx-preview')).toHaveAttribute('data-state', 'ENDED');
    const frames = await canvasFramesOfOnePlay(page, item);
    expect(await canvasFramesOfOnePlay(page, item), `${tier} played twice`).toEqual(frames);
    played[tier] = frames;
  }
  return played;
}
test.describe('fx preview tier sums', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });
  test('one item played at each Rarity never paints over 25% of the stage, and the opaque pixels summed over t-3..t+4 rise strictly from COMMON to GODLY', async ({
    page,
  }) => {
    test.setTimeout(90_000);
    const errors = collectErrors(page);
    const played = await tierFrames(page);
    const sums = TIERS.map((rarity) => activationSum(played[rarity] ?? []));
    test.info().annotations.push({
      type: 'opaque pixels summed over t-3..t+4',
      description: TIERS.map((rarity, k) => `${rarity} ${sums[k]}`).join(', '),
    });
    for (const rarity of TIERS) {
      const frames = played[rarity] ?? [];
      expect(new Set(frames.map(({ tick }) => tick)), rarity).toEqual(
        new Set(Array.from({ length: ACTIVATION_TICKS.to + 3 }, (_, tick) => tick)),
      );
      for (const { opaque } of frames) expect(opaque).toBeLessThanOrEqual(MAX_OPAQUE);
    }
    TIERS.forEach((rarity, k) => {
      if (k === 0) return;
      const message = `${rarity} over ${TIERS[k - 1]}: ${JSON.stringify(sums)}`;
      expect(sums[k], message).toBeGreaterThan(sums[k - 1] ?? Infinity);
    });
    expect(sums[0]).toBeGreaterThan(0);
    expect(errors).toEqual([]);
  });
});

test.describe('idle Rarity effects in the Shop (GDD 7.1.1 "Bậc Rarity lúc nghỉ")', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  for (const [name, fixture] of [
    ['Round 1', CHAOS_ROUND_1],
    ['Round 18', ROUND_18],
  ] as const) {
    test(`${name} stall: RARE and higher offers animate at rest, COMMON offers do not`, async ({
      page,
    }) => {
      const errors = collectErrors(page);
      const slots = await stallAtRest(page, fixture);
      const seen = new Set<Rarity>();
      for (const slot of slots) {
        const rarity = (await slot.getByTestId('slot-cloth').getAttribute('data-rarity')) as Rarity;
        seen.add(rarity);
        const animations = await rarityAnimations(slot);
        const caged = (await slot.locator('.cat-bob').count()) > 0;
        if (rarity === 'COMMON') {
          expect(animations, `${rarity} slot`).toEqual([]);
          if (!caged) expect(await allAnimations(slot)).toBe(0);
        } else {
          expect(animations.length, `${rarity} slot`).toBeGreaterThanOrEqual(1);
          expect(animations).toContain(rarity === 'GODLY' ? 'rest-shine-fast' : 'rest-shine-slow');
        }
        if (rarity === 'LEGENDARY' || rarity === 'GODLY') {
          expect(animations).toContain('stall-halo');
        }
      }
      expect(seen.has('COMMON')).toBe(true);
      expect(seen.size).toBeGreaterThan(1);
      expect(await page.locator('[data-fx]').count()).toBeLessThanOrEqual(FX_NODE_LIMIT);
      expect(errors).toEqual([]);
    });
  }

  test('Balo and Storage Box: RARE and higher items animate, COMMON items do not, and the leaf keeps its 1px #c0cbdc outline', async ({
    page,
  }) => {
    test.setTimeout(40_000);
    const errors = collectErrors(page);
    await openGrid(page);
    const leaves = [
      ...(await page.getByTestId('backpack-item').all()).map((item) => ({
        item,
        leaf: item.getByTestId('item-sprite'),
      })),
      ...(await page.getByTestId('stored-entry').all()).map((item) => ({
        item,
        leaf: item.getByTestId('stored-sprite'),
      })),
    ];
    const seen = new Set<Rarity>();
    for (const { item, leaf } of leaves) {
      const rarity = rarityOf(await item.getAttribute('data-item-code'));
      seen.add(rarity);
      const running = await allAnimations(item);
      if (rarity === 'COMMON') expect(running, 'COMMON item').toBe(0);
      else expect(running, `${rarity} item`).toBeGreaterThanOrEqual(1);
      const filter = await leaf.evaluate((element) => getComputedStyle(element).filter);
      const shadows = [...filter.matchAll(DROP_SHADOW)];
      expect(shadows.map(([whole]) => whole).join(' ')).toBe(filter);
      expect(shadows).toHaveLength(4);
      for (const [, colour, , blur] of shadows)
        expect([colour, blur]).toEqual([OUTLINE_RGB, '0px']);
      expect(
        await item.evaluate(
          (element) =>
            [element, ...element.querySelectorAll('*')].filter((node) =>
              [node.getAttribute('src') ?? '', getComputedStyle(node).backgroundImage].some(
                (source) => source.includes('ui/rarity-'),
              ),
            ).length,
        ),
        'no Rarity symbol inside a grid item',
      ).toBe(0);
    }
    expect(seen.has('COMMON')).toBe(true);
    expect(seen.has('UNIQUE')).toBe(true);
    expect(seen.has('RARE')).toBe(true);
    await assertFlatAncestors(page.getByTestId('item-sprite'));
    await assertFlatAncestors(page.getByTestId('stored-sprite'));
    const relic = page.locator('[data-testid="item-sprite"][data-rest="UNIQUE"]').first();
    const box = await relic.boundingBox();
    if (box === null) throw new Error('no UNIQUE item in the Balo');
    const clip = { x: box.x - 1, y: box.y - 1, width: box.width + 2, height: box.height + 2 };
    const inner = (index: number) => {
      const x = index % clip.width;
      const y = Math.floor(index / clip.width);
      return x >= 9 && x < clip.width - 9 && y >= 9 && y < clip.height - 9;
    };
    const shots: string[][] = [];
    for (let shot = 0; shot < 3; shot++) {
      shots.push(await screenPixels(page, clip));
      await page.waitForTimeout(400);
    }
    const outlineAt = (shots[0] ?? []).findIndex(
      (colour, index) => colour === OUTLINE && inner(index),
    );
    expect(outlineAt).toBeGreaterThanOrEqual(0);
    expect(shots.map((shot) => shot[outlineAt])).toEqual([OUTLINE, OUTLINE, OUTLINE]);
    expect(errors).toEqual([]);
  });
});

interface RestSample {
  readonly tick: number;
  readonly progress: number;
  readonly state: string;
  readonly speed: string;
  readonly leaves: { side: string; order: number; rarity: string; step: string }[];
  readonly animations: number;
  readonly dim: boolean;
  readonly rims: Record<string, string | null>;
  readonly outlines: Record<string, string | null>;
  readonly restAttributes: number;
}
declare global {
  interface Window {
    restSamples: RestSample[];
  }
}
function startRestSamples(): void {
  window.restSamples = [];
  const sample = () => {
    const arena = document.querySelector<HTMLElement>('[data-testid="arena-screen"]');
    if (arena === null) return;
    const backpacks = [...arena.querySelectorAll<HTMLElement>('[data-testid="arena-backpack"]')];
    const bySide = (testId: string, attribute: string) =>
      Object.fromEntries(
        [...arena.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)].map((element) => [
          element.dataset['side'] ?? '',
          element.getAttribute(attribute),
        ]),
      );
    window.restSamples.push({
      tick: Number(arena.dataset['tick']),
      progress: Number(arena.dataset['tickProgress']),
      state: arena.dataset['state'] ?? '',
      speed: arena.querySelector('[data-testid^="speed-"][aria-pressed="true"]')?.textContent ?? '',
      leaves: backpacks.flatMap((backpack) =>
        [...backpack.querySelectorAll<HTMLElement>('[data-testid="arena-item-sprite"]')].flatMap(
          (leaf, order) =>
            leaf.dataset['restStep'] === undefined
              ? []
              : [
                  {
                    side: backpack.dataset['side'] ?? '',
                    order,
                    rarity: leaf.dataset['rest'] ?? '',
                    step: leaf.dataset['restStep'],
                  },
                ],
        ),
      ),
      animations: backpacks.reduce(
        (sum, backpack) => sum + backpack.getAnimations({ subtree: true }).length,
        0,
      ),
      dim: arena.querySelector('[data-testid="rarity-dim"]') !== null,
      rims: bySide('hero-panel', 'data-rarity-rim'),
      outlines: bySide('hero-character', 'data-rarity-outline'),
      restAttributes: arena.querySelectorAll('[data-rest], [data-rest-step]').length,
    });
    if (arena.dataset['state'] !== 'ENDED') requestAnimationFrame(sample);
  };
  requestAnimationFrame(sample);
}
function expectedStep({ rarity, order }: RestSample['leaves'][number], clockMs: number): string {
  const cycle = REST_CYCLE[rarity as Rarity];
  if (cycle === undefined) throw new Error(`${rarity} has no idle effect`);
  const { shine, dot } = restStepAt({ ...cycle, index: order } as RestLook, clockMs);
  return `${shine}/${dot}`;
}

test.describe('Rarity in Battle (GDD 7.1.1 "Bậc Rarity lúc nghỉ", 7.1 "Bậc Rarity khi kích hoạt")', () => {
  test.use({ reducedMotion: 'no-preference', viewport: { width: 1280, height: 720 } });

  test('idle steps follow the replay clock through 1x → 4x → 1x with no CSS animation, tier layers follow their trigger, and Skip leaves no stripe', async ({
    page,
  }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await fightGolden(page, HIGH_RARITY);
    await page.evaluate(startRestSamples);
    await reachTick(page, 10);
    await page.getByTestId('speed-4x').click();
    await reachTick(page, 30);
    await page.getByTestId('speed-1x').click();
    await reachTick(page, UNIQUE_TRIGGER.tick + 6);
    const playing = (await page.evaluate(() => window.restSamples)).filter(
      ({ state }) => state !== 'ENDED',
    );
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible();
    expect(playing.length).toBeGreaterThan(100);
    const stepsByLeaf = new Map<string, Set<string>>();
    for (const sample of playing) {
      expect(sample.animations).toBe(0);
      expect(sample.leaves.length).toBeGreaterThan(0);
      for (const leaf of sample.leaves) {
        expect(leaf.rarity).not.toBe('COMMON');
        expect(leaf.step, `tick ${sample.tick} + ${sample.progress}`).toBe(
          expectedStep(leaf, (sample.tick + sample.progress) * 100),
        );
        const key = `${leaf.side}:${leaf.order}`;
        stepsByLeaf.set(key, (stepsByLeaf.get(key) ?? new Set()).add(leaf.step));
      }
    }
    for (const [leaf, steps] of stepsByLeaf) expect(steps.size, leaf).toBeGreaterThan(1);
    const at = (tick: number) => playing.filter((sample) => sample.tick === tick);
    const { tick, owner, enemy } = UNIQUE_TRIGGER;
    expect(at(tick).length).toBeGreaterThan(0);
    for (const sample of [...at(tick - 1), ...at(tick), ...at(tick + 1)]) {
      expect(sample.dim).toBe(true);
    }
    for (const sample of at(tick)) expect(sample.rims[enemy]).toMatch(/^#[0-9a-f]{6}$/);
    for (const sample of at(tick + 1)) expect(sample.rims[enemy]).toBeNull();
    for (const age of [0, 1, 2, 3]) {
      for (const sample of at(tick + age)) {
        expect(sample.outlines[owner], `tick ${tick} + ${age}`).toMatch(/^#[0-9a-f]{6}$/);
      }
    }
    const rested = await page
      .getByTestId('arena-item-sprite')
      .evaluateAll((leaves) => leaves.flatMap((leaf) => leaf.getAttribute('data-rest-step') ?? []));
    expect(rested.length).toBeGreaterThan(0);
    expect(new Set(rested)).toEqual(new Set(['6/0']));
    await expect(page.getByTestId('rarity-dim')).toHaveCount(0);
    expect(errors).toEqual([]);
  });
});

test.describe('Rarity with prefers-reduced-motion: reduce', () => {
  test('no stall slot and no grid item animates', async ({ page }) => {
    const errors = collectErrors(page);
    const slots = await stallAtRest(page, ROUND_18);
    expect(slots.length).toBeGreaterThan(0);
    for (const slot of slots) expect(await allAnimations(slot)).toBe(0);
    await openGrid(page);
    for (const item of [
      ...(await page.getByTestId('backpack-item').all()),
      ...(await page.getByTestId('stored-entry').all()),
    ]) {
      expect(await allAnimations(item)).toBe(0);
    }
    await expect(page.locator('[data-rest]')).toHaveCount(0);
    await expect(page.locator('[data-stall-rest]')).toHaveCount(0);
    expect(errors).toEqual([]);
  });

  test('the Battle draws no Rarity layer through a whole replay', async ({ page }) => {
    test.setTimeout(60_000);
    const errors = collectErrors(page);
    await withWorkingTreeItems(page);
    await fightGolden(page, HIGH_RARITY);
    await page.evaluate(startRestSamples);
    await page.getByTestId('speed-4x').click();
    await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
    const samples = await page.evaluate(() => window.restSamples);
    expect(samples.length).toBeGreaterThan(goldenBattle(HIGH_RARITY).events.length / 20);
    for (const sample of samples) {
      expect(sample.restAttributes).toBe(0);
      expect(sample.dim).toBe(false);
      expect(Object.values(sample.rims).filter((rim) => rim !== null)).toEqual([]);
      expect(Object.values(sample.outlines).filter((outline) => outline !== null)).toEqual([]);
    }
    expect(errors).toEqual([]);
  });
});
