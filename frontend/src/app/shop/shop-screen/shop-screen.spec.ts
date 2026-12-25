import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { catalogDocument } from '../../../testing/catalog-fixture';
import { routes } from '../../app.routes';

const RUN_ID = '0b6d2c1e-8f3a-4e5b-9a7c-1d2e3f4a5b6c';

const richRoundOne = {
  runId: RUN_ID,
  classCode: 'RICH',
  round: 1,
  hearts: 5,
  trophies: 0,
  gold: 11,
  status: 'IN_PROGRESS',
  phase: 'SHOP',
  backpack: {
    bags: [
      {
        bagInstanceId: 'bag00001',
        bagCode: 'STARTER_BACKPACK',
        anchor: { x: 2, y: 2 },
        rotation: 0,
      },
      {
        bagInstanceId: 'bag00002',
        bagCode: 'RICH_CASH_SUITCASE',
        anchor: { x: 6, y: 2 },
        rotation: 0,
      },
    ],
    items: [
      {
        itemInstanceId: 'item0001',
        itemCode: 'MOTORBIKE_HELMET',
        anchor: { x: 6, y: 2 },
        rotation: 0,
      },
      { itemInstanceId: 'item0002', itemCode: 'BELUGA', anchor: { x: 2, y: 2 }, rotation: 0 },
    ],
    storage: [],
    recipeLinks: [],
  },
  shop: {
    slots: [
      {
        slotIndex: 0,
        reserved: false,
        offer: { itemCode: 'PIGGY_BANK', rarity: 'COMMON', price: 4, onSale: false },
      },
      {
        slotIndex: 1,
        reserved: false,
        offer: { itemCode: 'RUBY_GEM', rarity: 'RARE', price: 2, onSale: true },
      },
      {
        slotIndex: 2,
        reserved: false,
        offer: { itemCode: 'LEATHER_POUCH', rarity: 'COMMON', price: 4, onSale: false },
      },
      {
        slotIndex: 3,
        reserved: false,
        offer: { itemCode: 'DRIED_FISH', rarity: 'COMMON', price: 3, onSale: false },
      },
      {
        slotIndex: 4,
        reserved: false,
        offer: { itemCode: 'BELUGA', rarity: 'COMMON', price: 5, onSale: false },
      },
    ],
    rollCost: 2,
  },
  buildStats: { dpsMilli: 0, staminaUseMilliPerSec: 0, staminaRegenMilliPerSec: 1000 },
};

async function openRun(run: object): Promise<HTMLElement> {
  const harness = await RouterTestingHarness.create();
  const navigation = harness.navigateByUrl(`/runs/${RUN_ID}`);
  await navigation;
  TestBed.tick();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(`/api/runs/${RUN_ID}`).flush(run);
  http.expectOne('/api/catalog').flush(catalogDocument);
  await TestBed.inject(ApplicationRef).whenStable();
  harness.detectChanges();
  const root = harness.routeNativeElement;
  if (root === null) throw new Error('no routed component');
  return root;
}

function text(root: HTMLElement, testId: string): string {
  return (
    root.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  );
}

describe('ShopScreen', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
      ],
    });
  });

  it('shows the Round 1 HUD of a fresh run', async () => {
    const root = await openRun(richRoundOne);
    expect(text(root, 'hud-hearts')).toContain('5/5');
    expect(text(root, 'hud-trophies')).toContain('0/10');
    expect(text(root, 'hud-round')).toBe('Round 1');
    expect(text(root, 'hud-gold')).toContain('11');
    expect(text(root, 'hud-class')).toContain('Tư Bản');
  });

  it('draws the starter items at their anchors with names', async () => {
    const root = await openRun(richRoundOne);
    const items = [...root.querySelectorAll('[data-testid="backpack-item"]')].map((item) => [
      item.getAttribute('data-item-code'),
      item.getAttribute('data-anchor'),
      item.textContent?.trim(),
    ]);
    expect(items).toEqual([
      ['MOTORBIKE_HELMET', '6,2', 'Mũ Bảo Hiểm'],
      ['BELUGA', '2,2', 'Beluga'],
    ]);
  });

  it('opens the 16 cells of the starter backpack and class bag', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelectorAll('[data-layer="L1"] [data-open="true"]')).toHaveLength(16);
  });

  it('shows the 5 shop slots with the sale badge', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelectorAll('[data-testid="shop-dock"] [data-slot]')).toHaveLength(5);
    expect(text(root, 'shop-dock')).toContain('-50% SALE');
  });

  it('reports a run id that is not a UUID as not found without asking the server', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/runs/not-a-run');
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone((request) => request.url.startsWith('/api/runs'));
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent).toContain(
      'Không tìm thấy Run này.',
    );
  });

  it('reports a RunState that breaks the contract instead of rendering it', async () => {
    const root = await openRun({ ...richRoundOne, hearts: 9 });
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('$.hearts');
  });
});
