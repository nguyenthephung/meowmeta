import {
  BACKPACK_ZONE,
  battleLayout,
  centreOf,
  healthCutEdge,
  type StageRect,
} from './battle-layout';
const box = (width: number, height: number) => ({ x: 3, y: 1, width, height });
const STAGE = { width: 1280, height: 720 } as const;
function overlaps(a: StageRect, b: StageRect): boolean {
  return a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
}
describe('battleLayout', () => {
  const layout = battleLayout(64, box(4, 3), box(7, 7));
  it('puts the 48px controls bar at y 8–56, clear of y 120', () => {
    expect(layout.controls).toEqual({ y: 8, height: 48 });
    expect(layout.controls.y + layout.controls.height).toBeLessThan(120);
  });
  it('gives each side a 448×448 backpack zone at the GDD coordinates', () => {
    expect(BACKPACK_ZONE).toEqual({ width: 448, height: 448 });
    expect(layout.backpackZone).toEqual({
      LEFT: { x: 16, y: 64, width: 448, height: 448 },
      RIGHT: { x: 816, y: 64, width: 448, height: 448 },
    });
  });
  it('centres the open cells in their zone on whole pixels', () => {
    expect(layout.backpack.LEFT).toEqual({ x: 112, y: 192, width: 256, height: 192 });
    expect(layout.backpack.RIGHT).toEqual({ x: 816, y: 64, width: 448, height: 448 });
    const small = battleLayout(32, box(9, 7), box(1, 1));
    expect(small.backpack.LEFT).toEqual({ x: 96, y: 176, width: 288, height: 224 });
    expect(small.backpack.RIGHT).toEqual({ x: 1024, y: 272, width: 32, height: 32 });
  });
  it('faces the two 160×240 class heroes off around x 544 and x 736 with feet at y 456', () => {
    expect(layout.hero).toEqual({
      LEFT: { x: 464, y: 216, width: 160, height: 240 },
      RIGHT: { x: 656, y: 216, width: 160, height: 240 },
    });
    expect(centreOf(layout.hero.LEFT).x).toBe(544);
    expect(centreOf(layout.hero.RIGHT).x).toBe(736);
  });
  it('leaves a 32px gap between the heroes and keeps both off the Backpack zones', () => {
    const { hero, backpackZone } = layout;
    expect(hero.RIGHT.x - (hero.LEFT.x + hero.LEFT.width)).toBe(32);
    expect([backpackZone.LEFT.x, backpackZone.LEFT.x + backpackZone.LEFT.width]).toEqual([16, 464]);
    expect([backpackZone.RIGHT.x, backpackZone.RIGHT.x + backpackZone.RIGHT.width]).toEqual([
      816, 1264,
    ]);
    expect(overlaps(hero.LEFT, backpackZone.LEFT)).toBe(false);
    expect(overlaps(hero.RIGHT, backpackZone.RIGHT)).toBe(false);
  });
  it('sets the 430px Hero panels under the zones at y 520–712', () => {
    expect(layout.heroPanel).toEqual({
      LEFT: { x: 16, y: 520, width: 430, height: 192 },
      RIGHT: { x: 834, y: 520, width: 430, height: 192 },
    });
    expect(centreOf(layout.heroPanel.LEFT)).toEqual({ x: 231, y: 616 });
  });
  it('puts the Máu bar and the Có lợi icon row where the Hero panel draws them', () => {
    expect(layout.healthBar).toEqual({
      LEFT: { x: 102, y: 576, width: 330, height: 28 },
      RIGHT: { x: 920, y: 576, width: 330, height: 28 },
    });
    expect(layout.buffRow.RIGHT).toEqual({ x: 920, y: 634, width: 330, height: 32 });
    expect(layout.debuffRow.RIGHT).toEqual({ x: 920, y: 670, width: 330, height: 32 });
  });

  it('finds the cut edge of the Máu fill inside the 2px well border, on whole pixels', () => {
    const bar = layout.healthBar.LEFT;
    expect(healthCutEdge(bar, 90, 90)).toEqual({ x: bar.x + bar.width - 2, y: bar.y });
    expect(healthCutEdge(bar, 0, 90)).toEqual({ x: bar.x + 2, y: bar.y });
    expect(healthCutEdge(bar, 85, 90)).toEqual({
      x: bar.x + 2 + Math.floor((326 * 85) / 90),
      y: bar.y,
    });
    expect(healthCutEdge(bar, 5, 0)).toEqual({ x: bar.x + 2, y: bar.y });
  });
  it('keeps every rectangle inside 1280×720 with no two overlapping', () => {
    const rects = [
      layout.backpackZone.LEFT,
      layout.backpackZone.RIGHT,
      layout.hero.LEFT,
      layout.hero.RIGHT,
      layout.heroPanel.LEFT,
      layout.heroPanel.RIGHT,
    ];
    for (const rect of rects) {
      expect(rect.x >= 0 && rect.y >= 0).toBe(true);
      expect(rect.x + rect.width <= STAGE.width && rect.y + rect.height <= STAGE.height).toBe(true);
      expect(rect.y).toBeGreaterThanOrEqual(layout.controls.y + layout.controls.height);
    }
    rects.forEach((a, i) => rects.slice(i + 1).forEach((b) => expect(overlaps(a, b)).toBe(false)));
  });
});
