import { expect, test, type Locator, type Page } from '@playwright/test';
import { MAX_HEARTS, MAX_ROUND, TROPHY_GOAL } from '../src/app/api/contract-limits';
import { parseRunState, type RunState } from '../src/app/api/run-state';
import {
  collectErrors,
  continueToNextScreen,
  fightToRoundResult,
  readRun,
} from './support/run-flow';
const START_CLASS = 'CHAOS';
const END_SCREEN = { VICTORY: 'victory-modal', GAME_OVER: 'game-over-summary' } as const;
const ROUND_ONE_GOLD = 7;
const SETTLE_MS = 1000;
async function expectTallyRows(screen: Locator, run: RunState): Promise<void> {
  await expect(screen.getByTestId('round-trophies')).toHaveAttribute(
    'data-value',
    `${run.trophies}`,
  );
  await expect(screen.getByTestId('round-hearts')).toHaveAttribute('data-value', `${run.hearts}`);
  await expect(screen.getByTestId('round-trophy-slot')).toHaveCount(TROPHY_GOAL);
  await expect(screen.locator('[data-testid="round-trophy-slot"][data-slot="FULL"]')).toHaveCount(
    Math.min(run.trophies, TROPHY_GOAL),
  );
  await expect(screen.getByTestId('round-heart-slot')).toHaveCount(MAX_HEARTS);
  await expect(screen.locator('[data-testid="round-heart-slot"][data-slot="FULL"]')).toHaveCount(
    run.hearts,
  );
}
async function expectShopOf(page: Page, run: RunState): Promise<void> {
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${run.round}`);
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${run.gold}`);
  const income = page.getByTestId('income-breakdown');
  const { base, interest, streak } = run.economy.lastIncome;
  await expect(income).toHaveAttribute('data-base', `${base}`);
  await expect(income).toHaveAttribute('data-interest', `${interest}`);
  await expect(income).toHaveAttribute('data-streak', `${streak}`);
  await expect(page.getByTestId('roll-button')).toHaveAttribute(
    'data-free-rolls',
    `${run.shop.freeRolls}`,
  );
}
async function expectEndScreen(page: Page, run: RunState): Promise<void> {
  expect(run.phase).toBe('ENDED');
  const status = run.status;
  if (status !== 'VICTORY' && status !== 'GAME_OVER') {
    throw new Error(`an ended run needs status VICTORY or GAME_OVER, got ${status}`);
  }
  const screen = page.getByTestId(END_SCREEN[status]);
  await expect(screen).toBeVisible();
  await expect(page.getByTestId('run-end')).toHaveAttribute('data-status', status);
  await expect(screen.getByTestId('run-end-round')).toHaveAttribute('data-value', `${run.round}`);
  await expect(screen.getByTestId('run-end-round')).toContainText(`${run.round}`);
  const end = page.getByTestId('run-end');
  await expect(end).toHaveAttribute('data-trophies', `${run.trophies}`);
  await expect(end).toHaveAttribute('data-hearts', `${run.hearts}`);
  await expect(screen.getByTestId('run-end-trophies')).toHaveCount(0);
  await expect(screen.getByTestId('run-end-hearts')).toHaveCount(0);
  await expect(screen.locator('.pixel-well')).toHaveCount(1);
  await expect(screen.getByTestId('round-trophies')).toHaveAttribute(
    'data-value',
    `${run.trophies}`,
  );
  await expect(screen.getByTestId('round-hearts')).toHaveAttribute('data-value', `${run.hearts}`);
  const newRun = screen.getByTestId('new-run-button');
  await expect(newRun).toHaveCSS('font-size', '20px');
  expect((await newRun.boundingBox())?.height).toBeGreaterThanOrEqual(48);
  await expect(screen.getByTestId('run-end-class')).toHaveAttribute(
    'data-class-code',
    run.classCode,
  );
  await expect(screen.getByTestId('run-end-class')).toContainText(`· ${run.classCode}`);
  await expect(page.getByText(/survival/i)).toHaveCount(0);
  await expect(page.getByTestId('fight-button')).toHaveCount(0);
  await expectTallyRows(screen, run);
  await page.waitForTimeout(SETTLE_MS);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
}
async function startChaosRun(page: Page): Promise<RunState> {
  await page.goto('/');
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/runs',
  );
  await page.locator(`button[data-class-code="${START_CLASS}"]`).click();
  await page.getByTestId('play-now-button').click();
  const { runId } = parseRunState(await (await created).json());
  await expect(page).toHaveURL(`/runs/${runId}`);
  const run = await readRun(page, runId);
  await expectShopOf(page, run);
  return run;
}
test('the HUD Ván mới asks first, Ở lại and Esc keep the run, Bỏ Run leaves without POST /api/runs', async ({
  page,
}) => {
  const errors = collectErrors(page);
  const run = await startChaosRun(page);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  const posts: string[] = [];
  page.on('request', (request) => {
    if (request.method() !== 'GET')
      posts.push(`${request.method()} ${new URL(request.url()).pathname}`);
  });
  const newRun = page.getByTestId('new-run-button');
  const dialog = page.getByRole('alertdialog');
  await expect(newRun).toHaveText('Ván mới');
  await newRun.click();
  await expect(dialog).toHaveAttribute('data-testid', 'new-run-confirm');
  await expect(dialog).toContainText('Bỏ Run hiện tại? Tiến độ Round 1 sẽ mất.');
  await expect(page.getByTestId('new-run-cancel')).toBeFocused();
  await page.getByTestId('new-run-cancel').click();
  await expect(dialog).toHaveCount(0);
  await newRun.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(dialog).toHaveCount(0);
  await newRun.click();
  await expect(dialog).toBeVisible();
  await page.mouse.click(4, 4);
  await expect(dialog).toHaveCount(0);
  await expect(page).toHaveURL(`/runs/${run.runId}`);
  expect(await readRun(page, run.runId)).toEqual(run);
  await newRun.click();
  await expect(dialog).toBeVisible();
  await page.getByTestId('new-run-accept').click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('button[data-class-code]')).toHaveCount(4);
  expect(posts).toEqual([]);
  expect(errors).toEqual([]);
});
test('plays one run from the class screen to its end screen and starts a new run', async ({
  page,
}) => {
  test.setTimeout(240_000);
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  page.on('response', (response) => {
    if (response.request().resourceType() === 'image' && response.status() >= 400) {
      errors.push(`image ${response.status()}: ${response.url()}`);
    }
  });
  const roundOne = await startChaosRun(page);
  const { runId } = roundOne;
  expect(roundOne.gold).toBe(ROUND_ONE_GOLD);
  let battles = 0;
  let victoryChoices = 0;
  const endScreen = page.getByTestId('run-end');
  const fightReady = page.locator('[data-testid="fight-button"]:enabled');
  const subclassModal = page.getByTestId('subclass-modal');
  const victoryChoice = page.getByTestId('victory-choice-modal');
  for (;;) {
    await expect(
      endScreen.or(fightReady).or(subclassModal).or(victoryChoice).first(),
    ).toBeVisible();
    if (await endScreen.isVisible()) break;
    if (await subclassModal.isVisible()) {
      const picking = await readRun(page, runId);
      expect(picking.phase).toBe('SUBCLASS_SELECT');
      expect(picking.round).toBe(5);
      await subclassModal.getByTestId('subclass-card').first().click();
      await expect(subclassModal).toHaveCount(0);
      await expectShopOf(page, await readRun(page, runId));
      continue;
    }
    if (await victoryChoice.isVisible()) {
      const choosing = await readRun(page, runId);
      expect([choosing.phase, choosing.status, choosing.trophies]).toEqual([
        'VICTORY_CHOICE',
        'IN_PROGRESS',
        TROPHY_GOAL,
      ]);
      expect(choosing.round).toBeLessThan(MAX_ROUND);
      victoryChoices += 1;
      await page.getByTestId('victory-stop').click();
      await expect(page.getByTestId('victory-modal')).toBeVisible();
      continue;
    }
    expect(battles, `the run must end within ${MAX_ROUND} Rounds`).toBeLessThan(MAX_ROUND);
    const result = await fightToRoundResult(page);
    const fought = await readRun(page, runId);
    await expect(result).toHaveAttribute('data-trophies', `${fought.trophies}`);
    await expect(result).toHaveAttribute('data-hearts', `${fought.hearts}`);
    await continueToNextScreen(page);
    battles += 1;
    if (await fightReady.isVisible()) await expectShopOf(page, await readRun(page, runId));
  }
  const ended = await readRun(page, runId);
  await expectEndScreen(page, ended);
  if (ended.status === 'VICTORY') {
    expect(victoryChoices).toBe(ended.round < MAX_ROUND ? 1 : 0);
  }
  test.info().annotations.push({
    type: 'run end',
    description: `${ended.status} after ${battles} battles: Round ${ended.round}, ${ended.trophies}/${TROPHY_GOAL} trophies, ${ended.hearts}/${MAX_HEARTS} hearts, ${ended.classCode}`,
  });
  await page.reload();
  await expectEndScreen(page, ended);
  await page.getByTestId('new-run-button').click();
  await expect(page).toHaveURL('/');
  await expect(page.locator('button[data-class-code]')).toHaveCount(4);
  const next = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/runs',
  );
  await page.locator(`button[data-class-code="${START_CLASS}"]`).click();
  await page.getByTestId('play-now-button').click();
  const fresh = parseRunState(await (await next).json());
  expect(fresh.runId).not.toBe(runId);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await expect(page.getByTestId('hud-hearts')).toContainText(`${MAX_HEARTS}/${MAX_HEARTS}`);
  await expect(page.getByTestId('hud-trophies')).toContainText(`0/${TROPHY_GOAL}`);
  expect(errors).toEqual([]);
});
