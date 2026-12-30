import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  inject,
  input,
  signal,
  type OnInit,
} from '@angular/core';
import type { RunState } from '../../../api/run-state';
import { AudioManager } from '../../../audio/audio-manager';
import {
  SHOPKEEPER_MOODS,
  greetingEvent,
  isBroke,
  shopkeeperReaction,
  type LineKey,
  type ShopkeeperEvent,
  type ShopkeeperMood,
} from '../shopkeeper';
import { shopkeeperLine } from '../shopkeeper-lines';
import { MARKET_TEXT } from '../../../i18n/strings.vi';

export type ShopkeeperSrc = `assets/ui/market/shopkeeper-${ShopkeeperMood}.png`;
interface MoodSprite {
  readonly mood: ShopkeeperMood;
  readonly src: ShopkeeperSrc;
}
const MOOD_SPRITES: readonly MoodSprite[] = SHOPKEEPER_MOODS.map((mood): MoodSprite => ({
  mood,
  src: `assets/ui/market/shopkeeper-${mood}.png`,
}));

interface Talk {
  readonly mood: ShopkeeperMood;
  readonly lineKey: LineKey;
  readonly text: string;
}

const TALK_MS = 2400;
const IDLE_MS = 20_000;

@Component({
  selector: 'mm-shopkeeper',
  templateUrl: './shopkeeper.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    class: 'pointer-events-none block h-48 w-48',
    'data-testid': 'shopkeeper',
    '[attr.data-mood]': 'mood()',
    '(document:pointerdown)': 'stir()',
    '(document:pointermove)': 'stir()',
    '(document:keydown)': 'stir()',
  },
})
export class Shopkeeper implements OnInit {
  protected readonly text = MARKET_TEXT;
  protected readonly sprites = MOOD_SPRITES;
  readonly run = input.required<RunState>();
  private readonly audio = inject(AudioManager);
  private readonly talk = signal<Talk | undefined>(undefined);
  private readonly asleep = signal(false);
  private actionCount = 0;
  private lastStirAt = performance.now();
  private hideTimer: ReturnType<typeof setTimeout> | undefined;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly mood = computed(
    (): ShopkeeperMood => this.talk()?.mood ?? (this.asleep() ? 'sleepy' : 'idle'),
  );
  protected readonly line = computed(() => this.talk()?.text);

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      clearTimeout(this.hideTimer);
      clearTimeout(this.idleTimer);
    });
  }

  ngOnInit(): void {
    const run = this.run();
    this.react(greetingEvent(run.economy));
    if (isBroke(run)) this.react({ kind: 'BROKE' });
    this.watchIdle(IDLE_MS);
  }

  react(event: ShopkeeperEvent): void {
    const { runId, round } = this.run();
    const actionCount = this.actionCount++;
    const reaction = shopkeeperReaction(event, { showing: this.talk()?.lineKey });
    if (reaction === undefined) return;
    this.asleep.set(event.kind === 'IDLE');
    this.talk.set({ ...reaction, text: shopkeeperLine(event, { runId, round, actionCount }) });
    this.audio.duckMusicFor(TALK_MS);
    clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.talk.set(undefined), TALK_MS);
  }

  protected stir(): void {
    this.lastStirAt = performance.now();
    if (!this.asleep()) return;
    this.asleep.set(false);
    if (this.talk()?.lineKey === 'IDLE') this.talk.set(undefined);
  }

  private watchIdle(delayMs: number): void {
    this.idleTimer = setTimeout(() => {
      const quietMs = performance.now() - this.lastStirAt;
      if (quietMs < IDLE_MS) {
        this.watchIdle(IDLE_MS - quietMs);
        return;
      }
      if (!this.asleep()) this.react({ kind: 'IDLE' });
      this.watchIdle(IDLE_MS);
    }, delayMs);
  }
}
