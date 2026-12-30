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
import { SIDES, type ClassCode, type InstanceId, type Side } from '../../api/contract';
import { MAX_HEARTS } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import { damageDelivery, type GameCatalog } from '../../catalog/catalog-parser';
import { trophySlot } from '../../shop/hud/hud-view';
import { ArenaBackpack } from '../arena-backpack/arena-backpack';
import { BACKPACK_ZONE, battleLayout } from '../battle-layout';
import {
  arenaBackpackView,
  battleCellPx,
  openCellBox,
} from '../arena-backpack/arena-backpack-view';
import { CombatLog } from '../combat-log/combat-log';
import { itemDef } from '../combat-log/combat-log-view';
import { CraftOverlay } from '../craft-overlay/craft-overlay';
import { NO_TIER_FX, battleFx, type ItemFx, type TierFx } from '../fx/battle-fx';
import { CritFlash } from '../fx/crit-flash/crit-flash';
import { DamageNumbers } from '../fx/damage-numbers/damage-numbers';
import {
  NO_FX_NODES,
  fxNodePlan,
  keptFxNodes,
  reservedFxNodes,
  type FxNodes,
  type FxScene,
} from '../fx/fx-nodes';
import { HeroPanel, type HealthLook } from '../hero-panel/hero-panel';
import { HeroSprite } from '../hero-sprite/hero-sprite';
import { BattleReplayScheduler } from '../replay/battle-replay-scheduler';
import { MS_PER_TICK_AT_1X, playbackTimeline, type Speed } from '../replay/playback-clock';
import {
  DEPTH_PERMILLE,
  HP_BAR_SHAKE_TICKS,
  depthShakeOffset,
  drainHpAt,
  heroHitPose,
  hpBarShiftPx,
  shakeAmplitudePx,
  shakeOffsetPx,
  type Squash,
  type StagePoint,
} from '../replay/fx-curves';
import { hpDrops, replayFrames, type HeroHpDrop } from '../replay/replay-frames';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import { SpeedControls } from '../speed-controls/speed-controls';
import { VfxCanvas } from '../vfx/vfx-canvas';
import { vfxEvents, vfxStage } from '../vfx/vfx-events';
import { RARITY_TIER } from '../vfx/signature';
import { EMPTY_VFX_FRAME, vfxFrameAt, type VfxFrame } from '../vfx/vfx-frame';
import {
  afterCombatLog,
  afterRoundResult,
  arenaAudioScreen,
  firstStep,
  type PostBattleStep,
} from './post-battle';
import { ARENA_TEXT, COMMON_TEXT } from '../../i18n/strings.vi';
import { unsignedZero } from '../../motion/unsigned-zero';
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
const AWAY_FROM_ATTACKER: Readonly<Record<Side, number>> = { LEFT: -1, RIGHT: 1 };
const WHITE_FILTER = 'brightness(0) invert(1)';
const NO_SQUASH: Squash = [1, 1];
type DepthLayer = keyof typeof DEPTH_PERMILLE;
const STILL: StagePoint = { x: 0, y: 0 };
function translateOf({ x, y }: StagePoint): string | null {
  return x === 0 && y === 0 ? null : `${x}px ${y}px`;
}
function hardOutline(color: string): string {
  return [
    `drop-shadow(1px 0 0 ${color})`,
    `drop-shadow(-1px 0 0 ${color})`,
    `drop-shadow(0 1px 0 ${color})`,
    `drop-shadow(0 -1px 0 ${color})`,
  ].join(' ');
}
interface HeroLook {
  readonly character: string | null;
  readonly filter: string | null;
  readonly outline: string | null;
  readonly squash: Squash;
  readonly hit: boolean;
}
const SETTLED_HEALTH = (hp: number): HealthLook => ({ drainHp: hp, fresh: false, shiftPx: 0 });
function settled(items: ReadonlyMap<InstanceId, ItemFx>): ReadonlyMap<InstanceId, ItemFx> {
  return new Map(
    [...items].map(([id, { ringPermille }]) => [
      id,
      {
        ...(ringPermille === undefined ? {} : { ringPermille }),
        frozen: false,
        outOfStamina: false,
      },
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
      tierOf: (code) => {
        const item = catalog.items.get(code);
        return item?.fx === undefined
          ? undefined
          : { tier: RARITY_TIER[item.rarity], color: item.fx.color };
      },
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
  protected readonly canvasSprites = computed(() =>
    SIDES.flatMap((side) => [...this.stage().items[side].values()].map(({ sprite }) => sprite)),
  );
  private readonly scene = computed((): FxScene => ({
    fx: this.fx(),
    frames: this.frames(),
    layout: this.layout(),
    stage: this.stage(),
    views: this.views(),
    cellPx: this.cellPx(),
  }));
  private readonly nodePlan = computed(() =>
    fxNodePlan(this.scene(), {
      tick: this.scheduler.tick(),
      tickProgress: this.progress(),
      still: this.reducedMotion(),
      reservedNodes: reservedFxNodes(this.crit(), this.tierFx()),
    }),
  );
  protected readonly vfxFrame = computed((): VfxFrame => {
    if (this.ended() || this.reducedMotion()) return EMPTY_VFX_FRAME;
    return vfxFrameAt(
      this.vfx(),
      this.nodePlan().candidates,
      this.scheduler.tick(),
      this.progress() * MS_PER_TICK_AT_1X,
    );
  });
  protected readonly fxNodes = computed((): FxNodes => {
    if (this.ended()) return NO_FX_NODES;
    const plan = this.nodePlan();
    const kept: ReadonlySet<string> = this.reducedMotion()
      ? new Set(plan.candidates.map(({ key }) => key))
      : this.vfxFrame().keptNodes;
    return keptFxNodes(plan, kept);
  });
  protected readonly tierFx = computed((): TierFx =>
    this.ended() || this.reducedMotion() ? NO_TIER_FX : this.fx().tierAt(this.scheduler.tick()),
  );
  protected readonly restClockMs = computed(() =>
    this.ended() || this.reducedMotion()
      ? undefined
      : (this.scheduler.tick() + this.progress()) * MS_PER_TICK_AT_1X,
  );
  protected readonly heroLook = computed((): Readonly<Record<Side, HeroLook>> => {
    const shake = this.depth().HERO;
    const tick = this.scheduler.tick();
    const look = (side: Side): HeroLook => {
      const rim = this.tierFx().heroOutline[side];
      const outline = rim === undefined ? null : hardOutline(rim);
      const still: HeroLook = {
        character: translateOf(shake),
        filter: outline,
        outline: rim ?? null,
        squash: NO_SQUASH,
        hit: false,
      };
      if (this.ended() || this.reducedMotion()) return still;
      const hit = this.fx().heroHitAt(side, tick);
      if (hit === undefined) return still;
      const pose = heroHitPose(hit.age, this.progress(), hit.grade);
      const push = unsignedZero(AWAY_FROM_ATTACKER[side] * pose.pushPx);
      return {
        character: translateOf({ x: push + shake.x, y: shake.y }),
        filter: pose.white ? [WHITE_FILTER, outline].filter(Boolean).join(' ') : outline,
        outline: rim ?? null,
        squash: pose.scale,
        hit: pose.white,
      };
    };
    return { LEFT: look('LEFT'), RIGHT: look('RIGHT') };
  });
  private readonly drops = computed((): Readonly<Record<Side, readonly HeroHpDrop[]>> => {
    const drops = hpDrops(this.replay());
    return {
      LEFT: drops.filter(({ side }) => side === 'LEFT'),
      RIGHT: drops.filter(({ side }) => side === 'RIGHT'),
    };
  });
  protected readonly health = computed((): Readonly<Record<Side, HealthLook>> => {
    const frame = this.frame();
    const tick = this.scheduler.tick();
    const look = (side: Side): HealthLook => {
      const { hp } = frame[side];
      if (this.ended() || this.reducedMotion()) return SETTLED_HEALTH(hp);
      const drops = this.drops()[side];
      const shaking = drops
        .filter(({ tick: at }) => at <= tick && tick - at < HP_BAR_SHAKE_TICKS)
        .reverse()
        .map((drop) =>
          drop.hitGrade === undefined ? 0 : hpBarShiftPx(tick - drop.tick, drop.hitGrade),
        )
        .find((shift) => shift !== 0);
      return {
        drainHp: drainHpAt(drops, hp, tick),
        fresh: drops.some(({ tick: at }) => at === tick),
        shiftPx: shaking ?? 0,
      };
    };
    return { LEFT: look('LEFT'), RIGHT: look('RIGHT') };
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
