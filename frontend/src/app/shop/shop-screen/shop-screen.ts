import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  DOCUMENT,
  DestroyRef,
  ElementRef,
  computed,
  inject,
  input,
  linkedSignal,
  signal,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import { isRunId, type ItemCode, type RunId, type SubclassCode } from '../../api/contract';
import type { VictoryPath } from '../../api/run-api';
import { ArenaScreen } from '../../arena/arena-screen/arena-screen';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import type { RunCommand, ShopSlotIndex } from '../../api/run-command';
import { GameOverSummary } from '../../run-end/game-over-summary/game-over-summary';
import { runCheck } from '../../run-end/run-end-view';
import { VictoryChoice } from '../../run-end/victory-choice/victory-choice';
import { VictoryModal } from '../../run-end/victory-modal/victory-modal';
import { SubclassSelect } from '../../subclass-select/subclass-select';
import { relicHasRoom, subclassName } from '../../subclass-select/subclass-view';
import { ShopAtmosphere } from '../atmosphere/shop-atmosphere';
import type { LinkView } from '../backpack-grid/backpack-view';
import { BackpackGrid, type GridGrab } from '../backpack-grid/backpack-grid';
import { BuildStatsBar } from '../build-stats-bar/build-stats-bar';
import { Hud } from '../hud/hud';
import {
  IDLE,
  afterServerChange,
  isHolding,
  transition,
  type Board,
  type DragEffect,
  type DragEvent,
  type DragState,
  type GrabSource,
  type PointerTarget,
  type Transition,
} from '../interaction/drag-machine';
import { dragScene } from '../interaction/drag-scene';
import { dragFoley, type DragFoley } from '../interaction/drag-foley';
import { dropFeedback, type DropFeedback } from '../interaction/drop-feedback';
import { FightCountdown } from '../fight-countdown';
import { FIGHT_COUNTDOWN_MS, countdownSeconds, fightPhase } from '../fight-phase';
import { HELD_SCALE, tiltFromVelocity } from '../interaction/feel';
import { DiscoveredRecipes, type RecipeCode } from '../discovered-recipes';
import {
  EVOLUTION,
  craftEvolutions,
  evolutionTimeline,
  evolutionTotalMs,
} from '../fx/craft-evolution/craft-evolution';
import { ShopFx } from '../fx/shop-fx';
import { AudioScreenDirective } from '../../audio/audio-screen';
import { Sfx } from '../../audio/sfx';
import {
  clientPoint,
  floatingTranslate,
  pointerTarget,
  sameTarget,
  type ClientPoint,
} from '../interaction/pointer-drag';
import { isRotateKey } from '../interaction/rotation-keys';
import { pieceDef } from '../board';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { crateLids } from '../market/crate-lid';
import { CELL_PX, spriteBox } from '../piece-style';
import { RunStore, type Battle, type StateCommit } from '../run-store';
import { roundResultView, type RoundResultRead } from '../../round-result/round-result-view';
import { MarketFloor, type SlotGrab, type SlotReserve } from '../market/market-floor/market-floor';
import { SHOP_TEXT } from '../../i18n/strings.vi';
import { STALL_HEIGHT, STALL_TOP } from '../market/market-layout';
import { MoneyTin } from '../market/money-tin/money-tin';
import { recipeHint } from '../market/recipe-hint';
import { RollRope } from '../market/roll-rope/roll-rope';
import { commandEvent, isBroke, type ShopkeeperEvent } from '../market/shopkeeper';
import { Shopkeeper } from '../market/shopkeeper/shopkeeper';
import { SellZone } from '../sell-zone/sell-zone';
import { RecipeBook } from '../recipe-book/recipe-book';
import { FtueCoach } from '../ftue/ftue-coach';
import { FtueState } from '../ftue/ftue-state';
import { HALTED_TEXT, dragNoticeText, failureText, type DragNotice } from '../shop-notice';
import { StorageBox, type StoredGrab } from '../storage-box/storage-box';

const NOT_FOUND = 404;

function describeFailure(error: Error): string {
  if (error instanceof HttpErrorResponse) {
    return error.status === NOT_FOUND ? SHOP_TEXT.runNotFound : SHOP_TEXT.httpFailure(error.status);
  }
  return error.message;
}

function roundResultRead({ replay, read }: Extract<Battle, { kind: 'REPLAY' }>): RoundResultRead {
  switch (read.kind) {
    case 'UNREAD':
    case 'READING':
      return { kind: 'READING' };
    case 'FAILED':
      return read;
    case 'READ':
      return { kind: 'READY', view: roundResultView(replay, read.after) };
  }
}
function parseRunId(routeParam: string): RunId | undefined {
  return isRunId(routeParam) ? routeParam : undefined;
}

@Component({
  selector: 'mm-shop-screen',
  imports: [
    Hud,
    BuildStatsBar,
    BackpackGrid,
    StorageBox,
    MarketFloor,
    RollRope,
    MoneyTin,
    SellZone,
    Shopkeeper,
    RouterLink,
    ArenaScreen,
    VictoryModal,
    VictoryChoice,
    GameOverSummary,
    SubclassSelect,
    RecipeBook,
    FtueCoach,
    ShopAtmosphere,
    AudioScreenDirective,
  ],
  templateUrl: './shop-screen.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '(document:pointerdown)': 'skipEvolution()',
    '(document:pointermove)': 'onPointerMove($event)',
    '(document:pointerup)': 'onPointerUp($event)',
    '(document:pointercancel)': 'onPointerCancel()',
    '(document:keydown)': 'onKeyDown($event)',
    '(document:contextmenu)': 'onContextMenu($event)',
  },
})
export class ShopScreen {
  readonly runId = input.required<RunId | undefined, string>({ transform: parseRunId });

  private readonly document = inject(DOCUMENT);
  private readonly discovered = inject(DiscoveredRecipes);
  protected readonly ftue = inject(FtueState);
  private bannerTimer: ReturnType<typeof setTimeout> | undefined;
  private readonly store = new RunStore(
    () => this.runId(),
    (commit) => this.serverCommitted(commit),
  );
  private readonly drag = signal<DragState>(IDLE);
  private readonly pointer = signal<ClientPoint>({ x: 0, y: 0 });
  private readonly notice = signal<DragNotice | undefined>(undefined);
  private lastTarget: PointerTarget = { zone: 'NONE' };
  private lastMove: { readonly x: number; readonly at: number } | undefined;
  private readonly fx = new ShopFx();
  private readonly sfx = inject(Sfx);
  private readonly heldTilt = viewChild<ElementRef<HTMLElement>>('heldTilt');
  private readonly heldTurn = viewChild<ElementRef<HTMLElement>>('heldTurn');
  private readonly shopkeeper = viewChild(Shopkeeper);
  private readonly countdown = new FightCountdown(() => void this.store.fight());
  protected readonly locked = this.countdown.counting;
  protected readonly recipeBookOpen = signal(false);
  protected readonly rolls = signal(0);
  protected readonly newRecipes = signal<readonly string[] | undefined>(undefined);
  protected readonly stall = { top: STALL_TOP, height: STALL_HEIGHT } as const;
  protected readonly fightCountdownMs = FIGHT_COUNTDOWN_MS;
  protected readonly text = SHOP_TEXT;

  protected readonly holding = computed(() => isHolding(this.drag()));
  protected readonly holdingBag = computed(() => this.drag().kind === 'HOLDING_BAG');
  protected readonly heldItem = computed(() => {
    const piece = this.screen()?.scene.floating?.piece;
    return piece?.kind === 'ITEM' ? piece : undefined;
  });
  protected readonly reducedMotion = inject(REDUCED_MOTION);
  protected readonly bannerPhase = EVOLUTION.FIRST_CRAFT.banner;
  protected readonly fightButton = computed(() => {
    const phase = fightPhase(this.countdown.remainingMs(), this.store.battle() !== undefined);
    switch (phase.kind) {
      case 'COUNTING':
        return {
          disabled: false,
          remainingMs: phase.remainingMs,
          fuseOffset: -(1 - phase.remainingMs / FIGHT_COUNTDOWN_MS) * 100,
          label: SHOP_TEXT.fightCancel(countdownSeconds(phase.remainingMs)),
        };
      case 'IDLE':
        return {
          disabled: !this.store.canFight(),
          remainingMs: undefined,
          fuseOffset: 0,
          label: SHOP_TEXT.fight,
        };
      case 'FIGHTING':
        return {
          disabled: true,
          remainingMs: undefined,
          fuseOffset: 0,
          label: SHOP_TEXT.fight,
        };
    }
  });
  protected readonly arena = computed(() => {
    const battle = this.store.battle();
    const catalog = this.store.catalog();
    if (battle?.kind !== 'REPLAY' || catalog === undefined) return undefined;
    const failure = this.store.failure();
    return {
      battle,
      catalog,
      session: {
        kind: 'RUN',
        run: battle.before,
        crafted: battle.replay.crafted,
        result: roundResultRead(battle),
      } as const,
      notice: failure === undefined ? undefined : failureText(failure),
    };
  });

  private readonly sceneKind = computed(() => (this.arena() === undefined ? 'SHOP' : 'BATTLE'));
  private readonly sceneSwitches = linkedSignal<'SHOP' | 'BATTLE', number>({
    source: this.sceneKind,
    computation: (_, previous) => (previous === undefined ? 0 : previous.value + 1),
  });
  protected readonly curtainPlaying = linkedSignal(
    () => this.sceneSwitches() > 0 && !this.reducedMotion(),
  );

  protected readonly screen = computed(() => {
    const run = this.store.state();
    const catalog = this.store.catalog();
    if (run === undefined || catalog === undefined) return undefined;
    const heroClass = catalog.classes.get(run.classCode);
    if (heroClass === undefined) {
      throw new Error(`RunState class ${run.classCode} is not in GET /api/catalog`);
    }
    const board = { run, catalog };
    return {
      run,
      catalog,
      heroClass,
      board,
      discovered: this.discovered.known(),
      scene: dragScene(board, this.drag()),
    };
  });

  protected readonly ownedCodes = computed((): ReadonlySet<ItemCode> => {
    const backpack = this.store.state()?.backpack;
    return new Set(
      [...(backpack?.items ?? []), ...(backpack?.storage ?? [])].map(({ itemCode }) => itemCode),
    );
  });
  private readonly check = computed(() => {
    const screen = this.screen();
    return screen === undefined ? undefined : runCheck(screen.run);
  });
  protected readonly fullScreen = computed(() => {
    const screen = this.screen();
    const check = this.check();
    if (screen === undefined || check === undefined) return undefined;
    switch (check.kind) {
      case 'SHOP':
      case 'SUBCLASS_SELECT':
        return undefined;
      case 'VICTORY_CHOICE':
      case 'VICTORY':
      case 'GAME_OVER':
        return { kind: check.kind, run: screen.run, heroClass: screen.heroClass };
    }
  });
  protected readonly subclassPick = computed(() => {
    const screen = this.screen();
    const check = this.check();
    if (screen === undefined || check?.kind !== 'SUBCLASS_SELECT') return undefined;
    return { offer: check.offer, hasRoom: relicHasRoom(screen.run, screen.catalog) };
  });
  protected readonly ftueStep = computed(() => {
    const run = this.screen()?.run;
    if (run === undefined || run.round !== 1 || this.ftue.done()) return undefined;
    return this.ftue.step();
  });
  protected readonly subclassName = computed(() => {
    const screen = this.screen();
    const code = screen?.run.subclassCode;
    return screen === undefined || code === undefined
      ? undefined
      : subclassName(screen.catalog, code);
  });
  protected readonly choosing = this.store.choosing;
  protected readonly floating = computed(() => {
    const screen = this.screen();
    const floating = screen?.scene.floating;
    if (screen === undefined || floating === undefined) return undefined;
    return {
      ...floating,
      sprite: spriteBox({
        code: floating.piece.code,
        cells: floating.piece.cells,
        rotation: floating.rotation,
        origin: { x: 0, y: 0 },
      }),
      translate: floatingTranslate(this.pointer(), floating.grip),
      pivot: `${floating.grip.dx * CELL_PX + CELL_PX / 2}px ${floating.grip.dy * CELL_PX + CELL_PX / 2}px`,
      lift: `scale(${HELD_SCALE})`,
    };
  });

  protected readonly message = computed(() => {
    if (this.store.halted()) return HALTED_TEXT;
    const failure = this.store.failure();
    if (failure !== undefined) return failureText(failure);
    const notice = this.notice();
    return notice === undefined ? undefined : dragNoticeText(notice);
  });

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.bannerTimer);
      this.countdown.cancel();
    });
  }

  protected readonly failure = computed(() => {
    if (this.runId() === undefined) return SHOP_TEXT.runNotFound;
    const error = this.store.loadError();
    return error === undefined ? undefined : describeFailure(error);
  });

  protected grabFromGrid({ cell, event }: GridGrab): void {
    this.grab({ from: 'GRID', cell }, event);
  }

  protected grabFromStorage({ instanceId, event }: StoredGrab): void {
    this.grab({ from: 'STORAGE', instanceId }, event);
  }

  protected grabFromShop({ slotIndex, event }: SlotGrab): void {
    this.grab({ from: 'SHOP', slotIndex }, event);
  }

  protected toggleBagMode(): void {
    if (this.locked()) return;
    this.notice.set(undefined);
    this.step({ type: 'TOGGLE_BAG_MODE' });
  }

  protected fight(): void {
    if (this.locked()) {
      this.countdown.cancel();
      return;
    }
    if (!this.store.canFight()) return;
    this.notice.set(undefined);
    this.countdown.start();
  }
  protected readRoundResult(): void {
    void this.store.readRoundResult();
  }
  protected leaveBattle(): void {
    const battle = this.store.battle();
    this.store.leaveBattle();
    const run = this.store.state();
    if (run !== undefined) this.ftue.observeRound(run.round);
    if (battle?.kind !== 'REPLAY' || this.store.battle() !== undefined || run === undefined) return;
    if (this.fullScreen() !== undefined) return;
    this.fx.rewarded(battle.before.gold, run.gold);
    this.sfx.coin();
    const catalog = this.store.catalog();
    if (catalog === undefined) throw new Error('the catalog left the store during a battle');
    const evolutions = craftEvolutions(
      battle.before.backpack,
      run.backpack,
      battle.replay.crafted,
      catalog,
    );
    this.fx.evolved(evolutions, evolutionTimeline(evolutions, battle.firstCrafts));
    if (evolutions.length > 0) this.sfx.shop('EVOLVE');
    this.announce(battle.firstCrafts, catalog);
  }
  protected chooseSubclass(subclassCode: SubclassCode): void {
    void this.store.chooseSubclass(subclassCode);
  }
  protected chooseVictoryPath(choice: VictoryPath): void {
    void this.store.chooseVictoryPath(choice);
  }
  protected skipEvolution(): void {
    this.fx.skipEvolution();
    this.hideBanner();
  }
  protected hideBanner(): void {
    clearTimeout(this.bannerTimer);
    if (this.newRecipes() !== undefined) this.newRecipes.set(undefined);
  }
  protected revealRare(): void {
    this.sfx.shop('CRATE');
    this.cue({ kind: 'RARE_REVEAL' });
  }
  protected roll(): void {
    this.sfx.shop('ROPE');
    this.sfx.shop('TARP');
    this.send({ kind: 'ROLL' });
  }
  protected refuseRoll(): void {
    this.sfx.shop('BROKE');
    this.cue({ kind: 'ROLL_REFUSED' });
  }
  protected browse(slotIndex: ShopSlotIndex): void {
    const screen = this.screen();
    const offer = screen?.run.shop.slots.find((slot) => slot.slotIndex === slotIndex)?.offer;
    if (screen === undefined || offer === undefined) return;
    const { items, storage } = screen.run.backpack;
    const owned = [
      ...items.map(({ itemCode }) => itemCode),
      ...storage.map(({ itemCode }) => itemCode),
    ];
    const hint = recipeHint(offer.itemCode, owned, screen.catalog.recipes);
    if (hint === undefined) return;
    this.cue({
      kind: 'RECIPE_HINT',
      ingredientName: pieceDef(screen.catalog, hint.ingredient).name.vi,
      resultName: screen.discovered.has(hint.recipe.code) ? hint.recipe.result.name.vi : undefined,
    });
  }

  protected reserve({ slotIndex, reserved }: SlotReserve): void {
    if (this.locked()) return;
    this.send({ kind: 'RESERVE', body: { slotIndex, reserved } });
  }

  protected toggleLock(link: LinkView): void {
    if (this.locked()) return;
    this.send({
      kind: 'SET_LOCK',
      body: {
        primaryInstanceId: link.primary,
        secondaryInstanceId: link.secondary,
        locked: !link.locked,
      },
    });
  }

  protected onPointerMove(event: PointerEvent): void {
    if (!this.holding()) return;
    this.pointer.set(clientPoint(event));
    this.tiltHeld(event);
    this.moveTo(pointerTarget(this.document, clientPoint(event)));
  }

  protected onPointerUp(event: PointerEvent): void {
    if (!this.holding()) return;
    const target = pointerTarget(this.document, clientPoint(event));
    this.moveTo(target);
    this.step({ type: 'RELEASE' });
    this.lastTarget = { zone: 'NONE' };
    if (this.holding()) this.moveTo(target);
  }

  protected onPointerCancel(): void {
    if (!this.holding()) return;
    this.moveTo({ zone: 'NONE' });
    this.step({ type: 'RELEASE' });
  }

  protected onKeyDown(event: KeyboardEvent): void {
    this.skipEvolution();
    if (event.key === 'Escape' && this.locked()) {
      this.countdown.cancel();
      return;
    }
    if (!this.holding() || !isRotateKey(event)) return;
    event.preventDefault();
    this.rotateHeld();
  }

  protected onContextMenu(event: MouseEvent): void {
    if (!this.holding()) return;
    event.preventDefault();
    this.rotateHeld();
  }

  private rotateHeld(): void {
    this.step({ type: 'ROTATE' });
    this.fx.turned(() => this.heldTurn()?.nativeElement);
  }

  private tiltHeld(event: PointerEvent): void {
    const last = this.lastMove;
    this.lastMove = { x: event.clientX, at: event.timeStamp };
    if (last === undefined || event.timeStamp <= last.at) return;
    const velocity = (event.clientX - last.x) / (event.timeStamp - last.at);
    this.fx.tilted(this.heldTilt()?.nativeElement, tiltFromVelocity(velocity));
  }

  private grab(source: GrabSource, event: PointerEvent): void {
    event.preventDefault();
    if (this.store.battle() !== undefined || this.locked()) return;
    this.notice.set(undefined);
    this.pointer.set(clientPoint(event));
    this.lastTarget = { zone: 'NONE' };
    this.lastMove = undefined;
    this.step({ type: 'GRAB', source });
    if (this.holding()) this.moveTo(pointerTarget(this.document, clientPoint(event)));
  }

  private moveTo(target: PointerTarget): void {
    if (sameTarget(target, this.lastTarget)) return;
    this.lastTarget = target;
    this.step({ type: 'MOVE', target });
  }

  private step(event: DragEvent): void {
    const board = this.screen()?.board;
    if (board === undefined) return;
    const held = this.drag();
    const next = transition(held, event, board);
    this.take(next);
    this.sound(dragFoley(held, next), board);
    const feedback = event.type === 'RELEASE' ? dropFeedback(held, next.effect) : undefined;
    if (event.type === 'RELEASE') this.signItem(held, next.effect, feedback);
    if (feedback === undefined) return;
    this.fx.dropped(feedback);
    if (feedback.kind === 'RETURNED' && feedback.reason === 'NOT_ENOUGH_GOLD') {
      this.cue({ kind: 'NOT_ENOUGH_GOLD' });
    }
  }

  private signItem(
    held: DragState,
    effect: DragEffect | undefined,
    feedback: DropFeedback | undefined,
  ): void {
    if (held.kind !== 'HOLDING_ITEM' || held.held.piece.kind !== 'ITEM') return;
    const { fx } = held.held.piece;
    if (fx === undefined) return;
    if (feedback?.kind === 'LANDED') {
      this.sfx.item(fx.voice);
      this.fx.signed(fx, { kind: 'GRID', anchor: feedback.anchor });
    } else if (effect?.kind === 'STORED' && effect.command?.kind === 'BUY') {
      this.sfx.item(fx.voice);
      this.fx.signed(fx, { kind: 'STORAGE' });
    }
  }
  private sound(foley: DragFoley | undefined, { run }: Board): void {
    if (foley === undefined) return;
    this.sfx.foley(foley.material, foley.action, { runId: run.runId, round: run.round });
  }
  private serverCommitted(commit: StateCommit): void {
    const { change, before, after } = commit;
    const held = this.drag();
    const next = afterServerChange(held, change, before, after);
    this.take(next);
    this.sound(dragFoley(held, next), after);
    if (change.kind === 'ANSWERED') this.celebrate(commit);
  }

  private celebrate({ command, before, after, confirmed }: StateCommit): void {
    const gained = confirmed.after.gold - confirmed.before.gold;
    if ((command.kind === 'BUY' || command.kind === 'ROLL') && isBroke(after.run)) {
      this.sfx.shop('BROKE');
      this.cue({ kind: 'BROKE' });
    }
    switch (command.kind) {
      case 'BUY':
        this.fx.bought(-gained);
        this.sfx.coin();
        return;
      case 'SELL':
        this.fx.sold(gained);
        return;
      case 'ROLL':
        this.rolls.update((rolls) => rolls + 1);
        if (this.reducedMotion() && crateLids(after.run.shop).length > 0) this.revealRare();
        this.fx.rolled(
          before.run.shop.slots
            .filter(({ reserved }) => !reserved)
            .map(({ slotIndex }) => slotIndex),
        );
        return;
      case 'RESERVE':
      case 'PLACE_ITEM':
      case 'STORE_ITEM':
      case 'PLACE_BAG':
      case 'SET_LOCK':
        return;
    }
  }

  private take({ state, effect }: Transition): void {
    this.drag.set(state);
    if (effect !== undefined) this.apply(effect);
  }

  private apply(effect: DragEffect): void {
    switch (effect.kind) {
      case 'SNAP_BACK':
      case 'REFUSED':
        this.notice.set(effect.reason);
        return;
      case 'ROLLED_BACK':
        return;
      case 'PLACED':
      case 'STORED':
      case 'AUTO_SWAP':
      case 'SOLD':
        if (effect.command !== undefined) this.send(effect.command);
    }
  }

  private send(command: RunCommand): void {
    this.notice.set(undefined);
    const board = this.screen()?.board;
    const event = board === undefined ? undefined : commandEvent(command, board);
    this.store.dispatch(command);
    if (event !== undefined) this.cue(event);
  }
  private announce(firstCrafts: readonly RecipeCode[], catalog: GameCatalog): void {
    const names = catalog.recipes
      .filter(({ code }) => firstCrafts.includes(code))
      .map(({ result }) => result.name.vi);
    if (names.length === 0) return;
    this.newRecipes.set(names);
    clearTimeout(this.bannerTimer);
    if (this.reducedMotion()) {
      this.bannerTimer = setTimeout(() => this.newRecipes.set(undefined), evolutionTotalMs(true));
    }
  }
  private cue(event: ShopkeeperEvent): void {
    this.shopkeeper()?.react(event);
  }
}
