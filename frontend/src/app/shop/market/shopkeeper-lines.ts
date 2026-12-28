import type { RunId } from '../../api/contract';
import type { LineKey, ShopkeeperEvent } from './shopkeeper';

type Lines<Line> = readonly [Line, Line, ...Line[]];
type HintLine = (ingredientName: string, resultName: string | undefined) => string;

export type ShopkeeperLines = Readonly<Record<Exclude<LineKey, 'RECIPE_HINT'>, Lines<string>>> & {
  readonly RECIPE_HINT: Lines<HintLine>;
};

export interface LineSeed {
  readonly runId: RunId;
  readonly round: number;
  readonly actionCount: number;
}

const OPENING = 'Hàng mới về nè!';

export const SHOPKEEPER_LINES: ShopkeeperLines = {
  NOT_ENOUGH_GOLD: [
    'Ê, chưa trả tiền nha!',
    'Ê, chưa trả tiền nha! Để xuống liền.',
    'Ê, chưa trả tiền nha! Dì thấy hết á.',
  ],
  ROLL_REFUSED: [
    'Bày lại tốn 2 đồng, con hổng đủ rồi.',
    'Thôi thôi, giật hoài dì hổng bày nữa đâu.',
  ],
  BROKE: [
    'Hết tiền rồi hả con?',
    'Hết tiền rồi hả con? Ra đánh trận kiếm thêm đi.',
    'Hết tiền rồi hả con? Mai ghé dì nghen.',
  ],
  BUY_RARE: ['Trời đất, món xịn dữ vậy!', 'Con mắt tinh ghê, hàng hiếm đó nha!'],
  BUY: ['Cảm ơn con nghen!', 'Lựa khéo ghê ta.', 'Mua nhiều dì bớt cho.'],
  ROLL: ['Để dì bày hàng khác cho coi.', 'Rồi rồi, hàng mới đây!', 'Lựa kỹ nha con.'],
  ROLL_FREE: ['Lần này dì bày miễn phí nè.', 'Thua hoài tội quá, bày lại hổng lấy tiền.'],
  SELL: ['Dì thu, giá hời nha con.', 'Món này dì lấy, tiền nè.', 'Được giá đó con!'],
  SELL_CHEAP: [
    'Đồ này dì mua cho vui thôi.',
    'Đồ này dì mua cho vui thôi, đừng buồn nha.',
    'Đồ này dì mua cho vui thôi à con.',
  ],
  RESERVE: ['Dì giữ cho con món đó nghen.', 'Được, dì cột nơ giữ hàng cho.'],
  RARE_REVEAL: ['Ồ, thùng này có hàng hiếm nè!', 'Trời, mở thùng ra đồ xịn luôn nha con!'],
  RECIPE_HINT: [
    (name, result) =>
      result === undefined
        ? `Món này ghép với ${name} ra món ngon lắm nghen`
        : `Món này ghép với ${name} ra ${result} đó nghen`,
    (name, result) =>
      result === undefined
        ? `Nhỏ nhỏ nè: đem ghép với ${name} là hết sảy.`
        : `Nhỏ nhỏ nè: đem ghép với ${name} là ra ${result} liền.`,
    (name, result) =>
      result === undefined
        ? `Con có ${name} rồi, mua thêm món này ghép thử đi.`
        : `Con có ${name} rồi, mua thêm món này ghép ra ${result} đi.`,
  ],
  STREAK_LOSS: [
    `${OPENING} Thua chút xíu thôi, đừng nản nha con.`,
    `${OPENING} Thắng thua chuyện thường, lựa đồ mới gỡ lại nè.`,
  ],
  STREAK_WIN: [
    `${OPENING} Đang thắng giòn quá ta!`,
    `${OPENING} Thắng liền mấy trận, dì nể con luôn.`,
  ],
  INTEREST: [
    `${OPENING} Để dành giỏi, có tiền lời rồi kìa.`,
    `${OPENING} Tiền đẻ ra tiền, khéo ghê.`,
  ],
  SHOP_OPEN: [OPENING, `${OPENING} Lựa đi con.`, `${OPENING} Coi thử đi con.`],
  IDLE: ['Khò... khò...', 'Ư... dì chợp mắt xíu...'],
};

const FNV_OFFSET = 0x811c9dc5;
const FNV_PRIME = 0x01000193;

function fnv1a(text: string): number {
  let hash = FNV_OFFSET;
  for (let index = 0; index < text.length; index++) {
    hash = Math.imul(hash ^ text.charCodeAt(index), FNV_PRIME);
  }
  return hash >>> 0;
}

function pick<Line>(lines: Lines<Line>, { runId, round, actionCount }: LineSeed): Line {
  const line = lines[fnv1a(`${runId}:${round}:${actionCount}`) % lines.length];
  if (line === undefined) throw new Error('a line index past the end of its lines');
  return line;
}

/** Line `hash(runId:round:actionCount) mod n` of the event's key (GDD 7.1.1 "Câu thoại"). */
export function shopkeeperLine(event: ShopkeeperEvent, seed: LineSeed): string {
  if (event.kind === 'RECIPE_HINT') {
    return pick(SHOPKEEPER_LINES.RECIPE_HINT, seed)(event.ingredientName, event.resultName);
  }
  return pick(SHOPKEEPER_LINES[event.kind], seed);
}
