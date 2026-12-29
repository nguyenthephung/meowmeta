import { computed, signal } from '@angular/core';
import { FIGHT_COUNTDOWN_MS, SECOND_MS } from './fight-phase';

export class FightCountdown {
  private readonly remaining = signal<number | undefined>(undefined);
  private timers: ReturnType<typeof setTimeout>[] = [];
  readonly remainingMs = this.remaining.asReadonly();
  readonly counting = computed(() => this.remaining() !== undefined);

  constructor(private readonly fire: () => void) {}

  start(): void {
    if (this.counting()) return;
    this.remaining.set(FIGHT_COUNTDOWN_MS);
    for (let elapsed = SECOND_MS; elapsed < FIGHT_COUNTDOWN_MS; elapsed += SECOND_MS) {
      this.timers.push(setTimeout(() => this.remaining.set(FIGHT_COUNTDOWN_MS - elapsed), elapsed));
    }
    this.timers.push(
      setTimeout(() => {
        this.cancel();
        this.fire();
      }, FIGHT_COUNTDOWN_MS),
    );
  }

  cancel(): void {
    for (const timer of this.timers) clearTimeout(timer);
    this.timers = [];
    this.remaining.set(undefined);
  }
}
