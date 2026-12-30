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
  WIN: 'url(/assets/ui/round/banner-win.png)',
  LOSS: 'url(/assets/ui/round/banner-lose.png)',
  DRAW: 'url(/assets/ui/round/banner-draw.png)',
};
const COIN_SRC = 'assets/ui/icon-gold.png';
function byTestId(testId: string): string {
  return `[data-testid="${testId}"]`;
}
export const ROUND_RESULT_MOTION = {
  banner: { delayMs: 0, durationMs: 200 },
  tally: { delayMs: 200, durationMs: 800 },
  coins: { delayMs: 300 },
} as const;
const HEART_BREAK_FRAMES = [
  HEART_SRC.FULL,
  'assets/ui/round/heart-crack-1.png',
  'assets/ui/round/heart-crack-2.png',
  HEART_SRC.BROKEN,
  HEART_SRC.BROKEN,
].map((src) => ({ backgroundImage: `url(${src})` }));
const TROPHY_FLY_IN: Keyframe[] = [
  { transform: 'translate(0, -160px) scale(2)', opacity: 0 },
  { transform: 'none', opacity: 1 },
];
const BANNER_POP: Keyframe[] = [
  { transform: 'scale(0.6)', opacity: 0 },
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
    const { banner, tally } = ROUND_RESULT_MOTION;
    this.find(byTestId('round-result-banner')).animate(BANNER_POP, {
      delay: banner.delayMs,
      duration: banner.durationMs,
      easing: 'ease-out',
      fill: 'backwards',
    });
    const timing: KeyframeAnimationOptions = {
      delay: tally.delayMs,
      duration: tally.durationMs,
      fill: 'backwards',
    };
    switch (outcome) {
      case 'WIN':
        this.flyTrophyIn(trophies.after, timing);
        this.count('round-trophy-count', trophies, timing);
        break;
      case 'LOSS':
        this.find(`${byTestId('round-heart-slot')}[data-index="${hearts.after}"]`).animate(
          HEART_BREAK_FRAMES,
          {
            ...timing,
            easing: 'steps(4, end)',
          },
        );
        this.count('round-heart-count', hearts, timing);
        break;
      case 'DRAW':
        break;
    }
    if (incomeGold !== undefined) this.flyCoins(incomeGold);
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
