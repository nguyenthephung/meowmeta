import { opaqueBlocks, solidPixels, tintedPixels } from './sprite-copy';

function pixels(...rgba: (readonly [number, number, number, number])[]): Uint8ClampedArray {
  return new Uint8ClampedArray(rgba.flat());
}

describe('sprite copy pixels (GDD 7.1 "Món kích hoạt")', () => {
  it('snaps alpha to 0 or 255 at 128 and recolours the #000000 outline to #181425', () => {
    const solid = solidPixels(
      pixels([0, 0, 0, 255], [254, 231, 97, 128], [254, 231, 97, 127], [0, 0, 0, 0]),
    );
    expect([...solid]).toEqual([0x18, 0x14, 0x25, 255, 254, 231, 97, 255, 0, 0, 0, 0, 0, 0, 0, 0]);
  });

  it('paints every opaque pixel in one colour for an afterimage', () => {
    const solid = solidPixels(pixels([10, 20, 30, 255], [0, 0, 0, 0], [0, 0, 0, 255]));
    expect([...tintedPixels(solid, '#b55088')]).toEqual([
      0xb5, 0x50, 0x88, 255, 0, 0, 0, 0, 0xb5, 0x50, 0x88, 255,
    ]);
  });

  it('lists the grid blocks with no transparent pixel as shard cuts', () => {
    const width = 8;
    const height = 4;
    const rgba = new Uint8ClampedArray(width * height * 4).fill(255);
    rgba[(1 * width + 5) * 4 + 3] = 0;
    expect(opaqueBlocks(solidPixels(rgba), width, height, 4)).toEqual([{ x: 0, y: 0 }]);
    expect(opaqueBlocks(solidPixels(rgba), width, height, 2)).toEqual([
      { x: 0, y: 0 },
      { x: 2, y: 0 },
      { x: 6, y: 0 },
      { x: 0, y: 2 },
      { x: 2, y: 2 },
      { x: 4, y: 2 },
      { x: 6, y: 2 },
    ]);
  });
});
