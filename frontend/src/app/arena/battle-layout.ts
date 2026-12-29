import type { Side } from '../api/contract';
import type { Box } from '../shop/backpack-grid/backpack-view';
import type { Frame } from '../shop/piece-style';
import type { BattleCellPx } from './arena-backpack/arena-backpack-view';
import type { StagePoint } from './replay/fx-curves';

export interface StageRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface StageBand {
  readonly y: number;
  readonly height: number;
}
export interface BattleLayout {
  readonly controls: StageBand;
  readonly backpackZone: Readonly<Record<Side, StageRect>>;
  readonly backpack: Readonly<Record<Side, StageRect>>;
  readonly hero: Readonly<Record<Side, StageRect>>;
  readonly heroPanel: Readonly<Record<Side, StageRect>>;
  readonly healthBar: Readonly<Record<Side, StageRect>>;
  readonly buffRow: Readonly<Record<Side, StageRect>>;
  readonly debuffRow: Readonly<Record<Side, StageRect>>;
}

export const BACKPACK_ZONE: Frame = { width: 448, height: 448 };
const CONTROLS: StageBand = { y: 8, height: 48 };
const BACKPACK_ZONE_TOP = 64;
const BACKPACK_ZONE_LEFT: Readonly<Record<Side, number>> = { LEFT: 16, RIGHT: 816 };
const HERO: Frame = { width: 160, height: 240 };
const HERO_CENTRE_X: Readonly<Record<Side, number>> = { LEFT: 544, RIGHT: 736 };
const HERO_FEET_Y = 456;
const HERO_PANEL: Frame = { width: 430, height: 192 };
const HERO_PANEL_TOP = 520;
const HERO_PANEL_LEFT: Readonly<Record<Side, number>> = { LEFT: 16, RIGHT: 834 };
const HEALTH_BAR_IN_PANEL: StageRect = { x: 86, y: 56, width: 330, height: 28 };
const BUFF_ROW_IN_PANEL: StageRect = { x: 86, y: 114, width: 330, height: 32 };
const DEBUFF_ROW_IN_PANEL: StageRect = { x: 86, y: 150, width: 330, height: 32 };
const HEALTH_BAR_BORDER_PX = 2;
function inPanel(side: Side, { x, y, width, height }: StageRect): StageRect {
  return { x: HERO_PANEL_LEFT[side] + x, y: HERO_PANEL_TOP + y, width, height };
}

export function centreOf({ x, y, width, height }: StageRect): StagePoint {
  return { x: x + width / 2, y: y + height / 2 };
}

/** Top of the right end of the red Máu fill that shows `hp` of `maxHp` in a Máu bar. */
export function healthCutEdge(bar: StageRect, hp: number, maxHp: number): StagePoint {
  const fillWidth = bar.width - 2 * HEALTH_BAR_BORDER_PX;
  const filled = maxHp === 0 ? 0 : Math.floor((fillWidth * hp) / maxHp);
  return { x: bar.x + HEALTH_BAR_BORDER_PX + filled, y: bar.y };
}
function bySide<T>(of: (side: Side) => T): Readonly<Record<Side, T>> {
  return { LEFT: of('LEFT'), RIGHT: of('RIGHT') };
}

export function battleLayout(
  cellPx: BattleCellPx,
  leftOpenBox: Box,
  rightOpenBox: Box,
): BattleLayout {
  const openBox: Readonly<Record<Side, Box>> = { LEFT: leftOpenBox, RIGHT: rightOpenBox };
  const backpackZone = bySide((side): StageRect => ({
    x: BACKPACK_ZONE_LEFT[side],
    y: BACKPACK_ZONE_TOP,
    ...BACKPACK_ZONE,
  }));
  return {
    controls: CONTROLS,
    backpackZone,
    backpack: bySide((side): StageRect => {
      const zone = backpackZone[side];
      const width = openBox[side].width * cellPx;
      const height = openBox[side].height * cellPx;
      return {
        x: zone.x + (zone.width - width) / 2,
        y: zone.y + (zone.height - height) / 2,
        width,
        height,
      };
    }),
    hero: bySide((side): StageRect => ({
      x: HERO_CENTRE_X[side] - HERO.width / 2,
      y: HERO_FEET_Y - HERO.height,
      ...HERO,
    })),
    heroPanel: bySide((side): StageRect => ({
      x: HERO_PANEL_LEFT[side],
      y: HERO_PANEL_TOP,
      ...HERO_PANEL,
    })),
    healthBar: bySide((side) => inPanel(side, HEALTH_BAR_IN_PANEL)),
    buffRow: bySide((side) => inPanel(side, BUFF_ROW_IN_PANEL)),
    debuffRow: bySide((side) => inPanel(side, DEBUFF_ROW_IN_PANEL)),
  };
}
