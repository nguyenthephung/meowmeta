import { catalogBag, catalogItem, realCatalog } from '../../testing/catalog-fixture';
import { effectLines } from './effect-text';

describe('effectLines', () => {
  it('formats one line per effect for every item and bag in the catalog', () => {
    const pieces = [...realCatalog.items.values(), ...realCatalog.bags.values()];
    expect(realCatalog.items.size).toBe(52);
    expect(realCatalog.bags.size).toBe(9);
    for (const piece of pieces) {
      const lines = effectLines(piece.effects);
      expect(lines).toHaveLength(piece.effects.length);
      for (const line of lines) expect(line).toMatch(/^\S.*\d/);
    }
  });

  it('gives every catalog item at least one effect line', () => {
    for (const item of realCatalog.items.values())
      expect(effectLines(item.effects).length).toBeGreaterThan(0);
  });
  it('snapshot: NYAN_CAT', () => {
    expect(effectLines(catalogItem('NYAN_CAT').effects)).toEqual([
      'Khi hồi chiêu xong: 5–5 sát thương tầm xa, nhận 2 HASTE, nhận 2 LUCK, nhận 2 REGEN',
    ]);
  });
  it('snapshot: KEYBOARD_CAT', () => {
    expect(effectLines(catalogItem('KEYBOARD_CAT').effects)).toEqual([
      'Khi hồi chiêu xong: hồi 6 HP, nhận 2 EMPOWER, nhận 2 HASTE',
      'Bị động: hồi sinh với 20% HP tối đa',
    ]);
  });
  it('snapshot: HOLY_CONICAL_HAT', () => {
    expect(effectLines(catalogItem('HOLY_CONICAL_HAT').effects)).toEqual([
      'Đầu trận: nhận 20 BLOCK, nhận 1 Khiên Thần (chặn đòn ≥ 8)',
      'Lần đầu HP dưới 50%: xóa 3 debuff của bản thân',
    ]);
  });
  it('snapshot: MAFIA_CAT scales its damage bonus with the gold held', () => {
    expect(effectLines(catalogItem('MAFIA_CAT').effects)).toEqual([
      'Khi hồi chiêu xong: 7–10 sát thương tầm xa',
      'Đầu trận: nhận 14 BLOCK',
      'Bị động: +2 sát thương món này mỗi 10 vàng đang giữ',
    ]);
  });
  it('snapshot: MECHANICAL_KEYBOARD', () => {
    expect(effectLines(catalogItem('MECHANICAL_KEYBOARD').effects)).toEqual([
      'Bị động: +2 sát thương món ở ô ★',
      'Khi bị đánh trúng (mỗi lần thứ 4): 5–5 sát thương tầm xa, không trượt',
    ]);
  });
  it('snapshot: POP_CAT', () => {
    expect(effectLines(catalogItem('POP_CAT').effects)).toEqual([
      'Khi hồi chiêu xong: 3–5 sát thương tầm xa',
      'Bị động: +10% tốc độ món này mỗi ô ★ khớp',
    ]);
  });

  it('snapshot: BIRD_EYE_CHILI', () => {
    expect(effectLines(catalogItem('BIRD_EYE_CHILI').effects)).toEqual([
      'Khi hồi chiêu xong: gây 2 BURN cho địch, nhận 1 HASTE',
    ]);
  });

  it('snapshot: FOUR_LEAF_CLOVER', () => {
    expect(effectLines(catalogItem('FOUR_LEAF_CLOVER').effects)).toEqual([
      'Đầu trận: nhận 2 LUCK',
      'Mỗi lần Shop bày hàng: +10% tỉ lệ On Sale mỗi ô',
    ]);
  });

  it('snapshot: CHAOS_POTTY_BAG', () => {
    expect(effectLines(catalogBag('CHAOS_POTTY_BAG').effects)).toEqual([
      'Bị động: +10% tốc độ món trong Túi',
      'Đầu trận: nhận 1 HASTE',
    ]);
  });

  it('puts the star tag and the conditions before the actions', () => {
    expect(effectLines(catalogItem('RUBY_GEM').effects)).toEqual([
      '★ WEAPON · Khi đánh trúng: gây 1 BURN cho địch',
      '★ ARMOR · Mỗi 4.0 giây: hồi 3 HP',
    ]);
    expect(effectLines(catalogItem('POT_LID_SHIELD').effects)).toEqual([
      'Khi bị đánh trúng (35% cơ hội): giảm 5 sát thương nhận vào, hút 0.4 Stamina của địch',
    ]);
    expect(effectLines(catalogItem('PIXEL_PIG_SPEAR').effects)).toEqual([
      'Khi hồi chiêu xong: 8–11 sát thương cận chiến, bỏ qua 50% Block',
    ]);
  });
});
