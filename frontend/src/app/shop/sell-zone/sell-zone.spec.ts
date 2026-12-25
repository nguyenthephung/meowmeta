import { TestBed } from '@angular/core/testing';
import type { SellPreview } from '../interaction/drag-scene';
import { SellZone } from './sell-zone';

function labelFor(preview: SellPreview): string {
  const fixture = TestBed.createComponent(SellZone);
  fixture.componentRef.setInput('preview', preview);
  fixture.detectChanges();
  const label: HTMLElement | null = fixture.nativeElement.querySelector(
    '[data-testid="sell-label"]',
  );
  return label?.textContent?.trim() ?? '';
}

describe('SellZone', () => {
  it('names no refund rate while nothing is held, since each item has its own', () => {
    expect(labelFor({ kind: 'IDLE' })).toBe('Thả đồ vào đây để bán');
  });

  it('shows the refund of the held piece', () => {
    expect(labelFor({ kind: 'REFUND', gold: 4 })).toBe('+4g');
  });
});
