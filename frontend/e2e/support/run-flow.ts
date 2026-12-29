import { expect, type Page, type Response } from '@playwright/test';
import type { Schemas } from '../../src/app/api/contract';
import { parseRunState, type RunState } from '../../src/app/api/run-state';
import { FIGHT_COUNTDOWN_MS } from '../../src/app/shop/fight-phase';
import { ROPE_STRETCH_MAX_PX } from '../../src/app/shop/market/rope-pull';

export type FixtureRun = Schemas['CreateFixtureRunRequest'];

export function collectErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => errors.push(`pageerror: ${error.message}`));
  return errors;
}

export async function runOf(response: Response, status: 200 | 201 = 200): Promise<RunState> {
  expect(response.status()).toBe(status);
  return parseRunState(await response.json());
}
export async function readRun(page: Page, runId: string): Promise<RunState> {
  const response = await page.request.get(`/api/runs/${runId}`);
  expect(response.status()).toBe(200);
  return parseRunState(await response.json());
}

/** Needs the backend under the Spring profile `e2e` (docs/FEATURE_MAP.md "Fixture setup"). */
export async function openFixtureRun(page: Page, fixture: FixtureRun): Promise<RunState> {
  const response = await page.request.post('/api/test-fixtures/runs', {
    data: fixture,
    headers: { 'Idempotency-Key': crypto.randomUUID() },
  });
  expect(response.status(), 'start the backend with --spring.profiles.active=e2e').toBe(201);
  const run = parseRunState(await response.json());
  await page.goto(`/runs/${run.runId}`);
  return run;
}

const BATTLES_PATH = /^\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const FIGHT_REPLY_SLACK_MS = 10_000;
export const ROPE_ROLL_PX = ROPE_STRETCH_MAX_PX;
/** Presses FIGHT and resolves with the `POST /battles` reply sent once the countdown ends. */
export async function startFight(page: Page): Promise<Response> {
  const battle = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && BATTLES_PATH.test(new URL(response.url()).pathname),
    { timeout: FIGHT_COUNTDOWN_MS + FIGHT_REPLY_SLACK_MS },
  );
  await page.getByTestId('fight-button').click();
  await expect(page.getByTestId('fight-countdown')).toBeVisible();
  return battle;
}
/** Drags the dây giật bạt down past its Roll threshold and lets go. */
export async function pullRope(page: Page, dy: number = ROPE_ROLL_PX): Promise<void> {
  const box = await page.getByTestId('roll-button').boundingBox();
  if (box === null) throw new Error('the roll rope is not laid out');
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + dy, { steps: 6 });
  await page.mouse.up();
}
export async function fightToNextScreen(page: Page): Promise<void> {
  await startFight(page);
  await page.getByTestId('skip-button').click();
  await page.getByTestId('combat-log-close').click();
  const craftClose = page.getByTestId('craft-overlay-close');
  const next = craftClose
    .or(page.getByTestId('run-end'))
    .or(page.getByTestId('subclass-modal'))
    .or(page.getByTestId('victory-choice-modal'))
    .or(page.locator('[data-testid="fight-button"]:enabled'));
  await expect(next.first()).toBeVisible();
  if (await craftClose.isVisible()) await craftClose.click();
}
