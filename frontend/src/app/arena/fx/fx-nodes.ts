import type { Side, Tick } from '../../api/contract';
import { SIDES } from '../../api/contract';
import { ARENA_TEXT } from '../../i18n/strings.vi';
import { FX_NODE_LIMIT } from '../../shop/fx/shop-fx';
import { CELL_PX } from '../../shop/piece-style';
import type { ArenaBackpackView, BattleCellPx } from '../arena-backpack/arena-backpack-view';
import { healthCutEdge, type BattleLayout, type StageRect } from '../battle-layout';
import {
  NUMBER_BASE_SCALE,
  NUMBER_STACK_PX,
  STATUS_ICON_PX,
  damageOpacity,
  damageRisePx,
  numberLook,
  numberPopScale,
  statusIconArc,
  type NumberTone,
  type StagePoint,
} from '../replay/fx-curves';
import type { ReplayFrames } from '../replay/replay-frames';
import { BUFFS, DEBUFFS, isBuff, rowStatuses, type StatusIconSrc } from '../status-row/status-row';
import { pixelCentre, stageItem, type VfxStage } from '../vfx/vfx-events';
import type { FxNode } from '../vfx/vfx-frame';
import {
  NO_STATUS_FX,
  type BattleFx,
  type CritHit,
  type HitPop,
  type StatusFx,
  type StatusSource,
  type TierFx,
} from './battle-fx';

const GLYPH_WIDTH_PX = 10;
const GLYPH_HEIGHT_PX = 20;
const OUTLINE_PX = 2;
const UNDERSHADOW_PX = 4;
const STATUS_ICON_GAP_PX = 8;
export function numberOpaquePx(text: string, scale: number): number {
  const width = text.length * GLYPH_WIDTH_PX + 2 * OUTLINE_PX;
  const height = GLYPH_HEIGHT_PX + 2 * OUTLINE_PX + UNDERSHADOW_PX;
  return Math.ceil(width * scale) * Math.ceil(height * scale);
}
export const STATUS_ICON_OPAQUE_PX = STATUS_ICON_PX * STATUS_ICON_PX;
type Tone = NumberTone | 'MISS';
const TONE_CLASS: Readonly<Record<Tone, string>> = {
  HP: 'text-danger',
  BLOCK: 'text-link-blue',
  HEAL: 'text-ghost-valid',
  CRIT: 'text-ember',
  MISS: 'text-sand',
};
const TEST_ID: Readonly<Record<HitPop['kind'], string>> = {
  HIT: 'damage-number',
  MISS: 'miss-marker',
  HEAL: 'heal-number',
  FATIGUE: 'fatigue-number',
};
function look(pop: HitPop): { tone: Tone; text: string; baseScale: number } {
  switch (pop.kind) {
    case 'MISS':
      return { tone: 'MISS', text: ARENA_TEXT.miss, baseScale: 1 };
    case 'HEAL':
      return { ...numberLook(pop), baseScale: 1 };
    case 'FATIGUE':
      return { tone: 'HP', text: `${pop.amount}`, baseScale: 1 };
    case 'HIT':
      return { ...numberLook(pop), baseScale: NUMBER_BASE_SCALE[pop.grade] };
  }
}
export interface DamageNumberView extends FxNode {
  readonly pop: HitPop;
  readonly text: string;
  readonly tone: Tone;
  readonly toneClass: string;
  readonly testId: string;
  readonly crit: boolean;
  readonly amount: number | undefined;
  readonly left: number;
  readonly top: number;
  readonly scale: number;
  readonly opacity: number;
}
export interface GhostView extends FxNode {
  readonly side: Side;
  readonly age: number;
  readonly src: string;
  readonly width: number;
  readonly height: number;
  readonly transform: string;
  readonly left: number;
  readonly top: number;
}
export interface StatusIconView extends FxNode {
  readonly side: Side;
  readonly status: string;
  readonly src: StatusIconSrc;
  readonly left: number;
  readonly top: number;
}
export interface FxNodes {
  readonly numbers: Readonly<Record<Side, readonly DamageNumberView[]>>;
  readonly ghosts: readonly GhostView[];
  readonly statusIcons: readonly StatusIconView[];
  readonly status: Readonly<Record<Side, StatusFx>>;
}
export const NO_FX_NODES: FxNodes = {
  numbers: { LEFT: [], RIGHT: [] },
  ghosts: [],
  statusIcons: [],
  status: { LEFT: NO_STATUS_FX, RIGHT: NO_STATUS_FX },
};
export interface FxScene {
  readonly fx: BattleFx;
  readonly frames: ReplayFrames;
  readonly layout: BattleLayout;
  readonly stage: VfxStage;
  readonly views: Readonly<Record<Side, ArenaBackpackView>>;
  readonly cellPx: BattleCellPx;
}
export interface FxMoment {
  readonly tick: Tick;
  readonly tickProgress: number;
  readonly still: boolean;
  readonly reservedNodes: number;
}
export interface FxNodePlan extends FxNodes {
  readonly candidates: readonly FxNode[];
}
export function damageNumberViews(
  pops: readonly HitPop[],
  bar: StageRect,
  maxHp: number,
  tickProgress: number,
  still: boolean,
): DamageNumberView[] {
  return pops.map((pop) => {
    const age = pop.ticksSinceAttack + tickProgress;
    const { tone, text, baseScale } = look(pop);
    const scale = baseScale * (still ? 1 : numberPopScale(age));
    const edge = healthCutEdge(bar, pop.hpAfter, maxHp);
    return {
      key: `number:${pop.key}`,
      index: pop.index,
      maxOpaquePx: numberOpaquePx(text, scale),
      pop,
      text,
      tone,
      toneClass: TONE_CLASS[tone],
      testId: TEST_ID[pop.kind],
      crit: pop.kind === 'HIT' && pop.isCrit,
      amount: pop.kind === 'MISS' ? undefined : pop.amount,
      left: edge.x,
      top: edge.y - pop.order * NUMBER_STACK_PX - (still ? 0 : damageRisePx(age)),
      scale,
      opacity: damageOpacity(age),
    };
  });
}
function ghostViews(scene: FxScene, { tick, tickProgress }: FxMoment): GhostView[] {
  const { stage, views, cellPx } = scene;
  const toOneToOne = CELL_PX / cellPx;
  return scene.fx.ghostsAt(tick).map(({ key, side, target, itemInstanceId, age }) => {
    const item = views[side].items.find(({ id }) => id === itemInstanceId);
    const from = stage.items[side].get(itemInstanceId)?.anchor;
    if (item === undefined || from === undefined) {
      throw new Error(`no ${side} item ${itemInstanceId} to cast a strike ghost from`);
    }
    const to = pixelCentre(stage.healthBar[target]);
    const flown = age === 0 ? 1 : tickProgress;
    const width = item.sprite.width * toOneToOne;
    const height = item.sprite.height * toOneToOne;
    return {
      key: `ghost:${key}`,
      index: key,
      maxOpaquePx: width * height,
      side,
      age,
      src: item.sprite.src,
      width,
      height,
      transform: item.sprite.transform,
      left: Math.floor(from.x + (to.x - from.x) * flown - width / 2),
      top: Math.floor(from.y + (to.y - from.y) * flown - height / 2),
    };
  });
}
function flightStart(scene: FxScene, gainedBy: Side, source: StatusSource): StagePoint {
  switch (source.kind) {
    case 'ITEM':
      return stageItem(scene.stage, source.side, source.itemInstanceId).anchor;
    case 'BAG':
    case 'NONE':
      return pixelCentre(scene.layout.heroPanel[gainedBy]);
  }
}
function statusIconViews(scene: FxScene, { tick, tickProgress }: FxMoment): StatusIconView[] {
  const { fx, layout } = scene;
  const frame = scene.frames.frame(tick);
  const half = STATUS_ICON_PX / 2;
  return fx.statusIconsAt(tick).flatMap(({ key, side, status, source, age, lapsedInFlight }) => {
    const row = isBuff(status) ? layout.buffRow[side] : layout.debuffRow[side];
    const shown = rowStatuses(
      isBuff(status) ? BUFFS : DEBUFFS,
      frame[side].statuses,
      fx.statusAt(side, tick).expireAge,
    );
    const slot = shown.indexOf(status);
    if (slot === -1) {
      if (lapsedInFlight) return [];
      throw new Error(
        `${side} ${status} gained at event ${key} flies at tick ${tick}, its row does not show it and no lapse followed the gain`,
      );
    }
    const from = flightStart(scene, side, source);
    const to = {
      x: row.x + slot * (STATUS_ICON_PX + STATUS_ICON_GAP_PX) + half,
      y: row.y + half,
    };
    const at = statusIconArc(from, to, age + tickProgress);
    const view: StatusIconView = {
      key: `icon:${key}`,
      index: key,
      maxOpaquePx: STATUS_ICON_OPAQUE_PX,
      side,
      status,
      src: `assets/ui/status/${status}.webp`,
      left: at.x - half,
      top: at.y - half,
    };
    return [view];
  });
}
export function reservedFxNodes(crit: CritHit | undefined, tier: TierFx): number {
  return (crit === undefined ? 0 : 1) + (tier.dim ? 1 : 0);
}
function byIndex(a: FxNode, b: FxNode): number {
  return a.index - b.index;
}
export function fxNodePlan(scene: FxScene, moment: FxMoment): FxNodePlan {
  const { tick, tickProgress, still } = moment;
  const frame = scene.frames.frame(tick);
  const hits = scene.fx.hitsAt(tick);
  const statusOf = (side: Side): StatusFx => {
    const status = scene.fx.statusAt(side, tick);
    return still ? { ...status, popAge: new Map(), expireAge: new Map() } : status;
  };
  const status = { LEFT: statusOf('LEFT'), RIGHT: statusOf('RIGHT') };
  const numbersOf = (side: Side) =>
    damageNumberViews(
      hits.filter((pop) => pop.target === side),
      scene.layout.healthBar[side],
      frame[side].maxHp,
      tickProgress,
      still,
    );
  const numbers = { LEFT: numbersOf('LEFT'), RIGHT: numbersOf('RIGHT') };
  const ghosts = still ? [] : ghostViews(scene, moment);
  const statusIcons = still ? [] : statusIconViews(scene, moment);
  const statusNumbers = SIDES.flatMap((side) =>
    status[side].numbers.map(({ key, amount }): FxNode => ({
      key: `status:${key}`,
      index: key,
      maxOpaquePx: numberOpaquePx(`+${amount}`, 1),
    })),
  );
  const written = [...numbers.LEFT, ...numbers.RIGHT, ...statusNumbers].sort(byIndex);
  const flying = [...ghosts, ...statusIcons].sort(byIndex);
  return {
    numbers,
    ghosts,
    statusIcons,
    status,
    candidates: [...written, ...flying].slice(0, FX_NODE_LIMIT - moment.reservedNodes),
  };
}
export function keptFxNodes(plan: FxNodePlan, kept: ReadonlySet<string>): FxNodes {
  const keep = <T extends FxNode>(nodes: readonly T[]) => nodes.filter(({ key }) => kept.has(key));
  const statusOf = (side: Side): StatusFx => ({
    ...plan.status[side],
    numbers: plan.status[side].numbers.filter(({ key }) => kept.has(`status:${key}`)),
  });
  return {
    numbers: { LEFT: keep(plan.numbers.LEFT), RIGHT: keep(plan.numbers.RIGHT) },
    ghosts: keep(plan.ghosts),
    statusIcons: keep(plan.statusIcons),
    status: { LEFT: statusOf('LEFT'), RIGHT: statusOf('RIGHT') },
  };
}
