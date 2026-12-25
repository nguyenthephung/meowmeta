import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, linkedSignal, signal, type WritableSignal } from '@angular/core';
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
 * Predicted mutations show at once on top of the last server RunState. Every mutation goes to the server one at a
 * time; a failed one drops itself and every mutation queued after it, so the screen shows the server RunState again.
 */
export class RunStore {
  private readonly api = inject(RunApi);
  private readonly catalogResource = inject(CatalogStore).catalog;
  private readonly loaded: ReturnType<typeof runResource>;
  private readonly confirmed: WritableSignal<RunState | undefined>;
  private readonly queue = signal<readonly Pending[]>([]);
  private sending: Promise<void> = Promise.resolve();

  readonly failure = signal<MutationFailure | undefined>(undefined);
  readonly catalog = computed(() =>
    this.catalogResource.hasValue() ? this.catalogResource.value() : undefined,
  );
  readonly loadError = computed(() => this.loaded.error() ?? this.catalogResource.error());
  readonly state = computed((): RunState | undefined => {
    const confirmed = this.confirmed();
    const catalog = this.catalog();
    if (confirmed === undefined || catalog === undefined) return undefined;
    return this.queue().reduce((run, { command, provisionalId }) => {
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
   * Applies `command` optimistically and resolves once the server has answered it or it was dropped. Rejects, and
   * sends nothing more, when an answer breaks the contract.
   */
  dispatch(command: RunCommand): Promise<void> {
    const pending: Pending = { command, provisionalId: provisionalInstanceId() };
    this.failure.set(undefined);
    this.queue.update((queue) => [...queue, pending]);
    this.sending = this.sending.then(() => this.send(pending.provisionalId));
    return this.sending;
  }

  private async send(provisionalId: InstanceId): Promise<void> {
    const pending = this.queue().find((queued) => queued.provisionalId === provisionalId);
    if (pending === undefined) return;
    const before = this.confirmed();
    if (before === undefined)
      throw new Error('a mutation was sent before GET /api/runs/{runId} loaded');
    let answer: RunState;
    try {
      answer = await this.api.mutate(before.runId, pending.command);
    } catch (error) {
      if (!isRequestFailure(error)) throw error;
      this.commit({ kind: 'ROLLED_BACK' }, () => {
        this.queue.set([]);
        this.failure.set(failureOf(error));
      });
      return;
    }
    const change = answerChange(pending, before, answer);
    this.commit(change, () => {
      this.queue.set(afterAnswer(this.queue(), pending, change));
      this.confirmed.set(answer);
    });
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
