import { DOCUMENT, Injector, afterNextRender, inject } from '@angular/core';
import type { ShopSlotIndex } from '../../api/run-command';
import type { Fx } from '../../catalog/catalog-parser';
import type { GridPoint } from '../../grid-geometry/polyomino';
import { REDUCED_MOTION } from '../../motion/reduced-motion';
import type { HeldOrigin } from '../interaction/drag-machine';
import type { SpriteBox } from '../piece-style';
import type { DropFeedback } from '../interaction/drop-feedback';
import { SHAKE, SQUASH, TURN, tiltSettle } from '../interaction/feel';
import {
  COIN_SIZE_PX,
  GOLD_BUMP,
  GOLD_COUNT_MS,
  coinFlights,
  rectCentre,
  type ScreenPoint,
} from './coin-flight/coin-flight';
import {
  EVOLUTION_WHITE,
  SILHOUETTE,
  evolutionColourKeyframes,
  evolutionFlashKeyframes,
  evolutionSlideKeyframes,
  evolutionSpinKeyframes,
  gridPixelOnScreen,
  type Evolution,
  type EvolutionTimeline,
} from './craft-evolution/craft-evolution';
import { ROLL_IN, rollDelays } from './roll-stagger/roll-stagger';

export const FX_NODE_LIMIT = 24;
export const ITEM_SIGN_LIMIT = 6;
export const ITEM_SIGN_PX: Readonly<Record<Fx['size'], number>> = {
  SMALL: 16,
  MEDIUM: 24,
  LARGE: 32,
};
const ITEM_SIGN = {
  durationMs: 360,
  keyframes: [
    { transform: 'scale(0.5)', opacity: 1 },
    { transform: 'scale(2)', opacity: 0 },
  ],
} as const;
export type SignTarget =
  { readonly kind: 'GRID'; readonly anchor: GridPoint } | { readonly kind: 'STORAGE' };
const COIN_SRC = 'assets/ui/icon-gold.webp';
const BACKPACK_GRID = '[data-testid="backpack-grid"]';
const FX_LAYER = '[data-testid="fx-layer"]';
const GOLD_ICON = '[data-testid="hud-gold-icon"]';
const GOLD_COUNT = '[data-testid="hud-gold-count"]';
const MONEY_TIN = '[data-testid="money-tin"]';
const SHOP_DOCK = '[data-testid="shop-dock"]';
const STORAGE_BOX = '[data-testid="storage-box"]';

function shopCard(slotIndex: ShopSlotIndex): string {
  return `${SHOP_DOCK} article[data-slot="${slotIndex}"]`;
}

function gridItem({ x, y }: GridPoint): string {
  return `[data-testid="backpack-item"][data-anchor="${x},${y}"]`;
}
function gridItemCells(anchor: GridPoint): string {
  return `${gridItem(anchor)} > [data-item-cell]`;
}

function originOf(origin: HeldOrigin): string {
  switch (origin.from) {
    case 'GRID':
      return gridItem(origin.anchor);
    case 'STORAGE':
      return `[data-testid="stored-entry"][data-instance-id="${origin.instanceId}"]`;
    case 'SHOP':
      return shopCard(origin.slotIndex);
  }
}

interface ScreenRect {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}
interface EvolutionSprite extends ScreenRect {
  readonly src: string;
  readonly transform: string;
}
interface EvolutionLanding {
  readonly centre: ScreenPoint;
  readonly cell: ScreenRect;
  readonly result: EvolutionSprite;
}

function wholePixels({ x, y }: ScreenPoint): ScreenPoint {
  return { x: Math.round(x), y: Math.round(y) };
}
function boundsOf(rects: readonly ScreenRect[]): ScreenRect {
  const left = Math.min(...rects.map((rect) => rect.left));
  const top = Math.min(...rects.map((rect) => rect.top));
  const right = Math.max(...rects.map((rect) => rect.left + rect.width));
  const bottom = Math.max(...rects.map((rect) => rect.top + rect.height));
  return { left, top, width: right - left, height: bottom - top };
}

export class ShopFx {
  private readonly document = inject(DOCUMENT);
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly injector = inject(Injector);
  private settling: Animation | undefined;
  private evolving: Animation[] = [];

  bought(price: number): void {
    if (this.reduced()) return;
    this.coins(this.find(GOLD_ICON), this.find(MONEY_TIN), price);
    this.bumpGold();
  }

  sold(refund: number): void {
    if (this.reduced()) return;
    this.coins(this.find(MONEY_TIN), this.find(GOLD_ICON), refund);
    this.bumpGold();
  }

  rewarded(goldBefore: number, goldAfter: number): void {
    if (this.reduced() || goldAfter <= goldBefore) return;
    this.afterRender(() => {
      this.coins(this.find(SHOP_DOCK), this.find(GOLD_ICON), goldAfter - goldBefore);
      this.find(GOLD_COUNT).animate([{ '--gold': `${goldBefore}` }, { '--gold': `${goldAfter}` }], {
        duration: GOLD_COUNT_MS,
        easing: 'ease-out',
      });
      this.bumpGold();
    });
  }

  evolved(evolutions: readonly Evolution[], timeline: EvolutionTimeline): void {
    if (this.reduced() || evolutions.length === 0) return;
    this.afterRender(() => {
      const grid = this.find(BACKPACK_GRID);
      const rect = grid.getBoundingClientRect();
      const origin = { x: rect.left + grid.clientLeft, y: rect.top + grid.clientTop };
      for (const { ghosts, target } of evolutions) {
        const landing = this.landing(origin, target);
        for (const { sprite, centre } of ghosts) {
          const start = gridPixelOnScreen(origin, centre);
          this.evolutionGhost(
            timeline,
            origin,
            sprite,
            wholePixels({ x: landing.centre.x - start.x, y: landing.centre.y - start.y }),
          );
        }
        this.evolutionFlash(timeline, landing.cell);
        this.evolutionResult(timeline, landing.result);
      }
    });
  }

  skipEvolution(): void {
    const playing = this.evolving;
    this.evolving = [];
    for (const animation of playing) animation.cancel();
  }

  rolled(slots: readonly ShopSlotIndex[]): void {
    if (this.reduced()) return;
    this.afterRender(() => {
      const skins = slots
        .map((slotIndex) => this.find(`${shopCard(slotIndex)} > .skin`))
        .sort((a, b) => a.getBoundingClientRect().left - b.getBoundingClientRect().left);
      const delays = rollDelays(skins.length);
      skins.forEach((skin, order) =>
        skin.animate([...ROLL_IN.keyframes], {
          duration: ROLL_IN.durationMs,
          delay: delays[order],
          easing: ROLL_IN.easing,
          fill: 'backwards',
        }),
      );
    });
  }
  dropped(feedback: DropFeedback): void {
    if (this.reduced()) return;
    this.afterRender(() => {
      switch (feedback.kind) {
        case 'LANDED':
          this.find(gridItem(feedback.anchor)).animate(SQUASH.keyframes, {
            duration: SQUASH.durationMs,
            easing: 'ease-out',
          });
          return;
        case 'RETURNED':
          this.find(originOf(feedback.origin)).animate(SHAKE.keyframes, {
            duration: SHAKE.durationMs,
          });
      }
    });
  }

  signed(fx: Fx, at: SignTarget): void {
    if (this.reduced()) return;
    this.afterRender(() => {
      const layer = this.find(FX_LAYER);
      const signs = layer.querySelectorAll('[data-fx="item-sign"]').length;
      if (layer.childElementCount >= FX_NODE_LIMIT || signs >= ITEM_SIGN_LIMIT) return;
      const centre = rectCentre(this.signRect(at));
      const px = ITEM_SIGN_PX[fx.size];
      const sign = this.document.createElement('div');
      sign.dataset['fx'] = 'item-sign';
      Object.assign(sign.style, {
        position: 'absolute',
        pointerEvents: 'none',
        left: `${centre.x - px / 2}px`,
        top: `${centre.y - px / 2}px`,
        width: `${px}px`,
        height: `${px}px`,
        backgroundColor: fx.color,
      });
      layer.append(sign);
      this.playOnce(sign, [...ITEM_SIGN.keyframes], {
        duration: ITEM_SIGN.durationMs,
        easing: 'ease-out',
      });
    });
  }
  turned(turner: () => Element | undefined): void {
    if (this.reduced()) return;
    this.afterRender(() =>
      turner()?.animate(TURN.keyframes, { duration: TURN.durationMs, easing: 'ease-out' }),
    );
  }

  tilted(tilter: Element | undefined, tilt: number): void {
    if (this.reduced() || tilter === undefined || tilt === 0) return;
    this.settling?.cancel();
    const { keyframes, ...timing } = tiltSettle(tilt);
    this.settling = tilter.animate(keyframes, timing);
  }

  private signRect(at: SignTarget): ScreenRect {
    if (at.kind === 'STORAGE') return this.find(STORAGE_BOX).getBoundingClientRect();
    const cells = this.document.querySelectorAll(gridItemCells(at.anchor));
    if (cells.length === 0) {
      throw new Error(`Shop FX item ${at.anchor.x},${at.anchor.y} has no cells on screen`);
    }
    return boundsOf([...cells].map((cell) => cell.getBoundingClientRect()));
  }
  private coins(from: Element, to: Element, amount: number): void {
    const layer = this.find(FX_LAYER);
    const start = rectCentre(from.getBoundingClientRect());
    const end = rectCentre(to.getBoundingClientRect());
    for (const { path, delayMs, durationMs } of coinFlights(start, end, amount)) {
      if (layer.childElementCount >= FX_NODE_LIMIT) return;
      const coin = this.document.createElement('img');
      Object.assign(coin, { src: COIN_SRC, alt: '', width: COIN_SIZE_PX, height: COIN_SIZE_PX });
      coin.className = 'fx-coin pixelated';
      coin.dataset['fx'] = 'coin';
      layer.append(coin);
      this.playOnce(
        coin,
        path.map(({ x, y }) => ({ transform: `translate(${x}px, ${y}px)`, opacity: 1 })),
        { duration: durationMs, delay: delayMs, easing: 'linear' },
      );
    }
  }

  private landing(origin: ScreenPoint, target: Evolution['target']): EvolutionLanding {
    if (target.kind === 'GRID') {
      const { cell, sprite } = target;
      return {
        centre: wholePixels(gridPixelOnScreen(origin, target.centre)),
        cell: {
          left: Math.round(origin.x + cell.left),
          top: Math.round(origin.y + cell.top),
          width: cell.width,
          height: cell.height,
        },
        result: {
          src: sprite.src,
          left: Math.round(origin.x + sprite.left),
          top: Math.round(origin.y + sprite.top),
          width: sprite.width,
          height: sprite.height,
          transform: sprite.transform,
        },
      };
    }
    const entry = this.find(
      `[data-testid="stored-entry"][data-instance-id="${target.instanceId}"]`,
    );
    const image = entry.querySelector('img');
    if (image === null) throw new Error(`stored entry ${target.instanceId} has no sprite`);
    const box = entry.getBoundingClientRect();
    const sprite = image.getBoundingClientRect();
    return {
      centre: wholePixels(rectCentre(box)),
      cell: {
        left: Math.round(box.left),
        top: Math.round(box.top),
        width: Math.round(box.width),
        height: Math.round(box.height),
      },
      result: {
        src: image.getAttribute('src') ?? '',
        left: Math.round(sprite.left),
        top: Math.round(sprite.top),
        width: Math.round(sprite.width),
        height: Math.round(sprite.height),
        transform: 'none',
      },
    };
  }

  private evolutionNode(kind: string, tag: 'div' | 'img'): HTMLElement | undefined {
    const layer = this.find(FX_LAYER);
    if (layer.childElementCount >= FX_NODE_LIMIT) return undefined;
    const node = this.document.createElement(tag);
    node.dataset['fx'] = kind;
    Object.assign(node.style, { position: 'absolute', pointerEvents: 'none' });
    layer.append(node);
    return node;
  }

  private evolutionGhost(
    timeline: EvolutionTimeline,
    origin: ScreenPoint,
    sprite: SpriteBox,
    slide: ScreenPoint,
  ): void {
    const ghost = this.evolutionNode('evolution-ghost', 'div');
    if (ghost === undefined) return;
    Object.assign(ghost.style, {
      left: `${Math.round(origin.x)}px`,
      top: `${Math.round(origin.y)}px`,
    });
    const image = this.document.createElement('img');
    Object.assign(image, { src: sprite.src, alt: '', width: sprite.width, height: sprite.height });
    image.className = 'pixelated absolute max-w-none';
    Object.assign(image.style, {
      left: `${sprite.left}px`,
      top: `${sprite.top}px`,
      transform: sprite.transform,
      filter: SILHOUETTE,
    });
    ghost.append(image);
    this.evolve(ghost, evolutionSlideKeyframes(slide), timeline.slide, {
      fill: 'backwards',
      last: true,
    });
  }

  private evolutionFlash(timeline: EvolutionTimeline, cell: ScreenRect): void {
    const flash = this.evolutionNode('evolution-flash', 'div');
    if (flash === undefined) return;
    Object.assign(flash.style, {
      left: `${cell.left}px`,
      top: `${cell.top}px`,
      width: `${cell.width}px`,
      height: `${cell.height}px`,
      backgroundColor: EVOLUTION_WHITE,
      opacity: '0',
    });
    this.evolve(flash, evolutionFlashKeyframes(timeline.flash), timeline.flash, {
      fill: 'none',
      last: true,
    });
  }

  private evolutionResult(timeline: EvolutionTimeline, result: EvolutionSprite): void {
    const node = this.evolutionNode('evolution-result', 'div');
    if (node === undefined) return;
    Object.assign(node.style, {
      left: `${result.left}px`,
      top: `${result.top}px`,
      width: `${result.width}px`,
      height: `${result.height}px`,
    });
    const image = this.document.createElement('img');
    Object.assign(image, { src: result.src, alt: '', width: result.width, height: result.height });
    image.className = 'pixelated absolute top-0 left-0 max-w-none';
    image.style.transform = result.transform;
    node.append(image);
    this.evolve(node, evolutionSpinKeyframes(), timeline.spin, { fill: 'backwards', last: false });
    this.evolve(node, evolutionColourKeyframes(), timeline.colour, {
      fill: 'backwards',
      last: true,
    });
  }

  private evolve(
    node: HTMLElement,
    keyframes: Keyframe[],
    { startMs, durationMs }: { readonly startMs: number; readonly durationMs: number },
    { fill, last }: { readonly fill: FillMode; readonly last: boolean },
  ): void {
    const animation = node.animate(keyframes, {
      delay: startMs,
      duration: durationMs,
      easing: 'linear',
      fill,
    });
    this.evolving.push(animation);
    animation.addEventListener('finish', () => {
      this.evolving = this.evolving.filter((playing) => playing !== animation);
    });
    animation.addEventListener('cancel', () => node.remove());
    if (last) animation.addEventListener('finish', () => node.remove());
  }

  private bumpGold(): void {
    this.find(GOLD_COUNT).animate([...GOLD_BUMP.keyframes], {
      duration: GOLD_BUMP.durationMs,
      easing: 'ease-out',
    });
  }

  private playOnce(node: Element, keyframes: Keyframe[], timing: KeyframeAnimationOptions): void {
    const animation = node.animate(keyframes, timing);
    animation.addEventListener('finish', () => node.remove());
    animation.addEventListener('cancel', () => node.remove());
  }

  private afterRender(play: () => void): void {
    afterNextRender(play, { injector: this.injector });
  }

  private find(selector: string): HTMLElement {
    const element = this.document.querySelector<HTMLElement>(selector);
    if (element === null) throw new Error(`Shop FX target ${selector} is not on screen`);
    return element;
  }
}
