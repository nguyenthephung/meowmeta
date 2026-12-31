import { catalogBag, catalogItem, realCatalog } from '../../testing/catalog-fixture';
import { effectLines } from './effect-text';

describe('effectLines', () => {
  it('formats one line per effect for every item and bag in the catalog', () => {
    const pieces = [...realCatalog.items.values(), ...realCatalog.bags.values()];
    expect(realCatalog.items.size).toBe(96);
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
      'Khi hồi chiêu xong: 5–5 sát thương tầm xa, nhận 1 HASTE, nhận 2 LUCK, nhận 2 REGEN',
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
      'Đầu trận: nhận 26 BLOCK, nhận 1 Khiên Thần (chặn đòn ≥ 8)',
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

  it('words every Subclass relic trigger and action', () => {
    expect(effectLines(catalogItem('DRIFT_KING').effects)).toEqual([
      'Mỗi 3.5 giây: nhận 2 HASTE',
      'Bị động: +15% tốc độ món ở ô ★',
      'Mỗi lần món ở ô ★ kích hoạt: 2–2 sát thương tầm xa',
    ]);
    expect(effectLines(catalogItem('PYRO_CAT').effects)).toEqual([
      'Mỗi đòn chí mạng: gây 2 BURN cho địch',
      'Bị động: +18% sát thương mọi món của bạn (WEAPON/CAT) mỗi 5 BURN trên địch',
    ]);
    expect(effectLines(catalogItem('NITRO_CHAOS').effects)).toEqual([
      'Bị động: giảm 25% tiêu hao Thể lực của món ở ô ★',
      'Mỗi 4.0 giây: +40% tốc độ 1 món ngẫu nhiên của bạn trong 3.0 giây',
    ]);
    expect(effectLines(catalogItem('SHARK_TYCOON').effects)).toEqual([
      'Đầu trận: nhận 3 BLOCK mỗi 2 vàng đang giữ (tối đa 45)',
      'Mỗi 4.0 giây: nhận 2 LUCK',
    ]);
    expect(effectLines(catalogItem('GODFATHER').effects)).toEqual([
      'Mỗi 10 Block nhận được: nhận 1 THORNS, 3–3 sát thương tầm xa',
    ]);
    expect(effectLines(catalogItem('GEM_MOGUL').effects)).toEqual([
      'Bị động: +100% hiệu lực của món ở ô ★',
      'Đầu trận, sau mọi hiệu ứng đầu trận: cướp 30% Block của địch',
    ]);
    expect(effectLines(catalogItem('ABYSSAL_CRY').effects)).toEqual([
      'Bị động: POISON trên địch gây sát thương mỗi 1.7 giây',
      'Lần đầu địch có ≥ 15 POISON: gây 3 BLIND cho địch',
    ]);
    expect(effectLines(catalogItem('NIGHT_OWL').effects)).toEqual([
      'Đầu trận: nhận 4 VAMPIRISM',
      'Bị động: +1 sát thương mọi món của bạn (WEAPON/CAT) mỗi 3 VAMPIRISM trên bản thân',
    ]);
    expect(effectLines(catalogItem('FATIGUE_MONARCH').effects)).toEqual([
      'Bị động: giảm 50% sát thương Fatigue nhận vào',
      'Khi Fatigue bắt đầu: nhận 6 REGEN, nhận 18 BLOCK',
    ]);
    expect(effectLines(catalogItem('OVERCLOCKER').effects)).toEqual([
      'Bị động: +15% tốc độ mọi món của bạn (FOOD/CAT)',
      'Mỗi lần món khác của bạn kích hoạt (mỗi lần thứ 10): 10–10 sát thương tầm xa',
    ]);
    expect(effectLines(catalogItem('MECHA_FORGER').effects)).toEqual([
      'Bị động: +25% sát thương món ghép của bạn, +25% BLOCK nhận được từ món ghép của bạn',
      'Đầu trận: nhận 16 BLOCK',
    ]);
  });

  it('words the one-off blast of COSMIC_MAXWELL_CAT', () => {
    expect(effectLines(catalogItem('COSMIC_MAXWELL_CAT').effects)).toEqual([
      'Khi hồi chiêu xong: gây 4 BURN cho địch',
      'Bị động: +20% tốc độ món ở ô ★',
      'Sau 10.0 giây: 20–20 sát thương tầm xa',
    ]);
  });

  it('puts the star tag and the conditions before the actions', () => {
    expect(effectLines(catalogItem('RUBY_GEM').effects)).toEqual([
      '★ WEAPON · Khi đánh trúng: gây 1 BURN cho địch',
      '★ ARMOR · Mỗi 4.0 giây: hồi 3 HP',
    ]);
    expect(effectLines(catalogItem('POT_LID_SHIELD').effects)).toEqual([
      'Khi bị đánh trúng (40% cơ hội): giảm 6 sát thương nhận vào, hút 0.5 Thể lực của địch',
    ]);
    expect(effectLines(catalogItem('PIXEL_PIG_SPEAR').effects)).toEqual([
      'Khi hồi chiêu xong: 8–11 sát thương cận chiến, bỏ qua 50% Block',
    ]);
  });
});
