import { ChangeDetectionStrategy, Component, input, output } from '@angular/core';
import { SPEEDS, type Speed } from '../replay/playback-clock';
import { ARENA_TEXT } from '../../i18n/strings.vi';

@Component({
  selector: 'mm-speed-controls',
  templateUrl: './speed-controls.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { class: 'flex items-center gap-1.5' },
})
export class SpeedControls {
  protected readonly text = ARENA_TEXT;
  readonly speed = input.required<Speed>();
  readonly ended = input.required<boolean>();
  readonly speedChange = output<Speed>();
  readonly skip = output();
  protected readonly speeds = SPEEDS;
}
