import { expect, type Page } from '@playwright/test';
import { startFight } from './run-flow';
import { goldenBattle, type GoldenName } from './golden-battle';
const BATTLES_PATH = /\/api\/runs\/[0-9a-f-]{36}\/battles$/;
export async function fightGolden(page: Page, name: GoldenName): Promise<void> {
  const golden = goldenBattle(name);
  await page.route(BATTLES_PATH, async (route) => {
    const response = await route.fetch();
    const real = await response.json();
    return route.fulfill({ response, json: { ...real, ...golden, crafted: [] } });
  });
  await page.goto('/');
  await page.locator('button[data-class-code="CHAOS"]').click();
  await page.getByTestId('play-now-button').click();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await startFight(page);
  await expect(page.getByTestId('arena-screen')).toBeVisible();
}
export async function reachTick(page: Page, tick: number, timeout = 15_000): Promise<void> {
  await page.waitForFunction(
    (tick) =>
      Number(document.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-tick')) >=
      tick,
    tick,
    { polling: 'raf', timeout },
  );
}
