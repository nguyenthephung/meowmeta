import { catalogBag, catalogItem, realCatalog } from '../../../testing/catalog-fixture';
import {
  effectSpans,
  placeAt,
  placeTooltip,
  placeTooltipAbove,
  tooltipView,
  TOOLTIP_WIDTH_PX,
} from './tooltip-view';

const ALL_KNOWN = new Set(realCatalog.recipes.map(({ code }) => code));
describe('tooltipView', () => {
  it('shows every catalog field of POP_CAT and the recipes it starts', () => {
    expect(tooltipView(catalogItem('POP_CAT'), realCatalog.recipes, ALL_KNOWN)).toEqual({
      code: 'POP_CAT',
      name: 'Pop Cat',
      rarity: 'COMMON',
      tags: ['CAT', 'WEAPON'],
      price: '4g',
      footprint: '1×2',
      cooldown: '2.0 giây',
      stamina: '0.8 Thể lực',
      starSlots: '4 ô ★ nhận FOOD',
      effects: [
        'Khi hồi chiêu xong: 3–5 sát thương tầm xa',
        'Bị động: +10% tốc độ món này mỗi ô ★ khớp',
      ],
      recipes: [
        'Ghép với Ớt Chỉ Thiên → Pop Cat Phun Lửa',
        'Ghép với Kem Chuối → Pop Cat Băng Giá',
      ],
      fx: { text: 'Hiệu ứng: Bong bóng', color: '#ead4aa' },
    });
  });

  it('omits stamina and star slots an item does not declare', () => {
    const view = tooltipView(catalogItem('BIRD_EYE_CHILI'), realCatalog.recipes, ALL_KNOWN);
    expect(view.cooldown).toBe('3.0 giây');
    expect(view.stamina).toBeUndefined();
    expect(view.starSlots).toBeUndefined();
    expect(view.recipes).toEqual([
      'Ghép với Pop Cat → Pop Cat Phun Lửa',
      'Ghép với Bánh Mì Chảo → Bánh Mì Siêu Cay',
    ]);
  });

  it('lists each accepted star tag once', () => {
    expect(tooltipView(catalogItem('RUBY_GEM'), realCatalog.recipes, ALL_KNOWN).starSlots).toBe(
      '4 ô ★ nhận WEAPON, ARMOR',
    );
  });

  it('names both ingredients of a crafted result', () => {
    expect(
      tooltipView(catalogItem('POP_CAT_FLAMETHROWER'), realCatalog.recipes, ALL_KNOWN).recipes,
    ).toEqual(['Ghép từ Pop Cat + Ớt Chỉ Thiên']);
  });

  it('collapses undiscovered recipes into one secret-count line without leaking partner names', () => {
    const known = new Set(['FROST_POP_CAT']);
    expect(tooltipView(catalogItem('POP_CAT'), realCatalog.recipes, known).recipes).toEqual([
      'Ghép với Kem Chuối → Pop Cat Băng Giá',
      '✦ Có thể dung hợp (còn 1 công thức bí mật)',
    ]);
    expect(tooltipView(catalogItem('POP_CAT'), realCatalog.recipes, new Set()).recipes).toEqual([
      '✦ Có thể dung hợp (còn 2 công thức bí mật)',
    ]);
  });
  it('shows a bag with the BAG tag and no item-only fields', () => {
    expect(tooltipView(catalogBag('LEATHER_POUCH'), realCatalog.recipes, ALL_KNOWN)).toMatchObject({
      tags: ['BAG'],
      cooldown: undefined,
      stamina: undefined,
      starSlots: undefined,
      recipes: [],
    });
  });
});

describe('placeTooltip', () => {
  const viewport = { width: 1280, height: 720 };

  it('opens right of the anchor and downward in the top half', () => {
    expect(placeTooltip({ left: 100, top: 100, right: 164, bottom: 228 }, viewport)).toEqual({
      left: 172,
      top: 100,
      bottom: undefined,
    });
  });

  it('flips left when the right side has no room and upward in the bottom half', () => {
    const anchor = { left: 1100, top: 600, right: 1244, bottom: 712 };
    expect(placeTooltip(anchor, viewport)).toEqual({
      left: 1100 - 8 - TOOLTIP_WIDTH_PX,
      top: undefined,
      bottom: 720 - 712,
    });
  });
});

describe('placeTooltipAbove', () => {
  const viewport = { width: 1280, height: 720 };
  const stall = { left: 8, top: 514, right: 796, bottom: 714 };

  it('opens over the stall, centred on the slot, with its bottom 8px above the stall', () => {
    const slot = { left: 300, top: 538, right: 428, bottom: 698 };
    expect(placeTooltipAbove(slot, stall, viewport)).toEqual({
      left: 364 - TOOLTIP_WIDTH_PX / 2,
      top: undefined,
      bottom: 720 - 514 + 8,
    });
  });
  it('stays within the width of the stall at its first and last slot', () => {
    const first = { left: 28, top: 538, right: 156, bottom: 698 };
    const last = { left: 660, top: 538, right: 788, bottom: 698 };
    expect(placeTooltipAbove(first, stall, viewport).left).toBe(stall.left);
    expect(placeTooltipAbove(last, stall, viewport).left).toBe(stall.right - TOOLTIP_WIDTH_PX);
  });
  it('is used for an anchor that names the area to open above, and only for that', () => {
    const rect = { left: 300, top: 538, right: 428, bottom: 698 };
    expect(placeAt({ rect, viewport, opensAbove: stall })).toEqual(
      placeTooltipAbove(rect, stall, viewport),
    );
    expect(placeAt({ rect, viewport })).toEqual(placeTooltip(rect, viewport));
  });
});

describe('effectSpans', () => {
  it('highlights the trigger prefix and numeric tokens while keeping text intact', () => {
    const line = 'Khi hồi chiêu xong: 3–5 sát thương và +10% tốc độ';
    const spans = effectSpans(line);
    expect(spans).toEqual([
      { kind: 'TRIGGER', text: 'Khi hồi chiêu xong:' },
      { kind: 'TEXT', text: ' ' },
      { kind: 'NUMBER', text: '3–5' },
      { kind: 'TEXT', text: ' sát thương và ' },
      { kind: 'NUMBER', text: '+10%' },
      { kind: 'TEXT', text: ' tốc độ' },
    ]);
    expect(spans.map((span) => span.text).join('')).toBe(line);
  });
});
