import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  input,
  output,
  viewChild,
} from '@angular/core';
import type { RunState } from '../../../api/run-state';
import { HUD_TEXT } from '../../../i18n/strings.vi';
@Component({
  selector: 'mm-new-run-confirm',
  templateUrl: './new-run-confirm.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(document:keydown.escape)': 'stay.emit()' },
})
export class NewRunConfirm {
  readonly round = input.required<RunState['round']>();
  protected readonly text = HUD_TEXT;
  readonly stay = output();
  readonly abandon = output();
  private readonly cancel = viewChild.required<ElementRef<HTMLButtonElement>>('cancel');
  constructor() {
    afterNextRender(() => this.cancel().nativeElement.focus());
  }
  protected stayWhenOutside(event: MouseEvent): void {
    if (event.target === event.currentTarget) this.stay.emit();
  }
}
