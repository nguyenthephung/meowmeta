import { ChangeDetectionStrategy, Component, computed, inject } from '@angular/core';
import { AudioManager } from '../../audio/audio-manager';
import type { Cue, CueId } from '../../audio/audio-manifest';
import { AUDIO_CHANNELS } from '../../audio/audio-settings';
import { AUDIO_PREVIEW_TEXT, AUDIO_TEXT } from '../../i18n/strings.vi';

interface CueRow {
  readonly cueId: CueId;
  readonly source: Cue['source'];
  readonly detail: string;
  readonly license: string | undefined;
  readonly note: string | undefined;
}

@Component({
  selector: 'mm-audio-preview',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <main
      class="mx-auto min-h-screen w-[1280px] bg-[#181425] p-2 font-display text-body text-[#ead4aa]"
      data-testid="audio-preview"
    >
      <h1 class="text-ui">{{ text.title }}</h1>
      <p>{{ text.hint }}</p>
      @if (broken(); as reason) {
        <p role="alert" data-testid="audio-preview-broken">{{ reason }}</p>
      } @else if (groups().length === 0) {
        <p>{{ text.loading }}</p>
      }
      @for (group of groups(); track group.channel) {
        <section [attr.data-channel]="group.channel">
          <h2 class="mt-2 text-ui">{{ group.name }}</h2>
          <ul class="grid grid-cols-2 gap-1">
            @for (row of group.rows; track row.cueId) {
              <li>
                <button
                  type="button"
                  class="flex w-full items-center gap-2 border border-[#ead4aa] px-1 text-left"
                  data-testid="audio-preview-cue"
                  [attr.data-cue-id]="row.cueId"
                  [attr.data-source]="row.source"
                  (click)="play(row.cueId)"
                >
                  <span class="shrink-0">{{ row.cueId }}</span>
                  <span class="shrink-0">{{ row.source }}</span>
                  <span class="min-w-0 flex-1 truncate" data-testid="audio-preview-detail">{{
                    row.detail
                  }}</span>
                  @if (row.license; as license) {
                    <span class="shrink-0" data-testid="audio-preview-license">{{ license }}</span>
                  }
                  @if (row.note; as note) {
                    <span
                      class="shrink-0 bg-[#feae34] px-1 text-[#181425]"
                      data-testid="audio-preview-note"
                      >{{ note }}</span
                    >
                  }
                </button>
              </li>
            }
          </ul>
        </section>
      }
    </main>
  `,
})
export class AudioPreview {
  private readonly audio = inject(AudioManager);
  protected readonly text = AUDIO_PREVIEW_TEXT;

  protected readonly broken = computed(() => {
    const reason = this.audio.brokenReason();
    return reason === undefined ? undefined : AUDIO_TEXT.manifestBroken(reason);
  });

  protected readonly groups = computed(() => {
    const manifest = this.audio.manifest();
    if (manifest.kind !== 'OK') return [];
    const failed = this.audio.fallbacks();
    const rows = [...manifest.manifest.cues].map(([cueId, cue]) => ({
      channel: cue.channel,
      row: this.row(cueId, cue, failed.has(cueId)),
    }));
    return AUDIO_CHANNELS.map((channel) => ({
      channel,
      name: AUDIO_TEXT.channel[channel],
      rows: rows.filter((entry) => entry.channel === channel).map(({ row }) => row),
    }));
  });

  protected play(cueId: CueId): void {
    void this.audio.preview(cueId);
  }

  private row(cueId: CueId, cue: Cue, fileFailed: boolean): CueRow {
    switch (cue.source) {
      case 'FILE':
        return {
          cueId,
          source: cue.source,
          detail: cue.path,
          license: cue.license,
          note: fileFailed ? AUDIO_PREVIEW_TEXT.fileFailed : undefined,
        };
      case 'SYNTH_PLACEHOLDER': {
        const { wave, stepMs, notesHz } = cue.synth;
        return {
          cueId,
          source: cue.source,
          detail: AUDIO_PREVIEW_TEXT.synth(wave, stepMs, notesHz.length),
          license: undefined,
          note: AUDIO_PREVIEW_TEXT.temporary,
        };
      }
    }
  }
}
