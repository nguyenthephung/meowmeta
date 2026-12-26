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
import type { ClassCode, InstanceId, Side } from '../../api/contract';
import { MAX_HEARTS, TROPHY_GOAL } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { spriteSrc, type Frame } from '../../shop/piece-style';
import { ArenaBackpack } from '../arena-backpack/arena-backpack';
import { battleCellPx, openCellBox } from '../arena-backpack/arena-backpack-view';
import { CombatLog } from '../combat-log/combat-log';
import { itemDef } from '../combat-log/combat-log-view';
import { CraftOverlay } from '../craft-overlay/craft-overlay';
import { battleFx, type HitPop, type ItemFx } from '../fx/battle-fx';
import { CritFlash } from '../fx/crit-flash/crit-flash';
import { DamageNumbers } from '../fx/damage-numbers/damage-numbers';
import { HeroPanel } from '../hero-panel/hero-panel';
import { BattleReplayScheduler } from '../replay/battle-replay-scheduler';
import { playbackTimeline, type Speed } from '../replay/playback-clock';
import { replayFrames } from '../replay/replay-frames';
import { SpeedControls } from '../speed-controls/speed-controls';
import { afterClose, type PostBattleStep } from './post-battle';

export const ARENA_HALF: Frame = { width: 592, height: 316 };

const OUTCOME_TEXT: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'Thắng',
  LOSS: 'Thua',
  DRAW: 'Hòa',
};

const OPPONENT_NAME: Readonly<Record<Opponent['kind'], string>> = { GHOST: 'Ghost', BOT: 'Bot' };
const SHAKE_STEP_MS = 20;
const SHAKE_OFFSETS_PX: readonly (readonly [number, number])[] = [
  [4, -2],
  [-4, 2],
  [3, 2],
  [-3, -2],
  [2, 0],
  [-2, 1],
];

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
  protected readonly maxHearts = MAX_HEARTS;
  protected readonly trophyGoal = TROPHY_GOAL;
  private readonly frames = computed(() => replayFrames(this.replay()));
  protected readonly frame = computed(() => this.frames().frame(this.scheduler.tick()));
  protected readonly ended = this.scheduler.ended;
  private readonly step = signal<PostBattleStep>('COMBAT_LOG');
  protected readonly postBattle = computed(() => (this.ended() ? this.step() : undefined));
  private readonly fx = computed(() => {
    const catalog = this.catalog();
    return battleFx(this.replay(), (code) => itemDef(catalog, code).cooldownMs !== undefined);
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
  protected readonly shake = computed(() => {
    if (this.crit() === undefined) return undefined;
    const step = Math.floor(this.scheduler.elapsedMs() / SHAKE_STEP_MS);
    const [x, y] = SHAKE_OFFSETS_PX[step % SHAKE_OFFSETS_PX.length];
    return `${x}px ${y}px`;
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
        sprite: spriteSrc(left),
      },
      right: {
        classCode: right,
        name: `${opponent.displayName ?? OPPONENT_NAME[opponent.kind]} · ${this.className(right)}`,
        kind: opponent.kind,
        sprite: spriteSrc(right),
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
