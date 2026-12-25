import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';
import type { StoredItem } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { describePiece } from '../piece-style';

const STORAGE_CAPACITY = 12;

@Component({
  selector: 'mm-storage-box',
  templateUrl: './storage-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorageBox {
  readonly storage = input.required<readonly StoredItem[]>();
  readonly catalog = input.required<GameCatalog>();

  protected readonly capacity = STORAGE_CAPACITY;
  protected readonly entries = computed(() =>
    this.storage().map((stored) => ({ id: stored.instanceId, ...describePiece(this.catalog(), stored.itemCode) })),
  );
  protected readonly emptySlots = computed(() =>
    Array.from({ length: STORAGE_CAPACITY - this.storage().length }, (_, index) => index),
  );
}
