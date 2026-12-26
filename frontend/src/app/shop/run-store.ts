import { HttpErrorResponse } from '@angular/common/http';
import {
  ErrorHandler,
  computed,
  inject,
  linkedSignal,
  signal,
  type WritableSignal,
} from '@angular/core';
import type { BattleReplay } from '../api/battle-replay';
import { asInstanceId, type ErrorCode, type InstanceId, type RunId } from '../api/contract';
import { RunApi, RunRejected, runResource } from '../api/run-api';
import type { RunCommand } from '../api/run-command';
import type { RunState } from '../api/run-state';
import { CatalogStore } from '../catalog/catalog-store';
import type { Board } from './board';
import { applyOptimistic } from './optimistic-run';

export type MutationFailure =
  | { readonly kind: 'REJECTED'; readonly status: RunRejected['status']; readonly code: ErrorCode }
  | { readonly kind: 'FAILED'; readonly message: string };

export interface InstanceRename {
  readonly from: InstanceId;
  readonly to: InstanceId;
}

export type ServerChange =
  | { readonly kind: 'ANSWERED'; readonly renamed?: InstanceRename }
  | { readonly kind: 'ROLLED_BACK' };

/** `FIGHTING` while `POST /battles` is in flight; `REPLAY` from its reply until the next RunState is read. */
export type Battle =
  | { readonly kind: 'FIGHTING' }
  | {
      readonly kind: 'REPLAY';
      readonly replay: BattleReplay;
      readonly before: RunState;
      readonly returning: boolean;
    };
type Answered = Extract<ServerChange, { readonly kind: 'ANSWERED' }>;

export interface StateCommit {
  readonly change: ServerChange;
  readonly before: Board;
  readonly after: Board;
}

interface Pending {
  readonly command: RunCommand;
  readonly provisionalId: InstanceId;
}

type Outbox =
  { readonly kind: 'OPEN'; readonly queue: readonly Pending[] } | { readonly kind: 'HALTED' };

const EMPTY: Outbox = { kind: 'OPEN', queue: [] };
const HALTED: Outbox = { kind: 'HALTED' };

function provisionalInstanceId(): InstanceId {
  return asInstanceId(crypto.randomUUID().replaceAll('-', ''));
}

function ownedInstanceIds({ backpack }: RunState): Set<InstanceId> {
  return new Set([
    ...backpack.bags.map((bag) => bag.bagInstanceId),
    ...backpack.items.map((item) => item.itemInstanceId),
    ...backpack.storage.map((entry) => entry.instanceId),
  ]);
}

function boughtInstanceId(before: RunState, after: RunState): InstanceId {
  const owned = ownedInstanceIds(before);
  const added = [...ownedInstanceIds(after)].filter((id) => !owned.has(id));
  const [bought, ...extra] = added;
  if (bought === undefined || extra.length > 0) {
    throw new Error(
      `a buy reply must add exactly 1 instance id, it added ${added.length} [${added.join(', ')}]`,
    );
  }
  return bought;
}

function renameInstance(command: RunCommand, from: InstanceId, to: InstanceId): RunCommand {
  const rename = (id: InstanceId) => (id === from ? to : id);
  switch (command.kind) {
    case 'BUY':
    case 'ROLL':
    case 'RESERVE':
      return command;
    case 'SELL':
      return { kind: 'SELL', body: { instanceId: rename(command.body.instanceId) } };
    case 'PLACE_ITEM':
      return {
        kind: 'PLACE_ITEM',
        body: { ...command.body, itemInstanceId: rename(command.body.itemInstanceId) },
      };
    case 'STORE_ITEM':
      return { kind: 'STORE_ITEM', body: { itemInstanceId: rename(command.body.itemInstanceId) } };
    case 'PLACE_BAG':
      return {
        kind: 'PLACE_BAG',
        body: { ...command.body, bagInstanceId: rename(command.body.bagInstanceId) },
      };
    case 'SET_LOCK': {
      const { primaryInstanceId, secondaryInstanceId, locked } = command.body;
      return {
        kind: 'SET_LOCK',
        body: {
          primaryInstanceId: rename(primaryInstanceId),
          secondaryInstanceId: rename(secondaryInstanceId),
          locked,
        },
      };
    }
  }
}

function answerChange(answered: Pending, before: RunState, answer: RunState): Answered {
  return answered.command.kind === 'BUY'
    ? {
        kind: 'ANSWERED',
        renamed: { from: answered.provisionalId, to: boughtInstanceId(before, answer) },
      }
    : { kind: 'ANSWERED' };
}

function afterAnswer(queue: readonly Pending[], answered: Pending, change: Answered): Pending[] {
  const rest = queue.filter((queued) => queued.provisionalId !== answered.provisionalId);
  const { renamed } = change;
  if (renamed === undefined) return rest;
  return rest.map((queued) => ({
    ...queued,
    command: renameInstance(queued.command, renamed.from, renamed.to),
  }));
}

type RequestFailure = RunRejected | HttpErrorResponse;

function isRequestFailure(error: unknown): error is RequestFailure {
  return error instanceof RunRejected || error instanceof HttpErrorResponse;
}

function failureOf(error: RequestFailure): MutationFailure {
  return error instanceof RunRejected
    ? { kind: 'REJECTED', status: error.status, code: error.code }
    : { kind: 'FAILED', message: error.message };
}

/**
 * FIGHT and the read of the next RunState go through the store too: while a battle is active no mutation is
 * predicted or sent, and a battle request fails or halts by the same rules as a mutation.
 *
 * Predicted mutations show at once on top of the last server RunState. Every mutation goes to the server one at a
 * time; a failed request drops itself and every mutation queued after it, so the screen shows the server RunState
 * again. Any other error halts the store: it is reported to the ErrorHandler, the screen shows the last server
 * RunState, and later mutations are neither predicted nor sent.
 */
export class RunStore {
  private readonly api = inject(RunApi);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly catalogResource = inject(CatalogStore).catalog;
  private readonly loaded: ReturnType<typeof runResource>;
  private readonly confirmed: WritableSignal<RunState | undefined>;
  private readonly outbox = signal<Outbox>(EMPTY);
  private readonly activeBattle = signal<Battle | undefined>(undefined);
  private sending: Promise<void> = Promise.resolve();

  readonly failure = signal<MutationFailure | undefined>(undefined);
  readonly halted = computed(() => this.outbox().kind === 'HALTED');
  readonly battle = this.activeBattle.asReadonly();
  readonly canFight = computed(() => {
    const outbox = this.outbox();
    return (
      outbox.kind === 'OPEN' &&
      outbox.queue.length === 0 &&
      this.activeBattle() === undefined &&
      this.confirmed()?.phase === 'SHOP'
    );
  });
  readonly catalog = computed(() =>
    this.catalogResource.hasValue() ? this.catalogResource.value() : undefined,
  );
  readonly loadError = computed(() => this.loaded.error() ?? this.catalogResource.error());
  readonly state = computed((): RunState | undefined => {
    const confirmed = this.confirmed();
    const catalog = this.catalog();
    const outbox = this.outbox();
    if (confirmed === undefined || catalog === undefined) return undefined;
    if (outbox.kind === 'HALTED') return confirmed;
    return outbox.queue.reduce((run, { command, provisionalId }) => {
      const prediction = applyOptimistic(run, command, catalog, provisionalId);
      return prediction.kind === 'PREDICTED' ? prediction.run : run;
    }, confirmed);
  });

  constructor(
    runId: () => RunId | undefined,
    private readonly committed: (commit: StateCommit) => void,
  ) {
    this.loaded = runResource(runId);
    this.confirmed = linkedSignal(() => (this.loaded.hasValue() ? this.loaded.value() : undefined));
  }

  /**
   * Applies `command` optimistically and resolves once the server has answered it, it was dropped, or the store
   * halted. Never rejects. Does nothing once the store has halted.
   */
  dispatch(command: RunCommand): Promise<void> {
    const outbox = this.outbox();
    if (outbox.kind === 'HALTED' || this.activeBattle() !== undefined) return this.sending;
    const pending: Pending = { command, provisionalId: provisionalInstanceId() };
    this.failure.set(undefined);
    this.outbox.set({ kind: 'OPEN', queue: [...outbox.queue, pending] });
    this.sending = this.sending.then(() => this.sendOrHalt(pending.provisionalId));
    return this.sending;
  }

  /**
   * Sends FIGHT once the run is in phase SHOP with nothing queued, and resolves once the replay is shown, the
   * request failed (the Shop stays on the server RunState), or the store halted. Never rejects.
   */
  fight(): Promise<void> {
    if (!this.canFight()) return this.sending;
    this.failure.set(undefined);
    this.activeBattle.set({ kind: 'FIGHTING' });
    this.sending = this.sending.then(() => this.sendFight());
    return this.sending;
  }
  /**
   * Re-reads the RunState the battle advanced to and leaves the replay for it. An HTTP or network failure keeps the
   * replay shown with `failure` set; a RunState that breaks the contract halts the store. Never rejects.
   */
  async leaveBattle(): Promise<void> {
    const battle = this.activeBattle();
    if (battle?.kind !== 'REPLAY' || battle.returning) return;
    this.failure.set(undefined);
    this.activeBattle.set({ ...battle, returning: true });
    try {
      const next = await this.api.getRun(battle.before.runId);
      this.confirmed.set(next);
      this.activeBattle.set(undefined);
    } catch (error) {
      if (error instanceof HttpErrorResponse) {
        this.failure.set(failureOf(error));
        this.activeBattle.set(battle);
        return;
      }
      this.halt(error);
    }
  }
  private async sendFight(): Promise<void> {
    try {
      const before = this.confirmed();
      if (before === undefined)
        throw new Error('FIGHT was sent before GET /api/runs/{runId} loaded');
      const replay = await this.api.startBattle(before.runId);
      this.activeBattle.set({ kind: 'REPLAY', replay, before, returning: false });
    } catch (error) {
      if (isRequestFailure(error)) {
        this.activeBattle.set(undefined);
        this.failure.set(failureOf(error));
        return;
      }
      this.halt(error);
    }
  }
  private halt(error: unknown): void {
    this.errorHandler.handleError(error);
    this.activeBattle.set(undefined);
    this.outbox.set(HALTED);
  }
  private async sendOrHalt(provisionalId: InstanceId): Promise<void> {
    const outbox = this.outbox();
    if (outbox.kind === 'HALTED') return;
    const pending = outbox.queue.find((queued) => queued.provisionalId === provisionalId);
    if (pending === undefined) return;
    try {
      await this.send(pending);
    } catch (error) {
      if (isRequestFailure(error)) {
        this.commit({ kind: 'ROLLED_BACK' }, () => {
          this.outbox.set(EMPTY);
          this.failure.set(failureOf(error));
        });
        return;
      }
      this.errorHandler.handleError(error);
      this.commit({ kind: 'ROLLED_BACK' }, () => this.outbox.set(HALTED));
    }
  }

  private async send(pending: Pending): Promise<void> {
    const before = this.confirmed();
    if (before === undefined)
      throw new Error('a mutation was sent before GET /api/runs/{runId} loaded');
    const answer = await this.api.mutate(before.runId, pending.command);
    const change = answerChange(pending, before, answer);
    this.commit(change, () => {
      this.outbox.set({ kind: 'OPEN', queue: afterAnswer(this.openQueue(), pending, change) });
      this.confirmed.set(answer);
    });
  }

  private openQueue(): readonly Pending[] {
    const outbox = this.outbox();
    if (outbox.kind === 'HALTED') throw new Error('a mutation was answered after the store halted');
    return outbox.queue;
  }

  private commit(change: ServerChange, apply: () => void): void {
    const before = this.shown();
    apply();
    this.committed({ change, before, after: this.shown() });
  }

  private shown(): Board {
    const run = this.state();
    const catalog = this.catalog();
    if (run === undefined || catalog === undefined)
      throw new Error('a mutation was answered before GET /api/catalog loaded');
    return { run, catalog };
  }
}
