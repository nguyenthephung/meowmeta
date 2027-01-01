import { expect, test, type Page } from '@playwright/test';
import { MAX_ROUND } from '../src/app/api/contract-limits';
import type { RunState } from '../src/app/api/run-state';
import {
  collectErrors,
  fightToNextScreen,
  openFixtureRun,
  readRun,
  type FixtureRun,
} from './support/run-flow';

const EMO_OFFER = ['ABYSSAL_CRY', 'NIGHT_OWL', 'FATIGUE_MONARCH'];

async function expectIncomeOf(page: Page, run: RunState): Promise<void> {
  const income = page.getByTestId('income-breakdown');
  const { base, interest, streak } = run.economy.lastIncome;
  await expect(income).toHaveAttribute('data-base', `${base}`);
  await expect(income).toHaveAttribute('data-interest', `${interest}`);
  await expect(income).toHaveAttribute('data-streak', `${streak}`);
}

async function postProblemCode(
  page: Page,
  path: string,
  data: object | undefined,
): Promise<[number, unknown]> {
  const response = await page.request.post(path, {
    ...(data === undefined ? {} : { data }),
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  const body: { code?: unknown } = await response.json();
  return [response.status(), body.code];
}

test('F-09 picks 1 of 3 Subclass relics on entering Round 5', async ({ page }) => {
  test.setTimeout(90_000);
  const errors = collectErrors(page);
  const fixture: FixtureRun = { classCode: 'EMO', round: 4, trophies: 0, hearts: 5 };
  const { runId } = await openFixtureRun(page, fixture);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 4');
  await fightToNextScreen(page);
  const modal = page.getByTestId('subclass-modal');
  await expect(modal).toBeVisible();
  const picking = await readRun(page, runId);
  expect(picking.phase).toBe('SUBCLASS_SELECT');
  expect(picking.subclassOffer).toEqual(EMO_OFFER);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 5');
  await expect(page.getByTestId('hud-gold')).toHaveAttribute('data-value', `${picking.gold}`);
  const cards = modal.getByTestId('subclass-card');
  await expect(cards).toHaveCount(3);
  for (const [index, code] of EMO_OFFER.entries()) {
    const card = cards.nth(index);
    await expect(card).toHaveAttribute('data-subclass-code', code);
    const sprite = card.locator('img');
    await expect(sprite).toHaveAttribute('src', `assets/sprites/${code}.webp`);
    expect(await sprite.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(
      0,
    );
    await card.hover();
    const tooltip = page.getByTestId('item-tooltip');
    await expect(tooltip).toHaveAttribute('data-item-code', code);
    await expect(tooltip.getByTestId('tooltip-rarity')).toHaveText('Độc nhất');
    await expect(tooltip.getByTestId('tooltip-effect').first()).toBeVisible();
  }
  await expect(page.getByTestId('subclass-no-room')).toHaveCount(0);

  const shopMutations: string[] = [];
  page.on('request', (request) => {
    if (request.method() === 'POST' && /\/(shop|grid)\//.test(request.url())) {
      shopMutations.push(request.url());
    }
  });
  const slot = await page.getByTestId('shop-slot-0').boundingBox();
  const grid = await page.getByTestId('backpack-grid').boundingBox();
  if (slot === null || grid === null) throw new Error('the Shop is not laid out behind the modal');
  await page.mouse.move(slot.x + slot.width / 2, slot.y + slot.height / 2);
  await page.mouse.down();
  await page.mouse.move(grid.x + grid.width / 2, grid.y + grid.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(page.getByTestId('held-piece')).toHaveCount(0);
  const rope = await page.getByTestId('roll-button').boundingBox();
  if (rope === null) throw new Error('the roll rope is not laid out behind the modal');
  await page.mouse.move(rope.x + rope.width / 2, rope.y + rope.height / 2);
  await page.mouse.down();
  await page.mouse.move(rope.x + rope.width / 2, rope.y + rope.height / 2 + 40, { steps: 5 });
  await page.mouse.up();
  expect(shopMutations).toEqual([]);

  expect(await postProblemCode(page, `/api/runs/${runId}/shop/roll`, undefined)).toEqual([
    422,
    'WRONG_PHASE',
  ]);
  expect(
    await postProblemCode(page, `/api/runs/${runId}/subclass`, { subclassCode: 'PYRO_CAT' }),
  ).toEqual([422, 'SUBCLASS_NOT_OFFERED']);
  expect(await readRun(page, runId)).toEqual(picking);

  await page.reload();
  await expect(page.getByTestId('subclass-card')).toHaveCount(3);

  await page.locator('[data-testid="subclass-card"][data-subclass-code="NIGHT_OWL"]').click();
  await expect(modal).toHaveCount(0);
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  const picked = await readRun(page, runId);
  expect([picked.phase, picked.round, picked.subclassCode]).toEqual(['SHOP', 5, 'NIGHT_OWL']);
  expect(picked.subclassOffer).toBeUndefined();
  await expect(page.getByTestId('hud-subclass')).toHaveText('Ma Cà Rồng Khuya');
  expect(picking.backpack.items.map(({ itemCode, anchor }) => [itemCode, anchor])).toEqual([
    ['BANANA_CAT', { x: 6, y: 2 }],
    ['MEDICAL_MASK', { x: 7, y: 2 }],
  ]);
  const relics = picked.backpack.items.filter(({ itemCode }) => itemCode === 'NIGHT_OWL');
  expect(relics.map(({ anchor, rotation }) => [anchor, rotation])).toEqual([[{ x: 7, y: 3 }, 0]]);
  await expect(
    page.locator('[data-testid="backpack-item"][data-item-code="NIGHT_OWL"]'),
  ).toHaveCount(1);
  expect(errors).toEqual([]);
});

async function surviveToTheEnd(page: Page, runId: string): Promise<RunState> {
  const fightReady = page.locator('[data-testid="fight-button"]:enabled');
  const victory = page.getByTestId('victory-modal');
  for (let battles = 0; ; battles++) {
    await expect(victory.or(fightReady).first()).toBeVisible();
    if (await victory.isVisible()) break;
    expect(battles, `Survival must end by Round ${MAX_ROUND}`).toBeLessThan(MAX_ROUND);
    const run = await readRun(page, runId);
    expect(run.status).toBe('SURVIVAL');
    await expect(page.getByTestId('hud-trophies')).toContainText(
      `Survival ${run.round}/${MAX_ROUND}`,
    );
    await fightToNextScreen(page);
  }
  await expect(page.getByTestId('game-over-summary')).toHaveCount(0);
  await expect(page.getByTestId('run-end')).toHaveAttribute('data-status', 'VICTORY');
  const ended = await readRun(page, runId);
  expect([ended.status, ended.phase]).toEqual(['VICTORY', 'ENDED']);
  expect(ended.hearts === 0 || ended.round === MAX_ROUND).toBe(true);
  return ended;
}

async function chooseSurvival(page: Page, fixture: FixtureRun): Promise<string> {
  const { runId } = await openFixtureRun(page, fixture);
  const modal = page.getByTestId('victory-choice-modal');
  await expect(modal).toBeVisible();
  await expect(page.getByTestId('victory-stop')).toHaveText('Dừng ăn mừng');
  await expect(page.getByTestId('victory-survival')).toHaveText('Survival');
  const choosing = await readRun(page, runId);
  expect([choosing.phase, choosing.status, choosing.round]).toEqual([
    'VICTORY_CHOICE',
    'IN_PROGRESS',
    fixture.round,
  ]);
  await expect(modal.getByTestId('run-end-round')).toHaveAttribute(
    'data-value',
    `${fixture.round}`,
  );
  await page.reload();
  await expect(modal).toBeVisible();
  await page.getByTestId('victory-survival').click();
  await expect(page.locator('[data-testid="fight-button"]:enabled')).toBeVisible();
  const survival = await readRun(page, runId);
  expect([survival.status, survival.phase, survival.round]).toEqual([
    'SURVIVAL',
    'SHOP',
    fixture.round + 1,
  ]);
  await expect(page.getByTestId('hud-round')).toHaveText(`Round ${fixture.round + 1}`);
  await expect(page.getByTestId('hud-trophies')).toContainText(
    `Survival ${fixture.round + 1}/${MAX_ROUND}`,
  );
  await expectIncomeOf(page, survival);
  return runId;
}

test('F-10 continues into Survival after 10 trophies and always ends in Victory', async ({
  page,
}) => {
  test.setTimeout(180_000);
  const errors = collectErrors(page);
  const runId = await chooseSurvival(page, {
    classCode: 'CHAOS',
    round: 10,
    trophies: 10,
    hearts: 5,
    subclassCode: 'DRIFT_KING',
  });
  const ended = await surviveToTheEnd(page, runId);
  test.info().annotations.push({
    type: 'survival end',
    description: `Round ${ended.round}, ${ended.hearts} hearts, ${ended.trophies} trophies`,
  });
  expect(errors).toEqual([]);
});

test('F-10 ends a last-Round Survival with 1 heart in Victory, win or lose', async ({ page }) => {
  test.setTimeout(60_000);
  const errors = collectErrors(page);
  const runId = await chooseSurvival(page, {
    classCode: 'CHAOS',
    round: 17,
    trophies: 10,
    hearts: 1,
    subclassCode: 'DRIFT_KING',
  });
  const ended = await surviveToTheEnd(page, runId);
  expect(ended.round).toBe(MAX_ROUND);
  test.info().annotations.push({
    type: 'survival end',
    description: ended.hearts === 0 ? 'lost the last heart' : 'played Round 18',
  });
  expect(errors).toEqual([]);
});

test('F-10 stops and celebrates from the Victory choice', async ({ page }) => {
  const errors = collectErrors(page);
  const { runId } = await openFixtureRun(page, {
    classCode: 'CHAOS',
    round: 10,
    trophies: 10,
    hearts: 5,
    subclassCode: 'DRIFT_KING',
  });
  await page.getByTestId('victory-stop').click();
  await expect(page.getByTestId('victory-modal')).toBeVisible();
  await expect(page.getByText(/survival/i)).toHaveCount(0);
  const ended = await readRun(page, runId);
  expect([ended.status, ended.phase, ended.round]).toEqual(['VICTORY', 'ENDED', 10]);
  expect(errors).toEqual([]);
});
