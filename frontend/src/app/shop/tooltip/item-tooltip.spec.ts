import { TestBed } from '@angular/core/testing';
import { catalogItem, realCatalog } from '../../../testing/catalog-fixture';
import { RARITIES, type Rarity } from '../../api/contract';
import { ItemTooltip } from './item-tooltip';
import { tooltipView } from './tooltip-view';

const ANCHOR = {
  rect: { left: 100, top: 100, right: 164, bottom: 164 },
  viewport: { width: 1280, height: 720 },
};

function rarityLine(rarity: Rarity) {
  const fixture = TestBed.createComponent(ItemTooltip);
  const view = tooltipView(catalogItem('POP_CAT'), realCatalog.recipes, new Set());
  fixture.componentRef.setInput('view', { ...view, rarity });
  fixture.componentRef.setInput('anchor', ANCHOR);
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const text = root.querySelector<HTMLElement>('[data-testid="tooltip-rarity"]');
  const symbol = root.querySelector<HTMLImageElement>('[data-testid="tooltip-rarity-symbol"]');
  if (text === null || symbol === null) throw new Error('the tooltip has no Rarity line');
  return { classes: [...text.classList], symbol };
}

describe('ItemTooltip Rarity line (GDD 7.1.1 "Tooltip", W-14)', () => {
  it.each(RARITIES)('writes %s in parchment with its 16px symbol and a 2px underline', (rarity) => {
    const { classes, symbol } = rarityLine(rarity);
    expect(classes).toContain('text-parchment');
    expect(classes).toContain('border-b-2');
    expect(classes).toContain(`border-rarity-${rarity.toLowerCase()}`);
    expect(classes.filter((name) => name.startsWith('text-'))).toEqual(['text-parchment']);
    expect(symbol.getAttribute('src')).toBe(`assets/ui/rarity-${rarity.toLowerCase()}.webp`);
    expect([symbol.width, symbol.height]).toEqual([16, 16]);
  });

  it('underlines every Rarity in its own colour, RARE apart from UNIQUE', () => {
    const underline = (rarity: Rarity) =>
      rarityLine(rarity).classes.find((name) => name.startsWith('border-rarity-'));
    expect(new Set(RARITIES.map(underline)).size).toBe(RARITIES.length);
    expect(underline('RARE')).not.toBe(underline('UNIQUE'));
  });
});
