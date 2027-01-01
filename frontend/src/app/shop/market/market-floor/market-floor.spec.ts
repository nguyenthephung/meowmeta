import { signal } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { realCatalog } from '../../../../testing/catalog-fixture';
import { RECORDING_SFX, RecordingSfx } from '../../../../testing/recording-sfx';
import { chaosRun } from '../../../../testing/run-fixture';
import { Sfx } from '../../../audio/sfx';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';
import { MarketFloor } from './market-floor';
const COMMON_STALL = chaosRun().shop;
const RARE_STALL = chaosRun({
  offers: [
    { code: 'DRIED_FISH', price: 3, rarity: 'EPIC' },
    { code: 'MOTORBIKE_HELMET', price: 5, rarity: 'GODLY' },
    { code: 'LEATHER_POUCH', price: 4 },
    { code: 'BIRD_EYE_CHILI', price: 4 },
    { code: 'POP_CAT', price: 4 },
  ],
}).shop;
function render(reduced: boolean, shop = COMMON_STALL) {
  TestBed.configureTestingModule({
    providers: [{ provide: REDUCED_MOTION, useValue: signal(reduced).asReadonly() }, RECORDING_SFX],
  });
  const fixture = TestBed.createComponent(MarketFloor);
  const set = (name: string, value: unknown) => fixture.componentRef.setInput(name, value);
  set('shop', shop);
  set('catalog', realCatalog);
  set('discovered', new Set());
  set('round', 1);
  set('sweeps', 0);
  let reveals = 0;
  fixture.componentInstance.reveal.subscribe(() => (reveals += 1));
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const lidOf = (slotIndex: number) =>
    root.querySelector<HTMLElement>(`[data-slot="${slotIndex}"] [data-testid="crate-lid"]`);
  const roll = (next: typeof shop, sweeps: number) => {
    set('shop', next);
    set('sweeps', sweeps);
    fixture.detectChanges();
  };
  return { fixture, root, lidOf, roll, reveals: () => reveals };
}
function animation(type: 'animationstart' | 'animationend', target: Element | null): void {
  const event = new Event(type, { bubbles: true });
  Object.defineProperty(event, 'animationName', { value: 'crate-lid-open' });
  target?.dispatchEvent(event);
}
describe('MarketFloor crate lids', () => {
  it('covers each rolled EPIC+ offer with its rarity lid, opening 140ms into the sweep', () => {
    const { lidOf, roll } = render(false);
    expect(lidOf(0)).toBeNull();
    roll(RARE_STALL, 1);
    expect(lidOf(0)?.dataset['rarity']).toBe('EPIC');
    expect(lidOf(1)?.dataset['rarity']).toBe('GODLY');
    expect(lidOf(2)).toBeNull();
    const lid = lidOf(0)?.querySelector<HTMLImageElement>('img.crate-lid');
    expect(lid?.getAttribute('src')).toBe('assets/ui/market/crate-lid-epic.webp');
    expect(lid?.style.animationDelay).toBe('140ms');
    expect(lid?.style.animationDuration).toBe('320ms');
  });
  it('opens the lids of the stall it opens with at once', () => {
    const { lidOf } = render(false, RARE_STALL);
    expect(lidOf(0)?.querySelector('img')?.style.animationDelay).toBe('0ms');
  });
  it('tells Dì Tư once per reveal, however many lids open together', () => {
    const { lidOf, roll, reveals } = render(false);
    roll(RARE_STALL, 1);
    animation('animationstart', lidOf(0)?.querySelector('img') ?? null);
    animation('animationstart', lidOf(1)?.querySelector('img') ?? null);
    expect(reveals()).toBe(1);
  });
  it('drops a lid from the DOM when it finishes opening', () => {
    const { fixture, lidOf, roll } = render(false);
    roll(RARE_STALL, 1);
    animation('animationend', lidOf(0)?.querySelector('img') ?? null);
    fixture.detectChanges();
    expect(lidOf(0)).toBeNull();
    expect(lidOf(1)).not.toBeNull();
  });
  it('drops the lid and lifts the item in the same pointerdown', () => {
    const { fixture, root, lidOf, roll } = render(false);
    const grabs: number[] = [];
    fixture.componentInstance.grab.subscribe(({ slotIndex }) => grabs.push(slotIndex));
    roll(RARE_STALL, 1);
    root
      .querySelector('[data-slot="0"]')
      ?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, button: 0 }));
    fixture.detectChanges();
    expect(grabs).toEqual([0]);
    expect(lidOf(0)).toBeNull();
  });
  it('shows no lid under reduced motion and reveals on the first render instead', async () => {
    const { fixture, lidOf, reveals } = render(true, RARE_STALL);
    await fixture.whenStable();
    expect(lidOf(0)).toBeNull();
    expect(reveals()).toBe(1);
  });
});
describe('MarketFloor rare tilt', () => {
  it('tilts an EPIC+ offer in 3D with no transition and a common one flat with it', () => {
    const { root, roll } = render(false);
    roll(RARE_STALL, 1);
    const card = root.querySelector<HTMLElement>('[data-slot="0"]');
    if (card === null) throw new Error('no slot 0');
    card.getBoundingClientRect = () => DOMRect.fromRect({ x: 0, y: 0, width: 128, height: 160 });
    card.dispatchEvent(new PointerEvent('pointerenter', { clientX: 128, clientY: 0 }));
    TestBed.tick();
    const skin = card.querySelector<HTMLElement>('.skin');
    expect(skin?.dataset['tilt']).toBe('3d');
    expect(skin?.classList.contains('card-lift')).toBe(false);
    expect(skin?.style.transform).toBe(
      'perspective(600px) translateY(-4px) rotateX(6deg) rotateY(6deg)',
    );
    card.dispatchEvent(new PointerEvent('pointerleave'));
    TestBed.tick();
    expect(skin?.style.transform).toBe('');
    const common = root.querySelector<HTMLElement>('[data-slot="2"] .skin');
    expect(common?.classList.contains('card-lift')).toBe(true);
  });
});
describe('MarketFloor cage', () => {
  it('asks for the cage meow of the hovered cat compartment and none on the mat', () => {
    const { root } = render(false);
    const enter = (slotIndex: number) =>
      root
        .querySelector(`[data-slot="${slotIndex}"]`)
        ?.dispatchEvent(new PointerEvent('pointerenter'));
    enter(0);
    enter(4);
    enter(4);
    const sfx = TestBed.inject(Sfx);
    if (!(sfx instanceof RecordingSfx)) throw new Error('this spec records Sfx');
    expect(sfx.meows).toEqual([4, 4]);
  });
});
