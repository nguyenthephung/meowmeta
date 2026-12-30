import { expect, test, type Browser, type Page } from '@playwright/test';
import { parseBattleReplay, type BattleReplay } from '../src/app/api/battle-replay';
import { collectErrors, startFight } from './support/run-flow';

const RUN_ONLY_FIELDS = [
  'runId',
  'crafted',
  'outcome',
  'trophyDelta',
  'heartsRemaining',
  'runStatus',
];
const UNKNOWN_BATTLE = '00000000-0000-4000-8000-000000000000';
const NOT_FOUND_TEXT = 'Không tìm thấy trận này';

async function freshPage(browser: Browser, baseURL: string | undefined): Promise<Page> {
  const context = await browser.newContext({
    ...(baseURL === undefined ? {} : { baseURL }),
    viewport: { width: 1280, height: 720 },
    reducedMotion: 'reduce',
  });
  return context.newPage();
}

async function expectFinals(page: Page, replay: BattleReplay): Promise<void> {
  const { started, ended } = replay;
  for (const [side, hero, final] of [
    ['LEFT', started.leftHero, ended.leftFinal],
    ['RIGHT', started.rightHero, ended.rightFinal],
  ] as const) {
    const panel = page.locator(`[data-testid="hero-panel"][data-side="${side}"]`);
    await expect(panel.getByTestId('hero-hp')).toHaveText(`${final.hp}/${hero.maxHp}`);
    await expect(panel.getByTestId('hero-block')).toHaveText(`${final.block}`);
  }
}

function replayPath(battleId: string): string {
  return `/api/battles/${battleId}/replay`;
}

test('F-11 shares a replay link that replays the battle in a new browser context', async ({
  page,
  browser,
  baseURL,
}) => {
  test.setTimeout(120_000);
  const errors = collectErrors(page);
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  const fought = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      /^\/api\/runs\/[0-9a-f-]{36}\/battles$/.test(new URL(response.url()).pathname),
  );
  await startFight(page);
  const replay = parseBattleReplay(await (await fought).json());
  await page.getByTestId('skip-button').click();
  await page.getByTestId('round-result-log').click();
  await page.getByTestId('share-replay').click();
  await expect(page.getByTestId('share-status')).toHaveText('Đã chép link');
  const link = await page.evaluate(() => navigator.clipboard.readText());
  expect(link).toBe(`${new URL(baseURL ?? '').origin}/replays/${replay.battleId}`);
  expect(errors).toEqual([]);

  const viewer = await freshPage(browser, baseURL);
  const viewerErrors = collectErrors(viewer);
  const requests: string[] = [];
  viewer.on('request', (request) => requests.push(new URL(request.url()).pathname));
  const shared = viewer.waitForResponse(
    (response) => new URL(response.url()).pathname === replayPath(replay.battleId),
  );
  await viewer.goto(link);
  const body: Record<string, unknown> = await (await shared).json();
  for (const field of RUN_ONLY_FIELDS) expect(Object.keys(body)).not.toContain(field);
  const arena = viewer.getByTestId('arena-screen');
  await expect(arena).toHaveAttribute('data-state', 'PLAYING');
  await expect(viewer.getByTestId('arena-round')).toHaveText(`Round ${replay.round}`);
  const tickAt1x = Number(await arena.getAttribute('data-tick'));
  await expect
    .poll(async () => Number(await arena.getAttribute('data-tick')))
    .toBeGreaterThan(tickAt1x);
  for (const speed of ['2x', '4x'] as const) {
    await viewer.getByTestId(`speed-${speed}`).click();
    await expect(viewer.getByTestId(`speed-${speed}`)).toHaveAttribute('aria-pressed', 'true');
  }
  await expect(viewer.getByTestId('battle-ended')).toBeVisible({ timeout: 30_000 });
  await expectFinals(viewer, replay);
  await viewer.getByTestId('combat-log-close').click();
  await expect(viewer.getByTestId('combat-log')).toHaveCount(0);
  await viewer.getByTestId('open-log').click();
  await expect(viewer.getByTestId('combat-log')).toBeVisible();
  await viewer.getByTestId('combat-log-close').click();
  await expect(arena).toBeVisible();
  await expect(viewer.getByTestId('shop-screen')).toHaveCount(0);
  expect(requests.filter((path) => path === replayPath(replay.battleId))).toHaveLength(1);
  expect(requests.filter((path) => path.startsWith('/api/runs'))).toEqual([]);
  await viewer.getByTestId('shared-home').click();
  await expect(viewer).toHaveURL('/');

  const skipper = await freshPage(browser, baseURL);
  const skipperErrors = collectErrors(skipper);
  await skipper.goto(link);
  await expect(skipper.getByTestId('arena-screen')).toHaveAttribute('data-state', 'PLAYING');
  await skipper.getByTestId('skip-button').click();
  await expectFinals(skipper, replay);
  expect([...viewerErrors, ...skipperErrors]).toEqual([]);
  await viewer.context().close();
  await skipper.context().close();
});

test('F-11 shows a not-found message for an unknown or malformed battle id', async ({
  browser,
  baseURL,
}) => {
  const page = await freshPage(browser, baseURL);
  const errors = collectErrors(page);
  const replayRequests: string[] = [];
  page.on('request', (request) => {
    const path = new URL(request.url()).pathname;
    if (path.startsWith('/api/battles/')) replayRequests.push(path);
  });
  const answered = page.waitForResponse(
    (response) => new URL(response.url()).pathname === replayPath(UNKNOWN_BATTLE),
  );
  await page.goto(`/replays/${UNKNOWN_BATTLE}`);
  expect((await answered).status()).toBe(404);
  await expect(page.getByTestId('shared-not-found')).toContainText(NOT_FOUND_TEXT);
  await expect(page.getByTestId('shared-home')).toHaveText('Về MeowMeta');
  await page.goto('/replays/not-a-uuid');
  await expect(page.getByTestId('shared-not-found')).toContainText(NOT_FOUND_TEXT);
  expect(replayRequests).toEqual([replayPath(UNKNOWN_BATTLE)]);
  const appErrors = errors.filter((error) => !error.includes('Failed to load resource'));
  expect(appErrors).toEqual([]);
  expect(errors.length).toBeLessThanOrEqual(1);
  await page.getByTestId('shared-home').click();
  await expect(page).toHaveURL('/');
  await page.context().close();
});
