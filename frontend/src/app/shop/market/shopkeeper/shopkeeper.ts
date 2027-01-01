import { DOCUMENT } from '@angular/common';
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
import {
  BLIP_HEAD_SECONDS,
  blipPlaybackRate,
  blipsDue,
  blipsInLastSecond,
  graphemesOf,
  mayBlip,
  typedCount,
  typingMs,
} from '../typewriter';
import { MARKET_TEXT } from '../../../i18n/strings.vi';
import { REDUCED_MOTION } from '../../../motion/reduced-motion';

export type ShopkeeperSrc = `assets/ui/market/shopkeeper-${ShopkeeperMood}.webp`;
interface MoodSprite {
  readonly mood: ShopkeeperMood;
  readonly src: ShopkeeperSrc;
}
const MOOD_SPRITES: readonly MoodSprite[] = SHOPKEEPER_MOODS.map((mood): MoodSprite => ({
  mood,
  src: `assets/ui/market/shopkeeper-${mood}.webp`,
}));

interface Talk {
  readonly mood: ShopkeeperMood;
  readonly lineKey: LineKey;
  readonly graphemes: readonly string[];
}
interface Typing {
  readonly graphemes: readonly string[];
  readonly startedAtMs: number;
  readonly timer: ReturnType<typeof setInterval>;
  blips: number;
}
const TALK_MS = 2400;
const IDLE_MS = 20_000;
const TYPE_TICK_MS = 16;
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
  private readonly reducedMotion = inject(REDUCED_MOTION);
  private readonly talk = signal<Talk | undefined>(undefined);
  private readonly typed = signal(0);
  private readonly asleep = signal(false);
  private actionCount = 0;
  private lastStirAt = performance.now();
  private typing: Typing | undefined;
  private blipStartsMs: number[] = [];
  private hideTimer: ReturnType<typeof setTimeout> | undefined;
  private idleTimer: ReturnType<typeof setTimeout> | undefined;
  protected readonly mood = computed(
    (): ShopkeeperMood => this.talk()?.mood ?? (this.asleep() ? 'sleepy' : 'idle'),
  );
  protected readonly line = computed(() => {
    const graphemes = this.talk()?.graphemes;
    if (graphemes === undefined) return undefined;
    const typed = this.typed();
    return { typed: graphemes.slice(0, typed).join(''), untyped: graphemes.slice(typed).join('') };
  });
  constructor() {
    const pointerDowns = new AbortController();
    inject(DOCUMENT).addEventListener('pointerdown', () => this.showWholeLine(), {
      capture: true,
      signal: pointerDowns.signal,
    });
    inject(DestroyRef).onDestroy(() => {
      pointerDowns.abort();
      clearInterval(this.typing?.timer);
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
    const graphemes = graphemesOf(shopkeeperLine(event, { runId, round, actionCount }));
    this.stopTyping();
    clearTimeout(this.hideTimer);
    this.talk.set({ ...reaction, graphemes });
    if (this.reducedMotion()) {
      this.blip(0);
      this.holdWholeLine(graphemes);
      return;
    }
    this.typed.set(0);
    this.audio.duckMusicFor(typingMs(graphemes.length));
    const typing: Typing = {
      graphemes,
      startedAtMs: performance.now(),
      timer: setInterval(() => this.type(typing), TYPE_TICK_MS),
      blips: 0,
    };
    this.typing = typing;
  }
  protected stir(): void {
    this.lastStirAt = performance.now();
    if (!this.asleep()) return;
    this.asleep.set(false);
    if (this.talk()?.lineKey !== 'IDLE') return;
    if (this.typing !== undefined) this.audio.releaseMusicDuck();
    this.stopTyping();
    clearTimeout(this.hideTimer);
    this.talk.set(undefined);
  }
  private type(typing: Typing): void {
    const { graphemes } = typing;
    const typed = typedCount(graphemes.length, performance.now() - typing.startedAtMs);
    const due = blipsDue(graphemes, typed);
    if (due > typing.blips) {
      typing.blips = due;
      this.blip(due - 1);
    }
    if (typed < graphemes.length) this.typed.set(typed);
    else this.holdWholeLine(graphemes);
  }
  private showWholeLine(): void {
    const typing = this.typing;
    if (typing === undefined) return;
    this.audio.releaseMusicDuck();
    this.holdWholeLine(typing.graphemes);
  }
  private holdWholeLine(graphemes: readonly string[]): void {
    this.stopTyping();
    this.typed.set(graphemes.length);
    this.hideTimer = setTimeout(() => this.talk.set(undefined), TALK_MS);
  }
  private stopTyping(): void {
    clearInterval(this.typing?.timer);
    this.typing = undefined;
  }
  private blip(index: number): void {
    const now = performance.now();
    if (!mayBlip(this.blipStartsMs, now)) return;
    this.blipStartsMs = [...blipsInLastSecond(this.blipStartsMs, now), now];
    this.audio.playIfDecoded('voice.cageMeow', {
      playbackRate: blipPlaybackRate(index),
      gain: 1,
      headSeconds: BLIP_HEAD_SECONDS,
    });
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
