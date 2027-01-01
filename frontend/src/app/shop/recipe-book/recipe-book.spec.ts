import { TestBed } from '@angular/core/testing';
import { itemCode, realCatalog } from '../../../testing/catalog-fixture';
import { RecipeBook } from './recipe-book';
import { recipeBookRows } from './recipe-book-rows';

const ALL_KNOWN: ReadonlySet<string> = new Set(realCatalog.recipes.map(({ code }) => code));
const owning = (...codes: string[]) => new Set(codes.map(itemCode));
function render(discovered = ALL_KNOWN, ownedCodes = owning()) {
  const fixture = TestBed.createComponent(RecipeBook);
  fixture.componentRef.setInput('recipes', realCatalog.recipes);
  fixture.componentRef.setInput('discovered', discovered);
  fixture.componentRef.setInput('ownedCodes', ownedCodes);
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
      'assets/sprites/POP_CAT.webp',
      'assets/sprites/BIRD_EYE_CHILI.webp',
      'assets/sprites/POP_CAT_FLAMETHROWER.webp',
    ]);
    expect(
      [...(first?.querySelectorAll('[data-item-code]') ?? [])].map((part) =>
        part.textContent?.trim(),
      ),
    ).toEqual(['Pop Cat', 'Ớt Chỉ Thiên', 'Pop Cat Phun Lửa']);
    expect(first?.textContent?.replace(/\s+/g, '')).toBe('PopCat+ỚtChỉThiên→PopCatPhunLửa');
  });

  it('hides undiscovered ingredients and results behind ??? and a neutral ? icon unless owned', () => {
    const { root } = render(new Set(['TYCOON_BELUGA']), owning('POP_CAT'));
    const entries = [...root.querySelectorAll<HTMLElement>('[data-testid="recipe-book-entry"]')];
    for (const entry of entries) {
      const known = entry.dataset['recipeCode'] === 'TYCOON_BELUGA';
      const result = entry.querySelector<HTMLElement>('[data-testid="recipe-book-result"]');
      expect(result?.dataset['discovered']).toBe(String(known));
      expect(result?.querySelector('img') !== null).toBe(known);
      expect(
        result?.querySelector('[data-testid="recipe-book-unknown-icon"]')?.textContent?.trim(),
      ).toBe(known ? undefined : '?');
      expect(result?.textContent?.includes('???')).toBe(!known);
    }
    const [first] = entries;
    expect(first?.dataset['recipeCode']).toBe('POP_CAT_FLAMETHROWER');
    expect(
      [...(first?.querySelectorAll('[data-testid="recipe-book-ingredient-name"]') ?? [])].map(
        (el) => el.textContent?.trim(),
      ),
    ).toEqual(['Pop Cat', '???']);
    const unownedUndiscovered = entries.find(
      (entry) => entry.dataset['recipeCode'] === 'SPICY_BANH_MI',
    );
    expect(
      [
        ...(unownedUndiscovered?.querySelectorAll('[data-testid="recipe-book-ingredient-name"]') ??
          []),
      ].map((el) => el.textContent?.trim()),
    ).toEqual(['???', '???']);
    expect(unownedUndiscovered?.querySelectorAll('img')).toHaveLength(0);
    expect(
      unownedUndiscovered?.querySelectorAll('[data-testid="recipe-book-unknown-icon"]'),
    ).toHaveLength(3);
  });
  it('titles the book with how many of the catalog recipes are discovered', () => {
    expect(render(new Set()).root.querySelector('#recipe-book-title')?.textContent).toContain(
      `Đã khám phá 0/${realCatalog.recipes.length}`,
    );
    expect(render(new Set(['TYCOON_BELUGA'])).byTestId('recipe-book-progress')?.textContent).toBe(
      `Đã khám phá 1/${realCatalog.recipes.length}`,
    );
  });
  it('marks an owned ingredient with data-owned and the label "đang có", first in the list', () => {
    const { root } = render(ALL_KNOWN, owning('HONEYCOMB_SANDAL'));
    const [first] = root.querySelectorAll<HTMLElement>('[data-testid="recipe-book-entry"]');
    const owned = first?.querySelector<HTMLElement>('[data-owned="true"]');
    expect(owned?.dataset['itemCode']).toBe('HONEYCOMB_SANDAL');
    expect(owned?.querySelector('[data-testid="recipe-book-owned"]')?.textContent).toBe('đang có');
    expect(root.querySelectorAll('[data-testid="recipe-book-owned"]').length).toBe(
      root.querySelectorAll('[data-owned="true"]').length,
    );
    expect(render().root.querySelector('[data-testid="recipe-book-owned"]')).toBeNull();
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
describe('recipeBookRows', () => {
  const codes = (rows: ReturnType<typeof recipeBookRows>) => rows.map(({ code }) => code);
  const catalogOrder = realCatalog.recipes.map(({ code }) => code);
  const uses = (owned: ReadonlySet<string>) => (recipe: (typeof realCatalog.recipes)[number]) =>
    owned.has(recipe.primary.code) || owned.has(recipe.secondary.code);

  it('keeps the recipes.json order while nothing is owned', () => {
    expect(codes(recipeBookRows(realCatalog.recipes, owning(), ALL_KNOWN))).toEqual(catalogOrder);
  });
  it('lists recipes with an owned ingredient first, each group in recipes.json order', () => {
    const owned = owning('HONEYCOMB_SANDAL', 'DRIED_FISH');
    const rows = recipeBookRows(realCatalog.recipes, owned, ALL_KNOWN);
    const usable = realCatalog.recipes.filter(uses(owned));
    const rest = realCatalog.recipes.filter((recipe) => !uses(owned)(recipe));
    expect(usable.length).toBeGreaterThan(0);
    expect(rest.length).toBeGreaterThan(0);
    expect(codes(rows)).toEqual([...usable, ...rest].map(({ code }) => code));
    expect(codes(rows)).not.toEqual(catalogOrder);
  });
  it('progressively reveals only owned ingredients for undiscovered recipes', () => {
    const owned = owning('HONEYCOMB_SANDAL');
    for (const { ingredients, result } of recipeBookRows(realCatalog.recipes, owned, new Set())) {
      for (const { code, owned: flagged, revealed, name, src } of ingredients) {
        expect(flagged).toBe(owned.has(code));
        expect(revealed).toBe(owned.has(code));
        expect(name === '???').toBe(!owned.has(code));
        expect(src === undefined).toBe(!owned.has(code));
      }
      expect(result).toMatchObject({ discovered: false, name: '???', src: undefined });
    }
  });
});
