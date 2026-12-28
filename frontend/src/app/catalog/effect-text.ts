import type { Schemas } from '../api/contract';
import type { Action, Condition, Effect, Trigger } from './effect-parser';

const THOUSANDTHS = 1000;
const TENTHS = 10;

function unhandled(variant: never): never {
  throw new Error(`effect-text has no wording for ${JSON.stringify(variant)}`);
}

export function oneDecimal(thousandths: number): string {
  return (thousandths / THOUSANDTHS).toFixed(1);
}

function percent(permille: number): string {
  const whole = Math.floor(permille / TENTHS);
  const tenth = permille % TENTHS;
  return tenth === 0 ? `${whole}%` : `${whole}.${tenth}%`;
}

function seconds(ms: number): string {
  return `${oneDecimal(ms)} giây`;
}

const TARGET: Readonly<Record<Schemas['ModifierTarget'], string>> = {
  THIS_ITEM: 'món này',
  STAR_TARGETS: 'món ở ô ★',
  BAG_CONTENTS: 'món trong Túi',
  OWN_ITEMS: 'mọi món của bạn',
  OWN_CRAFTED_ITEMS: 'món ghép của bạn',
  RANDOM_OWN_ITEM: '1 món ngẫu nhiên của bạn',
};

const OWN_ITEM_SCOPE: Readonly<Record<Schemas['OnOwnItemTriggeredTrigger']['scope'], string>> = {
  STAR_TARGETS: 'món ở ô ★',
  OWN_ITEMS: 'món khác của bạn',
};

const DELIVERY: Readonly<Record<Schemas['DamageAction']['delivery'], string>> = {
  MELEE: 'cận chiến',
  RANGED: 'tầm xa',
};

const HERO: Readonly<Record<Schemas['Hero'], string>> = {
  SELF: 'bản thân',
  ENEMY: 'địch',
};

const FREEZE_TARGET: Readonly<Record<Schemas['FreezeItemAction']['selector'], string>> = {
  MOST_EXPENSIVE_ENEMY_ITEM: 'món đắt nhất của địch',
  RANDOM_ENEMY_ITEM: '1 món ngẫu nhiên của địch',
};

function triggerText(trigger: Trigger): string {
  switch (trigger.type) {
    case 'PASSIVE':
      return 'Bị động';
    case 'BATTLE_START':
      return 'Đầu trận';
    case 'ON_COOLDOWN':
      return 'Khi hồi chiêu xong';
    case 'EVERY_MS':
      return `Mỗi ${seconds(trigger.intervalMs)}`;
    case 'ON_HIT':
      return 'Khi đánh trúng';
    case 'ON_HIT_TAKEN':
      return trigger.meleeOnly === true ? 'Khi bị đánh cận chiến trúng' : 'Khi bị đánh trúng';
    case 'ON_HP_BELOW':
      return `Lần đầu HP dưới ${percent(trigger.permille)}`;
    case 'ON_BLOCK_DEPLETED_FIRST':
      return 'Lần đầu mất hết Block';
    case 'ON_FATIGUE_START':
      return 'Khi Fatigue bắt đầu';
    case 'AFTER_BATTLE_START':
      return 'Đầu trận, sau mọi hiệu ứng đầu trận';
    case 'AT_MS':
      return `Sau ${seconds(trigger.atMs)}`;
    case 'ON_CRIT':
      return 'Mỗi đòn chí mạng';
    case 'ON_OWN_ITEM_TRIGGERED':
      return `Mỗi lần ${OWN_ITEM_SCOPE[trigger.scope]} kích hoạt`;
    case 'ON_BLOCK_GAINED':
      return `Mỗi ${trigger.per} Block nhận được`;
    case 'ON_ENEMY_STATUS_AT_LEAST':
      return `Lần đầu địch có ≥ ${trigger.atLeast} ${trigger.status}`;
    case 'SHOP_START':
      return 'Đầu lượt Shop';
    case 'SHOP_END':
      return 'Cuối lượt Shop';
    case 'SHOP_ROLL':
      return 'Mỗi lần Shop bày hàng';
    default:
      return unhandled(trigger);
  }
}

function conditionText(condition: Condition): string {
  switch (condition.type) {
    case 'HP_BELOW':
      return `nếu HP dưới ${percent(condition.permille)}`;
    case 'ENEMY_HAS_STATUS':
      return `nếu địch có ≥ ${condition.atLeast} ${condition.status}`;
    case 'ENEMY_DEBUFF_COUNT_AT_LEAST':
      return `nếu địch có ≥ ${condition.count} debuff`;
    case 'EVERY_NTH_TRIGGER':
      return `mỗi lần thứ ${condition.n}`;
    case 'CHANCE':
      return `${percent(condition.permille)} cơ hội`;
    case 'BAG_ITEM_COUNT_AT_LEAST':
      return `nếu Túi chứa ≥ ${condition.count} món`;
    case 'STAR_TARGET_COUNT_AT_LEAST':
      return `nếu ≥ ${condition.count} ô ★ khớp`;
    default:
      return unhandled(condition);
  }
}

function perStar(perStarMatch: boolean | undefined): string {
  return perStarMatch === true ? ' mỗi ô ★ khớp' : '';
}

function perGold(perGoldHeld: number | undefined): string {
  return perGoldHeld === undefined ? '' : ` mỗi ${perGoldHeld} vàng đang giữ`;
}

function perStatus(scaling: Schemas['PerStatusStacks'] | undefined): string {
  return scaling === undefined
    ? ''
    : ` mỗi ${scaling.stacks} ${scaling.status} trên ${HERO[scaling.hero]}`;
}

function targetText(
  target: Schemas['ModifierTarget'],
  tags: readonly string[] | undefined,
): string {
  return tags === undefined ? TARGET[target] : `${TARGET[target]} (${tags.join('/')})`;
}

function cap(maxStacks: number | undefined): string {
  return maxStacks === undefined ? '' : ` (tối đa ${maxStacks})`;
}
function damageText(action: Extract<Action, { type: 'DAMAGE' }>): string {
  const parts = [`${action.min}–${action.max} sát thương ${DELIVERY[action.delivery]}`];
  if (action.ignoreBlockPermille !== undefined) {
    parts.push(`bỏ qua ${percent(action.ignoreBlockPermille)} Block`);
  }
  if (action.cannotMiss === true) parts.push('không trượt');
  return parts.join(', ');
}

function actionText(action: Action): string {
  switch (action.type) {
    case 'DAMAGE':
      return damageText(action);
    case 'GAIN_STATUS':
      return `nhận ${action.stacks} ${action.status}${perGold(action.perGoldHeld)}${cap(action.maxStacks)}`;
    case 'APPLY_STATUS':
      return `gây ${action.stacks} ${action.status} cho địch`;
    case 'HEAL':
      return `hồi ${action.amount} HP`;
    case 'STAMINA':
      return `+${oneDecimal(action.milliStamina)} Stamina`;
    case 'DRAIN_ENEMY_STAMINA':
      return `hút ${oneDecimal(action.milliStamina)} Stamina của địch`;
    case 'SPEED_MODIFIER': {
      const duration =
        action.durationMs === undefined ? '' : ` trong ${seconds(action.durationMs)}`;
      return `+${percent(action.permille)} tốc độ ${targetText(action.target, action.targetTags)}${perStar(action.perStarMatch)}${duration}`;
    }
    case 'CRIT_BONUS':
      return `+${percent(action.permille)} chí mạng ${TARGET[action.target]}${perStar(action.perStarMatch)}`;
    case 'DAMAGE_BONUS':
      return `+${action.amount} sát thương ${targetText(action.target, action.targetTags)}${perStar(action.perStarMatch)}${perGold(action.perGoldHeld)}${perStatus(action.perStatusStacks)}`;
    case 'STAR_EFFECT_AMPLIFY':
      return `+${percent(action.permille)} hiệu ứng ★ cho ${TARGET[action.target]}`;
    case 'REDUCE_INCOMING_DAMAGE':
      return `giảm ${action.amount} sát thương nhận vào`;
    case 'INCOMING_CRIT_REDUCTION':
      return `giảm ${percent(action.permille)} sát thương chí mạng nhận vào`;
    case 'NEGATE_INCOMING_STATUS':
      return `chặn ${action.stacks} stack ${action.statuses.join('/')} đầu tiên`;
    case 'REDUCE_INCOMING_STATUS':
      return `giảm ${percent(action.permille)} ${action.statuses.join('/')} nhận vào`;
    case 'DESTROY_ENEMY_BLOCK':
      return `phá ${action.amount} Block của địch`;
    case 'DIVINE_SHIELD':
      return `nhận ${action.charges} Khiên Thần (chặn đòn ≥ ${action.minDamage})`;
    case 'FREEZE_ITEM':
      return `đóng băng ${FREEZE_TARGET[action.selector]} ${seconds(action.durationMs)}`;
    case 'FREEZE_STAMINA':
      return `đóng băng hồi Stamina của địch ${seconds(action.durationMs)}`;
    case 'CLEANSE': {
      const count = action.count === 'ALL' ? 'mọi' : `${action.count}`;
      return `xóa ${count} ${action.kind.toLowerCase()} của ${HERO[action.from]}`;
    }
    case 'STEAL_STATUS':
      return `cướp ${action.stacks} stack ${action.kind.toLowerCase()} của địch`;
    case 'RETRIGGER':
      return `kích hoạt lại ${action.count} món ở ô ★`;
    case 'GOLD':
      return `+${action.amount} vàng`;
    case 'ON_SALE_CHANCE_BONUS':
      return `+${percent(action.permille)} tỉ lệ On Sale mỗi ô`;
    case 'REVIVE':
      return `hồi sinh với ${percent(action.hpPermille)} HP tối đa`;
    case 'DAMAGE_AMPLIFY':
      return `+${percent(action.permille)} sát thương ${targetText(action.target, action.targetTags)}${perStatus(action.perStatusStacks)}`;
    case 'STATUS_GAIN_AMPLIFY':
      return `+${percent(action.permille)} ${action.statuses.join('/')} nhận được từ ${TARGET[action.target]}`;
    case 'EFFECT_AMPLIFY':
      return `+${percent(action.permille)} hiệu lực của ${TARGET[action.target]}`;
    case 'STAMINA_COST_REDUCTION':
      return `giảm ${percent(action.permille)} tiêu hao Stamina của ${TARGET[action.target]}`;
    case 'FATIGUE_DAMAGE_REDUCTION':
      return `giảm ${percent(action.permille)} sát thương Fatigue nhận vào`;
    case 'ENEMY_STATUS_TICK_INTERVAL':
      return `${action.status} trên địch gây sát thương mỗi ${seconds(action.intervalMs)}`;
    case 'STEAL_BLOCK':
      return `cướp ${percent(action.permille)} Block của địch`;
    default:
      return unhandled(action);
  }
}

function effectLine(effect: Effect): string {
  const star = effect.starTag === undefined ? '' : `★ ${effect.starTag} · `;
  const conditions = effect.conditions ?? [];
  const when = conditions.length === 0 ? '' : ` (${conditions.map(conditionText).join(', ')})`;
  return `${star}${triggerText(effect.trigger)}${when}: ${effect.actions.map(actionText).join(', ')}`;
}

export function effectLines(effects: readonly Effect[]): readonly string[] {
  return effects.map(effectLine);
}
