import { pointerTarget } from './pointer-drag';

function hitTestedDocument(topmostFirst: (document: Document) => Element[]): Document {
  const hitTested = document.implementation.createHTMLDocument();
  const stack = topmostFirst(hitTested);
  Object.assign(hitTested, {
    elementFromPoint: () => stack[0] ?? null,
    elementsFromPoint: () => stack,
  });
  return hitTested;
}

function zone(document: Document, name: string): Element {
  const element = document.createElement('div');
  element.setAttribute('data-drop-zone', name);
  element.append(document.createElement('span'));
  document.body.append(element);
  return element;
}

describe('pointerTarget', () => {
  it('finds the drop zone under a floating piece that takes pointer hits', () => {
    const hitTested = hitTestedDocument((document) => {
      const grid = zone(document, 'GRID');
      const floating = document.createElement('div');
      document.body.append(floating);
      return [
        floating,
        grid.firstElementChild ?? grid,
        grid,
        document.body,
        document.documentElement,
      ];
    });

    expect(pointerTarget(hitTested, { x: 100, y: 60 })).toEqual({
      zone: 'GRID',
      cell: { x: 2, y: 1 },
    });
  });

  it('is NONE when no drop zone is under the point', () => {
    const hitTested = hitTestedDocument((document) => [document.body, document.documentElement]);

    expect(pointerTarget(hitTested, { x: 100, y: 60 })).toEqual({ zone: 'NONE' });
  });
});
