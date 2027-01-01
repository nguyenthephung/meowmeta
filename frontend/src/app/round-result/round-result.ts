import {
  ChangeDetectionStrategy,
  Component,
  ElementRef,
  afterNextRender,
  computed,
  inject,
  input,
  output,
  viewChild,
  type OnInit,
} from '@angular/core';
import type { BattleOutcome } from '../api/battle-replay';
import { TROPHY_GOAL } from '../api/contract-limits';
import { AudioManager } from '../audio/audio-manager';
import { roundStinger } from '../audio/audio-scene';
import { ROUND_RESULT_TEXT } from '../i18n/strings.vi';
import { REDUCED_MOTION } from '../motion/reduced-motion';
import { COIN_SIZE_PX, coinFlights, rectCentre } from '../shop/fx/coin-flight/coin-flight';
import { HEART_SRC, RoundTally } from './round-tally/round-tally';
import type { RoundResultView, Tally } from './round-result-view';
const BANNER_SRC: Readonly<Record<BattleOutcome, string>> = {
  WIN: 'url(/assets/ui/round/banner-win.webp)',
  LOSS: 'url(/assets/ui/round/banner-lose.webp)',
  DRAW: 'url(/assets/ui/round/banner-draw.webp)',
};
const COIN_SRC = 'assets/ui/icon-gold.webp';
function byTestId(testId: string): string {
  return `[data-testid="${testId}"]`;
}
export const ROUND_RESULT_MOTION = {
  backdrop: { delayMs: 0, durationMs: 200 },
  banner: { delayMs: 0, durationMs: 450 },
  hp: { delayMs: 250, durationMs: 200 },
  tally: { delayMs: 550, durationMs: 900 },
  trophy: { delayMs: 650, durationMs: 600 },
  heartShake: { delayMs: 600, durationMs: 200 },
  heartCrack: { delayMs: 800, durationMs: 550 },
  income: { delayMs: 1550, durationMs: 200 },
  coins: { delayMs: 1600, durationMs: 500 },
  actions: { delayWithIncomeMs: 2200, delayWithoutIncomeMs: 1550, durationMs: 250 },
} as const;
const BACKDROP_FADE: Keyframe[] = [{ opacity: 0 }, { opacity: 1 }];
const HEART_SHAKE_FRAMES: Keyframe[] = [
  { transform: 'translateX(0)' },
  { transform: 'translateX(-4px)' },
  { transform: 'translateX(4px)' },
  { transform: 'translateX(-4px)' },
  { transform: 'translateX(0)' },
];
const HEART_BREAK_FRAMES = [
  HEART_SRC.FULL,
  'assets/ui/round/heart-crack-1.webp',
  'assets/ui/round/heart-crack-2.webp',
  HEART_SRC.BROKEN,
  HEART_SRC.BROKEN,
].map((src) => ({ backgroundImage: `url(${src})` }));
const TROPHY_FLY_IN: Keyframe[] = [
  { transform: 'translate(0, -160px) scale(2)', opacity: 0, filter: 'none' },
  { transform: 'none', opacity: 1, filter: 'drop-shadow(0 0 8px #fee761)' },
  { transform: 'none', opacity: 1, filter: 'none' },
];
const BANNER_POP: Keyframe[] = [
  { transform: 'scale(0.6)', opacity: 0 },
  { transform: 'scale(1.06)', opacity: 1 },
  { transform: 'none', opacity: 1 },
];
const FADE_SLIDE_UP: Keyframe[] = [
  { transform: 'translateY(8px)', opacity: 0 },
  { transform: 'none', opacity: 1 },
];
@Component({
  selector: 'mm-round-result',
  imports: [RoundTally],
  templateUrl: './round-result.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: { '(pointerdown)': 'settle()', '(document:keydown)': 'settle()' },
})
export class RoundResult implements OnInit {
  protected readonly text = ROUND_RESULT_TEXT;
  readonly view = input.required<RoundResultView>();
  readonly continued = output();
  readonly logOpened = output();
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);
  private readonly reducedMotion = inject(REDUCED_MOTION);
  private readonly audio = inject(AudioManager);
  private readonly coinLayer = viewChild.required<ElementRef<HTMLElement>>('coinLayer');
  private readonly continueButton =
    viewChild.required<ElementRef<HTMLButtonElement>>('continueButton');
  protected readonly bannerSource = computed(() => BANNER_SRC[this.view().outcome]);
  constructor() {
    afterNextRender(() => {
      this.continueButton().nativeElement.focus({ preventScroll: true });
      if (!this.reducedMotion()) this.play(this.view());
    });
  }
  ngOnInit(): void {
    const stinger = roundStinger(this.view().outcome);
    if (stinger !== undefined) this.audio.playStinger(stinger);
  }
  protected ignoreHeldKey(event: KeyboardEvent): void {
    if (event.repeat) event.preventDefault();
  }
  protected settle(): void {
    for (const animation of this.host.nativeElement.getAnimations({ subtree: true })) {
      animation.finish();
    }
  }
  private play({ outcome, trophies, hearts, incomeGold }: RoundResultView): void {
    const { backdrop, banner, hp, tally, trophy, heartShake, heartCrack, income, actions } =
      ROUND_RESULT_MOTION;
    this.find(byTestId('round-result')).animate(BACKDROP_FADE, {
      delay: backdrop.delayMs,
      duration: backdrop.durationMs,
      easing: 'steps(4, end)',
      fill: 'backwards',
    });
    this.find(byTestId('round-result-banner')).animate(BANNER_POP, {
      delay: banner.delayMs,
      duration: banner.durationMs,
      easing: 'steps(6, end)',
      fill: 'backwards',
    });
    this.find(byTestId('round-result-hp')).animate(FADE_SLIDE_UP, {
      delay: hp.delayMs,
      duration: hp.durationMs,
      easing: 'steps(4, end)',
      fill: 'backwards',
    });
    const tallyTiming: KeyframeAnimationOptions = {
      delay: tally.delayMs,
      duration: tally.durationMs,
      fill: 'backwards',
    };
    switch (outcome) {
      case 'WIN':
        this.flyTrophyIn(trophies.after, {
          delay: trophy.delayMs,
          duration: trophy.durationMs,
          fill: 'backwards',
        });
        this.count('round-trophy-count', trophies, tallyTiming);
        break;
      case 'LOSS': {
        const lostHeart = this.find(
          `${byTestId('round-heart-slot')}[data-index="${hearts.after}"]`,
        );
        lostHeart.animate(HEART_SHAKE_FRAMES, {
          delay: heartShake.delayMs,
          duration: heartShake.durationMs,
          easing: 'steps(4, end)',
          fill: 'backwards',
        });
        lostHeart.animate(HEART_BREAK_FRAMES, {
          delay: heartCrack.delayMs,
          duration: heartCrack.durationMs,
          easing: 'steps(4, end)',
          fill: 'backwards',
        });
        this.count('round-heart-count', hearts, tallyTiming);
        break;
      }
      case 'DRAW':
        break;
    }
    if (incomeGold !== undefined) {
      this.find(byTestId('round-result-income')).animate(FADE_SLIDE_UP, {
        delay: income.delayMs,
        duration: income.durationMs,
        easing: 'steps(4, end)',
        fill: 'backwards',
      });
      this.flyCoins(incomeGold);
    }
    this.find(byTestId('round-result-actions')).animate(FADE_SLIDE_UP, {
      delay: incomeGold === undefined ? actions.delayWithoutIncomeMs : actions.delayWithIncomeMs,
      duration: actions.durationMs,
      easing: 'steps(4, end)',
      fill: 'backwards',
    });
  }
  private flyTrophyIn(trophies: number, timing: KeyframeAnimationOptions): void {
    const target =
      trophies > TROPHY_GOAL
        ? this.find(byTestId('round-trophy-extra'))
        : this.find(`${byTestId('round-trophy-slot')}[data-index="${trophies - 1}"]`);
    target.animate(TROPHY_FLY_IN, { ...timing, easing: 'ease-in' });
  }
  private count(testId: string, { before, after }: Tally, timing: KeyframeAnimationOptions): void {
    this.find(byTestId(testId)).animate([{ '--tally': `${before}` }, { '--tally': `${after}` }], {
      ...timing,
      easing: 'linear',
    });
  }
  private flyCoins(gold: number): void {
    const layer = this.coinLayer().nativeElement;
    const start = rectCentre(this.find(byTestId('round-result-banner')).getBoundingClientRect());
    const end = rectCentre(this.find(byTestId('round-result-gold-icon')).getBoundingClientRect());
    for (const { path, delayMs, durationMs } of coinFlights(start, end, gold)) {
      const coin = layer.ownerDocument.createElement('img');
      Object.assign(coin, { src: COIN_SRC, alt: '', width: COIN_SIZE_PX, height: COIN_SIZE_PX });
      coin.className = 'fx-coin pixelated';
      coin.dataset['fx'] = 'coin';
      layer.append(coin);
      const flight = coin.animate(
        path.map(({ x, y }) => ({ transform: `translate(${x}px, ${y}px)`, opacity: 1 })),
        {
          duration: durationMs,
          delay: ROUND_RESULT_MOTION.coins.delayMs + delayMs,
          easing: 'linear',
          fill: 'backwards',
        },
      );
      flight.addEventListener('finish', () => coin.remove());
    }
  }
  private find(selector: string): HTMLElement {
    const element = this.host.nativeElement.querySelector<HTMLElement>(selector);
    if (element === null) throw new Error(`round result element ${selector} is not on screen`);
    return element;
  }
}
