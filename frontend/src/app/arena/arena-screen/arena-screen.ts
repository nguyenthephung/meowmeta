import {
  ChangeDetectionStrategy,
  Component,
  computed,
  inject,
  input,
  output,
  type OnInit,
} from '@angular/core';
import type { BattleOutcome, BattleReplay, Opponent } from '../../api/battle-replay';
import type { ClassCode } from '../../api/contract';
import { MAX_HEARTS } from '../../api/contract-limits';
import type { RunState } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { TROPHY_GOAL } from '../../shop/hud/hud';
import { spriteSrc, type Frame } from '../../shop/piece-style';
import { ArenaBackpack } from '../arena-backpack/arena-backpack';
import { battleCellPx, openCellBox } from '../arena-backpack/arena-backpack-view';
import { HeroPanel } from '../hero-panel/hero-panel';
import { BattleReplayScheduler } from '../replay/battle-replay-scheduler';
import type { Speed } from '../replay/playback-clock';
import { replayFrames } from '../replay/replay-frames';
import { SpeedControls } from '../speed-controls/speed-controls';

export const ARENA_HALF: Frame = { width: 592, height: 316 };

const OUTCOME_TEXT: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'Thắng',
  LOSS: 'Thua',
  DRAW: 'Hòa',
};

const OPPONENT_NAME: Readonly<Record<Opponent['kind'], string>> = { GHOST: 'Ghost', BOT: 'Bot' };

@Component({
  selector: 'mm-arena-screen',
  imports: [ArenaBackpack, HeroPanel, SpeedControls],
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
    this.scheduler.start(this.replay().ended.tick);
  }

  protected setSpeed(speed: Speed): void {
    this.scheduler.setSpeed(speed);
  }

  protected skip(): void {
    this.scheduler.skip();
  }

  private className(code: ClassCode): string {
    const heroClass = this.catalog().classes.get(code);
    if (heroClass === undefined) throw new Error(`replay class ${code} is not in GET /api/catalog`);
    return heroClass.name.vi;
  }
}
