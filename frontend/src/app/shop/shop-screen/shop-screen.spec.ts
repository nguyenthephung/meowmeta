import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting,
  type TestRequest,
} from '@angular/common/http/testing';
import { ApplicationRef, ErrorHandler, signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter, withComponentInputBinding } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { catalogDocument } from '../../../testing/catalog-fixture';
import { GOLDEN_EVENTS, replayDocument } from '../../../testing/replay-fixture';
import { ANIMATION_FRAMES } from '../../arena/replay/battle-replay-scheduler';
import { routes } from '../../app.routes';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { RECORDING_SFX, RecordingSfx } from '../../../testing/recording-sfx';
import { Sfx } from '../../audio/sfx';
import { CELL_PX } from '../piece-style';
import { FIGHT_COUNTDOWN_MS } from '../fight-phase';
import { ROPE_HOLD_MS } from '../market/rope-pull';
import { SHOPKEEPER_MOODS } from '../market/shopkeeper';
import { HALTED_TEXT, dragNoticeText } from '../shop-notice';

const RUN_ID = '0b6d2c1e-8f3a-4e5b-9a7c-1d2e3f4a5b6c';

const richRoundOne = {
  runId: RUN_ID,
  classCode: 'RICH',
  round: 1,
  hearts: 5,
  trophies: 0,
  gold: 11,
  economy: { winStreak: 0, lossStreak: 0, lastIncome: { base: 7, interest: 0, streak: 0 } },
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
    freeRolls: 0,
  },
  buildStats: { dpsMilli: 0, staminaUseMilliPerSec: 0, staminaRegenMilliPerSec: 1000 },
};

async function openRunHarness(run: object): Promise<RouterTestingHarness> {
  const harness = await RouterTestingHarness.create();
  const navigation = harness.navigateByUrl(`/runs/${RUN_ID}`);
  await navigation;
  TestBed.tick();
  const http = TestBed.inject(HttpTestingController);
  http.expectOne(`/api/runs/${RUN_ID}`).flush(run);
  http.expectOne('/api/catalog').flush(catalogDocument);
  await TestBed.inject(ApplicationRef).whenStable();
  harness.detectChanges();
  return harness;
}
async function openRun(run: object): Promise<HTMLElement> {
  const root = (await openRunHarness(run)).routeNativeElement;
  if (root === null) throw new Error('no routed component');
  return root;
}

function text(root: HTMLElement, testId: string): string {
  return (
    root.querySelector(`[data-testid="${testId}"]`)?.textContent?.replace(/\s+/g, ' ').trim() ?? ''
  );
}

const RUN_URL = `/api/runs/${RUN_ID}`;
const OUTSIDE = { clientX: -1, clientY: -1 };

function over({ x, y }: { x: number; y: number }) {
  return { clientX: x * CELL_PX + CELL_PX / 2, clientY: y * CELL_PX + CELL_PX / 2 };
}

/** jsdom has no layout: every point at or right/below the origin hits the grid, whose rect starts at 0,0. */
function stubElementsFromPoint(root: HTMLElement): void {
  const grid = gridOf(root);
  Object.defineProperty(document, 'elementsFromPoint', {
    configurable: true,
    value: (x: number, y: number) => (x >= 0 && y >= 0 ? [grid] : []),
  });
}

function gridOf(root: HTMLElement): HTMLElement {
  const grid = root.querySelector<HTMLElement>('[data-drop-zone="GRID"]');
  if (grid === null) throw new Error('no backpack grid');
  return grid;
}

function slotOf(root: HTMLElement, slotIndex: number): HTMLElement {
  const slot = root.querySelector<HTMLElement>(`[data-slot="${slotIndex}"]`);
  if (slot === null) throw new Error(`no shop slot ${slotIndex}`);
  return slot;
}

function heldPiece(root: HTMLElement): Element | null {
  return root.querySelector('[data-testid="held-piece"]');
}

function pointer(
  target: EventTarget,
  type: 'pointerdown' | 'pointerup',
  at: { clientX: number; clientY: number },
): void {
  target.dispatchEvent(new PointerEvent(type, { bubbles: true, button: 0, ...at }));
}

const ROPE_ROLL_PX = 48;

function ropeOf(root: HTMLElement): HTMLElement {
  const rope = root.querySelector<HTMLElement>('[data-testid="roll-button"]');
  if (rope === null) throw new Error('no roll rope');
  return rope;
}

function pullRope(root: HTMLElement, dy = ROPE_ROLL_PX): void {
  ropeOf(root).dispatchEvent(
    new PointerEvent('pointerdown', { bubbles: true, button: 0, clientY: 600 }),
  );
  document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientY: 600 + dy }));
  document.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientY: 600 + dy }));
}

function withFakeTimers(run: () => void): void {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
  try {
    run();
  } finally {
    vi.useRealTimers();
  }
}

function holdRopeKey(root: HTMLElement, holdMs = ROPE_HOLD_MS): void {
  const rope = ropeOf(root);
  withFakeTimers(() => {
    rope.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Enter' }));
    vi.advanceTimersByTime(holdMs);
  });
  rope.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true, key: 'Enter' }));
}

function pressFight(root: HTMLElement): void {
  const button = root.querySelector<HTMLButtonElement>('[data-testid="fight-button"]');
  if (button === null) throw new Error('no fight button');
  withFakeTimers(() => {
    button.click();
    vi.advanceTimersByTime(FIGHT_COUNTDOWN_MS);
  });
}

function nextMutation(path: string): Promise<TestRequest> {
  const http = TestBed.inject(HttpTestingController);
  return vi.waitFor(() => http.expectOne({ method: 'POST', url: `${RUN_URL}/${path}` }));
}

async function settle(): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve));
  await TestBed.inject(ApplicationRef).whenStable();
}
let pendingFrame: ((timestampMs: number) => void) | undefined;
const FRAMES = {
  request: (callback: (timestampMs: number) => void) => {
    pendingFrame = callback;
    return 1;
  },
  cancel: () => {
    pendingFrame = undefined;
  },
};
const IGNORED_CANVAS = new Proxy({}, { get: () => () => undefined });
async function paintFrame(): Promise<void> {
  const frame = pendingFrame;
  pendingFrame = undefined;
  const canvas = vi
    .spyOn(HTMLCanvasElement.prototype, 'getContext')
    .mockReturnValue(IGNORED_CANVAS as CanvasRenderingContext2D);
  frame?.(0);
  canvas.mockRestore();
  await settle();
}

const SUBCLASS_SELECT = {
  phase: 'SUBCLASS_SELECT',
  subclassOffer: ['SHARK_TYCOON', 'GODFATHER', 'GEM_MOGUL'],
};
const unprocessable = { status: 422, statusText: 'Unprocessable Content' };
function problem(code: string, status = 422) {
  return { type: 'about:blank', title: code, status, code };
}
function cardCodes(root: HTMLElement): (string | null)[] {
  return [...root.querySelectorAll('[data-testid="subclass-card"]')].map((card) =>
    card.getAttribute('data-subclass-code'),
  );
}
let reported: unknown[] = [];

describe('ShopScreen', () => {
  beforeEach(() => {
    reported = [];
    pendingFrame = undefined;
    localStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes, withComponentInputBinding()),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ANIMATION_FRAMES, useValue: FRAMES },
        { provide: REDUCED_MOTION, useValue: signal(true).asReadonly() },
        RECORDING_SFX,
        {
          provide: ErrorHandler,
          useValue: { handleError: (error: unknown) => reported.push(error) },
        },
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
  it('renders no Shop atmosphere under reduced motion', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelectorAll('[data-ambient]')).toHaveLength(0);
  });

  it('draws the starter items at their anchors as named sprites', async () => {
    const root = await openRun(richRoundOne);
    const items = [...root.querySelectorAll('[data-testid="backpack-item"]')].map((item) => [
      item.getAttribute('data-item-code'),
      item.getAttribute('aria-label'),
      item.querySelector('[data-testid="item-sprite"]')?.getAttribute('data-sprite-src'),
      item.textContent?.trim(),
    ]);
    expect(items).toEqual([
      ['MOTORBIKE_HELMET', 'Mũ Bảo Hiểm (6,2)', 'assets/sprites/MOTORBIKE_HELMET.webp', ''],
      ['BELUGA', 'Beluga (2,2)', 'assets/sprites/BELUGA.webp', ''],
    ]);
  });
  it('draws bag cells as pocket tiles by class pool and full bag sprites only in Bag Mode', async () => {
    const root = await openRun(richRoundOne);
    const bagLayer = () => root.querySelector('[data-layer="L1-bags"]');
    const pockets = [...root.querySelectorAll<HTMLElement>('[data-testid="pocket-tile"]')];
    expect(bagLayer()?.querySelector('img')).toBeNull();
    expect(pockets.map((cell) => cell.style.backgroundImage)).toEqual([
      ...Array<string>(12).fill('url("assets/ui/pocket-patch-all.webp")'),
      ...Array<string>(4).fill('url("assets/ui/pocket-patch-rich.webp")'),
    ]);
    expect(pockets.slice(12).map((cell) => cell.style.backgroundPosition)).toEqual([
      '-128px -64px',
      '0px -192px',
      '-192px 0px',
      '-64px -128px',
    ]);
    root.querySelector<HTMLButtonElement>('[data-testid="bag-mode-toggle"]')?.click();
    await settle();
    expect(
      [...(bagLayer()?.querySelectorAll('img') ?? [])].map((img) => img.getAttribute('src')),
    ).toEqual(['assets/sprites/STARTER_BACKPACK.webp', 'assets/sprites/RICH_CASH_SUITCASE.webp']);
    expect(root.querySelector('[data-testid="pocket-tile"]')).toBeNull();
  });
  it('draws shop offers and stored items as sprites with no tag colour fill', async () => {
    const root = await openRun({
      ...richRoundOne,
      backpack: {
        ...richRoundOne.backpack,
        storage: [{ instanceId: 'item0003', itemCode: 'PIXEL_PIG_SPEAR' }],
      },
    });
    const sources = (selector: string) =>
      [...root.querySelectorAll(selector)].map((leaf) => leaf.getAttribute('data-sprite-src'));
    expect(sources('[data-testid="shop-dock"] [data-testid="slot-sprite"]')).toEqual([
      'assets/sprites/PIGGY_BANK.webp',
      'assets/sprites/RUBY_GEM.webp',
      'assets/sprites/LEATHER_POUCH.webp',
      'assets/sprites/DRIED_FISH.webp',
      'assets/sprites/BELUGA.webp',
    ]);
    expect(sources('[data-testid="storage-box"] [data-testid="stored-sprite"]')).toEqual([
      'assets/sprites/PIXEL_PIG_SPEAR.webp',
    ]);
    const pieces = root.querySelectorAll(
      '[data-layer="L2"], [data-testid="shop-dock"], [data-testid="storage-box"]',
    );
    for (const piece of pieces) expect(piece.querySelector('[class*="bg-tag-"]')).toBeNull();
  });

  it('opens the 16 cells of the starter backpack and class bag', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelectorAll('[data-layer="L1"] [data-open="true"]')).toHaveLength(16);
  });

  it('shows the 5 shop slots with the -50% sign and the struck list price on the sale offer', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelectorAll('[data-testid="shop-dock"] [data-slot]')).toHaveLength(5);
    const sale = slotOf(root, 1);
    expect(sale.getAttribute('data-testid')).toBe('shop-slot-1');
    expect(text(sale, 'slot-sale')).toBe('-50%');
    expect(text(sale, 'slot-price')).toBe('2g');
    expect(sale.querySelector('s[data-testid="slot-list-price"]')).not.toBeNull();
    expect(root.querySelectorAll('[data-testid="slot-sale"]')).toHaveLength(1);
  });
  it('puts the CAT offer in the cage and the rest on the mat, each in slotIndex order', async () => {
    const root = await openRun(richRoundOne);
    const slots = (area: string) =>
      [...root.querySelectorAll(`[data-testid="${area}"] [data-slot]`)].map((slot) =>
        slot.getAttribute('data-slot'),
      );
    expect(slots('market-mat')).toEqual(['0', '1', '2', '3']);
    expect(slots('market-cage')).toEqual(['4']);
    expect(
      [...root.querySelectorAll('[data-testid="slot-cloth"]')].map((cloth) =>
        cloth.getAttribute('src'),
      ),
    ).toEqual([
      'assets/ui/market/cloth-common.webp',
      'assets/ui/market/cloth-rare.webp',
      'assets/ui/market/cloth-common.webp',
      'assets/ui/market/cloth-common.webp',
      'assets/ui/market/cloth-common.webp',
    ]);
  });
  it('keeps the cage with no cat and covers a bought slot with the sold-out sign', async () => {
    const soldOut = {
      ...richRoundOne,
      shop: {
        ...richRoundOne.shop,
        slots: richRoundOne.shop.slots.map((slot) =>
          slot.slotIndex === 4 ? { slotIndex: 4, reserved: false } : slot,
        ),
      },
    };
    const root = await openRun(soldOut);
    expect(root.querySelector('[data-testid="market-cage"]')).not.toBeNull();
    expect(text(slotOf(root, 4), 'slot-sold')).toBe('ĐÃ BÁN');
    expect(slotOf(root, 4).querySelector('[data-testid="reserve-button"]')).toBeNull();
  });
  it('marks the reserved offer with the Giữ hàng bow above the roll tarp', async () => {
    const reserved = {
      ...richRoundOne,
      shop: {
        ...richRoundOne.shop,
        slots: richRoundOne.shop.slots.map((slot) =>
          slot.slotIndex === 2 ? { ...slot, reserved: true } : slot,
        ),
      },
    };
    const root = await openRun(reserved);
    expect(text(slotOf(root, 2), 'slot-reserved')).toBe('Giữ hàng');
    expect(slotOf(root, 2).classList).toContain('z-20');
    expect(root.querySelector('[data-testid="roll-tarp"]')?.classList).toContain('z-10');
  });

  it('shows the Round income of economy.lastIncome in the HUD', async () => {
    const root = await openRun({
      ...richRoundOne,
      economy: { winStreak: 4, lossStreak: 0, lastIncome: { base: 11, interest: 3, streak: 2 } },
    });
    const income = root.querySelector('[data-testid="income-breakdown"]');
    expect(income?.getAttribute('data-base')).toBe('11');
    expect(income?.getAttribute('data-interest')).toBe('3');
    expect(income?.getAttribute('data-streak')).toBe('2');
    expect([...(income?.children ?? [])].map((part) => part.textContent.trim())).toEqual([
      '+11g',
      '+3g lãi',
      '+2g chuỗi',
    ]);
  });
  describe('Dì Tư Mèo', () => {
    const mood = (root: HTMLElement) =>
      root.querySelector('[data-testid="shopkeeper"]')?.getAttribute('data-mood');
    const sprites = (root: HTMLElement) => [
      ...root.querySelectorAll<HTMLImageElement>('[data-testid="shopkeeper"] img[alt="Dì Tư Mèo"]'),
    ];
    const sources = (images: HTMLImageElement[]) =>
      images.map((image) => image.getAttribute('src'));
    const shownSprites = (root: HTMLElement) =>
      sources(sprites(root).filter((image) => !image.hidden));
    const broke = { ...richRoundOne, gold: 1 };
    afterEach(() => {
      Reflect.deleteProperty(document, 'elementsFromPoint');
    });
    it('greets a fresh Round with Hàng mới về nè! in a polite live bubble', async () => {
      const root = await openRun(richRoundOne);
      expect(mood(root)).toBe('idle');
      expect(shownSprites(root)).toEqual(['assets/ui/market/shopkeeper-idle.webp']);
      const bubble = root.querySelector('[data-testid="shopkeeper-bubble"]');
      expect(bubble?.getAttribute('aria-live')).toBe('polite');
      expect(text(root, 'shopkeeper-bubble')).toContain('Hàng mới về nè!');
    });
    it('keeps one image per mood in the DOM and only changes which one is shown', async () => {
      const root = await openRun(broke);
      const before = sprites(root);
      expect(sources(before)).toEqual(
        SHOPKEEPER_MOODS.map((name) => `assets/ui/market/shopkeeper-${name}.webp`),
      );
      expect(shownSprites(root)).toEqual(['assets/ui/market/shopkeeper-sad.webp']);
      pullRope(root);
      await settle();
      expect(shownSprites(root)).toEqual(['assets/ui/market/shopkeeper-angry.webp']);
      const after = sprites(root);
      expect(after).toHaveLength(before.length);
      expect(after.every((image, index) => image === before[index])).toBe(true);
    });
    it('comforts a loss streak on opening the stall', async () => {
      const root = await openRun({
        ...richRoundOne,
        economy: { winStreak: 0, lossStreak: 2, lastIncome: { base: 7, interest: 0, streak: 1 } },
      });
      expect(mood(root)).toBe('sad');
    });
    it('tells a player who can pay neither a Roll nor any offer that the money is gone', async () => {
      const root = await openRun(broke);
      expect(mood(root)).toBe('sad');
      expect(text(root, 'shopkeeper-bubble')).toContain('Hết tiền rồi hả con?');
    });
    it('gets angry at an unpaid offer snapped back onto the stall', async () => {
      const root = await openRun(broke);
      stubElementsFromPoint(root);
      pointer(slotOf(root, 0), 'pointerdown', OUTSIDE);
      pointer(document, 'pointerup', over({ x: 3, y: 3 }));
      await settle();
      TestBed.inject(HttpTestingController).expectNone({ method: 'POST' });
      expect(mood(root)).toBe('angry');
      expect(text(root, 'shopkeeper-bubble')).toContain('Ê, chưa trả tiền nha!');
    });
    it('gets angry at the rope pulled without the gold for a Roll', async () => {
      const root = await openRun(broke);
      pullRope(root);
      await settle();
      expect(mood(root)).toBe('angry');
    });
    it('is happy on a Reserve, then sweeps on the Roll', async () => {
      const root = await openRun(richRoundOne);
      slotOf(root, 2).querySelector<HTMLButtonElement>('[data-testid="reserve-button"]')?.click();
      await settle();
      expect(mood(root)).toBe('happy');
      pullRope(root);
      await settle();
      expect(mood(root)).toBe('sweep');
    });
    it('whispers an undiscovered recipe hint without leaking Beluga when Piggy Bank is hovered', async () => {
      const root = await openRun(richRoundOne);
      slotOf(root, 0).dispatchEvent(new PointerEvent('pointerenter'));
      await settle();
      expect(mood(root)).toBe('whisper');
      expect(text(root, 'shopkeeper-bubble')).not.toBe('');
      expect(text(root, 'shopkeeper-bubble')).not.toContain('Beluga');
    });
    it('names the result in the hint once this browser has discovered the recipe', async () => {
      localStorage.setItem('meowmeta.discoveredRecipes.v1', JSON.stringify(['TYCOON_BELUGA']));
      const root = await openRun(richRoundOne);
      slotOf(root, 0).dispatchEvent(new PointerEvent('pointerenter'));
      await settle();
      expect(mood(root)).toBe('whisper');
      expect(text(root, 'shopkeeper-bubble')).toContain('Beluga Tỉ Phú');
    });
    it('keeps the result secret in the hint of an undiscovered recipe', async () => {
      const root = await openRun(richRoundOne);
      slotOf(root, 0).dispatchEvent(new PointerEvent('pointerenter'));
      await settle();
      expect(text(root, 'shopkeeper-bubble')).not.toContain('Tỉ Phú');
    });
    it('keeps the Roll sweep over a rare offer rolled in under reduced motion, with no crate lid', async () => {
      const root = await openRun(richRoundOne);
      pullRope(root);
      const roll = await nextMutation('shop/roll');
      const slots = richRoundOne.shop.slots.map((slot) =>
        slot.slotIndex === 3
          ? { ...slot, offer: { itemCode: 'RUBY_GEM', rarity: 'EPIC', price: 7, onSale: false } }
          : slot,
      );
      roll.flush({ ...richRoundOne, gold: 9, shop: { ...richRoundOne.shop, slots } });
      await settle();
      expect(mood(root)).toBe('sweep');
      expect(root.querySelector('[data-testid="crate-lid"]')).toBeNull();
    });
    it('keeps quiet when the hovered offer pairs with nothing owned', async () => {
      const root = await openRun(richRoundOne);
      slotOf(root, 3).dispatchEvent(new PointerEvent('pointerenter'));
      await settle();
      expect(mood(root)).toBe('idle');
    });
  });
  it('shows the fish bowl and Mèo đi vắng in a cage with no cat', async () => {
    const root = await openRun({
      ...richRoundOne,
      shop: {
        ...richRoundOne.shop,
        slots: richRoundOne.shop.slots.map((slot) =>
          slot.slotIndex === 4 ? { slotIndex: 4, reserved: false } : slot,
        ),
      },
    });
    const empty = root.querySelector<HTMLElement>(
      '[data-testid="market-cage"] [data-testid="cage-empty"]',
    );
    expect(empty?.textContent.trim()).toBe('Mèo đi vắng');
    expect(empty?.querySelector('img')?.getAttribute('src')).toBe(
      'assets/ui/market/fish-bowl.webp',
    );
    expect(root.querySelector('[data-testid="cage-door"]')?.getAttribute('data-door')).toBe('SHUT');
  });
  it('opens the cage door while a cat is held out of the cage', async () => {
    const root = await openRun(richRoundOne);
    expect(root.querySelector('[data-testid="cage-empty"]')).toBeNull();
    pointer(slotOf(root, 4), 'pointerdown', OUTSIDE);
    await settle();
    expect(root.querySelector('[data-testid="cage-door"]')?.getAttribute('data-door')).toBe('OPEN');
  });
  describe('the Roll button', () => {
    const rollButton = (root: HTMLElement) =>
      root.querySelector<HTMLButtonElement>('[data-testid="roll-button"]');
    const withShop = (gold: number, freeRolls: number) => ({
      ...richRoundOne,
      gold,
      shop: { ...richRoundOne.shop, freeRolls },
    });
    it('costs rollCost with no free roll', async () => {
      const root = await openRun(withShop(2, 0));
      expect(rollButton(root)?.getAttribute('data-free-rolls')).toBe('0');
      expect(text(root, 'roll-cost')).toBe('2g');
      expect(root.querySelector('[data-testid="roll-free"]')).toBeNull();
      expect(rollButton(root)?.getAttribute('aria-disabled')).toBe('false');
    });
    it('greys the rope below rollCost with no free roll and sends nothing when pulled', async () => {
      const root = await openRun(withShop(1, 0));
      expect(rollButton(root)?.getAttribute('aria-disabled')).toBe('true');
      pullRope(root);
      await settle();
      TestBed.inject(HttpTestingController).expectNone({
        method: 'POST',
        url: `${RUN_URL}/shop/roll`,
      });
    });
    it('rolls when the rope is pulled 40px down and released', async () => {
      const root = await openRun(withShop(7, 0));
      pullRope(root, 40);
      (await nextMutation('shop/roll')).flush(richRoundOne);
      await settle();
    });
    it('rolls once Enter is held 400ms on the rope', async () => {
      const root = await openRun(withShop(7, 0));
      holdRopeKey(root);
      (await nextMutation('shop/roll')).flush(richRoundOne);
      await settle();
    });
    it.each([
      ['a click', (root: HTMLElement) => pullRope(root, 0)],
      ['Enter let go before 400ms', (root: HTMLElement) => holdRopeKey(root, ROPE_HOLD_MS - 1)],
    ])('sends nothing on %s and hints to pull the rope down', async (_, press) => {
      const root = await openRun(withShop(7, 0));
      press(root);
      await settle();
      TestBed.inject(HttpTestingController).expectNone({
        method: 'POST',
        url: `${RUN_URL}/shop/roll`,
      });
      expect(text(root, 'roll-hint')).toBe('Kéo xuống để bày lại');
    });
    it('springs back without a request when the rope is pulled only 39px', async () => {
      const root = await openRun(withShop(7, 0));
      pullRope(root, 39);
      await settle();
      TestBed.inject(HttpTestingController).expectNone({
        method: 'POST',
        url: `${RUN_URL}/shop/roll`,
      });
    });
    it('costs 0g and stays enabled at 0 gold while a free roll is left', async () => {
      const root = await openRun(withShop(0, 1));
      expect(rollButton(root)?.getAttribute('data-free-rolls')).toBe('1');
      expect(text(root, 'roll-cost')).toBe('0g');
      expect(text(root, 'roll-free')).toBe('Miễn phí');
      expect(rollButton(root)?.getAttribute('aria-disabled')).toBe('false');
    });
  });
  describe('FIGHT and the replay (STATECHART 5)', () => {
    const BATTLES_URL = `${RUN_URL}/battles`;
    const created = { status: 201, statusText: 'Created' };
    const battleReply = () =>
      replayDocument(GOLDEN_EVENTS['rich-vs-emo'], {
        runId: RUN_ID,
        opponent: { kind: 'BOT', classCode: 'EMO' },
        outcome: 'LOSS',
        trophyDelta: 0,
        heartsRemaining: 4,
      });
    const roundTwo = { ...richRoundOne, round: 2, gold: 12, hearts: 4 };
    const fightButton = (root: HTMLElement) =>
      root.querySelector<HTMLButtonElement>('[data-testid="fight-button"]');
    const hero = (root: HTMLElement, side: string, testId: string) =>
      text(root, `hero-panel"][data-side="${side}"] [data-testid="${testId}`);
    async function fight(root: HTMLElement): Promise<void> {
      pressFight(root);
      const http = TestBed.inject(HttpTestingController);
      (await vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }))).flush(
        battleReply(),
        created,
      );
      await settle();
    }
    it('enables ĐÁNH! in phase SHOP and posts it with an Idempotency-Key and no body', async () => {
      const root = await openRun(richRoundOne);
      expect(fightButton(root)?.textContent?.trim()).toBe('ĐÁNH!');
      expect(fightButton(root)?.disabled).toBe(false);
      pressFight(root);
      const request = await vi.waitFor(() =>
        TestBed.inject(HttpTestingController).expectOne({ method: 'POST', url: BATTLES_URL }),
      );
      expect(request.request.body).toBeNull();
      expect(request.request.headers.has('Idempotency-Key')).toBe(true);
      request.flush(battleReply(), created);
      await settle();
    });
    it('counts Hủy · 3, 2, 1 and posts only once 3000ms have passed', async () => {
      const root = await openRun(richRoundOne);
      const http = TestBed.inject(HttpTestingController);
      const label = () => text(root, 'fight-countdown');
      const fuseRing = () => root.querySelector('[data-testid="fight-fuse-ring"]');
      expect(fuseRing()).toBeNull();
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      try {
        fightButton(root)?.click();
        TestBed.tick();
        expect(label()).toBe('Hủy · 3');
        expect(fuseRing()).not.toBeNull();
        vi.advanceTimersByTime(1000);
        TestBed.tick();
        expect(label()).toBe('Hủy · 2');
        vi.advanceTimersByTime(1000);
        TestBed.tick();
        expect(label()).toBe('Hủy · 1');
        expect(
          root.querySelector('[data-testid="fight-countdown"]')?.getAttribute('data-remaining-ms'),
        ).toBe('1000');
        vi.advanceTimersByTime(999);
        http.expectNone({ method: 'POST', url: BATTLES_URL });
        vi.advanceTimersByTime(1);
      } finally {
        vi.useRealTimers();
      }
      (await vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }))).flush(
        battleReply(),
        created,
      );
      await settle();
    });
    it.each([
      ['a second press', (root: HTMLElement) => fightButton(root)?.click()],
      [
        'Esc',
        () =>
          document.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'Escape' })),
      ],
    ])('cancels the countdown on %s and sends nothing', async (_, cancel) => {
      const root = await openRun(richRoundOne);
      withFakeTimers(() => {
        fightButton(root)?.click();
        vi.advanceTimersByTime(FIGHT_COUNTDOWN_MS / 2);
        cancel(root);
        vi.advanceTimersByTime(FIGHT_COUNTDOWN_MS);
      });
      await settle();
      TestBed.inject(HttpTestingController).expectNone({ method: 'POST', url: BATTLES_URL });
      expect(fightButton(root)?.textContent?.trim()).toBe('ĐÁNH!');
      expect(root.querySelector('[data-testid="fight-countdown"]')).toBeNull();
      expect(root.querySelector('[data-testid="fight-fuse-ring"]')).toBeNull();
    });
    it('lifts nothing and refuses the rope while counting, and lifts again once cancelled', async () => {
      const root = await openRun(richRoundOne);
      stubElementsFromPoint(root);
      fightButton(root)?.click();
      await settle();
      pointer(slotOf(root, 3), 'pointerdown', OUTSIDE);
      pullRope(root);
      await settle();
      expect(heldPiece(root)).toBeNull();
      TestBed.inject(HttpTestingController).expectNone({ method: 'POST' });
      expect(
        root.querySelector<HTMLButtonElement>('[data-testid="recipe-book-button"]')?.disabled,
      ).toBe(true);
      fightButton(root)?.click();
      await settle();
      pointer(slotOf(root, 3), 'pointerdown', OUTSIDE);
      await settle();
      expect(heldPiece(root)).not.toBeNull();
    });
    it('disables ĐÁNH! while a mutation is pending and outside phase SHOP', async () => {
      const root = await openRun(richRoundOne);
      pullRope(root);
      await settle();
      expect(fightButton(root)?.disabled).toBe(true);
      (await nextMutation('shop/roll')).flush(richRoundOne);
      await settle();
      expect(fightButton(root)?.disabled).toBe(false);
    });
    it('opens the Battle screen at full HP with the opponent kind and class of the reply', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      expect(root.querySelector('[data-testid="shop-dock"]')).toBeNull();
      expect(root.querySelector('[data-testid="arena-screen"]')?.getAttribute('data-state')).toBe(
        'PLAYING',
      );
      expect(hero(root, 'LEFT', 'hero-hp')).toBe('90/90');
      expect(hero(root, 'RIGHT', 'hero-hp')).toBe('90/90');
      expect(hero(root, 'LEFT', 'hero-stamina')).toBe('5.0');
      expect(hero(root, 'RIGHT', 'hero-kind')).toBe('BOT');
      expect(hero(root, 'RIGHT', 'hero-class')).toBe('EMO');
      expect(hero(root, 'RIGHT', 'hero-name')).toMatch(/^Bot · /);
      expect(text(root, 'arena-round')).toBe('Round 1');
      expect(text(root, 'arena-hearts')).toContain('5/5');
      expect(root.querySelectorAll('[data-testid="arena-backpack"]')).toHaveLength(2);
    });
    it('marks the pressed speed and skips to the BattleEnded hp and block', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      const button = (testId: string) =>
        root.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`);
      button('speed-4x')?.click();
      await settle();
      expect(button('speed-4x')?.getAttribute('aria-pressed')).toBe('true');
      expect(button('speed-1x')?.getAttribute('aria-pressed')).toBe('false');
      button('skip-button')?.click();
      await settle();
      expect(hero(root, 'LEFT', 'hero-hp')).toBe('0/90');
      expect(hero(root, 'LEFT', 'hero-block')).toBe('27');
      expect(hero(root, 'RIGHT', 'hero-hp')).toBe('60/90');
      expect(hero(root, 'RIGHT', 'hero-block')).toBe('0');
      expect(text(root, 'battle-result')).toBe('Thua');
    });
    const click = (root: HTMLElement, testId: string) =>
      root.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)?.click();
    const logRows = (root: HTMLElement) =>
      [...root.querySelectorAll('[data-testid="combat-log-row"]')].map((row) =>
        ['data-side', 'data-item-code', 'data-damage', 'data-block', 'data-heal']
          .map((name) => row.getAttribute(name))
          .join(' '),
      );
    async function skipToEnded(root: HTMLElement): Promise<void> {
      click(root, 'skip-button');
      await settle();
      await paintFrame();
    }
    async function readAfterBattle(run: object = roundTwo): Promise<void> {
      TestBed.inject(HttpTestingController).expectOne({ method: 'GET', url: RUN_URL }).flush(run);
      await settle();
    }
    async function endBattle(root: HTMLElement, run: object = roundTwo): Promise<void> {
      await skipToEnded(root);
      await readAfterBattle(run);
    }
    function expectRoundTwo(root: HTMLElement): void {
      expect(root.querySelector('[data-testid="arena-screen"]')).toBeNull();
      expect(text(root, 'hud-round')).toBe('Round 2');
      expect(text(root, 'hud-gold')).toContain('12');
      expect(text(root, 'hud-hearts')).toContain('4/5');
    }
    it('reads the run at Ended and shows the round result instead of the Combat Log, with Open Log disabled', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      expect(root.querySelector<HTMLButtonElement>('[data-testid="open-log"]')?.disabled).toBe(
        true,
      );
      await skipToEnded(root);
      expect(root.querySelector('[data-testid="round-result"]')).toBeNull();
      await readAfterBattle({
        ...roundTwo,
        economy: { winStreak: 0, lossStreak: 1, lastIncome: { base: 8, interest: 2, streak: 0 } },
      });
      expect(root.querySelector('[data-testid="combat-log"]')).toBeNull();
      const result = root.querySelector('[data-testid="round-result"]');
      expect(result?.getAttribute('data-outcome')).toBe('LOSS');
      expect(result?.getAttribute('data-hearts')).toBe('4');
      expect(result?.getAttribute('data-trophies')).toBe('0');
      expect(text(root, 'round-result-banner')).toBe('Thua!');
      expect(root.querySelectorAll('[data-testid="round-trophy-slot"]')).toHaveLength(10);
      expect(
        [...root.querySelectorAll('[data-testid="round-heart-slot"]')].map((slot) =>
          slot.getAttribute('data-slot'),
        ),
      ).toEqual(['FULL', 'FULL', 'FULL', 'FULL', 'BROKEN']);
      expect(text(root, 'round-result-income')).toBe('+10g');
      expect(text(root, 'battle-result')).toBe('Thua');
      expect(root.querySelector<HTMLButtonElement>('[data-testid="open-log"]')?.disabled).toBe(
        true,
      );
    });
    it('opens the Combat Log in summary order from Nhật ký trận and returns to the round result', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      await endBattle(root);
      click(root, 'round-result-log');
      await settle();
      expect(logRows(root)).toEqual([
        'LEFT BELUGA 53 21 0',
        'LEFT FOUR_LEAF_CLOVER 0 0 0',
        'RIGHT BANANA_CAT 0 0 21',
        'RIGHT MEDICAL_MASK 0 4 0',
      ]);
      click(root, 'combat-log-close');
      await settle();
      expect(root.querySelector('[data-testid="combat-log"]')).toBeNull();
      expect(root.querySelector('[data-testid="round-result"]')).not.toBeNull();
      TestBed.inject(HttpTestingController).expectNone({ method: 'GET', url: RUN_URL });
    });
    it('returns to the Shop of the RunState read at Ended on Tiếp tục when nothing was crafted', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      await endBattle(root);
      click(root, 'round-result-continue');
      await settle();
      TestBed.inject(HttpTestingController).expectNone({ method: 'GET', url: RUN_URL });
      expectRoundTwo(root);
    });
    it('copies the replay link of the battle from the Combat Log', async () => {
      const writeText = vi.fn(() => Promise.resolve());
      Object.defineProperty(navigator, 'clipboard', {
        configurable: true,
        value: { writeText },
      });
      const root = await openRun(richRoundOne);
      await fight(root);
      await endBattle(root);
      click(root, 'round-result-log');
      await settle();
      const share = root.querySelector('[data-testid="share-replay"]');
      expect(share?.querySelector('img')?.getAttribute('src')).toBe('/assets/ui/icon-share.webp');
      click(root, 'share-replay');
      await settle();
      expect(writeText).toHaveBeenCalledWith(
        `${location.origin}/replays/3c1f8e2a-5b7d-4c9e-8a1b-2d3e4f5a6b7c`,
      );
      expect(text(root, 'share-status')).toBe('Đã chép link');
    });
    it('opens the Subclass pick when the RunState read after the battle is in SUBCLASS_SELECT', async () => {
      const root = await openRun({ ...richRoundOne, round: 4 });
      await fight(root);
      await endBattle(root, { ...richRoundOne, round: 5, hearts: 4, ...SUBCLASS_SELECT });
      expect(text(root, 'round-result-income')).toBe('+7g');
      click(root, 'round-result-continue');
      await settle();
      expect(root.querySelector('[data-testid="arena-screen"]')).toBeNull();
      expect(cardCodes(root)).toEqual(['SHARK_TYCOON', 'GODFATHER', 'GEM_MOGUL']);
      expect(text(root, 'hud-round')).toBe('Round 5');
    });
    it('opens the Game Over summary with its trophy and heart rows when the RunState read after the battle has ended', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      await endBattle(root, { ...roundTwo, hearts: 0, status: 'GAME_OVER', phase: 'ENDED' });
      expect(root.querySelector('[data-testid="round-result-income"]')).toBeNull();
      click(root, 'round-result-continue');
      await settle();
      expect(root.querySelector('[data-testid="arena-screen"]')).toBeNull();
      expect(root.querySelector('[data-testid="fight-button"]')).toBeNull();
      expect(text(root, 'game-over-summary')).toContain('Thua cuộc');
      expect(text(root, 'run-end-reason')).toBe('Hết Tim');
      expect(text(root, 'run-end-round')).toBe('Round 2');
      expect(root.querySelector('[data-testid="run-end-hearts"]')).toBeNull();
      expect(root.querySelector('[data-testid="run-end"]')?.getAttribute('data-hearts')).toBe('0');
      expect(root.querySelector('[data-testid="round-hearts"]')?.getAttribute('data-value')).toBe(
        '0',
      );
      expect(root.querySelectorAll('[data-testid="round-trophy-slot"]')).toHaveLength(10);
      expect(root.querySelectorAll('[data-testid="round-heart-slot"]')).toHaveLength(5);
    });
    it('shows the craft overlay between the Combat Log and the next RunState', async () => {
      const tycoonLine = {
        recipeCode: 'TYCOON_BELUGA',
        primaryInstanceId: 'item0002',
        secondaryInstanceId: 'item0003',
        color: 'GOLD',
        locked: false,
      };
      const piggy = {
        itemInstanceId: 'item0003',
        itemCode: 'PIGGY_BANK',
        anchor: { x: 3, y: 2 },
        rotation: 0,
      };
      const root = await openRun({
        ...richRoundOne,
        backpack: {
          ...richRoundOne.backpack,
          items: [...richRoundOne.backpack.items, piggy],
          recipeLinks: [tycoonLine],
        },
      });
      pressFight(root);
      const http = TestBed.inject(HttpTestingController);
      (await vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }))).flush(
        {
          ...battleReply(),
          crafted: [
            {
              recipeCode: 'TYCOON_BELUGA',
              resultInstanceId: 'crafted1',
              resultItemCode: 'TYCOON_BELUGA',
              placedIn: 'STORAGE',
            },
          ],
        },
        created,
      );
      await settle();
      await endBattle(root, {
        ...roundTwo,
        backpack: {
          ...richRoundOne.backpack,
          items: [richRoundOne.backpack.items[0]],
          storage: [{ instanceId: 'crafted1', itemCode: 'TYCOON_BELUGA' }],
        },
      });
      click(root, 'round-result-continue');
      await settle();
      http.expectNone({ method: 'GET', url: RUN_URL });
      expect(root.querySelector('[data-testid="round-result"]')).toBeNull();
      const line = root.querySelector('[data-testid="craft-line"]');
      expect(line?.getAttribute('data-item-code')).toBe('TYCOON_BELUGA');
      expect(line?.getAttribute('data-placed-in')).toBe('STORAGE');
      expect(line?.textContent).toContain('Beluga Tỉ Phú');
      expect(line?.textContent).toContain('Sọt cất đồ');
      click(root, 'craft-overlay-close');
      await settle();
      expectRoundTwo(root);
    });
    it('records a first craft before the replay plays, names it in the Recipe Book and shows the still new-recipe banner for 1100ms', async () => {
      const tycoonLine = {
        recipeCode: 'TYCOON_BELUGA',
        primaryInstanceId: 'item0002',
        secondaryInstanceId: 'item0003',
        color: 'GOLD',
        locked: false,
      };
      const piggy = {
        itemInstanceId: 'item0003',
        itemCode: 'PIGGY_BANK',
        anchor: { x: 3, y: 2 },
        rotation: 0,
      };
      const root = await openRun({
        ...richRoundOne,
        backpack: {
          ...richRoundOne.backpack,
          items: [...richRoundOne.backpack.items, piggy],
          recipeLinks: [tycoonLine],
        },
      });
      click(root, 'recipe-book-button');
      await settle();
      const results = () => [
        ...root.querySelectorAll<HTMLElement>('[data-testid="recipe-book-result"]'),
      ];
      expect(results().length).toBeGreaterThan(0);
      expect(results().every((result) => result.dataset['discovered'] === 'false')).toBe(true);
      click(root, 'recipe-book-close');
      pressFight(root);
      const http = TestBed.inject(HttpTestingController);
      (await vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }))).flush(
        {
          ...battleReply(),
          crafted: [
            {
              recipeCode: 'TYCOON_BELUGA',
              resultInstanceId: 'crafted1',
              resultItemCode: 'TYCOON_BELUGA',
              placedIn: 'STORAGE',
            },
          ],
        },
        created,
      );
      await settle();
      expect(localStorage.getItem('meowmeta.discoveredRecipes.v1')).toBe('["TYCOON_BELUGA"]');
      await endBattle(root, {
        ...roundTwo,
        backpack: {
          ...richRoundOne.backpack,
          items: [richRoundOne.backpack.items[0]],
          storage: [{ instanceId: 'crafted1', itemCode: 'TYCOON_BELUGA' }],
        },
      });
      click(root, 'round-result-continue');
      await settle();
      const timers = vi.spyOn(globalThis, 'setTimeout');
      click(root, 'craft-overlay-close');
      await settle();
      expectRoundTwo(root);
      expect(text(root, 'evolution-banner')).toContain('Công thức mới!');
      expect(timers).toHaveBeenCalledWith(expect.any(Function), 1100);
      timers.mockRestore();
      expect(text(root, 'evolution-banner-name')).toBe('Beluga Tỉ Phú');
      document.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
      await settle();
      expect(root.querySelector('[data-testid="evolution-banner"]')).toBeNull();
      click(root, 'recipe-book-button');
      await settle();
      const tycoon = root.querySelector(
        '[data-recipe-code="TYCOON_BELUGA"] [data-testid="recipe-book-result"]',
      );
      expect(tycoon?.textContent?.trim()).toBe('Beluga Tỉ Phú');
    });
    it('keeps the ended replay after a failed read at Ended, with Open Log and Tiếp tục to read again', async () => {
      const root = await openRun(richRoundOne);
      await fight(root);
      await skipToEnded(root);
      TestBed.inject(HttpTestingController)
        .expectOne({ method: 'GET', url: RUN_URL })
        .flush(
          { type: 'about:blank', title: 'Down', status: 503 },
          { status: 503, statusText: 'Service Unavailable' },
        );
      await settle();
      expect(text(root, 'arena-message')).not.toBe('');
      expect(root.querySelector('[data-testid="round-result"]')).toBeNull();
      expect(root.querySelector<HTMLButtonElement>('[data-testid="open-log"]')?.disabled).toBe(
        false,
      );
      click(root, 'open-log');
      await settle();
      expect(logRows(root)).toHaveLength(4);
      click(root, 'combat-log-close');
      await settle();
      click(root, 'continue-button');
      await settle();
      await readAfterBattle();
      expect(root.querySelector('[data-testid="arena-message"]')).toBeNull();
      click(root, 'round-result-continue');
      await settle();
      expectRoundTwo(root);
    });
    it('stays in the Shop and reports a rejected FIGHT', async () => {
      const root = await openRun(richRoundOne);
      pressFight(root);
      const http = TestBed.inject(HttpTestingController);
      (await vi.waitFor(() => http.expectOne({ method: 'POST', url: BATTLES_URL }))).flush(
        { type: 'about:blank', title: 'Locked', status: 409, code: 'RUN_LOCKED' },
        { status: 409, statusText: 'Conflict' },
      );
      await settle();
      expect(root.querySelector('[data-testid="arena-screen"]')).toBeNull();
      expect(text(root, 'shop-message')).not.toBe('');
      expect(fightButton(root)?.disabled).toBe(false);
    });
  });
  describe('Subclass pick (STATECHART 5 SubclassModal)', () => {
    const picking = { ...richRoundOne, round: 5, ...SUBCLASS_SELECT };
    it('covers the Shop with 3 relic cards in subclassOffer order and locks FIGHT', async () => {
      const root = await openRun(picking);
      expect(cardCodes(root)).toEqual(['SHARK_TYCOON', 'GODFATHER', 'GEM_MOGUL']);
      expect(text(root, 'subclass-modal')).toContain('Cá Mập Phố Wall');
      const sprites = [...root.querySelectorAll('[data-testid="subclass-card"] img')].map((img) =>
        img.getAttribute('src'),
      );
      expect(sprites).toEqual([
        'assets/sprites/SHARK_TYCOON.webp',
        'assets/sprites/GODFATHER.webp',
        'assets/sprites/GEM_MOGUL.webp',
      ]);
      expect(root.querySelector('[data-testid="subclass-no-room"]')).toBeNull();
      expect(root.querySelector<HTMLButtonElement>('[data-testid="fight-button"]')?.disabled).toBe(
        true,
      );
    });
    it('shows the full relic tooltip on hover', async () => {
      const root = await openRun(picking);
      root
        .querySelector('[data-subclass-code="GODFATHER"]')
        ?.dispatchEvent(new PointerEvent('pointerenter'));
      await settle();
      const tooltip = root.querySelector('[data-testid="item-tooltip"]');
      expect(tooltip?.getAttribute('data-item-code')).toBe('GODFATHER');
      expect(text(root, 'tooltip-rarity')).toBe('Độc nhất');
    });
    it('warns that the relic will not be placed when both scanned bags and the Storage Box are full', async () => {
      const starter = Array.from({ length: 12 }, (_, index) => ({
        itemInstanceId: `fish${String(index).padStart(4, '0')}`,
        itemCode: 'DRIED_FISH',
        anchor: { x: 2 + (index % 4), y: 2 + Math.floor(index / 4) },
        rotation: 0,
      }));
      const suitcase = Array.from({ length: 4 }, (_, index) => ({
        itemInstanceId: `case${String(index).padStart(4, '0')}`,
        itemCode: 'DRIED_FISH',
        anchor: { x: 6 + (index % 2), y: 2 + Math.floor(index / 2) },
        rotation: 0,
      }));
      const storage = Array.from({ length: 12 }, (_, index) => ({
        instanceId: `stor${String(index).padStart(4, '0')}`,
        itemCode: 'DRIED_FISH',
      }));
      const root = await openRun({
        ...picking,
        backpack: { ...picking.backpack, items: [...starter, ...suitcase], storage },
      });
      expect(text(root, 'subclass-no-room')).toBe(
        'Balo và Sọt cất đồ đã đầy: Thánh Vật sẽ không được đặt',
      );
    });
    it('posts the picked Subclass with an Idempotency-Key and opens the Shop with the Subclass badge', async () => {
      const root = await openRun(picking);
      root.querySelector<HTMLButtonElement>('[data-subclass-code="GODFATHER"]')?.click();
      const request = await nextMutation('subclass');
      expect(request.request.body).toEqual({ subclassCode: 'GODFATHER' });
      expect(request.request.headers.has('Idempotency-Key')).toBe(true);
      request.flush({ ...richRoundOne, round: 5, subclassCode: 'GODFATHER' });
      await settle();
      expect(root.querySelector('[data-testid="subclass-modal"]')).toBeNull();
      expect(text(root, 'hud-subclass')).toBe('Ông Trùm Bảo Kê');
      expect(root.querySelector<HTMLButtonElement>('[data-testid="fight-button"]')?.disabled).toBe(
        false,
      );
    });
    it('keeps the modal and the last server RunState on a 422', async () => {
      const root = await openRun(picking);
      root.querySelector<HTMLButtonElement>('[data-subclass-code="GODFATHER"]')?.click();
      (await nextMutation('subclass')).flush(problem('SUBCLASS_NOT_OFFERED'), unprocessable);
      await settle();
      expect(cardCodes(root)).toEqual(['SHARK_TYCOON', 'GODFATHER', 'GEM_MOGUL']);
      expect(text(root, 'subclass-message')).toContain('SUBCLASS_NOT_OFFERED');
      expect(reported).toEqual([]);
    });
  });
  describe('Victory choice (STATECHART 5 VictoryChoiceModal)', () => {
    const choosing = {
      ...richRoundOne,
      round: 10,
      trophies: 10,
      subclassCode: 'GODFATHER',
      phase: 'VICTORY_CHOICE',
    };
    const choose = (root: HTMLElement, testId: string) =>
      root.querySelector<HTMLButtonElement>(`[data-testid="${testId}"]`)?.click();
    it('shows Round, trophies, hearts and class with Dừng ăn mừng and Survival', async () => {
      const root = await openRun(choosing);
      expect(root.querySelector('[data-testid="fight-button"]')).toBeNull();
      expect(text(root, 'run-end-round')).toBe('Round 10');
      expect(text(root, 'run-end-trophies')).toBe('Cúp 10/10');
      expect(text(root, 'run-end-class')).toBe('Tư Bản · RICH');
      expect(text(root, 'victory-stop')).toBe('Dừng ăn mừng');
      expect(text(root, 'victory-survival')).toBe('Survival');
    });
    it('opens the Victory modal after STOP', async () => {
      const root = await openRun(choosing);
      choose(root, 'victory-stop');
      const request = await nextMutation('victory-choice');
      expect(request.request.body).toEqual({ choice: 'STOP' });
      expect(request.request.headers.has('Idempotency-Key')).toBe(true);
      request.flush({ ...choosing, status: 'VICTORY', phase: 'ENDED' });
      await settle();
      expect(root.querySelector('[data-testid="victory-choice-modal"]')).toBeNull();
      expect(text(root, 'victory-modal')).toContain('Chiến thắng!');
    });
    it('opens the Shop of the next Round with the Survival counter after SURVIVAL', async () => {
      const root = await openRun(choosing);
      choose(root, 'victory-survival');
      const request = await nextMutation('victory-choice');
      expect(request.request.body).toEqual({ choice: 'SURVIVAL' });
      request.flush({ ...choosing, round: 11, status: 'SURVIVAL', phase: 'SHOP' });
      await settle();
      expect(text(root, 'hud-trophies')).toBe('Survival 11/18');
      expect(text(root, 'hud-round')).toBe('Round 11');
    });
    it('keeps the modal on a 409', async () => {
      const root = await openRun(choosing);
      choose(root, 'victory-survival');
      (await nextMutation('victory-choice')).flush(problem('RUN_LOCKED', 409), {
        status: 409,
        statusText: 'Conflict',
      });
      await settle();
      expect(text(root, 'victory-choice-message')).toContain('RUN_LOCKED');
      expect(root.querySelector('[data-testid="victory-survival"]')).not.toBeNull();
    });
  });
  describe('run end screens (STATECHART 5 RunCheck)', () => {
    const victory = {
      ...richRoundOne,
      round: 13,
      hearts: 2,
      trophies: 10,
      status: 'VICTORY',
      phase: 'ENDED',
    };
    it('opens the Victory modal on a direct load of an ended run, with no Shop and no Survival', async () => {
      const root = await openRun(victory);
      expect(root.querySelector('[data-testid="game-over-summary"]')).toBeNull();
      expect(root.querySelector('[data-testid="fight-button"]')).toBeNull();
      expect(root.querySelector('mm-hud')).toBeNull();
      expect(text(root, 'victory-modal')).toContain('Chiến thắng!');
      expect(text(root, 'run-end-class')).toBe('Tư Bản · RICH');
      expect(root.querySelector('[data-testid="run-end-class-icon"]')?.getAttribute('src')).toBe(
        'assets/sprites/RICH.webp',
      );
      expect(text(root, 'run-end-round')).toBe('Round 13');
      const screen = root.querySelector('[data-testid="run-end"]');
      expect(screen?.getAttribute('data-trophies')).toBe('10');
      expect(screen?.getAttribute('data-hearts')).toBe('2');
      expect(root.querySelector('[data-testid="run-end-trophies"]')).toBeNull();
      expect(root.querySelector('[data-testid="run-end-hearts"]')).toBeNull();
      const actions = [...root.querySelectorAll('button, a')].map((el) => el.textContent?.trim());
      expect(actions).toEqual(['Ván mới']);
    });
    it('goes to the class screen on Ván mới', async () => {
      const harness = await openRunHarness({ ...victory, status: 'GAME_OVER', trophies: 4 });
      harness.routeNativeElement
        ?.querySelector<HTMLAnchorElement>('[data-testid="new-run-button"]')
        ?.click();
      await settle();
      harness.detectChanges();
      expect(harness.routeNativeElement?.querySelector('h1')?.textContent).toBe('MeowMeta');
      expect(harness.routeNativeElement?.querySelectorAll('button[data-class-code]').length).toBe(
        4,
      );
    });
  });
  it('reports a run id that is not a UUID as not found without asking the server', async () => {
    const harness = await RouterTestingHarness.create();
    await harness.navigateByUrl('/runs/not-a-run');
    TestBed.tick();
    const http = TestBed.inject(HttpTestingController);
    http.expectNone((request) => request.url.startsWith('/api/runs'));
    harness.detectChanges();
    expect(harness.routeNativeElement?.querySelector('[role="alert"]')?.textContent).toContain(
      'Không tìm thấy ván này.',
    );
  });

  it('reports a RunState that breaks the contract instead of rendering it', async () => {
    const root = await openRun({ ...richRoundOne, hearts: 9 });
    expect(root.querySelector('[role="alert"]')?.textContent).toContain('$.hearts');
  });

  it('asks for a reload and stops sending once a reply breaks the contract', async () => {
    const root = await openRun(richRoundOne);
    pullRope(root);
    (await nextMutation('shop/roll')).flush({ ...richRoundOne, hearts: 9 });
    await settle();

    expect(text(root, 'shop-message')).toBe(HALTED_TEXT);
    expect(text(root, 'hud-gold')).toContain('11');
    expect(reported).toHaveLength(1);

    pullRope(root);
    await settle();
    expect(text(root, 'hud-gold')).toContain('11');
    expect(text(root, 'shop-message')).toBe(HALTED_TEXT);
    TestBed.inject(HttpTestingController).expectNone(`${RUN_URL}/shop/roll`);
  });

  const fishSlot = 3;
  const fishBoughtAt44 = {
    ...richRoundOne,
    gold: 8,
    backpack: {
      ...richRoundOne.backpack,
      items: [
        ...richRoundOne.backpack.items,
        {
          itemInstanceId: 'fish0001',
          itemCode: 'DRIED_FISH',
          anchor: { x: 4, y: 4 },
          rotation: 0,
        },
      ],
    },
    shop: {
      ...richRoundOne.shop,
      slots: richRoundOne.shop.slots.map((slot) =>
        slot.slotIndex === fishSlot ? { slotIndex: fishSlot, reserved: false } : slot,
      ),
    },
  };

  describe('material foley (GDD 7.1.1)', () => {
    const round = { runId: RUN_ID, round: 1 };
    afterEach(() => {
      Reflect.deleteProperty(document, 'elementsFromPoint');
    });
    function recorded(): RecordingSfx {
      const sfx = TestBed.inject(Sfx);
      if (!(sfx instanceof RecordingSfx)) throw new Error('this spec records Sfx');
      return sfx;
    }
    it('sounds the material of the piece on pick up, valid drop and wrong drop', async () => {
      const root = await openRun(richRoundOne);
      stubElementsFromPoint(root);
      pointer(slotOf(root, fishSlot), 'pointerdown', OUTSIDE);
      expect(recorded().foleys).toEqual([{ material: 'FOOD', action: 'PICK_UP', round }]);
      pointer(document, 'pointerup', over({ x: 4, y: 4 }));
      await nextMutation('shop/buy');
      await settle();
      pointer(gridOf(root), 'pointerdown', over({ x: 2, y: 2 }));
      pointer(document, 'pointerup', OUTSIDE);
      expect(recorded().foleys).toEqual([
        { material: 'FOOD', action: 'PICK_UP', round },
        { material: 'FOOD', action: 'PLACE', round },
        { material: 'CAT', action: 'PICK_UP', round },
        { material: 'CAT', action: 'MISPLACE', round },
      ]);
    });
    it('drops one coin when the server confirms a buy, not before', async () => {
      const root = await openRun(richRoundOne);
      stubElementsFromPoint(root);
      pointer(slotOf(root, fishSlot), 'pointerdown', OUTSIDE);
      pointer(document, 'pointerup', over({ x: 4, y: 4 }));
      const buy = await nextMutation('shop/buy');
      expect(recorded().coins).toBe(0);
      buy.flush(fishBoughtAt44);
      await settle();
      expect(recorded().coins).toBe(1);
    });
  });
  describe('a server reply landing while a piece is held (STATECHART 2)', () => {
    afterEach(() => {
      Reflect.deleteProperty(document, 'elementsFromPoint');
    });

    async function heldFishBoughtAt44(): Promise<{ root: HTMLElement; buy: TestRequest }> {
      const root = await openRun(richRoundOne);
      stubElementsFromPoint(root);
      pointer(slotOf(root, fishSlot), 'pointerdown', OUTSIDE);
      pointer(document, 'pointerup', over({ x: 4, y: 4 }));
      const buy = await nextMutation('shop/buy');
      await settle();
      pointer(gridOf(root), 'pointerdown', over({ x: 4, y: 4 }));
      await settle();
      expect(heldPiece(root)?.getAttribute('data-item-code')).toBe('DRIED_FISH');
      return { root, buy };
    }

    it('a buy reply keeps the bought piece held under the server id, so the move sends it', async () => {
      const { root, buy } = await heldFishBoughtAt44();
      buy.flush(fishBoughtAt44);
      await settle();
      expect(heldPiece(root)).not.toBeNull();

      pointer(document, 'pointerup', over({ x: 5, y: 4 }));
      const move = await nextMutation('grid/place');
      expect(move.request.body).toEqual({
        itemInstanceId: 'fish0001',
        anchor: { x: 5, y: 4 },
        rotation: 0,
      });
    });

    it('a Roll reply that changes the held shop offer snaps it back and sends no buy', async () => {
      const root = await openRun(richRoundOne);
      stubElementsFromPoint(root);
      pointer(slotOf(root, fishSlot), 'pointerdown', OUTSIDE);
      holdRopeKey(root);
      const rolledSlots = richRoundOne.shop.slots.map((slot) =>
        slot.slotIndex === fishSlot
          ? {
              ...slot,
              offer: { itemCode: 'BIRD_EYE_CHILI', rarity: 'COMMON', price: 4, onSale: false },
            }
          : slot,
      );
      (await nextMutation('shop/roll')).flush({
        ...richRoundOne,
        gold: 9,
        shop: { ...richRoundOne.shop, slots: rolledSlots },
      });
      await settle();

      expect(heldPiece(root)).toBeNull();
      expect(text(root, 'shop-message')).toBe(dragNoticeText('OFFER_CHANGED'));
      pointer(document, 'pointerup', over({ x: 4, y: 4 }));
      await settle();
      TestBed.inject(HttpTestingController).expectNone(`${RUN_URL}/shop/buy`);
    });

    it('a failed buy snaps the held bought piece back and shows it nowhere', async () => {
      const { root, buy } = await heldFishBoughtAt44();
      buy.flush(
        { type: 'about:blank', title: 'Rejected', status: 409, code: 'RUN_LOCKED' },
        { status: 409, statusText: 'Conflict' },
      );
      await settle();

      expect(heldPiece(root)).toBeNull();
      expect(
        root.querySelector('[data-testid="backpack-item"][data-item-code="DRIED_FISH"]'),
      ).toBeNull();
      pointer(document, 'pointerup', over({ x: 5, y: 4 }));
      await settle();
      TestBed.inject(HttpTestingController).expectNone(`${RUN_URL}/grid/place`);
    });
  });
});
