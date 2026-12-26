import { ChangeDetectionStrategy, Component, computed, input, output } from '@angular/core';
import type { InstanceId } from '../../api/contract';
import { STORAGE_CAPACITY } from '../../api/contract-limits';
import type { StoredItem } from '../../api/run-state';
import type { GameCatalog } from '../../catalog/catalog-parser';
import { PRIMARY_BUTTON } from '../interaction/pointer-drag';
import { pieceThumbnail, STORAGE_SLOT_FRAME } from '../piece-style';

export interface StoredGrab {
  readonly instanceId: InstanceId;
  readonly event: PointerEvent;
}

@Component({
  selector: 'mm-storage-box',
  templateUrl: './storage-box.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class StorageBox {
  readonly storage = input.required<readonly StoredItem[]>();
  readonly catalog = input.required<GameCatalog>();
  readonly grab = output<StoredGrab>();

  protected readonly capacity = STORAGE_CAPACITY;
  protected readonly frame = STORAGE_SLOT_FRAME;
  protected readonly entries = computed(() =>
    this.storage().map((stored) => ({
      id: stored.instanceId,
      ...pieceThumbnail(this.catalog(), stored.itemCode, STORAGE_SLOT_FRAME),
    })),
  );
  protected readonly emptySlots = computed(() =>
    Array.from({ length: STORAGE_CAPACITY - this.storage().length }, (_, index) => index),
  );

  protected onPointerDown(instanceId: InstanceId, event: PointerEvent): void {
    if (event.button === PRIMARY_BUTTON) this.grab.emit({ instanceId, event });
  }
}
