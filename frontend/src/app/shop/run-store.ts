import { HttpErrorResponse } from '@angular/common/http';
import { computed, inject, linkedSignal, signal, type WritableSignal } from '@angular/core';
import { asInstanceId, type ErrorCode, type InstanceId } from '../api/contract';
import { RunApi, RunRejected, runResource } from '../api/run-api';
import type { RunCommand } from '../api/run-command';
import type { RunState } from '../api/run-state';
import { CatalogStore } from '../catalog/catalog-store';
import { applyOptimistic } from './optimistic-run';

export type MutationFailure =
  | { readonly kind: 'REJECTED'; readonly status: RunRejected['status']; readonly code: ErrorCode }
  | { readonly kind: 'FAILED'; readonly message: string };

interface Pending {
  readonly command: RunCommand;
  readonly provisionalId: InstanceId;
}

function provisionalInstanceId(): InstanceId {
  return asInstanceId(crypto.randomUUID().replaceAll('-', ''));
}

function failureOf(error: unknown): MutationFailure {
  if (error instanceof RunRejected) return { kind: 'REJECTED', status: error.status, code: error.code };
  const described = error instanceof Error || error instanceof HttpErrorResponse;
  return { kind: 'FAILED', message: described ? error.message : String(error) };
}

/**
 * The run of one Shop screen. Mutations show at once on top of the last server RunState and go to the server one
 * at a time; any failed mutation drops itself and every mutation queued after it, so the screen shows the server
 * RunState again. Construct in an injection context.
 */
export class RunStore {
  private readonly api = inject(RunApi);
  private readonly catalogResource = inject(CatalogStore).catalog;
  private readonly loaded: ReturnType<typeof runResource>;
  private readonly confirmed: WritableSignal<RunState | undefined>;
  private readonly queue = signal<readonly Pending[]>([]);
  private sending: Promise<void> = Promise.resolve();

  readonly failure = signal<MutationFailure | undefined>(undefined);
  readonly catalog = computed(() => (this.catalogResource.hasValue() ? this.catalogResource.value() : undefined));
  readonly loadError = computed(() => this.loaded.error() ?? this.catalogResource.error());
  readonly state = computed((): RunState | undefined => {
    const confirmed = this.confirmed();
    const catalog = this.catalog();
    if (confirmed === undefined || catalog === undefined) return undefined;
    return this.queue().reduce(
      (run, { command, provisionalId }) => applyOptimistic(run, command, catalog, provisionalId),
      confirmed,
    );
  });

  constructor(private readonly runId: () => string) {
    this.loaded = runResource(runId);
    this.confirmed = linkedSignal(() => (this.loaded.hasValue() ? this.loaded.value() : undefined));
  }

  /** Applies `command` optimistically and resolves once the server has answered it or it was dropped. */
  dispatch(command: RunCommand): Promise<void> {
    const pending: Pending = { command, provisionalId: provisionalInstanceId() };
    this.failure.set(undefined);
    this.queue.update((queue) => [...queue, pending]);
    this.sending = this.sending.then(() => this.send(pending));
    return this.sending;
  }

  private async send(pending: Pending): Promise<void> {
    if (!this.queue().includes(pending)) return;
    try {
      const answer = await this.api.mutate(this.runId(), pending.command);
      this.confirmed.set(answer);
      this.queue.update((queue) => queue.filter((queued) => queued !== pending));
    } catch (error) {
      this.queue.set([]);
      this.failure.set(failureOf(error));
    }
  }
}
