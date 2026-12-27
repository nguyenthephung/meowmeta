import { TestBed } from '@angular/core/testing';
import { realCatalog } from '../../../testing/catalog-fixture';
import { CraftOverlay } from './craft-overlay';
describe('CraftOverlay', () => {
  it('heads the overlay with the craft icon beside the Auto-Craft title', () => {
    const fixture = TestBed.createComponent(CraftOverlay);
    fixture.componentRef.setInput('crafted', []);
    fixture.componentRef.setInput('catalog', realCatalog);
    fixture.detectChanges();
    const title: HTMLElement | null = fixture.nativeElement.querySelector('#craft-overlay-title');
    const icon = title?.querySelector('img');
    expect(title?.textContent?.trim()).toBe('Auto-Craft');
    expect(icon?.getAttribute('src')).toBe('assets/ui/icon-craft.png');
    expect(icon?.getAttribute('alt')).toBe('');
    expect([icon?.getAttribute('width'), icon?.getAttribute('height')]).toEqual(['32', '32']);
  });
});
