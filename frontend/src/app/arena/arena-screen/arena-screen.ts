import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  signal,
  type OnInit,
} from '@angular/core';
import type { BattleOutcome, BattleReplay, Opponent } from '../../api/battle-replay';
import { asTick, type ClassCode, type InstanceId, type Side } from '../../api/contract';
import { MAX_HEARTS, TROPHY_GOAL } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import { damageDelivery, type GameCatalog } from '../../catalog/catalog-parser';
import type { Frame } from '../../shop/piece-style';
import { ArenaBackpack } from '../arena-backpack/arena-backpack';
import {
  arenaBackpackView,
  battleCellPx,
  openCellBox,
} from '../arena-backpack/arena-backpack-view';
import { CombatLog } from '../combat-log/combat-log';
import { itemDef } from '../combat-log/combat-log-view';
import { CraftOverlay } from '../craft-overlay/craft-overlay';
import { battleFx, type HeroHit, type HitPop, type ItemFx } from '../fx/battle-fx';
import { CritFlash } from '../fx/crit-flash/crit-flash';
import { DamageNumbers } from '../fx/damage-numbers/damage-numbers';
import { HeroPanel } from '../hero-panel/hero-panel';
import { HeroSprite } from '../hero-sprite/hero-sprite';
import { BattleReplayScheduler } from '../replay/battle-replay-scheduler';
import { playbackTimeline, type Speed } from '../replay/playback-clock';
import {
  peakHpOverDrainWindow,
  hitFlashOn,
  impactOpacity,
  knockbackAwayPx,
  projectileArcToOpponent,
  shakeAmplitudePx,
  shakeOffsetPx,
  type StagePoint,
} from '../replay/fx-curves';
import { replayFrames } from '../replay/replay-frames';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { SpeedControls } from '../speed-controls/speed-controls';
import { afterClose, type PostBattleStep } from './post-battle';

export const ARENA_HALF: Frame = { width: 592, height: 316 };

const OUTCOME_TEXT: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'Thắng',
  LOSS: 'Thua',
  DRAW: 'Hòa',
};

const OPPONENT_NAME: Readonly<Record<Opponent['kind'], string>> = { GHOST: 'Ghost', BOT: 'Bot' };
const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };
const AWAY_FROM_ATTACKER: Readonly<Record<Side, number>> = { LEFT: -1, RIGHT: 1 };
const BACKPACK_FLOOR_PX = 336;
const STAGE_HALF_PX = 640;
export const HERO_HIT_POINT: Readonly<Record<Side, StagePoint>> = {
  LEFT: { x: 460, y: 578 },
  RIGHT: { x: 892, y: 578 },
};
const PROJECTILE_HALF_PX = 8;
const IMPACT_HALF_PX = 16;
const WHITE_FILTER = 'brightness(0) invert(1)';
interface HeroLook {
  readonly translate: string | null;
  readonly filter: string | null;
  readonly hit: boolean;
}
const STILL_HERO: HeroLook = { translate: null, filter: null, hit: false };
function settled(items: ReadonlyMap<InstanceId, ItemFx>): ReadonlyMap<InstanceId, ItemFx> {
  return new Map(
    [...items].map(([id, { ringPermille }]) => [
      id,
      { ...(ringPermille === undefined ? {} : { ringPermille }), outOfStamina: false },
    ]),
  );
}

@Component({
  selector: 'mm-arena-screen',
  imports: [
    ArenaBackpack,
    CombatLog,
    CraftOverlay,
    CritFlash,
    DamageNumbers,
    HeroPanel,
    HeroSprite,
    SpeedControls,
  ],
  templateUrl: './arena-screen.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BattleReplayScheduler],
})
export class ArenaScreen implements OnInit {
  readonly replay = input.required<BattleReplay>();
  readonly run = input.required<RunState>();
  readonly catalog = input.required<GameCatalog>();
  readonly returning = input(false);
  readonly notice = input<string>();
  readonly leave = output();
  protected readonly scheduler = inject(BattleReplayScheduler);
  protected readonly reducedMotion = inject(REDUCED_MOTION);
  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophyGoal = TROPHY_GOAL;
  private readonly frames = computed(() => replayFrames(this.replay()));
  protected readonly frame = computed(() => this.frames().frame(this.scheduler.tick()));
  protected readonly ended = this.scheduler.ended;
  private readonly step = signal<PostBattleStep>('COMBAT_LOG');
  protected readonly postBattle = computed(() => (this.ended() ? this.step() : undefined));
  private readonly fx = computed(() => {
    const catalog = this.catalog();
    return battleFx(this.replay(), {
      hasCooldown: (code) => itemDef(catalog, code).cooldownMs !== undefined,
      deliveryOf: (code) => damageDelivery(itemDef(catalog, code)),
    });
  });
  protected readonly itemFx = computed(
    (): Readonly<Record<Side, ReadonlyMap<InstanceId, ItemFx>>> => {
      const fx = this.fx();
      const tick = this.scheduler.tick();
      const at = (side: Side) =>
        this.ended() ? settled(fx.itemsAt(side, tick)) : fx.itemsAt(side, tick);
      return { LEFT: at('LEFT'), RIGHT: at('RIGHT') };
    },
  );
  protected readonly pops = computed((): Readonly<Record<Side, readonly HitPop[]>> => {
    const hits = this.ended() ? [] : this.fx().hitsAt(this.scheduler.tick());
    return {
      LEFT: hits.filter((pop) => pop.target === 'LEFT'),
      RIGHT: hits.filter((pop) => pop.target === 'RIGHT'),
    };
  });
  protected readonly crit = computed(() =>
    this.ended() ? undefined : this.fx().critAt(this.scheduler.tick()),
  );
  protected readonly progress = computed(() => (this.ended() ? 0 : this.scheduler.tickProgress()));
  protected readonly shake = computed(() => {
    if (this.ended() || this.reducedMotion()) return undefined;
    const shake = this.fx().shakeAt(this.scheduler.tick());
    if (shake === undefined) return undefined;
    const amplitude = shakeAmplitudePx(shake.trauma, shake.age + this.progress());
    if (amplitude === 0) return undefined;
    const { x, y } = shakeOffsetPx(amplitude, this.scheduler.elapsedMs());
    return `${x}px ${y}px`;
  });
  private readonly itemCentres = computed(() => {
    const { leftGrid, rightGrid } = this.replay().started;
    const centres = (grid: typeof leftGrid, side: Side) => {
      const view = arenaBackpackView(grid, this.catalog(), this.cellPx());
      const left = (side === 'LEFT' ? 0 : STAGE_HALF_PX) + (STAGE_HALF_PX - view.width) / 2;
      const top = BACKPACK_FLOOR_PX - view.height;
      return new Map(
        view.items.map(({ id, box }): [InstanceId, StagePoint] => [
          id,
          {
            x: left + (box.x + box.width / 2) * this.cellPx(),
            y: top + (box.y + box.height / 2) * this.cellPx(),
          },
        ]),
      );
    };
    return { LEFT: centres(leftGrid, 'LEFT'), RIGHT: centres(rightGrid, 'RIGHT') };
  });
  protected readonly projectiles = computed(() => {
    if (this.ended() || this.reducedMotion()) return [];
    const progress = this.progress();
    return this.fx()
      .projectilesAt(this.scheduler.tick())
      .map(({ key, side, itemInstanceId, age }) => {
        const from = this.itemCentres()[side].get(itemInstanceId);
        if (from === undefined) throw new Error(`no ${side} item ${itemInstanceId} to fire from`);
        const { x, y } = projectileArcToOpponent(from, HERO_HIT_POINT[OTHER[side]], age + progress);
        return {
          key,
          side,
          age,
          left: x - PROJECTILE_HALF_PX,
          top: y - PROJECTILE_HALF_PX,
          mirrored: side === 'RIGHT',
        };
      });
  });
  private readonly heroHits = computed((): readonly HeroHit[] =>
    this.ended() ? [] : this.fx().heroHitsAt(this.scheduler.tick()),
  );
  protected readonly impacts = computed(() =>
    this.heroHits().map(({ key, target, age }) => ({
      key,
      target,
      left: HERO_HIT_POINT[target].x - IMPACT_HALF_PX,
      top: HERO_HIT_POINT[target].y - IMPACT_HALF_PX,
      opacity: impactOpacity(age + this.progress()),
    })),
  );
  protected readonly heroLook = computed((): Readonly<Record<Side, HeroLook>> => {
    const look = (side: Side): HeroLook => {
      const hit = this.heroHits().find(({ target }) => target === side);
      if (hit === undefined) return STILL_HERO;
      const age = hit.age + this.progress();
      const push = this.reducedMotion() ? 0 : AWAY_FROM_ATTACKER[side] * knockbackAwayPx(age) + 0;
      const flash = hitFlashOn(age);
      return {
        translate: push === 0 ? null : `${push}px 0px`,
        filter: flash ? WHITE_FILTER : null,
        hit: flash,
      };
    };
    return { LEFT: look('LEFT'), RIGHT: look('RIGHT') };
  });
  protected readonly drainHp = computed((): Readonly<Record<Side, number>> => {
    const frames = this.frames();
    const tick = this.scheduler.tick();
    const drain = (side: Side) =>
      this.ended() || this.reducedMotion()
        ? frames.frame(tick)[side].hp
        : peakHpOverDrainWindow((at) => frames.frame(asTick(at))[side].hp, tick, frames.lastTick);
    return { LEFT: drain('LEFT'), RIGHT: drain('RIGHT') };
  });
  protected readonly outcome = computed(() => OUTCOME_TEXT[this.replay().outcome]);
  protected readonly cellPx = computed(() => {
    const { leftGrid, rightGrid } = this.replay().started;
    return battleCellPx(
      openCellBox(leftGrid, this.catalog()),
      openCellBox(rightGrid, this.catalog()),
      ARENA_HALF,
    );
  });
  protected readonly heroes = computed(() => {
    const { started, opponent } = this.replay();
    const left = started.leftHero.classCode;
    const right = started.rightHero.classCode;
    return {
      left: {
        classCode: left,
        name: `Bạn · ${this.className(left)}`,
        kind: 'BẠN',
      },
      right: {
        classCode: right,
        name: `${opponent.displayName ?? OPPONENT_NAME[opponent.kind]} · ${this.className(right)}`,
        kind: opponent.kind,
      },
    };
  });

  ngOnInit(): void {
    this.scheduler.start(playbackTimeline(this.replay()));
  }

  protected setSpeed(speed: Speed): void {
    this.scheduler.setSpeed(speed);
  }

  protected skip(): void {
    this.scheduler.skip();
  }
  protected openLog(): void {
    this.step.set('COMBAT_LOG');
  }
  protected close(step: Exclude<PostBattleStep, 'LEAVE_FOR_NEXT_RUN'>): void {
    const next = afterClose(step, this.replay().crafted.length);
    this.step.set(next);
    if (next === 'LEAVE_FOR_NEXT_RUN') this.leave.emit();
  }

  private className(code: ClassCode): string {
    const heroClass = this.catalog().classes.get(code);
    if (heroClass === undefined) throw new Error(`replay class ${code} is not in GET /api/catalog`);
    return heroClass.name.vi;
  }
}
