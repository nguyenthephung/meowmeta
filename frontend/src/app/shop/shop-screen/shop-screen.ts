import { HttpErrorResponse } from '@angular/common/http';
import { ChangeDetectionStrategy, Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { runResource } from '../../api/run-api';
import { CatalogStore } from '../../catalog/catalog-store';
import { BackpackGrid } from '../backpack-grid/backpack-grid';
import { BuildStatsBar } from '../build-stats-bar/build-stats-bar';
import { Hud } from '../hud/hud';
import { ShopDock } from '../shop-dock/shop-dock';
import { StorageBox } from '../storage-box/storage-box';

const NOT_FOUND = 404;

function describeFailure(error: Error): string {
  if (error instanceof HttpErrorResponse) {
    return error.status === NOT_FOUND ? 'Không tìm thấy Run này.' : `Máy chủ trả lỗi HTTP ${error.status}.`;
  }
  return error.message;
}

@Component({
  selector: 'mm-shop-screen',
  imports: [Hud, BuildStatsBar, BackpackGrid, StorageBox, ShopDock, RouterLink],
  templateUrl: './shop-screen.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ShopScreen {
  readonly runId = input.required<string>();

  private readonly run = runResource(() => this.runId());
  private readonly catalog = inject(CatalogStore).catalog;

  protected readonly screen = computed(() => {
    if (!this.run.hasValue() || !this.catalog.hasValue()) return undefined;
    const run = this.run.value();
    const catalog = this.catalog.value();
    const heroClass = catalog.classes.get(run.classCode);
    if (heroClass === undefined) {
      throw new Error(`RunState class ${run.classCode} is not in GET /api/catalog`);
    }
    return { run, catalog, heroClass };
  });

  protected readonly failure = computed(() => {
    const error = this.run.error() ?? this.catalog.error();
    return error === undefined ? undefined : describeFailure(error);
  });
}
