import type { ShownStatus } from '../arena/replay/replay-frames';

export const STATUS_RULES: Readonly<Record<ShownStatus, string>> = {
  HASTE: 'Mỗi stack tăng 2% tốc độ hồi chiêu và hồi Thể lực.',
  EMPOWER: 'Mỗi stack cộng 1 sát thương cho mọi đòn của Vũ khí và Mèo.',
  REGEN: 'Mỗi 2 giây hồi Máu bằng số stack.',
  LUCK: 'Mỗi stack tăng 5% độ chính xác và 3% tỉ lệ Bạo kích.',
  VAMPIRISM: 'Đòn của Vũ khí và Mèo hồi Máu bằng số stack, tối đa bằng sát thương gây ra.',
  THORNS: 'Bị đánh cận chiến thì phản lại sát thương bằng số stack, tối đa bằng sát thương nhận.',
  POISON: 'Mỗi 2 giây mất Máu bằng số stack, xuyên Block.',
  BURN: 'Mỗi 1.5 giây mất Máu bằng số stack rồi giảm 1 stack; mỗi stack giảm 3% hồi Máu.',
  BLIND: 'Mỗi stack giảm 5% độ chính xác, tỉ lệ trúng tối thiểu 20%.',
  COLD: 'Mỗi stack giảm 2% tốc độ hồi chiêu và hồi Thể lực.',
};
