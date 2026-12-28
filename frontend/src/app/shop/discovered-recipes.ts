import { DOCUMENT, Injectable, computed, inject, linkedSignal } from '@angular/core';
import type { RecipeDef } from '../catalog/catalog-parser';
import { CatalogStore } from '../catalog/catalog-store';
export type RecipeCode = RecipeDef['code'];
type RecipeOrder = readonly Pick<RecipeDef, 'code'>[];
export const DISCOVERED_RECIPES_KEY = 'meowmeta.discoveredRecipes.v1';
export interface ParsedDiscoveries {
  readonly known: ReadonlySet<RecipeCode>;
  readonly corrupt: boolean;
}
const NONE: ReadonlySet<RecipeCode> = new Set();
function jsonOf(raw: string): { readonly value: unknown } | undefined {
  try {
    return { value: JSON.parse(raw) };
  } catch {
    return undefined;
  }
}
/** GDD 7.1 "Sổ Công Thức `???`" boundary parse of the stored value against the loaded catalog. */
export function parseDiscoveredRecipes(
  raw: string | null,
  recipes: RecipeOrder,
): ParsedDiscoveries {
  if (raw === null) return { known: NONE, corrupt: false };
  const json = jsonOf(raw);
  if (json === undefined || !Array.isArray(json.value)) return { known: NONE, corrupt: true };
  const codes = new Set(recipes.map(({ code }) => code));
  const entries: unknown[] = json.value;
  return {
    known: new Set(
      entries.filter((entry): entry is RecipeCode => typeof entry === 'string' && codes.has(entry)),
    ),
    corrupt: false,
  };
}
export function serializeDiscoveredRecipes(
  known: ReadonlySet<RecipeCode>,
  recipes: RecipeOrder,
): string {
  return JSON.stringify(recipes.map(({ code }) => code).filter((code) => known.has(code)));
}
function storageOf(document: Document): Storage {
  const view = document.defaultView;
  if (view === null) throw new Error('the Recipe Book needs a document with a window');
  return view.localStorage;
}
/** The recipes this browser has seen crafted (Q6). Empty until `GET /api/catalog` has parsed. */
@Injectable({ providedIn: 'root' })
export class DiscoveredRecipes {
  private readonly storage = storageOf(inject(DOCUMENT));
  private readonly catalog = inject(CatalogStore).catalog;
  private readonly recipes = computed(() =>
    this.catalog.hasValue() ? this.catalog.value().recipes : undefined,
  );
  readonly known = linkedSignal<RecipeOrder | undefined, ReadonlySet<RecipeCode>>({
    source: this.recipes,
    computation: (recipes) => (recipes === undefined ? NONE : this.load(recipes)),
  });

  /** Adds `codes` and writes at once; returns the catalog recipes among them that were not known before. */
  discover(codes: readonly RecipeCode[]): RecipeCode[] {
    const recipes = this.recipes();
    if (recipes === undefined) throw new Error('a recipe was discovered before GET /api/catalog');
    const known = this.known();
    const catalogCodes = new Set(recipes.map(({ code }) => code));
    const firstTime = [...new Set(codes)].filter(
      (code) => catalogCodes.has(code) && !known.has(code),
    );
    if (firstTime.length === 0) return [];
    const next = new Set([...known, ...firstTime]);
    this.known.set(next);
    this.storage.setItem(DISCOVERED_RECIPES_KEY, serializeDiscoveredRecipes(next, recipes));
    return firstTime;
  }

  private load(recipes: RecipeOrder): ReadonlySet<RecipeCode> {
    const { known, corrupt } = parseDiscoveredRecipes(
      this.storage.getItem(DISCOVERED_RECIPES_KEY),
      recipes,
    );
    if (corrupt) this.storage.setItem(DISCOVERED_RECIPES_KEY, '[]');
    return known;
  }
}
