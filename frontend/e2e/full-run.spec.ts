import { expect, test, type Page } from '@playwright/test';
import { MAX_HEARTS, MAX_ROUND, TROPHY_GOAL } from '../src/app/api/contract-limits';
import { parseRunState, type RunState } from '../src/app/api/run-state';
const START_CLASS = 'CHAOS';
const END_SCREEN = { VICTORY: 'victory-modal', GAME_OVER: 'game-over-summary' } as const;
const ROUND_ONE_GOLD = 7;
async function readRun(page: Page, runId: string): Promise<RunState> {
  const response = await page.request.get(`/api/runs/${runId}`);
  expect(response.status()).toBe(200);
  return parseRunState(await response.json());
}
async function playRound(page: Page): Promise<void> {
  await page.getByTestId('fight-button').click();
  await page.getByTestId('skip-button').click();
  await page.getByTestId('combat-log-close').click();
  const craftClose = page.getByTestId('craft-overlay-close');
  const next = craftClose
    .or(page.getByTestId('run-end'))
    .or(page.locator('[data-testid="fight-button"]:enabled'));
  await expect(next.first()).toBeVisible();
  if (await craftClose.isVisible()) await craftClose.click();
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
  await expect(screen.getByTestId('run-end-trophies')).toHaveAttribute(
    'data-value',
    `${run.trophies}`,
  );
  await expect(screen.getByTestId('run-end-trophies')).toContainText(
    `${run.trophies}/${TROPHY_GOAL}`,
  );
  await expect(screen.getByTestId('run-end-hearts')).toHaveAttribute('data-value', `${run.hearts}`);
  await expect(screen.getByTestId('run-end-hearts')).toContainText(`${run.hearts}/${MAX_HEARTS}`);
  for (const [stat, icon] of [
    ['run-end-trophies', 'icon-trophy.png'],
    ['run-end-hearts', 'icon-heart.png'],
  ] as const) {
    const image = screen.getByTestId(stat).locator(`img[src$="assets/ui/${icon}"]`);
    await expect(image).toHaveCount(1);
    expect(await image.evaluate((element: HTMLImageElement) => element.naturalWidth)).toBe(16);
  }
  await expect(screen.getByTestId('run-end-class')).toHaveAttribute(
    'data-class-code',
    run.classCode,
  );
  await expect(screen.getByTestId('run-end-class')).toContainText(`· ${run.classCode}`);
  await expect(page.getByText(/survival/i)).toHaveCount(0);
  await expect(page.getByTestId('fight-button')).toHaveCount(0);
}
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
  await page.goto('/');
  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/runs',
  );
  await page.locator(`button[data-class-code="${START_CLASS}"]`).click();
  const { runId } = parseRunState(await (await created).json());
  await expect(page).toHaveURL(`/runs/${runId}`);
  const roundOne = await readRun(page, runId);
  expect(roundOne.gold).toBe(ROUND_ONE_GOLD);
  await expectShopOf(page, roundOne);
  let battles = 0;
  const endScreen = page.getByTestId('run-end');
  const fightReady = page.locator('[data-testid="fight-button"]:enabled');
  for (;;) {
    await expect(endScreen.or(fightReady).first()).toBeVisible();
    if (await endScreen.isVisible()) break;
    expect(battles, `the run must end within ${MAX_ROUND} Rounds`).toBeLessThan(MAX_ROUND);
    await playRound(page);
    battles += 1;
    if (await fightReady.isVisible()) await expectShopOf(page, await readRun(page, runId));
  }
  const ended = await readRun(page, runId);
  await expectEndScreen(page, ended);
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
  const fresh = parseRunState(await (await next).json());
  expect(fresh.runId).not.toBe(runId);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await expect(page.getByTestId('hud-hearts')).toContainText(`${MAX_HEARTS}/${MAX_HEARTS}`);
  await expect(page.getByTestId('hud-trophies')).toContainText(`0/${TROPHY_GOAL}`);
  expect(errors).toEqual([]);
});
