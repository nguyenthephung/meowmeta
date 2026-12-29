import { mkdirSync } from 'node:fs';
import { expect, test, type Browser, type Page } from '@playwright/test';
import { battleLayout } from '../src/app/arena/battle-layout';
import { goldenBattle, goldenReplayTimeoutMs, type GoldenName } from './support/golden-battle';
import { fightGolden, reachTick } from './support/golden-fight';
import { captureTicks, saveStrip } from './support/review-strip';
import { collectErrors } from './support/run-flow';
import type { Clip } from './support/screen-pixels';
import { withWorkingTreeItems } from './support/working-tree-catalog';
const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/w1-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const ONE_CELL = { x: 0, y: 0, width: 1, height: 1 };
const LAYOUT = battleLayout(64, ONE_CELL, ONE_CELL);
const GOLDENS: readonly GoldenName[] = ['tech-vs-chaos', 'zero-day-vs-supreme-gigachad'];
const TECH_1X_UNTIL_TICK = 70;
const DUSTER = { side: 'LEFT', id: 'techitem3', trigger: 16 };
const NORMAL_HIT = { tick: 16, side: 'RIGHT' } as const;
const HP_LOSS = { tick: 17, side: 'LEFT' } as const;
const BUFF = { tick: 50, side: 'LEFT' } as const;
const CRIT = { tick: 53, side: 'RIGHT' } as const;
function around({ x, y, width, height }: Clip, px: number, above = px): Clip {
  return { x: x - px, y: y - above, width: width + 2 * px, height: height + px + above };
}
function panelWithHero(side: 'LEFT' | 'RIGHT'): Clip {
  const panel = LAYOUT.heroPanel[side];
  const hero = LAYOUT.hero[side];
  const left = Math.min(panel.x, hero.x) - 8;
  const right = Math.max(panel.x + panel.width, hero.x + hero.width) + 8;
  return {
    x: left,
    y: hero.y - 8,
    width: right - left,
    height: panel.y + panel.height - hero.y + 8,
  };
}
async function scene(
  browser: Browser,
  video: string | undefined,
  play: (page: Page) => Promise<void>,
): Promise<void> {
  const context = await browser.newContext({
    viewport: VIEWPORT,
    reducedMotion: 'no-preference',
    ...(video === undefined ? {} : { recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT } }),
  });
  const page = await context.newPage();
  const errors = collectErrors(page);
  await withWorkingTreeItems(page);
  await play(page);
  const recorded = page.video();
  await context.close();
  if (video !== undefined) {
    await recorded?.saveAs(`${REVIEW_DIR}/${video}.webm`);
    await recorded?.delete();
  }
  expect(errors).toEqual([]);
}
async function leadIn(page: Page, tick: number): Promise<void> {
  await page.getByTestId('speed-4x').click();
  await reachTick(page, tick, 30_000);
  await page.getByTestId('speed-1x').click();
}
test.describe('W1 review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test.beforeAll(() => {
    if (REVIEW_DIR !== undefined) mkdirSync(REVIEW_DIR, { recursive: true });
  });
  for (const golden of GOLDENS) {
    test(`records ${golden} at 1x`, async ({ browser }) => {
      test.setTimeout(goldenReplayTimeoutMs(golden) + 30_000);
      await scene(browser, `w1-${golden}-1x`, async (page) => {
        await fightGolden(page, golden);
        const lastTick = goldenBattle(golden).events.at(-1)?.tick ?? 0;
        if (lastTick > TECH_1X_UNTIL_TICK) {
          await reachTick(page, TECH_1X_UNTIL_TICK, 30_000);
        } else {
          await expect(page.getByTestId('battle-ended')).toBeVisible({
            timeout: goldenReplayTimeoutMs(golden),
          });
        }
      });
    });
    test(`records ${golden} at 4x`, async ({ browser }) => {
      test.setTimeout(60_000);
      await scene(browser, `w1-${golden}-4x`, async (page) => {
        await fightGolden(page, golden);
        await page.getByTestId('speed-4x').click();
        await expect(page.getByTestId('battle-ended')).toBeVisible({ timeout: 40_000 });
      });
    });
  }
  test('strips: cooldown and trigger close-up, a normal hit, Máu loss and a Buff on tech-vs-chaos', async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    await scene(browser, undefined, async (page) => {
      await fightGolden(page, 'tech-vs-chaos');
      const item = await page
        .locator(
          `[data-testid="arena-backpack"][data-side="${DUSTER.side}"] [data-instance-id="${DUSTER.id}"] [data-testid="arena-item-sprite"]`,
        )
        .boundingBox();
      if (item === null) throw new Error('no Chổi Lông Gà on the stage');
      await reachTick(page, DUSTER.trigger - 6, 30_000);
      const trigger = await captureTicks(
        page,
        around(item, 40),
        DUSTER.trigger - 4,
        DUSTER.trigger + 3,
      );
      await saveStrip(page, trigger, `${REVIEW_DIR}/w1-cooldown-trigger-closeup.png`);
      await page.getByTestId('skip-button').click();
    });
    await scene(browser, undefined, async (page) => {
      await fightGolden(page, 'tech-vs-chaos');
      await reachTick(page, NORMAL_HIT.tick - 3, 30_000);
      const hit = await captureTicks(
        page,
        panelWithHero(NORMAL_HIT.side),
        NORMAL_HIT.tick - 1,
        NORMAL_HIT.tick + 4,
      );
      await saveStrip(page, hit, `${REVIEW_DIR}/w1-normal-hit.png`);
      await page.getByTestId('skip-button').click();
    });
    await scene(browser, undefined, async (page) => {
      await fightGolden(page, 'tech-vs-chaos');
      await reachTick(page, HP_LOSS.tick - 2, 30_000);
      const bar = around(LAYOUT.healthBar[HP_LOSS.side], 24, 72);
      const loss = await captureTicks(page, bar, HP_LOSS.tick, HP_LOSS.tick + 7);
      await saveStrip(page, loss, `${REVIEW_DIR}/w1-health-loss.png`);
      await leadIn(page, BUFF.tick - 3);
      const half: Clip = { x: 0, y: 180, width: 640, height: 540 };
      const buff = await captureTicks(page, half, BUFF.tick, BUFF.tick + 3);
      await saveStrip(page, buff, `${REVIEW_DIR}/w1-buff.png`);
      await page.getByTestId('skip-button').click();
    });
  });
  test('strip: a Crit on zero-day-vs-supreme-gigachad', async ({ browser }) => {
    test.setTimeout(60_000);
    await scene(browser, undefined, async (page) => {
      await fightGolden(page, 'zero-day-vs-supreme-gigachad');
      await leadIn(page, CRIT.tick - 3);
      const crit = await captureTicks(page, panelWithHero(CRIT.side), CRIT.tick - 1, CRIT.tick + 4);
      await saveStrip(page, crit, `${REVIEW_DIR}/w1-crit-hit.png`);
      await page.screenshot({ path: `${REVIEW_DIR}/w1-zero-day-after-crit.png` });
      await page.getByTestId('skip-button').click();
    });
  });
});
