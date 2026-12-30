import { HttpErrorResponse } from '@angular/common/http';
import {
  ChangeDetectionStrategy,
  Component,
  ErrorHandler,
  computed,
  inject,
  input,
  resource,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PublicReplay } from '../../api/battle-replay';
import { isUuid } from '../../api/contract';
import { RunApi } from '../../api/run-api';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { CatalogStore } from '../../catalog/catalog-store';
import { ArenaScreen, type ArenaSession } from '../arena-screen/arena-screen';
import { COMMON_TEXT, SHARED_REPLAY_TEXT } from '../../i18n/strings.vi';

export const SHARED_NOT_FOUND_TEXT = SHARED_REPLAY_TEXT.notFound;
export const SHARED_HALTED_TEXT = SHARED_REPLAY_TEXT.halted;
const NETWORK_FAILURE = 0;
const BAD_REQUEST = 400;
const NOT_FOUND = 404;
const MISSING_STATUSES: readonly number[] = [NETWORK_FAILURE, BAD_REQUEST, NOT_FOUND];
const SHARED: ArenaSession = { kind: 'SHARED' };

type SharedLoad =
  | { readonly kind: 'FOUND'; readonly replay: PublicReplay }
  | { readonly kind: 'NOT_FOUND' }
  | { readonly kind: 'HALTED' };

type SharedView =
  | { readonly kind: 'LOADING' }
  | { readonly kind: 'NOT_FOUND' }
  | { readonly kind: 'HALTED' }
  | { readonly kind: 'PLAYING'; readonly replay: PublicReplay; readonly catalog: GameCatalog };

@Component({
  selector: 'mm-shared-replay',
  imports: [ArenaScreen, RouterLink],
  templateUrl: './shared-replay.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class SharedReplay {
  protected readonly text = SHARED_REPLAY_TEXT;
  protected readonly common = COMMON_TEXT;
  readonly battleId = input.required<string>();
  private readonly api = inject(RunApi);
  private readonly errorHandler = inject(ErrorHandler);
  private readonly catalog = inject(CatalogStore).catalog;
  private readonly loaded = resource({
    params: () => {
      const battleId = this.battleId();
      return isUuid(battleId) ? battleId : undefined;
    },
    loader: ({ params }) => this.load(params),
  });
  protected readonly session = SHARED;
  protected readonly notFoundText = SHARED_NOT_FOUND_TEXT;
  protected readonly haltedText = SHARED_HALTED_TEXT;
  protected readonly view = computed((): SharedView => {
    if (!isUuid(this.battleId())) return { kind: 'NOT_FOUND' };
    const load = this.loaded.value();
    if (load === undefined) return { kind: 'LOADING' };
    if (load.kind !== 'FOUND') return load;
    if (this.catalog.error() !== undefined) return { kind: 'HALTED' };
    return this.catalog.hasValue()
      ? { kind: 'PLAYING', replay: load.replay, catalog: this.catalog.value() }
      : { kind: 'LOADING' };
  });

  private async load(battleId: string): Promise<SharedLoad> {
    try {
      return { kind: 'FOUND', replay: await this.api.getPublicReplay(battleId) };
    } catch (error) {
      if (error instanceof HttpErrorResponse && MISSING_STATUSES.includes(error.status)) {
        return { kind: 'NOT_FOUND' };
      }
      this.errorHandler.handleError(error);
      return { kind: 'HALTED' };
    }
  }
}
