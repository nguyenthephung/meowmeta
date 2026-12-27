import { TestBed } from '@angular/core/testing';
import { realCatalog } from '../../../testing/catalog-fixture';
import { RecipeBook } from './recipe-book';

function render() {
  const fixture = TestBed.createComponent(RecipeBook);
  fixture.componentRef.setInput('recipes', realCatalog.recipes);
  let closed = 0;
  fixture.componentInstance.closed.subscribe(() => (closed += 1));
  fixture.detectChanges();
  const root: HTMLElement = fixture.nativeElement;
  const byTestId = (testId: string) => root.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  return { root, byTestId, closes: () => closed };
}

describe('RecipeBook', () => {
  it('lists every catalog recipe in order with the three sprites and names', () => {
    const { root } = render();
    const entries = [...root.querySelectorAll('[data-testid="recipe-book-entry"]')];
    expect(entries.map((entry) => entry.getAttribute('data-recipe-code'))).toEqual(
      realCatalog.recipes.map((recipe) => recipe.code),
    );
    const [first] = entries;
    expect(
      [...(first?.querySelectorAll('img') ?? [])].map((img) => img.getAttribute('src')),
    ).toEqual([
      'assets/sprites/POP_CAT.png',
      'assets/sprites/BIRD_EYE_CHILI.png',
      'assets/sprites/POP_CAT_FLAMETHROWER.png',
    ]);
    expect(
      [...(first?.querySelectorAll('[data-item-code]') ?? [])].map((part) =>
        part.textContent?.trim(),
      ),
    ).toEqual(['Pop Cat', 'Ớt Chỉ Thiên', 'Pop Cat Phun Lửa']);
    expect(first?.textContent?.replace(/\s+/g, '')).toBe('PopCat+ỚtChỉThiên→PopCatPhunLửa');
  });

  it('closes from the Đóng button, Escape and a click outside the panel', () => {
    const { byTestId, closes } = render();
    byTestId('recipe-book-close')?.click();
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    byTestId('recipe-book-backdrop')?.click();
    expect(closes()).toBe(3);
  });

  it('stays open on a click inside the panel', () => {
    const { byTestId, closes } = render();
    byTestId('recipe-book')?.click();
    expect(closes()).toBe(0);
  });
});
