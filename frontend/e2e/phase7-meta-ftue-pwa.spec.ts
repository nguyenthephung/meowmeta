import { expect, test, type Page } from '@playwright/test';
import { isGuestId, type Schemas } from '../src/app/api/contract';
import { parseRunState } from '../src/app/api/run-state';
import { collectErrorsWithImages } from './support/page-errors';
import { continueToNextScreen, fightToRoundResult } from './support/run-flow';

const GUEST_ID_STORAGE_KEY = 'meowmeta.guestId.v1';
const FTUE_STORAGE_KEY = 'meowmeta.ftue.v1';
const FTUE_DONE_VALUE = 'done';

type MetaStatsResponse = Schemas['MetaStatsResponse'];

function pngDimensions(bytes: Buffer): { width: number; height: number } {
  const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!bytes.subarray(0, 8).equals(pngMagic)) {
    throw new Error('Response is not a valid PNG file');
  }
  return {
    width: bytes.readUInt32BE(16),
    height: bytes.readUInt32BE(20),
  };
}

async function startRunFromTitle(
  page: Page,
): Promise<{ run: ReturnType<typeof parseRunState>; guestHeader: string | null }> {
  await page.goto('/');
  await expect(page.getByTestId('title-screen')).toBeVisible();

  let guestHeader: string | null = null;
  page.on('request', (request) => {
    if (request.method() === 'POST' && new URL(request.url()).pathname === '/api/runs') {
      guestHeader = request.headers()['x-guest-id'] ?? null;
    }
  });

  const created = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' && new URL(response.url()).pathname === '/api/runs',
  );
  await page.getByTestId('play-now-button').click();
  const run = parseRunState(await (await created).json());
  await expect(page).toHaveURL(`/runs/${run.runId}`);
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  return { run, guestHeader };
}

test('clean profile generates guestId, sends X-Guest-Id, shows FTUE in Round 1 without blocking drag, and hides after skip & reload', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  const { run, guestHeader } = await startRunFromTitle(page);

  const storedGuestId = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    GUEST_ID_STORAGE_KEY,
  );
  expect(storedGuestId).not.toBeNull();
  expect(isGuestId(storedGuestId ?? '')).toBe(true);
  expect(guestHeader).toBe(storedGuestId);

  const ftue = page.getByTestId('ftue-coach');
  await expect(ftue).toBeVisible();
  await expect(ftue).toHaveAttribute('data-ftue-step', '1');
  await expect(ftue).toHaveCSS('pointer-events', 'none');

  const catalog = (await (await page.request.get('/api/catalog')).json()) as Schemas['Catalog'];
  const itemCodes = new Set(catalog.items.map((item) => item.code));
  const affordable = run.shop.slots.find(
    (slot) =>
      slot.offer !== undefined &&
      itemCodes.has(slot.offer.itemCode) &&
      slot.offer.price <= run.gold,
  );
  if (affordable === undefined) {
    throw new Error('no affordable item shop slot in Round 1');
  }
  const buyableSlot = page.getByTestId(`shop-slot-${affordable.slotIndex}`);
  await expect(buyableSlot).toBeVisible();
  const storageBox = page.getByTestId('storage-box');
  const slotBox = await buyableSlot.boundingBox();
  const storageBoxRect = await storageBox.boundingBox();
  if (slotBox === null || storageBoxRect === null) {
    throw new Error('shop slot or storage box is not laid out');
  }

  const buyResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'POST' &&
      new URL(response.url()).pathname.endsWith('/shop/buy'),
  );
  await page.mouse.move(slotBox.x + slotBox.width / 2, slotBox.y + slotBox.height / 2);
  await page.mouse.down();
  await page.mouse.move(
    storageBoxRect.x + storageBoxRect.width / 2,
    storageBoxRect.y + storageBoxRect.height / 2,
    { steps: 8 },
  );
  await page.mouse.up();
  expect((await buyResponse).status()).toBe(200);

  await page.getByTestId('ftue-next').click();
  await expect(ftue).toHaveAttribute('data-ftue-step', '2');
  await page.getByTestId('ftue-skip').click();
  await expect(ftue).toHaveCount(0);

  const ftueValue = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    FTUE_STORAGE_KEY,
  );
  expect(ftueValue).toBe(FTUE_DONE_VALUE);

  await page.reload();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 1');
  await expect(page.getByTestId('ftue-coach')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('advancing from Round 1 to Round 2 hides FTUE and persists done across reload', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await startRunFromTitle(page);
  await expect(page.getByTestId('ftue-coach')).toBeVisible();

  await fightToRoundResult(page);
  await continueToNextScreen(page);

  await expect(page.getByTestId('hud-round')).toHaveText('Round 2');
  await expect(page.getByTestId('ftue-coach')).toHaveCount(0);
  const ftueValue = await page.evaluate(
    (key) => window.localStorage.getItem(key),
    FTUE_STORAGE_KEY,
  );
  expect(ftueValue).toBe(FTUE_DONE_VALUE);

  await page.reload();
  await expect(page.getByTestId('hud-round')).toHaveText('Round 2');
  await expect(page.getByTestId('ftue-coach')).toHaveCount(0);
  expect(errors).toEqual([]);
});

test('/meta page matches GET /api/meta/stats across ALL, GHOST, and BOT filters and exposes Grafana link', async ({
  page,
}) => {
  const errors = collectErrorsWithImages(page);
  await page.goto('/');
  await expect(page.getByTestId('open-meta-button')).toBeVisible();

  const initialResponse = page.waitForResponse(
    (response) =>
      response.request().method() === 'GET' &&
      new URL(response.url()).pathname === '/api/meta/stats',
  );
  await page.getByTestId('open-meta-button').click();
  await expect(page).toHaveURL('/meta');

  const allStats = (await (await initialResponse).json()) as MetaStatsResponse;
  await expect(page.getByTestId('meta-page')).toBeVisible();
  await expect(page.getByTestId('meta-total-battles')).toContainText(`${allStats.totalBattles}`);
  await expect(page.getByTestId('meta-class-row')).toHaveCount(allStats.classes.length);
  await expect(page.getByTestId('meta-subclass-row')).toHaveCount(allStats.subclasses.length);
  await expect(page.getByTestId('meta-crafted-row')).toHaveCount(allStats.craftedItems.length);

  for (const kind of ['GHOST', 'BOT', 'ALL'] as const) {
    const responsePromise = page.waitForResponse(
      (response) =>
        response.request().method() === 'GET' &&
        new URL(response.url()).pathname === '/api/meta/stats' &&
        new URL(response.url()).searchParams.get('opponentKind') === kind,
    );
    await page.getByTestId(`meta-filter-${kind}`).click();
    const filtered = (await (await responsePromise).json()) as MetaStatsResponse;
    await expect(page.getByTestId('meta-total-battles')).toContainText(`${filtered.totalBattles}`);
    await expect(page.getByTestId('meta-class-row')).toHaveCount(filtered.classes.length);
  }

  const grafanaLink = page.getByTestId('open-grafana-link');
  await expect(grafanaLink).toBeVisible();
  const href = await grafanaLink.getAttribute('href');
  expect(href).toMatch(/^https?:\/\//);
  await expect(grafanaLink).toHaveAttribute('target', '_blank');

  await page.getByTestId('meta-back-button').click();
  await expect(page).toHaveURL('/');
  expect(errors).toEqual([]);
});

test('PWA manifest and every declared icon return HTTP 200 with exact PNG dimensions', async ({
  page,
}) => {
  const manifestRes = await page.request.get('/manifest.webmanifest');
  expect(manifestRes.status()).toBe(200);
  const manifest = (await manifestRes.json()) as {
    name: string;
    theme_color: string;
    icons: { src: string; sizes: string; type: string }[];
  };
  expect(manifest.name).toBe('MeowMeta');
  expect(manifest.theme_color.toUpperCase()).toBe('#1F1712');
  expect(manifest.icons.length).toBeGreaterThanOrEqual(3);

  for (const icon of manifest.icons) {
    const iconUrl = icon.src.startsWith('/') ? icon.src : `/${icon.src}`;
    const res = await page.request.get(iconUrl);
    expect(res.status(), iconUrl).toBe(200);
    const { width, height } = pngDimensions(await res.body());
    const [expectedW, expectedH] = icon.sizes.split('x').map(Number);
    expect([width, height], iconUrl).toEqual([expectedW, expectedH]);
  }
});
