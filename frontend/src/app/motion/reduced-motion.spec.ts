import { DOCUMENT } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { REDUCED_MOTION } from './reduced-motion';
function documentMatching(matches: boolean, queries: string[]): Document {
  const view = {
    matchMedia: (query: string) => {
      queries.push(query);
      return { matches };
    },
  };
  return { defaultView: view } as unknown as Document;
}
describe('REDUCED_MOTION', () => {
  it.each([true, false])(
    'reads prefers-reduced-motion once into a signal (matches %s)',
    (matches) => {
      const queries: string[] = [];
      TestBed.configureTestingModule({
        providers: [{ provide: DOCUMENT, useValue: documentMatching(matches, queries) }],
      });
      const reduced = TestBed.inject(REDUCED_MOTION);
      expect(reduced()).toBe(matches);
      expect(reduced()).toBe(matches);
      expect(TestBed.inject(REDUCED_MOTION)).toBe(reduced);
      expect(queries).toEqual(['(prefers-reduced-motion: reduce)']);
    },
  );
});
