import { catalogBag, catalogItem, realCatalog } from '../../../testing/catalog-fixture';
import { placeTooltip, tooltipView, TOOLTIP_WIDTH_PX } from './tooltip-view';

describe('tooltipView', () => {
  it('shows every catalog field of POP_CAT and the recipes it starts', () => {
    expect(tooltipView(catalogItem('POP_CAT'), realCatalog.recipes)).toEqual({
      code: 'POP_CAT',
      name: 'Pop Cat',
      rarity: 'COMMON',
      tags: ['CAT', 'WEAPON'],
      price: '4g',
      footprint: '1×2',
      cooldown: '2.0 giây',
      stamina: '0.8 Stamina',
      starSlots: '4 ô ★ nhận FOOD',
      effects: [
        'Khi hồi chiêu xong: 3–5 sát thương tầm xa',
        'Bị động: +10% tốc độ món này mỗi ô ★ khớp',
      ],
      recipes: [
        'Ghép với Ớt Chỉ Thiên → Pop Cat Phun Lửa',
        'Ghép với Kem Chuối → Pop Cat Băng Giá',
      ],
    });
  });

  it('omits stamina and star slots an item does not declare', () => {
    const view = tooltipView(catalogItem('BIRD_EYE_CHILI'), realCatalog.recipes);
    expect(view.cooldown).toBe('3.0 giây');
    expect(view.stamina).toBeUndefined();
    expect(view.starSlots).toBeUndefined();
    expect(view.recipes).toEqual([
      'Ghép với Pop Cat → Pop Cat Phun Lửa',
      'Ghép với Bánh Mì Chảo → Bánh Mì Siêu Cay',
    ]);
  });

  it('lists each accepted star tag once', () => {
    expect(tooltipView(catalogItem('RUBY_GEM'), realCatalog.recipes).starSlots).toBe(
      '4 ô ★ nhận WEAPON, ARMOR',
    );
  });

  it('names both ingredients of a crafted result', () => {
    expect(tooltipView(catalogItem('POP_CAT_FLAMETHROWER'), realCatalog.recipes).recipes).toEqual([
      'Ghép từ Pop Cat + Ớt Chỉ Thiên',
    ]);
  });

  it('shows a bag with the BAG tag and no item-only fields', () => {
    expect(tooltipView(catalogBag('LEATHER_POUCH'), realCatalog.recipes)).toMatchObject({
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
