import { expect, test, type Locator, type Page, type Response } from '@playwright/test';
import { parseBattleReplay, type BattleOutcome } from '../src/app/api/battle-replay';
import { CLASS_CODES, type ClassCode } from '../src/app/api/contract';
import { parseRunState, type RunState } from '../src/app/api/run-state';
const ROUND_ONE_INCOME = { base: 7, interest: 0, streak: 0 } as const;
const RICH_SUITCASE_GOLD = 1;
const ROLL_COST = 2;
const LOSSES_FOR_FREE_ROLL = 3;
const MAX_ATTEMPTS = 5;
function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}
function posted(page: Page, path: RegExp): Promise<Response> {
  return page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && path.test(new URL(response.url()).pathname),
  );
}
async function runOf(response: Response): Promise<RunState> {
  expect(response.status()).toBe(200);
  return parseRunState(await response.json());
}
async function readRun(page: Page, runId: string): Promise<RunState> {
  const response = await page.request.get(`/api/runs/${runId}`);
  expect(response.status()).toBe(200);
  return parseRunState(await response.json());
}
async function startRun(page: Page, classCode: ClassCode): Promise<RunState> {
  await page.goto('/');
  const created = posted(page, /^\/api\/runs$/);
  await page.locator(`button[data-class-code="${classCode}"]`).click();
  const run = await runOf(await created);
  await expect(page).toHaveURL(`/runs/${run.runId}`);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return run;
}
async function expectIncome(page: Page, run: RunState): Promise<void> {
  const income = page.getByTestId('income-breakdown');
  const { base, interest, streak } = run.economy.lastIncome;
  await expect(income).toHaveAttribute('data-base', `${base}`);
  await expect(income).toHaveAttribute('data-interest', `${interest}`);
  await expect(income).toHaveAttribute('data-streak', `${streak}`);
}
async function expectGold(page: Page, gold: number): Promise<void> {
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${gold}`);
}
async function centreOf(locator: Locator): Promise<{ x: number; y: number }> {
  const box = await locator.boundingBox();
  if (box === null) throw new Error('the locator has no box');
  return { x: Math.round(box.x + box.width / 2), y: Math.round(box.y + box.height / 2) };
}
async function storeEveryGridItem(page: Page): Promise<void> {
  const items = page.getByTestId('backpack-item');
  for (let left = await items.count(); left > 0; left -= 1) {
    const from = await centreOf(items.first().locator('> div').first());
    const to = await centreOf(page.getByTestId('storage-box'));
    const stored = posted(page, /\/grid\/storage$/);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 8 });
    await page.mouse.up();
    expect((await stored).status()).toBe(200);
    await expect(items).toHaveCount(left - 1);
  }
}
async function fight(page: Page): Promise<BattleOutcome> {
  const battle = posted(page, /\/battles$/);
  await page.getByTestId('fight-button').click();
  const response = await battle;
  expect(response.status()).toBe(200);
  const { outcome } = parseBattleReplay(await response.json());
  await page.getByTestId('skip-button').click();
  await page.getByTestId('combat-log-close').click();
  const craftClose = page.getByTestId('craft-overlay-close');
  const next = craftClose.or(page.locator('[data-testid="fight-button"]:enabled'));
  await expect(next.first()).toBeVisible();
  if (await craftClose.isVisible()) await craftClose.click();
  return outcome;
}
async function loseThreeInARow(page: Page): Promise<RunState> {
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    const { runId } = await startRun(page, 'CHAOS');
    await storeEveryGridItem(page);
    let losses = 0;
    while (losses < LOSSES_FOR_FREE_ROLL && (await fight(page)) === 'LOSS') losses += 1;
    if (losses === LOSSES_FOR_FREE_ROLL) return readRun(page, runId);
  }
  throw new Error(`no CHAOS run lost ${LOSSES_FOR_FREE_ROLL} battles in a row`);
}
test.describe('F-01 Round 1 income', () => {
  for (const classCode of CLASS_CODES) {
    test(`${classCode} starts Round 1 with base income 7 and a 2g roll`, async ({ page }) => {
      const errors = collectErrors(page);
      const created = await startRun(page, classCode);
      const run = await readRun(page, created.runId);
      expect(run.economy.lastIncome).toEqual(ROUND_ONE_INCOME);
      const gold = ROUND_ONE_INCOME.base + (classCode === 'RICH' ? RICH_SUITCASE_GOLD : 0);
      expect(run.gold).toBe(gold);
      await expectGold(page, gold);
      await expectIncome(page, run);
      const roll = page.getByTestId('roll-button');
      await expect(roll).toHaveAttribute('data-free-rolls', '0');
      await expect(roll.getByTestId('roll-cost')).toHaveText(`${ROLL_COST}g`);
      await expect(roll.getByTestId('roll-free')).toHaveCount(0);
      expect(errors).toEqual([]);
    });
  }
});
test('F-05 three losses in a row give one free roll in the Round 4 Shop', async ({ page }) => {
  test.setTimeout(240_000);
  const errors = collectErrors(page);
  const run = await loseThreeInARow(page);
  expect(run.round).toBe(LOSSES_FOR_FREE_ROLL + 1);
  expect(run.shop.freeRolls).toBe(1);
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${run.round}`);
  await expectIncome(page, run);
  await expect(page.getByTestId('income-breakdown')).toHaveAttribute('data-streak', '1');
  const roll = page.getByTestId('roll-button');
  await expect(roll).toHaveAttribute('data-free-rolls', '1');
  await expect(roll.getByTestId('roll-free')).toHaveText('Miễn phí');
  await expect(roll.getByTestId('roll-cost')).toHaveText('0g');
  await expect(roll).toBeEnabled();
  const free = posted(page, /\/shop\/roll$/);
  await roll.click();
  const afterFree = await runOf(await free);
  expect(afterFree.gold).toBe(run.gold);
  expect(afterFree.shop.freeRolls).toBe(0);
  await expectGold(page, run.gold);
  await expect(roll).toHaveAttribute('data-free-rolls', '0');
  await expect(roll.getByTestId('roll-cost')).toHaveText(`${ROLL_COST}g`);
  const paid = posted(page, /\/shop\/roll$/);
  await roll.click();
  const afterPaid = await runOf(await paid);
  expect(afterPaid.gold).toBe(run.gold - ROLL_COST);
  await expectGold(page, run.gold - ROLL_COST);
  expect(errors).toEqual([]);
});
