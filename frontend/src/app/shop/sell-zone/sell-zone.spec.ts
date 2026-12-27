import { TestBed } from '@angular/core/testing';
import type { SellPreview } from '../interaction/drag-scene';
import { SellZone } from './sell-zone';

function textOf(preview: SellPreview, testId: string): string {
  const fixture = TestBed.createComponent(SellZone);
  fixture.componentRef.setInput('preview', preview);
  fixture.detectChanges();
  const element: HTMLElement | null = fixture.nativeElement.querySelector(
    `[data-testid="${testId}"]`,
  );
  return element?.textContent?.trim() ?? '';
}
function labelFor(preview: SellPreview): string {
  return textOf(preview, 'sell-label');
}

describe('SellZone', () => {
  it('names no refund rate while nothing is held, since each item has its own', () => {
    expect(labelFor({ kind: 'IDLE' })).toBe('Thả đồ vào đây để bán');
  });

  it('shows the refund of the held piece', () => {
    expect(labelFor({ kind: 'REFUND', gold: 4 })).toBe('+4g');
  });
  it('chalks the refund of the held piece on the board, even a 0g one', () => {
    expect(textOf({ kind: 'REFUND', gold: 4 }, 'sell-chalkboard')).toBe('Dì trả 4g');
    expect(textOf({ kind: 'REFUND', gold: 0 }, 'sell-chalkboard')).toBe('Dì trả 0g');
  });
  it('leaves the board blank while nothing sellable is over the basket', () => {
    expect(textOf({ kind: 'IDLE' }, 'sell-chalkboard')).toBe('');
    expect(textOf({ kind: 'NOT_OWNED' }, 'sell-chalkboard')).toBe('');
  });
});
