import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { expect, type Page } from '@playwright/test';
import { parseBattleReplay, type BattleReplay } from '../../src/app/api/battle-replay';
import type { Schemas } from '../../src/app/api/contract';
import { parseRunState, type RunState } from '../../src/app/api/run-state';
import type { FixtureRun } from './run-flow';

type ReplayBody = Schemas['BattleReplay'];
type RunBody = Schemas['RunState'];

export interface RoundResultBodies {
  readonly replay: ReplayBody;
  readonly after: RunBody;
}

export interface StubbedRoundResult {
  readonly replay: BattleReplay;
  readonly after: RunState;
}

const RECORDED_WIN = join(__dirname, 'recorded', 'chaos-round-1-win.json');
const BATTLES_PATH = /^\/api\/runs\/[0-9a-f-]{36}\/battles$/;
const RUN_PATH = /^\/api\/runs\/[0-9a-f-]{36}$/;

function idempotent() {
  return { 'Idempotency-Key': crypto.randomUUID() };
}

export function recordedWin(): ReplayBody {
  const replay: ReplayBody = JSON.parse(readFileSync(RECORDED_WIN, 'utf8'));
  expect([replay.outcome, replay.trophyDelta]).toEqual(['WIN', 1]);
  return replay;
}

export async function fixtureRunBody(page: Page, fixture: FixtureRun): Promise<RunBody> {
  const response = await page.request.post('/api/test-fixtures/runs', {
    data: fixture,
    headers: idempotent(),
  });
  expect(response.status(), 'start the backend with --spring.profiles.active=e2e').toBe(201);
  return response.json();
}

export async function foughtFixtureRun(
  page: Page,
  fixture: FixtureRun,
): Promise<RoundResultBodies> {
  const { runId } = await fixtureRunBody(page, fixture);
  const battle = await page.request.post(`/api/runs/${runId}/battles`, { headers: idempotent() });
  expect(battle.status()).toBe(201);
  const read = await page.request.get(`/api/runs/${runId}`);
  expect(read.status()).toBe(200);
  return { replay: await battle.json(), after: await read.json() };
}

export async function stoppedVictoryBody(page: Page, fixture: FixtureRun): Promise<RunBody> {
  const { runId } = await fixtureRunBody(page, fixture);
  const body: Schemas['VictoryChoiceRequest'] = { choice: 'STOP' };
  const response = await page.request.post(`/api/runs/${runId}/victory-choice`, {
    data: body,
    headers: idempotent(),
  });
  expect(response.status()).toBe(200);
  return response.json();
}

export async function stubRoundResult(
  page: Page,
  runId: string,
  bodies: RoundResultBodies,
): Promise<StubbedRoundResult> {
  const replay: ReplayBody = {
    ...bodies.replay,
    runId,
    runStatus: bodies.after.status,
    heartsRemaining: bodies.after.hearts,
  };
  const after: RunBody = { ...bodies.after, runId };
  let fought = false;
  await page.route(
    (url) => BATTLES_PATH.test(url.pathname),
    (route) => {
      if (route.request().method() !== 'POST') return route.fallback();
      fought = true;
      return route.fulfill({ status: 201, json: replay });
    },
    { times: 1 },
  );
  await page.route(
    (url) => RUN_PATH.test(url.pathname),
    (route) =>
      fought && route.request().method() === 'GET'
        ? route.fulfill({ status: 200, json: after })
        : route.fallback(),
  );
  return { replay: parseBattleReplay(replay), after: parseRunState(after) };
}
