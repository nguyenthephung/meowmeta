import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  linkedSignal,
  output,
  type OnInit,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { battleSfxPainter } from '../../audio/battle-sfx';
import { Sfx } from '../../audio/sfx';
import { sfxSources } from '../../audio/sfx-cues';
import { AudioScreenDirective } from '../../audio/audio-screen';
import { AudioSettingsPanel } from '../../audio/audio-settings/audio-settings';
import { SfxToggle } from '../../audio/sfx-toggle/sfx-toggle';
import {
  replayOutcome,
  type BattleOutcome,
  type BattleReplay,
  type Opponent,
  type PublicReplay,
} from '../../api/battle-replay';
import { SIDES, asTick, type ClassCode, type InstanceId, type Side } from '../../api/contract';
import { MAX_HEARTS } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import { damageDelivery, damageVisual, type GameCatalog } from '../../catalog/catalog-parser';
import { FX_NODE_LIMIT } from '../../shop/fx/shop-fx';
import { trophySlot } from '../../shop/hud/hud-view';
import { CELL_PX } from '../../shop/piece-style';
import { ArenaBackpack } from '../arena-backpack/arena-backpack';
import { BACKPACK_ZONE, battleLayout, centreOf } from '../battle-layout';
import {
  arenaBackpackView,
  battleCellPx,
  openCellBox,
} from '../arena-backpack/arena-backpack-view';
import { CombatLog } from '../combat-log/combat-log';
import { itemDef } from '../combat-log/combat-log-view';
import { CraftOverlay } from '../craft-overlay/craft-overlay';
import {
  BUFF_ICON_TICKS,
  GHOST_TICKS,
  battleFx,
  type HeroHit,
  type BuffIcon,
  type HitPop,
  type ItemFx,
  type StrikeGhost,
} from '../fx/battle-fx';
import { CritFlash } from '../fx/crit-flash/crit-flash';
import { DamageNumbers } from '../fx/damage-numbers/damage-numbers';
import { HeroPanel } from '../hero-panel/hero-panel';
import { HeroSprite } from '../hero-sprite/hero-sprite';
import { BattleReplayScheduler } from '../replay/battle-replay-scheduler';
import { playbackTimeline, type Speed } from '../replay/playback-clock';
import {
  DEPTH_PERMILLE,
  depthShakeOffset,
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
import { VfxCanvas } from '../vfx/vfx-canvas';
import { pixelCentre, vfxEvents, vfxStage } from '../vfx/vfx-events';
import {
  afterCombatLog,
  afterRoundResult,
  arenaAudioScreen,
  firstStep,
  type PostBattleStep,
} from './post-battle';
import { ARENA_TEXT, COMMON_TEXT } from '../../i18n/strings.vi';
import { RoundResult } from '../../round-result/round-result';
import type { RoundResultRead } from '../../round-result/round-result-view';

export type ArenaSession =
  | {
      readonly kind: 'RUN';
      readonly run: RunState;
      readonly crafted: BattleReplay['crafted'];
      readonly result: RoundResultRead;
    }
  | { readonly kind: 'SHARED' };

const OUTCOME_TEXT: Readonly<Record<BattleOutcome, string>> = ARENA_TEXT.outcome;
const OPPONENT_NAME: Readonly<Record<Opponent['kind'], string>> = ARENA_TEXT.opponent;
const OTHER: Readonly<Record<Side, Side>> = { LEFT: 'RIGHT', RIGHT: 'LEFT' };
const AWAY_FROM_ATTACKER: Readonly<Record<Side, number>> = { LEFT: -1, RIGHT: 1 };
const PROJECTILE_HALF_PX = 8;
const IMPACT_HALF_PX = 16;
const BUFF_ICON_PX = 32;
const BUFF_ICON_GAP_PX = 8;
const BUFF_ICON_RISE_PX = 24;
const WHITE_FILTER = 'brightness(0) invert(1)';
type DepthLayer = keyof typeof DEPTH_PERMILLE;
const STILL: StagePoint = { x: 0, y: 0 };
function translateOf({ x, y }: StagePoint): string | null {
  return x === 0 && y === 0 ? null : `${x}px ${y}px`;
}
interface HeroLook {
  readonly translate: string | null;
  readonly character: string | null;
  readonly filter: string | null;
  readonly hit: boolean;
}
const STILL_HERO: HeroLook = { translate: null, character: null, filter: null, hit: false };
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
    RouterLink,
    CraftOverlay,
    CritFlash,
    DamageNumbers,
    HeroPanel,
    HeroSprite,
    RoundResult,
    SfxToggle,
    AudioScreenDirective,
    AudioSettingsPanel,
    SpeedControls,
    VfxCanvas,
  ],
  templateUrl: './arena-screen.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  providers: [BattleReplayScheduler],
})
export class ArenaScreen implements OnInit {
  protected readonly text = ARENA_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly replay = input.required<PublicReplay>();
  readonly session = input.required<ArenaSession>();
  readonly catalog = input.required<GameCatalog>();
  readonly notice = input<string>();
  readonly leave = output();
  readonly roundEnded = output();
  readonly readRunAgain = output();
  protected readonly scheduler = inject(BattleReplayScheduler);
  protected readonly reducedMotion = inject(REDUCED_MOTION);
  protected readonly maxHearts = MAX_HEARTS;
  protected readonly sides = SIDES;
  protected readonly runStrip = computed(() => {
    const session = this.session();
    return session.kind === 'RUN'
      ? { trophies: trophySlot(session.run), hearts: session.run.hearts }
      : undefined;
  });
  protected readonly runResult = computed(() => {
    const session = this.session();
    return session.kind === 'RUN' ? session.result : undefined;
  });
  protected readonly crafted = computed(() => {
    const session = this.session();
    return session.kind === 'RUN' ? session.crafted : [];
  });
  private readonly frames = computed(() => replayFrames(this.replay()));
  protected readonly frame = computed(() => this.frames().frame(this.scheduler.tick()));
  protected readonly ended = this.scheduler.ended;
  private readonly sessionKind = computed(() => this.session().kind);
  private readonly step = linkedSignal<PostBattleStep>(() => firstStep(this.sessionKind()));
  protected readonly postBattle = computed(() => (this.ended() ? this.step() : undefined));
  protected readonly roundResult = computed(() => {
    const result = this.runResult();
    const step = this.postBattle();
    if (result?.kind !== 'READY') return undefined;
    return step === 'ROUND_RESULT' || step === 'COMBAT_LOG' ? result.view : undefined;
  });
  protected readonly audioScreen = computed(() =>
    arenaAudioScreen(this.sessionKind(), this.postBattle(), this.roundResult() !== undefined),
  );
  protected readonly logAvailable = computed(() => {
    const step = this.postBattle();
    return step === 'DONE' || (step === 'ROUND_RESULT' && this.runResult()?.kind === 'FAILED');
  });
  private endAnnounced = false;
  private readonly fx = computed(() => {
    const catalog = this.catalog();
    return battleFx(this.replay(), {
      hasCooldown: (code) => itemDef(catalog, code).cooldownMs !== undefined,
      deliveryOf: (code) => damageDelivery(itemDef(catalog, code)),
      hasBeam: (code) => damageVisual(itemDef(catalog, code)) !== undefined,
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
  protected readonly shake = computed((): StagePoint | undefined => {
    if (this.ended() || this.reducedMotion()) return undefined;
    const shake = this.fx().shakeAt(this.scheduler.tick());
    if (shake === undefined) return undefined;
    const amplitude = shakeAmplitudePx(shake.trauma, shake.age + this.progress());
    if (amplitude === 0) return undefined;
    return shakeOffsetPx(amplitude, this.scheduler.elapsedMs());
  });
  private readonly depth = computed((): Readonly<Record<DepthLayer, StagePoint>> => {
    const shake = this.shake() ?? STILL;
    return {
      BACKGROUND: depthShakeOffset(shake, DEPTH_PERMILLE.BACKGROUND),
      PLANE: depthShakeOffset(shake, DEPTH_PERMILLE.PLANE),
      HERO: depthShakeOffset(shake, DEPTH_PERMILLE.HERO),
    };
  });
  protected readonly backgroundShift = computed(() => translateOf(this.depth().BACKGROUND));
  protected readonly planeShift = computed(() => translateOf(this.depth().PLANE));
  private readonly openBoxes = computed(() => {
    const { leftGrid, rightGrid } = this.replay().started;
    return {
      LEFT: openCellBox(leftGrid, this.catalog()),
      RIGHT: openCellBox(rightGrid, this.catalog()),
    };
  });
  protected readonly cellPx = computed(() => {
    const { LEFT, RIGHT } = this.openBoxes();
    return battleCellPx(LEFT, RIGHT, BACKPACK_ZONE);
  });
  protected readonly layout = computed(() => {
    const { LEFT, RIGHT } = this.openBoxes();
    return battleLayout(this.cellPx(), LEFT, RIGHT);
  });
  private readonly hitPoint = computed((): Readonly<Record<Side, StagePoint>> => ({
    LEFT: centreOf(this.layout().heroPanel.LEFT),
    RIGHT: centreOf(this.layout().heroPanel.RIGHT),
  }));
  private readonly views = computed(() => {
    const { leftGrid, rightGrid } = this.replay().started;
    return {
      LEFT: arenaBackpackView(leftGrid, this.catalog(), this.cellPx()),
      RIGHT: arenaBackpackView(rightGrid, this.catalog(), this.cellPx()),
    };
  });
  private readonly stage = computed(() => vfxStage(this.layout(), this.views(), this.cellPx()));
  protected readonly vfx = computed(() => {
    const catalog = this.catalog();
    return vfxEvents(this.replay(), this.stage(), (code) => catalog.items.get(code));
  });
  private readonly sfxSources = computed(() => {
    const catalog = this.catalog();
    return sfxSources(this.replay().events, (code) => catalog.items.get(code));
  });
  private readonly itemCentres = computed(() => {
    const centres = (side: Side) => {
      const { x: left, y: top } = this.layout().backpack[side];
      return new Map(
        this.views()[side].items.map(({ id, box }): [InstanceId, StagePoint] => [
          id,
          {
            x: left + (box.x + box.width / 2) * this.cellPx(),
            y: top + (box.y + box.height / 2) * this.cellPx(),
          },
        ]),
      );
    };
    return { LEFT: centres('LEFT'), RIGHT: centres('RIGHT') };
  });
  protected readonly projectiles = computed(() => {
    if (this.ended() || this.reducedMotion()) return [];
    const progress = this.progress();
    return this.fx()
      .projectilesAt(this.scheduler.tick())
      .map(({ key, side, itemInstanceId, age }) => {
        const from = this.itemCentres()[side].get(itemInstanceId);
        if (from === undefined) throw new Error(`no ${side} item ${itemInstanceId} to fire from`);
        const { x, y } = projectileArcToOpponent(
          from,
          this.hitPoint()[OTHER[side]],
          age + progress,
        );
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
  private readonly fxNodesLeft = computed(() => {
    const { LEFT, RIGHT } = this.pops();
    const taken =
      LEFT.length +
      RIGHT.length +
      this.projectiles().length +
      this.impacts().length +
      (this.crit() === undefined ? 0 : 1);
    return Math.max(0, FX_NODE_LIMIT - taken);
  });
  private readonly flyingFx = computed(
    (): {
      readonly ghosts: readonly StrikeGhost[];
      readonly buffIcons: readonly BuffIcon[];
    } => {
      if (this.ended() || this.reducedMotion()) return { ghosts: [], buffIcons: [] };
      const tick = this.scheduler.tick();
      const fx = this.fx();
      const ghosts = fx.ghostsAt(tick);
      const buffIcons = fx.buffIconsAt(tick);
      const kept = new Set(
        [...ghosts, ...buffIcons]
          .map(({ key }) => key)
          .sort((a, b) => a - b)
          .slice(0, this.fxNodesLeft()),
      );
      return {
        ghosts: ghosts.filter(({ key }) => kept.has(key)),
        buffIcons: buffIcons.filter(({ key }) => kept.has(key)),
      };
    },
  );
  protected readonly ghosts = computed(() => {
    const stage = this.stage();
    const progress = this.progress();
    const toOneToOne = CELL_PX / this.cellPx();
    return this.flyingFx().ghosts.map(({ key, side, target, itemInstanceId, age }) => {
      const item = this.views()[side].items.find(({ id }) => id === itemInstanceId);
      const from = stage.items[side].get(itemInstanceId)?.anchor;
      if (item === undefined || from === undefined) {
        throw new Error(`no ${side} item ${itemInstanceId} to cast a strike ghost from`);
      }
      const to = pixelCentre(stage.healthBar[target]);
      const flown = (age + progress) / GHOST_TICKS;
      const width = item.sprite.width * toOneToOne;
      const height = item.sprite.height * toOneToOne;
      return {
        key,
        side,
        src: item.sprite.src,
        width,
        height,
        transform: item.sprite.transform,
        left: Math.floor(from.x + (to.x - from.x) * flown - width / 2),
        top: Math.floor(from.y + (to.y - from.y) * flown - height / 2),
      };
    });
  });
  protected readonly buffIcons = computed(() => {
    const progress = this.progress();
    return this.flyingFx().buffIcons.map(({ key, side, status, slot, age }) => {
      const row = this.layout().buffRow[side];
      return {
        key,
        side,
        status,
        src: `assets/ui/status/${status}.png`,
        left: row.x + slot * (BUFF_ICON_PX + BUFF_ICON_GAP_PX),
        top: row.y - Math.floor((BUFF_ICON_RISE_PX * (age + progress)) / BUFF_ICON_TICKS),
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
      left: this.hitPoint()[target].x - IMPACT_HALF_PX,
      top: this.hitPoint()[target].y - IMPACT_HALF_PX,
      opacity: impactOpacity(age + this.progress()),
    })),
  );
  protected readonly heroLook = computed((): Readonly<Record<Side, HeroLook>> => {
    const shake = this.depth().HERO;
    const look = (side: Side): HeroLook => {
      const hit = this.heroHits().find(({ target }) => target === side);
      if (hit === undefined) return { ...STILL_HERO, character: translateOf(shake) };
      const age = hit.age + this.progress();
      const push = this.reducedMotion() ? 0 : AWAY_FROM_ATTACKER[side] * knockbackAwayPx(age) + 0;
      const flash = hitFlashOn(age);
      return {
        translate: push === 0 ? null : `${push}px 0px`,
        character: translateOf({ x: push + shake.x, y: shake.y }),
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
  protected readonly outcome = computed(() => replayOutcome(this.replay()));
  protected readonly outcomeText = computed(() => OUTCOME_TEXT[this.outcome()]);
  protected readonly heroes = computed(() => {
    const { started, opponent } = this.replay();
    const left = started.leftHero.classCode;
    const right = started.rightHero.classCode;
    return {
      left: {
        classCode: left,
        name: ARENA_TEXT.you(this.className(left)),
        kind: ARENA_TEXT.youKind,
      },
      right: {
        classCode: right,
        name: ARENA_TEXT.opponentName(
          opponent.displayName ?? OPPONENT_NAME[opponent.kind],
          this.className(right),
        ),
        kind: opponent.kind,
      },
    };
  });

  constructor() {
    const sfx = battleSfxPainter(inject(Sfx), () => this.sfxSources());
    const destroyRef = inject(DestroyRef);
    destroyRef.onDestroy(this.scheduler.registerPainter(sfx));
    destroyRef.onDestroy(this.scheduler.registerPainter(() => this.announceEnd()));
  }

  ngOnInit(): void {
    this.scheduler.start(playbackTimeline(this.replay(), { reducedMotion: this.reducedMotion() }));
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
  protected closeLog(): void {
    this.step.set(afterCombatLog(this.session().kind));
  }
  protected continueAfterResult(): void {
    this.goTo(afterRoundResult(this.crafted().length));
  }
  protected closeCraft(): void {
    this.goTo('DONE');
  }
  private goTo(step: PostBattleStep): void {
    this.step.set(step);
    if (step === 'DONE' && this.session().kind === 'RUN') this.leave.emit();
  }
  private announceEnd(): void {
    if (this.endAnnounced || !this.scheduler.ended()) return;
    this.endAnnounced = true;
    this.roundEnded.emit();
  }

  private className(code: ClassCode): string {
    const heroClass = this.catalog().classes.get(code);
    if (heroClass === undefined) throw new Error(`replay class ${code} is not in GET /api/catalog`);
    return heroClass.name.vi;
  }
}
