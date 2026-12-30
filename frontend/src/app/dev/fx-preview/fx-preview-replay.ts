import type { BattleEvent } from '../../api/battle-replay';
import { asInstanceId, asTick, type Side } from '../../api/contract';
import { MAX_MILLI_STAMINA } from '../../api/contract-limits';
import { CELL_PX, footprint, spriteSrc } from '../../shop/piece-style';
import type { Action } from '../../catalog/effect-parser';
import type { ItemDef } from '../../catalog/catalog-parser';
import type { StageRect } from '../../arena/battle-layout';
import type { PlaybackTimeline } from '../../arena/replay/playback-clock';
import { BEAM_TICKS, SHARD_TICKS } from '../../arena/vfx/vfx-frame';
import type { VfxReplay, VfxStage } from '../../arena/vfx/vfx-events';
import { FX_TICKS } from '../../arena/vfx/fx-presets';

export const PREVIEW_TRIGGER_TICK = asTick(3);
export const PREVIEW_INSTANCE_ID = asInstanceId('fxpreview');
export const PREVIEW_PANEL: Readonly<Record<Side, StageRect>> = {
  LEFT: { x: 600, y: 120, width: 200, height: 140 },
  RIGHT: { x: 1020, y: 120, width: 200, height: 140 },
};
export const PREVIEW_ITEM_BOX: StageRect = { x: 668, y: 488, width: 64, height: 64 };
const PREVIEW_MAX_HP = 100;
export function previewStage(item: ItemDef): VfxStage {
  const { columns, rows } = footprint(item.cells);
  return {
    heroPanel: PREVIEW_PANEL,
    healthBar: PREVIEW_PANEL,
    hero: PREVIEW_PANEL,
    items: {
      LEFT: new Map([
        [
          PREVIEW_INSTANCE_ID,
          {
            anchor: { x: 700, y: 520 },
            box: PREVIEW_ITEM_BOX,
            sprite: {
              src: spriteSrc(item.code),
              rotation: 0,
              width: columns * CELL_PX,
              height: rows * CELL_PX,
            },
          },
        ],
      ]),
      RIGHT: new Map(),
    },
  };
}
function targetsEnemy(action: Action): boolean {
  switch (action.type) {
    case 'DAMAGE':
    case 'APPLY_STATUS':
    case 'DESTROY_ENEMY_BLOCK':
    case 'DRAIN_ENEMY_STAMINA':
    case 'FREEZE_ITEM':
    case 'FREEZE_STAMINA':
    case 'STEAL_STATUS':
      return true;
    case 'CLEANSE':
      return action.from === 'ENEMY';
    default:
      return false;
  }
}
function actionsOf(item: ItemDef): readonly Action[] {
  return item.effects.flatMap(({ actions }) => actions);
}

/** One ItemTriggered, plus one AttackResolved when the item deals DAMAGE (GDD 7.1 "Trang xem trước"). */
export function previewReplay(item: ItemDef, seed: number): VfxReplay {
  const actions = actionsOf(item);
  const targetSide: Side = actions.some(targetsEnemy) ? 'RIGHT' : 'LEFT';
  const tick = PREVIEW_TRIGGER_TICK;
  const triggered: BattleEvent = {
    type: 'ItemTriggered',
    tick,
    side: 'LEFT',
    itemInstanceId: PREVIEW_INSTANCE_ID,
    itemCode: item.code,
    targetSide,
    triggeredStarCount: 0,
    milliStaminaAfter: 0,
  };
  const attack: BattleEvent = {
    type: 'AttackResolved',
    tick,
    side: 'LEFT',
    itemInstanceId: PREVIEW_INSTANCE_ID,
    rawDamage: 1,
    isCrit: false,
    isMissed: false,
    divineShieldBroken: false,
    blockAbsorbed: 0,
    hpLost: 1,
    vampirismHealed: 0,
    thornsReflected: 0,
    thornsBlockAbsorbed: 0,
    thornsHpLost: 0,
  };
  const deals = actions.some(({ type }) => type === 'DAMAGE');
  const hero = (classCode: 'TECH' | 'CHAOS') => ({
    classCode,
    maxHp: PREVIEW_MAX_HP,
    milliStamina: MAX_MILLI_STAMINA,
  });
  return {
    started: { seed: String(seed), leftHero: hero('TECH'), rightHero: hero('CHAOS') },
    events: deals ? [triggered, attack] : [triggered],
  };
}

export function previewTimeline(item: ItemDef): PlaybackTimeline {
  const presetTicks = item.fx === undefined ? 0 : FX_TICKS[item.fx.style];
  const lastTick = PREVIEW_TRIGGER_TICK + Math.max(presetTicks, BEAM_TICKS, SHARD_TICKS) + 1;
  return { lastTick: asTick(lastTick), hitstopMs: new Map() };
}
