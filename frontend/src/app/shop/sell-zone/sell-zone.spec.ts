import { TestBed } from '@angular/core/testing';
import type { SellPreview } from '../interaction/drag-scene';
import { SellZone } from './sell-zone';

function textOf(preview: SellPreview, testId: string, selling?: number, holding = false): string {
  const fixture = TestBed.createComponent(SellZone);
  fixture.componentRef.setInput('preview', preview);
  fixture.componentRef.setInput('selling', selling);
  fixture.componentRef.setInput('holding', holding);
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
  it('labels the board "Giá thu" and chalks the default refund rate while nothing is held', () => {
    expect(textOf({ kind: 'IDLE' }, 'sell-chalkboard-label')).toBe('Giá thu');
    expect(textOf({ kind: 'IDLE' }, 'sell-chalkboard')).toBe('Trả 50% giá gốc');
  });
  it('leaves the board blank while a held piece that cannot be sold is over the basket', () => {
    expect(textOf({ kind: 'IDLE' }, 'sell-chalkboard', undefined, true)).toBe('');
    expect(textOf({ kind: 'NOT_OWNED' }, 'sell-chalkboard', undefined, true)).toBe('');
  });
  it('reads "Bán +Xg" in place of the refund label while an owned piece is over the basket', () => {
    expect(textOf({ kind: 'REFUND', gold: 4 }, 'sell-preview', 4)).toBe('Bán +4g');
    expect(textOf({ kind: 'REFUND', gold: 0 }, 'sell-preview', 0)).toBe('Bán +0g');
    expect(textOf({ kind: 'REFUND', gold: 4 }, 'sell-label', 4)).toBe('');
    expect(textOf({ kind: 'REFUND', gold: 4 }, 'sell-preview')).toBe('');
  });
});
