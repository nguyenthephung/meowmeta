import { PARALLAX_LAYERS, parallaxOffset, parallaxStyle } from './parallax';
const FRAME = { left: 80, top: 40, width: 1280, height: 720 };
const at = (nx: number, ny: number) => ({
  x: FRAME.left + ((nx + 1) / 2) * FRAME.width,
  y: FRAME.top + ((ny + 1) / 2) * FRAME.height,
});
describe('parallaxOffset', () => {
  it('moves each layer against the pointer by its factor of ±16 / ±8 px', () => {
    expect(parallaxOffset(at(1, 1), FRAME, PARALLAX_LAYERS.far)).toEqual({ x: -8, y: -4 });
    expect(parallaxOffset(at(-1, -1), FRAME, PARALLAX_LAYERS.far)).toEqual({ x: 8, y: 4 });
    expect(parallaxOffset(at(1, -1), FRAME, PARALLAX_LAYERS.mid)).toEqual({ x: -16, y: 8 });
    expect(parallaxOffset(at(0, 0), FRAME, PARALLAX_LAYERS.mid)).toEqual({ x: 0, y: 0 });
  });
  it('clamps a pointer outside the 1280×720 frame to the edge', () => {
    expect(parallaxOffset({ x: -500, y: 5000 }, FRAME, PARALLAX_LAYERS.mid)).toEqual({
      x: 16,
      y: -8,
    });
  });
  it('is always a whole number inside the layer bounds, with no negative zero', () => {
    for (let x = -200; x <= 1600; x += 7) {
      for (let y = -100; y <= 900; y += 11) {
        for (const [layer, factor] of Object.entries(PARALLAX_LAYERS)) {
          const { x: dx, y: dy } = parallaxOffset({ x, y }, FRAME, factor);
          const bound = layer === 'far' ? { x: 8, y: 4 } : { x: 16, y: 8 };
          expect(Number.isInteger(dx) && Number.isInteger(dy)).toBe(true);
          expect(Math.abs(dx)).toBeLessThanOrEqual(bound.x);
          expect(Math.abs(dy)).toBeLessThanOrEqual(bound.y);
          expect(Object.is(dx, -0) || Object.is(dy, -0)).toBe(false);
        }
      }
    }
  });
});
describe('parallaxStyle', () => {
  it('writes one translate argument pair per layer', () => {
    expect(parallaxStyle({ x: -3, y: 2 })).toBe('-3px, 2px');
  });
});
