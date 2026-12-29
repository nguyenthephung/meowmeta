import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { BattleReplayScheduler } from '../../arena/replay/battle-replay-scheduler';
import { VfxCanvas } from '../../arena/vfx/vfx-canvas';
import { vfxEvents } from '../../arena/vfx/vfx-events';
import { vfxFrameAt } from '../../arena/vfx/vfx-frame';
import { MS_PER_TICK_AT_1X } from '../../arena/replay/playback-clock';
import { Sfx } from '../../audio/sfx';
import type { ItemDef } from '../../catalog/catalog-parser';
import { CatalogStore } from '../../catalog/catalog-store';
import { FX_PREVIEW_TEXT, FX_STYLE_NAMES } from '../../i18n/strings.vi';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import {
  PREVIEW_ITEM_BOX,
  PREVIEW_PANEL,
  previewReplay,
  previewStage,
  previewTimeline,
} from './fx-preview-replay';

interface Chosen {
  readonly item: ItemDef;
  readonly order: number;
}

@Component({
  selector: 'mm-fx-preview',
  imports: [VfxCanvas],
  providers: [BattleReplayScheduler],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="relative mx-auto h-[720px] w-[1280px] overflow-hidden bg-[#181425] text-body text-[#ead4aa]"
      data-testid="fx-preview"
      [attr.data-tick]="tick()"
      [attr.data-state]="phase()"
    >
      <section class="absolute top-0 left-0 flex h-[720px] w-[560px] flex-col gap-1 p-2">
        <h1 class="font-display text-ui">{{ text.title }}</h1>
        <p>{{ text.hint }}</p>
        @if (catalog.error() !== undefined) {
          <p role="alert">{{ text.failed }}</p>
        } @else if (!catalog.hasValue()) {
          <p>{{ text.loading }}</p>
        }
        <ul class="grid grow grid-cols-3 content-start gap-1 overflow-y-auto">
          @for (item of items(); track item.code; let order = $index) {
            <li>
              <button
                type="button"
                class="flex w-full items-center gap-1 border border-[#ead4aa] px-1 text-left"
                [style.background-color]="chosenCode() === item.code ? '#3e2731' : null"
                [attr.aria-pressed]="chosenCode() === item.code"
                [attr.data-item-code]="item.code"
                [attr.data-rarity]="item.rarity"
                [attr.data-fx-size]="item.fx?.size"
                data-testid="fx-preview-item"
                (click)="play(item, order)"
              >
                <span
                  class="inline-block size-3 shrink-0 border border-[#ead4aa]"
                  [style.background-color]="item.fx?.color"
                ></span>
                <span class="truncate">{{ item.name.vi }}</span>
                <span class="ml-auto shrink-0" data-testid="fx-preview-rarity">{{
                  item.rarity
                }}</span>
              </button>
            </li>
          }
        </ul>
      </section>
      @for (panel of panels; track panel.label) {
        <div
          class="absolute border-2 border-[#5a6988] p-1"
          [style.left.px]="panel.rect.x"
          [style.top.px]="panel.rect.y"
          [style.width.px]="panel.rect.width"
          [style.height.px]="panel.rect.height"
        >
          {{ panel.label }}
        </div>
      }
      <div
        class="absolute border-2 border-[#feae34] p-1"
        [style.left.px]="itemBox.x"
        [style.top.px]="itemBox.y"
        [style.width.px]="itemBox.width"
        [style.height.px]="itemBox.height"
      >
        {{ text.item }}
      </div>
      @if (detail(); as detail) {
        <p class="absolute top-[600px] left-[600px] w-[640px]" data-testid="fx-preview-detail">
          {{ detail }}
        </p>
      }
      <mm-vfx-canvas [frame]="frame()" [sprites]="sprites()" [reducedMotion]="reducedMotion()" />
    </main>
  `,
})
export class FxPreview {
  protected readonly text = FX_PREVIEW_TEXT;
  protected readonly catalog = inject(CatalogStore).catalog;
  protected readonly reducedMotion = inject(REDUCED_MOTION);
  protected readonly itemBox = PREVIEW_ITEM_BOX;
  protected readonly panels = [
    { label: FX_PREVIEW_TEXT.own, rect: PREVIEW_PANEL.LEFT },
    { label: FX_PREVIEW_TEXT.enemy, rect: PREVIEW_PANEL.RIGHT },
  ];
  private readonly scheduler = inject(BattleReplayScheduler);
  protected readonly tick = this.scheduler.tick;
  protected readonly phase = this.scheduler.phase;
  private readonly sfx = inject(Sfx);
  private readonly chosen = signal<Chosen | undefined>(undefined);
  protected readonly chosenCode = computed(() => this.chosen()?.item.code);
  protected readonly items = computed(() =>
    this.catalog.hasValue() ? [...this.catalog.value().items.values()] : [],
  );
  private readonly stage = computed(() => {
    const item = this.chosen()?.item;
    return item === undefined ? undefined : previewStage(item);
  });
  private readonly events = computed(() => {
    const chosen = this.chosen();
    const stage = this.stage();
    if (chosen === undefined || stage === undefined) return [];
    const { item, order } = chosen;
    return vfxEvents(previewReplay(item, order + 1), stage, (code) =>
      code === item.code ? item : undefined,
    );
  });
  protected readonly sprites = computed(() =>
    [...(this.stage()?.items.LEFT.values() ?? [])].map(({ sprite }) => sprite),
  );
  protected readonly frame = computed(() =>
    vfxFrameAt(
      this.events(),
      [],
      this.scheduler.tick(),
      this.scheduler.tickProgress() * MS_PER_TICK_AT_1X,
    ),
  );
  protected readonly detail = computed(() => {
    const item = this.chosen()?.item;
    if (item === undefined) return undefined;
    const { fx } = item;
    if (fx === undefined) return this.text.noFx;
    const { wave, pitchHz, durationMs } = fx.voice;
    return this.text.detail(
      item.name.vi,
      FX_STYLE_NAMES[fx.style],
      fx.size,
      this.text.voice(wave, pitchHz, durationMs),
    );
  });

  protected play(item: ItemDef, order: number): void {
    this.chosen.set({ item, order });
    this.scheduler.start(previewTimeline(item));
    if (item.fx !== undefined) this.sfx.item(item.fx.voice);
  }
}
