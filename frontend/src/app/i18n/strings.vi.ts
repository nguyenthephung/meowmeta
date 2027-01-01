import type { Rarity, Schemas } from '../api/contract';
import type { ShownStatus } from '../arena/replay/replay-frames';
export const STATUS_RULES: Readonly<Record<ShownStatus, string>> = {
  HASTE: 'Mỗi stack tăng 2% tốc độ hồi chiêu (không tăng hồi Thể lực).',
  EMPOWER: 'Mỗi stack cộng 1 sát thương cho mọi đòn của Vũ khí và Mèo.',
  REGEN: 'Mỗi 2 giây hồi Máu bằng số stack.',
  LUCK: 'Mỗi stack tăng 5% độ chính xác và 3% tỉ lệ Bạo kích.',
  VAMPIRISM: 'Đòn của Vũ khí và Mèo hồi Máu bằng số stack, tối đa bằng sát thương gây ra.',
  THORNS: 'Bị đánh cận chiến thì phản lại sát thương bằng số stack, tối đa bằng sát thương nhận.',
  POISON: 'Mỗi 2 giây mất Máu bằng số stack, xuyên Block.',
  BURN: 'Mỗi 1.5 giây mất Máu bằng số stack rồi giảm 1 stack; mỗi stack giảm 3% hồi Máu.',
  BLIND: 'Mỗi stack giảm 5% độ chính xác (tối thiểu 20%); mỗi đòn đánh Trượt tiêu hao 1 stack.',
  COLD: 'Mỗi stack giảm 2% tốc độ hồi chiêu (không giảm hồi Thể lực).',
};
export const RARITY_NAMES: Readonly<Record<Rarity, string>> = {
  COMMON: 'Thường',
  RARE: 'Hiếm',
  EPIC: 'Sử thi',
  LEGENDARY: 'Huyền thoại',
  GODLY: 'Thần thánh',
  UNIQUE: 'Độc nhất',
};
export const FX_STYLE_NAMES: Readonly<Record<Schemas['Fx']['style'], string>> = {
  SWING: 'Vung',
  STAB: 'Đâm',
  SLAM: 'Đập',
  THROW: 'Ném',
  SHOT: 'Bắn',
  BEAM: 'Tia',
  WAVE: 'Sóng',
  BURST: 'Nổ',
  RAIN: 'Mưa',
  BUBBLE: 'Bong bóng',
  SPARKLE: 'Lấp lánh',
  SHIELD: 'Khiên',
};
const seconds = (text: string) => `${text} giây`;
export const COMMON_TEXT = {
  close: 'Đóng',
  home: 'Về MeowMeta',
  newRun: 'Ván mới',
  gold: (gold: number) => `${gold}g`,
  hearts: (hearts: number, max: number) => `Tim ${hearts}/${max}`,
  trophies: (text: string) => `Cúp ${text}`,
  round: (round: number) => `Round ${round}`,
} as const;
export const CLASS_SELECT_TEXT = {
  tagline: 'Chợ Cóc · Đấu Balo 2D',
  title: 'Chọn 1 trong 4 nhân vật',
  stats: '92 món · 30 công thức · 12 thánh vật',
  starterKit: 'Đồ khởi đầu',
  hpHearts: (hp: number, hearts: number) => `${hp} Máu · ${hearts} Tim`,
  goldNote: (gold: number, interestCap: number) =>
    interestCap > 0 ? `${gold}g đầu trận · Lãi tối đa ${interestCap}g` : `${gold}g đầu trận`,
  catalogFailed: 'Không tải được catalog.',
  switchHero: 'Đổi Mèo',
  playNow: 'VÀO CHỢ NGAY!',
  openMeta: 'Bảng Meta',
  authorTag: 'Tác giả',
  authorName: 'Thế Phụng',
  authorRole: 'Creator of MeowMeta',
  authorPortfolio: 'Portfolio',
  authorDomain: 'thephung.io.vn',
  creating: (classCode: string) => `Đang tạo ván ${classCode}…`,
  failed: (reason: string) => `Không tạo được ván (${reason}).`,
  rateLimited: 'Bạn thao tác quá nhanh, vui lòng chờ vài giây rồi thử lại.',
  forbidden: 'Ván này thuộc phiên khách khác.',
} as const;
export const HUD_TEXT = {
  label: 'HUD',
  goldLabel: (gold: number) => `Vàng ${gold}`,
  interest: (gold: number) => `+${gold}g lãi`,
  streak: (gold: number) => `+${gold}g chuỗi`,
  income: (base: number, interest: number, streak: number) =>
    `Thu nhập Round: ${base}g cơ bản, ${interest}g lãi, ${streak}g chuỗi`,
  recipeBook: 'Công thức',
  fullscreenOn: 'Thoát toàn màn hình',
  fullscreenOff: 'Toàn màn hình',
  confirmAbandon: (round: number) => `Bỏ Run hiện tại? Tiến độ Round ${round} sẽ mất.`,
  stay: 'Ở lại',
  abandon: 'Bỏ Run',
} as const;
export const AUDIO_TEXT = {
  mute: 'Tắt tiếng',
  volume: 'Âm lượng',
  settings: 'Cài đặt âm thanh',
  channel: { music: 'Nhạc', sfx: 'Hiệu ứng', voice: 'Giọng' },
  channelVolume: (channel: string) => `Âm lượng ${channel}`,
  channelMute: (channel: string) => `Tắt ${channel}`,
  muteOff: 'Bật',
  muteOn: 'Tắt',
  manifestBroken: (reason: string) => `Manifest âm thanh lỗi: ${reason}`,
  manifestUnreadable: 'không tải được file',
} as const;
export const AUDIO_PREVIEW_TEXT = {
  title: 'Nghe thử âm thanh',
  hint: 'Bấm 1 dòng để nghe cue đó.',
  loading: 'Đang tải manifest…',
  temporary: 'tạm',
  synth: (wave: string, stepMs: number, notes: number) => `${wave} ${stepMs}ms × ${notes} nốt`,
} as const;
export const BUILD_STATS_TEXT = {
  label: 'Chỉ số Balo',
  dps: 'DPS',
  staminaUse: 'Thể lực dùng/giây',
  staminaRegen: 'Thể lực hồi/giây',
  meter: 'Thể lực dùng so với hồi',
} as const;
export const SHOP_TEXT = {
  backpack: 'Balo',
  backpackGrid: 'Balo 7×9',
  bagMode: 'Chế độ Túi',
  bagModeState: (on: boolean) => (on ? 'Bật' : 'Tắt'),
  bagModeLabel: (on: boolean) => `Chế độ Túi: ${on ? 'Bật' : 'Tắt'}`,
  fight: 'ĐÁNH!',
  fightCancel: (seconds: number) => `Hủy · ${seconds}`,
  fightCancelHint: 'Bấm để hủy',
  newRecipes: 'Công thức mới!',
  pickClass: 'Chọn nhân vật để bắt đầu ván mới',
  loading: 'Đang tải ván…',
  runNotFound: 'Không tìm thấy ván này.',
  httpFailure: (status: number) => `Máy chủ trả lỗi HTTP ${status}.`,
} as const;
export const STORAGE_TEXT = {
  title: 'Sọt cất đồ',
  emptySlot: 'Ô trống',
} as const;
export const MARKET_TEXT = {
  stall: 'Sạp Chợ Cóc',
  mat: 'Chiếu cói',
  cage: 'Lồng Mèo Meme',
  cageSign: 'MÈO MEME',
  cageEmpty: 'Mèo đi vắng',
  fishBowl: 'Bát cá khô',
  soldSlot: 'Đã bán',
  soldMat: 'ĐÃ BÁN',
  soldCage: 'Đã có chủ',
  meow: 'meo?',
  reserved: 'Giữ hàng',
  reserve: 'Giữ hàng',
  unreserve: 'Bỏ giữ',
  reserveLabel: (reserved: boolean, slotIndex: number) =>
    `${reserved ? 'Bỏ giữ hàng ô' : 'Giữ hàng ô'} ${slotIndex}`,
  moneyTin: 'Lon tiền',
  moneyTinImage: 'Lon tiền của Dì Tư',
  shopkeeper: 'Dì Tư Mèo',
  rollFree: 'Miễn phí',
  roll: 'Bày lại',
  rollHint: 'Kéo xuống để bày lại',
  rollLabel: (free: boolean, price: number) =>
    free ? 'Giật dây bày lại sạp, miễn phí' : `Giật dây bày lại sạp, ${price}g`,
} as const;
export const SELL_TEXT = {
  boardTitle: 'Giá thu',
  refundRate: (percent: number) => `Trả ${percent}% giá gốc`,
  basket: 'Bán đồ',
  basketTitle: 'THU MUA',
  refund: (gold: number) => `Dì trả ${gold}g`,
  preview: (gold: number) => `Bán +${gold}g`,
  hint: (percent: number) => `Thả món đã mua vào thúng để bán, dì trả ${percent}% giá gốc`,
  refundLabel: (gold: number) => `+${gold}g`,
  notSellable: 'Túi này không bán được',
  notOwned: 'Chưa mua thì không bán được',
  idle: 'Thả đồ vào đây để bán',
} as const;
export const TOOLTIP_TEXT = {
  price: (price: string) => `Giá ${price}`,
  footprint: (footprint: string) => `Ô ${footprint}`,
  cooldown: (cooldown: string) => `Hồi chiêu ${cooldown}`,
  stamina: (stamina: string) => `Tốn ${stamina}`,
  staminaAmount: (amount: string) => `${amount} Thể lực`,
  seconds,
  stars: (active: number, total: number) => `${active}/${total} ★ đang khớp`,
  starSlots: (count: number, tags: string) => `${count} ô ★ nhận ${tags}`,
  craftedFrom: (primary: string, secondary: string) => `Ghép từ ${primary} + ${secondary}`,
  craftsWith: (partner: string, result: string) => `Ghép với ${partner} → ${result}`,
  secretRecipes: (count: number) => `✦ Có thể dung hợp (còn ${count} công thức bí mật)`,
  fx: (preset: string) => `Hiệu ứng: ${preset}`,
} as const;
export const RECIPE_TEXT = {
  close: 'Đóng bảng Công thức',
  title: 'Công thức',
  discovered: (known: number, total: number) => `Đã khám phá ${known}/${total}`,
  owned: 'đang có',
  lock: (locked: boolean, recipeCode: string) =>
    `${locked ? 'Mở khóa tia' : 'Khóa tia'} ${recipeCode}`,
  unfused: 'Không ghép: đã khóa hoặc nguyên liệu đã dùng',
  fuses: (result: string) => `Sẽ ghép sau trận: ${result}`,
} as const;
export const DRAG_NOTICE_TEXT = {
  PLACEMENT_OUT_OF_BOUNDS: 'Ra ngoài lưới 7×9, món quay về chỗ cũ.',
  PLACEMENT_ON_LOCKED_CELL: 'Có ô bị khóa (chưa có Túi), món quay về chỗ cũ.',
  PLACEMENT_OVERLAPS_MULTIPLE: 'Đè lên từ 2 món trở lên, món quay về chỗ cũ.',
  PLACEMENT_OVERLAPS_BAG: 'Túi không được đè lên Túi khác.',
  STORAGE_FULL: 'Sọt cất đồ đã đủ 12 mục.',
  NOT_ENOUGH_GOLD: 'Không đủ Vàng.',
  NOT_SELLABLE: 'Túi này không bán được.',
  NOT_OWNED: 'Món trên sạp chưa mua nên không bán được.',
  NO_DROP_ZONE: 'Thả ra ngoài, món quay về chỗ cũ.',
  BAG_STAYS_ON_GRID: 'Túi trong Balo chỉ rời lưới khi bán.',
  OFFER_CHANGED: 'Ô trên sạp đã đổi món, món quay về chỗ cũ.',
  BAG_NOT_EMPTY: 'Túi còn đồ, không nhấc được.',
  NOT_MOVABLE: 'Túi này không di chuyển được.',
  BAG_MODE_REQUIRED: 'Bật Chế độ Túi để kéo Túi.',
  ITEM_MODE_REQUIRED: 'Tắt Chế độ Túi để kéo đồ.',
} as const;
export const MUTATION_TEXT = {
  halted: 'Máy chủ trả dữ liệu sai hợp đồng, đã ngừng gửi thao tác. Hãy tải lại trang (F5).',
  rateLimited: 'Bạn thao tác quá nhanh (429), vui lòng chờ vài giây rồi thử lại.',
  forbidden: 'Không có quyền thao tác ván này (403), ván thuộc phiên khách khác.',
  rejected: (status: number, code: string) =>
    `Máy chủ từ chối (${status} ${code}), đã quay về trạng thái của máy chủ.`,
  unsent: (reason: string) =>
    `Không gửi được thao tác (${reason}), đã quay về trạng thái của máy chủ.`,
} as const;
export const SUBCLASS_TEXT = {
  title: 'Chọn Chuyển Chức',
  subtitle: 'Chọn 1 Thánh Vật, miễn phí.',
  noRoom: 'Balo và Sọt cất đồ đã đầy: Thánh Vật sẽ không được đặt',
} as const;
export const RUN_END_TEXT = {
  label: 'Kết thúc ván',
  victory: 'Chiến thắng!',
  gameOver: 'Thua cuộc',
  choiceLabel: 'Chọn sau chiến thắng',
  choiceTitle: (reason: string) => `${reason}!`,
  stop: 'Dừng ăn mừng',
  survival: 'Survival',
  round: 'Round',
  trophies: 'Cúp',
  hearts: 'Tim',
  outOfHearts: 'Hết Tim',
  outOfRounds: (maxRound: number) => `Hết Round ${maxRound}`,
  trophyGoal: (goal: number) => `Đủ ${goal} Cúp`,
} as const;
export const ROUND_RESULT_TEXT = {
  label: 'Kết quả Round',
  banner: { WIN: 'Thắng!', LOSS: 'Thua!', DRAW: 'Hòa' },
  trophies: 'Cúp',
  hearts: 'Tim',
  trophyExtra: (extra: number) => `+${extra}`,
  income: (gold: number) => `+${gold}g`,
  incomeLabel: 'Vàng Round mới',
  remainingHp: (left: number, right: number) => `Máu còn lại: Bạn ${left} · Đối thủ ${right}`,
  continue: 'Tiếp tục',
  log: 'Nhật ký trận',
  retry: 'Thử lại',
} as const;
export const ARENA_TEXT = {
  label: 'Trận đấu',
  openLog: 'Nhật ký trận',
  result: 'Kết quả trận',
  continue: 'Tiếp tục',
  skip: 'Bỏ qua',
  speed: (speed: number) => `${speed}x`,
  outcome: { WIN: 'Thắng', LOSS: 'Thua', DRAW: 'Hòa' },
  opponent: { GHOST: 'Ghost', BOT: 'Bot' },
  you: (className: string) => `Bạn · ${className}`,
  opponentName: (name: string, className: string) => `${name} · ${className}`,
  youKind: 'BẠN',
  ownBackpack: 'Balo của bạn',
  enemyBackpack: 'Balo đối thủ',
  outOfStamina: 'Hết Thể lực',
  miss: 'Trượt',
  block: (block: number) => `Block ${block}`,
  health: 'Máu',
  stamina: 'Thể lực',
  statusGroup: { Buffs: 'Có lợi', Debuffs: 'Bất lợi' },
  noStatus: 'Không có',
  statusLabel: (type: string, stacks: number, rule: string) => `${type} ${stacks}: ${rule}`,
} as const;
export const COMBAT_LOG_TEXT = {
  title: 'Nhật ký trận',
  damage: 'Sát thương',
  block: 'Block',
  heal: 'Hồi máu',
  noItems: 'Không có món',
  share: 'Chia sẻ',
  copied: 'Đã chép link',
  copyFailed: 'Không chép được link',
  metric: (label: string, value: number) => `${label} ${value}`,
} as const;
export const CRAFT_TEXT = {
  title: 'Ghép đồ',
  placedIn: { GRID: 'Balo', STORAGE: 'Sọt cất đồ' },
  destination: (place: string) => `→ ${place}`,
} as const;
export const SHARED_REPLAY_TEXT = {
  label: 'Xem lại trận',
  loading: 'Đang tải trận…',
  notFound: 'Không tìm thấy trận này',
  halted: 'Không phát được trận này. Hãy tải lại trang (F5).',
} as const;
export const FX_PREVIEW_TEXT = {
  title: 'Xem trước fx',
  hint: 'Bấm 1 món để xem và nghe fx của nó.',
  loading: 'Đang tải catalog…',
  failed: 'Không tải được catalog.',
  own: 'Bên mình',
  enemy: 'Đối thủ',
  item: 'Món',
  noFx: 'Món này chưa có fx.',
  detail: (name: string, preset: string, size: string, voice: string) =>
    `${name} · ${preset} · ${size} · ${voice}`,
  voice: (wave: string, pitchHz: number, durationMs: number) =>
    `${wave} ${pitchHz}Hz ${durationMs}ms`,
} as const;
export const META_TEXT = {
  title: 'Bảng Meta',
  subtitle: 'Thống kê tỉ lệ thắng thực tế từ các trận đã đấu',
  back: 'Về chọn Mèo',
  openGrafana: 'Mở Grafana',
  totalBattles: (count: number) => `${count} trận đã ghi nhận`,
  minSamplesHint: (minSamples: number) => `Cần ít nhất ${minSamples} trận để xếp hạng ổn định`,
  filterLabel: 'Lọc đối thủ',
  filters: {
    ALL: 'Tất cả',
    GHOST: 'Ghost',
    BOT: 'Bot',
  },
  sections: {
    classes: 'Tỉ lệ thắng theo Class',
    subclasses: 'Tỉ lệ thắng theo Chuyển Chức',
    craftedItems: 'Tỉ lệ thắng theo Món Ghép',
  },
  columns: {
    name: 'Tên',
    winrate: 'Tỉ lệ thắng',
    record: 'Thắng / Thua / Hòa',
    battles: 'Trận',
  },
  lowSample: (minSamples: number) => `Chưa đủ ${minSamples} trận`,
  empty: 'Chưa có dữ liệu trận đấu cho bộ lọc này.',
  loading: 'Đang tải thống kê Meta…',
  rateLimited: 'Đang tải quá nhanh (429), vui lòng chờ vài giây rồi thử lại.',
  loadFailed: 'Không tải được dữ liệu Meta.',
  retry: 'Thử lại',
  percent: (permille: number) => `${(permille / 10).toFixed(1)}%`,
  record: (wins: number, losses: number, draws: number) => `${wins}W · ${losses}L · ${draws}D`,
} as const;
export const FTUE_TEXT = {
  regionLabel: 'Hướng dẫn Round 1',
  stepBadge: (step: number, total: number) => `Bước ${step}/${total}`,
  next: 'Tiếp',
  finish: 'Xong',
  skip: 'Bỏ qua',
  steps: {
    1: {
      title: 'Mua & xoay món vào Balo',
      body: 'Kéo món từ sạp xuống Balo 7×9. Nhấn R hoặc chuột phải khi đang cầm để xoay 90°.',
    },
    2: {
      title: 'Kích hoạt Ô Sao ★ & Công Thức',
      body: 'Đặt món đúng Ô Sao ★ để tăng sức mạnh, hoặc xếp cạnh nhau để nối tia dung hợp sau trận.',
    },
    3: {
      title: 'Sẵn sàng ra trận!',
      body: 'Xếp xong đội hình thì bấm nút ĐÁNH! ở góc dưới phải để bắt đầu trận đấu.',
    },
  },
} as const;
