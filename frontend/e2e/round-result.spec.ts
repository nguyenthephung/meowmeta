import { expect, test, type Browser, type Locator, type Page } from '@playwright/test';
import { parseBattleReplay, type BattleOutcome } from '../src/app/api/battle-replay';
import { MAX_HEARTS, TROPHY_GOAL } from '../src/app/api/contract-limits';
import type { RunState } from '../src/app/api/run-state';
import { CHAOS_ROUND_1, CHAOS_VICTORY_CHOICE_ROUND_10 } from './support/fixtures';
import {
  fixtureRunBody,
  foughtFixtureRun,
  recordedWin,
  stoppedVictoryBody,
  stubRoundResult,
  type RoundResultBodies,
} from './support/round-result-stubs';
import {
  collectErrors,
  continueToNextScreen,
  fightToRoundResult,
  openFixtureRun,
  readRun,
  runOf,
  startFight,
  type FixtureRun,
} from './support/run-flow';
const RUN_PATH = /^\/api\/runs\/[0-9a-f-]{36}$/;
const SHOWN_WITHIN_MS = 500;
const SETTLE_MS = 1000;
const BANNER: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'Thắng!',
  LOSS: 'Thua!',
  DRAW: 'Hòa',
};
const NINE_TROPHIES_ROUND_10: FixtureRun = { ...CHAOS_VICTORY_CHOICE_ROUND_10, trophies: 9 };
const LAST_ROUND: FixtureRun = {
  classCode: 'CHAOS',
  round: 18,
  trophies: 0,
  hearts: 5,
  subclassCode: 'DRIFT_KING',
};
const ROUND_2_AFTER_A_WIN: FixtureRun = { classCode: 'CHAOS', round: 2, trophies: 1, hearts: 5 };
const ROUND_BEFORE_SUBCLASS_PICK: FixtureRun = {
  classCode: 'CHAOS',
  round: 4,
  trophies: 2,
  hearts: 5,
};
const PRIMARY_BUTTON = { fontSize: '20px', minHeightPx: 48, minWidthPx: 200 } as const;
const WIN_ATTEMPTS = 8;
const REVIEW_DIR = process.env['REVIEW_DIR'];
const RAW_VIDEO_DIR = '/tmp/e2e/v6-raw-video';
const VIEWPORT = { width: 1280, height: 720 };
const BATTLE_WATCH_MS = 1500;
const RESULT_WATCH_MS = 2000;
interface RoundTiming {
  ended?: number;
  shown?: number;
}
declare global {
  interface Window {
    roundTiming: RoundTiming;
  }
}
function isRunRead(method: string, url: string): boolean {
  return method === 'GET' && RUN_PATH.test(new URL(url).pathname);
}
async function watchRoundTiming(page: Page): Promise<void> {
  await page.evaluate(() => {
    const timing: RoundTiming = {};
    window.roundTiming = timing;
    new MutationObserver(() => {
      const arena = document.querySelector('[data-testid="arena-screen"]');
      if (timing.ended === undefined && arena?.getAttribute('data-state') === 'ENDED') {
        timing.ended = performance.now();
      }
      if (timing.shown === undefined && document.querySelector('[data-testid="round-result"]')) {
        timing.shown = performance.now();
      }
    }).observe(document.body, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['data-state'],
    });
  });
}
function incomeOf(run: RunState): number {
  const { base, interest, streak } = run.economy.lastIncome;
  return base + interest + streak;
}
async function expectRows(screen: Locator, run: RunState): Promise<void> {
  await expect(screen.getByTestId('round-trophies')).toContainText('Cúp');
  await expect(screen.getByTestId('round-hearts')).toContainText('Tim');
  await expect(screen.getByTestId('round-trophy-slot')).toHaveCount(TROPHY_GOAL);
  await expect(screen.getByTestId('round-heart-slot')).toHaveCount(MAX_HEARTS);
  await expect(screen.locator('[data-testid="round-trophy-slot"][data-slot="FULL"]')).toHaveCount(
    Math.min(run.trophies, TROPHY_GOAL),
  );
  await expect(screen.locator('[data-testid="round-heart-slot"][data-slot="FULL"]')).toHaveCount(
    run.hearts,
  );
  const extra = screen.getByTestId('round-trophy-extra');
  if (run.trophies > TROPHY_GOAL) await expect(extra).toHaveText(`+${run.trophies - TROPHY_GOAL}`);
  else await expect(extra).toHaveCount(0);
}
async function expectIncome(screen: Locator, run: RunState): Promise<void> {
  const income = screen.getByTestId('round-result-income');
  if (run.phase === 'SHOP' || run.phase === 'SUBCLASS_SELECT') {
    await expect(income).toHaveText(`+${incomeOf(run)}g`);
  } else {
    await expect(income).toHaveCount(0);
  }
}
/** GDD 7.1 "Màn kết thúc" from W5: trophies and hearts are written once, by the two rows; Ván mới is the primary button. */
async function expectEndScreen(page: Page, run: RunState): Promise<void> {
  const end = page.getByTestId('run-end');
  await expect(end).toHaveAttribute('data-trophies', `${run.trophies}`);
  await expect(end).toHaveAttribute('data-hearts', `${run.hearts}`);
  await expect(end.getByTestId('run-end-round')).toHaveAttribute('data-value', `${run.round}`);
  await expect(end.getByTestId('run-end-round')).toHaveText(`Round ${run.round}`);
  await expect(end.getByTestId('run-end-trophies')).toHaveCount(0);
  await expect(end.getByTestId('run-end-hearts')).toHaveCount(0);
  const labels = await end.evaluate((screen) => {
    const found: { text: string; inTally: boolean }[] = [];
    const walker = document.createTreeWalker(screen, NodeFilter.SHOW_TEXT);
    for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
      const text = node.textContent?.trim().toLowerCase() ?? '';
      if (text.startsWith('cúp') || text.startsWith('tim')) {
        const inTally = node.parentElement?.closest('[data-testid="round-tally"]') != null;
        found.push({ text, inTally });
      }
    }
    return found;
  });
  expect(labels).toEqual([
    { text: 'cúp', inTally: true },
    { text: 'tim', inTally: true },
  ]);
  await expectRows(end, run);
  const newRun = end.getByTestId('new-run-button');
  await expect(newRun).toHaveCSS('font-size', PRIMARY_BUTTON.fontSize);
  expect((await newRun.boundingBox())?.height).toBeGreaterThanOrEqual(PRIMARY_BUTTON.minHeightPx);
}
async function runningAnimations(page: Page): Promise<string[]> {
  return page.evaluate(() =>
    document.getAnimations().map((animation) => {
      const target = animation.effect instanceof KeyframeEffect ? animation.effect.target : null;
      const name = animation instanceof CSSAnimation ? animation.animationName : 'script';
      return `${target?.getAttribute('data-testid') ?? target?.className ?? '?'} ${name}`;
    }),
  );
}
async function tallyOf(count: Locator): Promise<string> {
  return count.evaluate((element) => getComputedStyle(element).getPropertyValue('--tally').trim());
}
async function animationsOf(screen: Locator): Promise<number> {
  return screen.evaluate((element) => element.getAnimations({ subtree: true }).length);
}
async function fightAndRead(page: Page): Promise<{ outcome: BattleOutcome; after: RunState }> {
  const reply = await startFight(page);
  const read = page.waitForResponse((response) =>
    isRunRead(response.request().method(), response.url()),
  );
  const { outcome } = parseBattleReplay(await reply.json());
  await page.getByTestId('skip-button').click();
  const after = await runOf(await read);
  await expect(page.getByTestId('round-result')).toBeVisible();
  return { outcome, after };
}
test('F-12 shows the round result read at Ended instead of the Combat Log, and goes on from it', async ({
  page,
}) => {
  test.setTimeout(30_000);
  const errors = collectErrors(page);
  const before = await openFixtureRun(page, CHAOS_ROUND_1);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  const reads: string[] = [];
  page.on('request', (request) => {
    if (isRunRead(request.method(), request.url())) reads.push(request.url());
  });
  await watchRoundTiming(page);
  const { outcome, after } = await fightAndRead(page);
  const screen = page.getByTestId('round-result');
  const { ended, shown } = await page.evaluate(() => window.roundTiming);
  if (ended === undefined || shown === undefined) throw new Error('Ended or the screen was missed');
  expect(shown - ended).toBeLessThanOrEqual(SHOWN_WITHIN_MS);
  expect(reads).toHaveLength(1);
  await expect(page.getByTestId('combat-log')).toHaveCount(0);
  await expect(screen).toHaveAttribute('data-outcome', outcome);
  await expect(screen.getByTestId('round-result-banner')).toHaveText(BANNER[outcome]);
  await expect(screen).toHaveAttribute('data-trophies', `${after.trophies}`);
  await expect(screen).toHaveAttribute('data-hearts', `${after.hearts}`);
  expect([after.trophies, after.hearts]).toEqual(
    {
      WIN: [before.trophies + 1, before.hearts],
      LOSS: [before.trophies, before.hearts - 1],
      DRAW: [before.trophies, before.hearts],
    }[outcome],
  );
  await expectRows(screen, after);
  await expectIncome(screen, after);
  await page.waitForTimeout(SETTLE_MS);
  expect(await runningAnimations(page)).toEqual([]);
  await screen.getByTestId('round-result-log').click();
  await expect(page.getByTestId('combat-log')).toBeVisible();
  await page.getByTestId('combat-log-close').click();
  await expect(page.getByTestId('combat-log')).toHaveCount(0);
  await expect(screen).toBeVisible();
  await expectRows(screen, after);
  await continueToNextScreen(page);
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${after.round}`);
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${after.gold}`);
  expect(reads).toHaveLength(1);
  expect(errors).toEqual([]);
});
test('F-12 a reload on the round result opens the screen RunCheck picks', async ({ page }) => {
  test.setTimeout(30_000);
  const errors = collectErrors(page);
  const { runId } = await openFixtureRun(page, CHAOS_ROUND_1);
  await fightToRoundResult(page);
  await page.reload();
  const run = await readRun(page, runId);
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${run.round}`);
  await expect(page.getByTestId('round-result')).toHaveCount(0);
  await expect(page.getByTestId('arena-screen')).toHaveCount(0);
  await expect(page.getByTestId('combat-log')).toHaveCount(0);
  expect(errors).toEqual([]);
});
test.describe('with motion', () => {
  test.use({ reducedMotion: 'no-preference' });
  test('F-12 a click while the round result animates ends every animation on the next frame', async ({
    page,
  }) => {
    test.setTimeout(30_000);
    const errors = collectErrors(page);
    await openFixtureRun(page, CHAOS_ROUND_1);
    const { outcome, after } = await fightAndRead(page);
    const screen = page.getByTestId('round-result');
    await expect.poll(() => animationsOf(screen)).toBeGreaterThan(0);
    await screen.click({ position: { x: 4, y: 4 } });
    const left = await screen.evaluate(
      (element) =>
        new Promise<number>((resolve) =>
          requestAnimationFrame(() => resolve(element.getAnimations({ subtree: true }).length)),
        ),
    );
    expect(left).toBe(0);
    await expect(screen.locator('[data-fx="coin"]')).toHaveCount(0);
    await expect(screen).toHaveAttribute('data-outcome', outcome);
    await expectRows(screen, after);
    expect(await tallyOf(screen.getByTestId('round-trophy-count'))).toBe(`${after.trophies}`);
    expect(await tallyOf(screen.getByTestId('round-heart-count'))).toBe(`${after.hearts}`);
    if (outcome === 'LOSS') {
      await expect(
        screen.locator(`[data-testid="round-heart-slot"][data-index="${after.hearts}"]`),
      ).toHaveCSS('background-image', /heart-broken\.png/);
    }
    expect(errors).toEqual([]);
  });
});
interface RunCheckBranch {
  readonly name: string;
  readonly before: FixtureRun;
  readonly bodies: (page: Page) => Promise<RoundResultBodies>;
  readonly phase: RunState['phase'];
  readonly next: string;
}
const RUN_CHECK_BRANCHES: readonly RunCheckBranch[] = [
  {
    name: 'the Shop of the next Round',
    before: CHAOS_ROUND_1,
    bodies: async (page) => ({
      replay: recordedWin(),
      after: await fixtureRunBody(page, ROUND_2_AFTER_A_WIN),
    }),
    phase: 'SHOP',
    next: '[data-testid="fight-button"]:enabled',
  },
  {
    name: 'the Subclass pick',
    before: ROUND_BEFORE_SUBCLASS_PICK,
    bodies: (page) => foughtFixtureRun(page, ROUND_BEFORE_SUBCLASS_PICK),
    phase: 'SUBCLASS_SELECT',
    next: '[data-testid="subclass-modal"]',
  },
  {
    name: 'the Victory choice',
    before: NINE_TROPHIES_ROUND_10,
    bodies: async (page) => ({
      replay: recordedWin(),
      after: await fixtureRunBody(page, CHAOS_VICTORY_CHOICE_ROUND_10),
    }),
    phase: 'VICTORY_CHOICE',
    next: '[data-testid="victory-choice-modal"]',
  },
  {
    name: 'the Victory modal',
    before: NINE_TROPHIES_ROUND_10,
    bodies: async (page) => ({
      replay: recordedWin(),
      after: await stoppedVictoryBody(page, CHAOS_VICTORY_CHOICE_ROUND_10),
    }),
    phase: 'ENDED',
    next: '[data-testid="victory-modal"]',
  },
  {
    name: 'the Game Over summary',
    before: LAST_ROUND,
    bodies: (page) => foughtFixtureRun(page, LAST_ROUND),
    phase: 'ENDED',
    next: '[data-testid="game-over-summary"]',
  },
];
for (const { name, before, bodies, phase, next } of RUN_CHECK_BRANCHES) {
  test(`F-12 Tiếp tục on a stubbed round result opens ${name}`, async ({ page }) => {
    const errors = collectErrors(page);
    const { runId } = await openFixtureRun(page, before);
    const { replay, after } = await stubRoundResult(page, runId, await bodies(page));
    expect(after.phase).toBe(phase);
    const screen = await fightToRoundResult(page);
    await expect(screen).toHaveAttribute('data-outcome', replay.outcome);
    await expect(screen).toHaveAttribute('data-trophies', `${after.trophies}`);
    await expect(screen).toHaveAttribute('data-hearts', `${after.hearts}`);
    await expectRows(screen, after);
    await expectIncome(screen, after);
    await expect(screen.getByTestId('round-result-hp')).toHaveText(
      `Máu còn lại: Bạn ${replay.ended.leftFinal.hp} · Đối thủ ${replay.ended.rightFinal.hp}`,
    );
    await continueToNextScreen(page);
    await expect(page.locator(next)).toBeVisible();
    await expect(screen).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}
test('F-12 a win at 9 trophies shows ten full trophies and no income, and Tiếp tục opens the Victory choice (V6 gap)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const { runId, trophies } = await openFixtureRun(page, NINE_TROPHIES_ROUND_10);
  expect(trophies).toBe(TROPHY_GOAL - 1);
  const { replay, after } = await stubRoundResult(page, runId, {
    replay: recordedWin(),
    after: await fixtureRunBody(page, CHAOS_VICTORY_CHOICE_ROUND_10),
  });
  expect([replay.outcome, after.phase, after.trophies]).toEqual([
    'WIN',
    'VICTORY_CHOICE',
    TROPHY_GOAL,
  ]);
  const screen = await fightToRoundResult(page);
  await expect(screen).toHaveAttribute('data-outcome', 'WIN');
  await expect(screen).toHaveAttribute('data-trophies', `${TROPHY_GOAL}`);
  await expect(screen.locator('[data-testid="round-trophy-slot"][data-slot="FULL"]')).toHaveCount(
    TROPHY_GOAL,
  );
  await expect(screen.getByTestId('round-result-income')).toHaveCount(0);
  await screen.getByTestId('round-result-continue').click();
  await expect(page.getByTestId('victory-choice-modal')).toBeVisible();
  expect(errors).toEqual([]);
});
test('F-12 Tiếp tục is the 20px primary button, takes focus when the screen shows and goes on with Enter; Nhật ký trận stays a wood button (W-22)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openFixtureRun(page, CHAOS_ROUND_1);
  const screen = await fightToRoundResult(page);
  const next = screen.getByTestId('round-result-continue');
  await expect(next).toBeFocused();
  await expect(next).toHaveCSS('font-size', PRIMARY_BUTTON.fontSize);
  const box = await next.boundingBox();
  expect(box?.height).toBeGreaterThanOrEqual(PRIMARY_BUTTON.minHeightPx);
  expect(box?.width).toBeGreaterThanOrEqual(PRIMARY_BUTTON.minWidthPx);
  const log = screen.getByTestId('round-result-log');
  await expect(log).toHaveCSS('border-image-source', /btn-wood-idle\.png/);
  expect((await log.boundingBox())?.width).toBeLessThan(box?.width ?? 0);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  await expect(screen).toHaveCount(0);
  expect(errors).toEqual([]);
});
test('F-12 Enter held on Bỏ qua does not carry through the round result (W-22)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openFixtureRun(page, CHAOS_ROUND_1);
  await startFight(page);
  const skip = page.getByTestId('skip-button');
  await skip.focus();
  await page.keyboard.down('Enter');
  const screen = page.getByTestId('round-result');
  await expect(screen).toBeVisible();
  await expect(screen.getByTestId('round-result-continue')).toBeFocused();
  for (let repeat = 0; repeat < 5; repeat += 1) await page.keyboard.down('Enter');
  await page.keyboard.up('Enter');
  await expect(screen).toBeVisible();
  await expect(page.getByTestId('craft-overlay')).toHaveCount(0);
  await page.keyboard.press('Enter');
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  expect(errors).toEqual([]);
});
test('F-12 the round result writes the HP both heroes ended the battle with (W-23)', async ({
  page,
}) => {
  const errors = collectErrors(page);
  await openFixtureRun(page, CHAOS_ROUND_1);
  const reply = await startFight(page);
  const { ended } = parseBattleReplay(await reply.json());
  await page.getByTestId('skip-button').click();
  const line = page.getByTestId('round-result-hp');
  await expect(line).toHaveText(
    `Máu còn lại: Bạn ${ended.leftFinal.hp} · Đối thủ ${ended.rightFinal.hp}`,
  );
  await expect(line).toHaveAttribute('data-left', `${ended.leftFinal.hp}`);
  await expect(line).toHaveAttribute('data-right', `${ended.rightFinal.hp}`);
  expect(errors).toEqual([]);
});
test('F-12 Survival round results credit income, count trophies past 10 and end on the Victory modal rows', async ({
  page,
}) => {
  test.setTimeout(150_000);
  const errors = collectErrors(page);
  const { runId } = await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
  await page.getByTestId('victory-survival').click();
  const victory = page.getByTestId('victory-modal');
  const fightReady = page.locator('[data-testid="fight-button"]:enabled');
  let survivalWins = 0;
  for (;;) {
    await expect(victory.or(fightReady).first()).toBeVisible();
    if (await victory.isVisible()) break;
    const { outcome, after } = await fightAndRead(page);
    const screen = page.getByTestId('round-result');
    await expect(screen).toHaveAttribute('data-trophies', `${after.trophies}`);
    await expectRows(screen, after);
    await expectIncome(screen, after);
    if (outcome === 'WIN') survivalWins += 1;
    await continueToNextScreen(page);
  }
  test.info().annotations.push({
    type: 'survival wins',
    description: `${survivalWins} Survival wins before the Victory modal`,
  });
  const ended = await readRun(page, runId);
  expect([ended.status, ended.phase]).toEqual(['VICTORY', 'ENDED']);
  await expectRows(victory, ended);
  await expectEndScreen(page, ended);
  await page.waitForTimeout(SETTLE_MS);
  expect(await runningAnimations(page)).toEqual([]);
  await page.reload();
  await expect(victory).toBeVisible();
  await expectRows(victory, ended);
  expect(errors).toEqual([]);
});
test('F-12 the last round result leads to the Game Over summary with the same rows', async ({
  page,
}) => {
  test.setTimeout(30_000);
  const errors = collectErrors(page);
  const { runId } = await openFixtureRun(page, LAST_ROUND);
  const { after } = await fightAndRead(page);
  expect([after.status, after.phase]).toEqual(['GAME_OVER', 'ENDED']);
  const screen = page.getByTestId('round-result');
  await expectRows(screen, after);
  await expect(screen.getByTestId('round-result-income')).toHaveCount(0);
  await screen.getByTestId('round-result-continue').click();
  const summary = page.getByTestId('game-over-summary');
  await expect(summary).toBeVisible();
  const ended = await readRun(page, runId);
  await expectRows(summary, ended);
  await expectEndScreen(page, ended);
  await page.waitForTimeout(SETTLE_MS);
  expect(await runningAnimations(page)).toEqual([]);
  expect(errors).toEqual([]);
});
async function recordUntil(
  browser: Browser,
  name: string,
  wanted: readonly BattleOutcome[],
  fixture: FixtureRun,
): Promise<void> {
  for (let attempt = 1; attempt <= WIN_ATTEMPTS; attempt += 1) {
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'no-preference',
      recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await openFixtureRun(page, fixture);
    const reply = await startFight(page);
    const { outcome } = parseBattleReplay(await reply.json());
    await page.waitForTimeout(BATTLE_WATCH_MS);
    await page.getByTestId('skip-button').click();
    await expect(page.getByTestId('round-result')).toBeVisible();
    await page.waitForTimeout(RESULT_WATCH_MS);
    const kept = wanted.includes(outcome);
    if (kept) {
      await page.screenshot({ path: `${REVIEW_DIR}/v6-${name}.png` });
      await page.getByTestId('round-result-continue').click();
      await page.waitForTimeout(RESULT_WATCH_MS);
    }
    const video = page.video();
    await context.close();
    if (kept) await video?.saveAs(`${REVIEW_DIR}/v6-${name}.webm`);
    await video?.delete();
    expect(errors).toEqual([]);
    if (kept) return;
  }
  throw new Error(
    `no ${wanted.join(' or ')} in ${WIN_ATTEMPTS} battles of ${JSON.stringify(fixture)}`,
  );
}
test.describe('V6 review clips', () => {
  test.skip(REVIEW_DIR === undefined, 'set REVIEW_DIR to record review clips');
  test('records a won and a lost round result', async ({ browser }) => {
    test.setTimeout(150_000);
    await recordUntil(browser, 'round-win', ['WIN'], CHAOS_ROUND_1);
    await recordUntil(browser, 'round-loss', ['LOSS'], NINE_TROPHIES_ROUND_10);
  });
  test('records the last round result and the Game Over summary', async ({ browser }) => {
    test.setTimeout(60_000);
    await recordUntil(browser, 'game-over', ['WIN', 'LOSS', 'DRAW'], LAST_ROUND);
  });
  test('records the Victory modal', async ({ browser }) => {
    test.setTimeout(30_000);
    const context = await browser.newContext({
      viewport: VIEWPORT,
      reducedMotion: 'no-preference',
      recordVideo: { dir: RAW_VIDEO_DIR, size: VIEWPORT },
    });
    const page = await context.newPage();
    const errors = collectErrors(page);
    await openFixtureRun(page, CHAOS_VICTORY_CHOICE_ROUND_10);
    await page.getByTestId('victory-stop').click();
    await expect(page.getByTestId('victory-modal')).toBeVisible();
    await page.waitForTimeout(RESULT_WATCH_MS);
    await page.screenshot({ path: `${REVIEW_DIR}/v6-victory.png` });
    const video = page.video();
    await context.close();
    await video?.saveAs(`${REVIEW_DIR}/v6-victory.webm`);
    await video?.delete();
    expect(errors).toEqual([]);
  });
});
