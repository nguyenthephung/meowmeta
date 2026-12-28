import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { catalogDocument, realCatalog } from '../../testing/catalog-fixture';
import {
  DISCOVERED_RECIPES_KEY,
  DiscoveredRecipes,
  parseDiscoveredRecipes,
  serializeDiscoveredRecipes,
} from './discovered-recipes';
const recipes = realCatalog.recipes;
const [first, second] = recipes.map(({ code }) => code);
describe('parseDiscoveredRecipes', () => {
  it('starts empty when the key is absent', () => {
    expect(parseDiscoveredRecipes(null, recipes)).toEqual({ known: new Set(), corrupt: false });
  });
  it('treats text that is not JSON as empty and asks for an overwrite', () => {
    expect(parseDiscoveredRecipes('not json', recipes)).toEqual({
      known: new Set(),
      corrupt: true,
    });
  });
  it('treats JSON that is not an array as empty and asks for an overwrite', () => {
    expect(parseDiscoveredRecipes('{"POP_CAT_FLAMETHROWER":true}', recipes).corrupt).toBe(true);
    expect(parseDiscoveredRecipes('null', recipes).corrupt).toBe(true);
  });
  it('drops codes missing from the catalog, non-strings and duplicates', () => {
    const raw = JSON.stringify([second, 'NOT_A_RECIPE', 7, null, second, first]);
    expect(parseDiscoveredRecipes(raw, recipes)).toEqual({
      known: new Set([second, first]),
      corrupt: false,
    });
  });
});
describe('serializeDiscoveredRecipes', () => {
  it('writes the codes in recipes.json order', () => {
    expect(serializeDiscoveredRecipes(new Set([second, first]), recipes)).toBe(
      JSON.stringify([first, second]),
    );
  });
});
describe('DiscoveredRecipes', () => {
  function load(stored: string | null): DiscoveredRecipes {
    localStorage.clear();
    if (stored !== null) localStorage.setItem(DISCOVERED_RECIPES_KEY, stored);
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    const discovered = TestBed.inject(DiscoveredRecipes);
    discovered.known();
    TestBed.tick();
    TestBed.inject(HttpTestingController).expectOne('/api/catalog').flush(catalogDocument);
    return discovered;
  }
  afterEach(() => localStorage.clear());
  it('overwrites a corrupt key with [] once the catalog has loaded', async () => {
    const discovered = load('not json');
    await vi.waitFor(() => {
      expect(discovered.known()).toEqual(new Set());
      expect(localStorage.getItem(DISCOVERED_RECIPES_KEY)).toBe('[]');
    });
  });
  it('keeps a stray code in storage until the next write, then writes only known codes', async () => {
    const discovered = load(JSON.stringify(['GONE', second]));
    await vi.waitFor(() => expect(discovered.known()).toEqual(new Set([second])));
    expect(localStorage.getItem(DISCOVERED_RECIPES_KEY)).toBe(JSON.stringify(['GONE', second]));
    expect(discovered.discover([first, second, first])).toEqual([first]);
    expect(discovered.known()).toEqual(new Set([first, second]));
    expect(localStorage.getItem(DISCOVERED_RECIPES_KEY)).toBe(JSON.stringify([first, second]));
  });
  it('reports nothing as first-time for codes already known or missing from the catalog', async () => {
    const discovered = load(JSON.stringify([first]));
    await vi.waitFor(() => expect(discovered.known()).toEqual(new Set([first])));
    expect(discovered.discover([first, 'NOT_A_RECIPE'])).toEqual([]);
    expect(localStorage.getItem(DISCOVERED_RECIPES_KEY)).toBe(JSON.stringify([first]));
  });
});
