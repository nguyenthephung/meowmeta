import { DOCUMENT, Injector, afterNextRender, inject } from '@angular/core';
import type { ShopSlotIndex } from '../../api/run-command';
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
} from './coin-flight/coin-flight';
import {
  CRAFT_FLASH,
  CRAFT_IMPACT,
  CRAFT_POP,
  CRAFT_SLIDE,
  type CraftBurst,
} from './craft-burst/craft-burst';
import { ROLL_IN, ROLL_OUT, rollDelays } from './roll-stagger/roll-stagger';

export const FX_NODE_LIMIT = 24;
const COIN_SRC = 'assets/ui/icon-gold.png';
const IMPACT_SRC = 'assets/ui/fx-impact.png';
const IMPACT_SIZE_PX = 32;
const BACKPACK_GRID = '[data-testid="backpack-grid"]';
const FX_LAYER = '[data-testid="fx-layer"]';
const GOLD_ICON = '[data-testid="hud-gold-icon"]';
const GOLD_COUNT = '[data-testid="hud-gold-count"]';
const SELL_ZONE = '[data-testid="sell-zone"]';
const SHOP_DOCK = '[data-testid="shop-dock"]';

function shopCard(slotIndex: ShopSlotIndex): string {
  return `${SHOP_DOCK} article[data-slot="${slotIndex}"]`;
}

function gridItem({ x, y }: GridPoint): string {
  return `[data-testid="backpack-item"][data-anchor="${x},${y}"]`;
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

function stripIdentity(root: Element): void {
  for (const element of [root, ...root.querySelectorAll('*')]) {
    for (const { name } of [...element.attributes]) {
      if (name === 'id' || name.startsWith('data-') || name.startsWith('aria-')) {
        element.removeAttribute(name);
      }
    }
  }
}

/**
 * Plays Shop micro-interactions on top of the live DOM. Nothing waits for them: every call returns at once, every
 * FX node ignores the pointer and removes itself when its animation ends, and under `prefers-reduced-motion: reduce`
 * every call does nothing.
 */
export class ShopFx {
  private readonly document = inject(DOCUMENT);
  private readonly reduced = inject(REDUCED_MOTION);
  private readonly injector = inject(Injector);
  private settling: Animation | undefined;

  bought(slotIndex: ShopSlotIndex, price: number): void {
    if (this.reduced()) return;
    this.coins(this.find(GOLD_ICON), this.find(shopCard(slotIndex)), price);
    this.bumpGold();
  }

  sold(refund: number): void {
    if (this.reduced()) return;
    this.coins(this.find(SELL_ZONE), this.find(GOLD_ICON), refund);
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

  crafted(bursts: readonly CraftBurst[]): void {
    if (this.reduced() || bursts.length === 0) return;
    this.afterRender(() => {
      const grid = this.find(BACKPACK_GRID);
      const rect = grid.getBoundingClientRect();
      const origin = { x: rect.left + grid.clientLeft, y: rect.top + grid.clientTop };
      for (const { ghosts, target } of bursts) {
        const result = this.find(
          target.kind === 'GRID'
            ? gridItem(target.anchor)
            : `[data-testid="stored-entry"][data-instance-id="${target.instanceId}"]`,
        );
        const end =
          target.kind === 'GRID'
            ? {
                x: Math.round(origin.x + target.centre.x),
                y: Math.round(origin.y + target.centre.y),
              }
            : rectCentre(result.getBoundingClientRect());
        for (const { sprite, centre } of ghosts) {
          this.craftGhost(origin, sprite, {
            x: Math.round(end.x - origin.x - centre.x),
            y: Math.round(end.y - origin.y - centre.y),
          });
        }
        this.craftImpact(end);
        result.animate([...CRAFT_POP.keyframes], {
          delay: CRAFT_POP.delayMs,
          duration: CRAFT_POP.durationMs,
          easing: 'ease-out',
          fill: 'backwards',
        });
      }
    });
  }
  rolled(slots: readonly ShopSlotIndex[]): void {
    if (this.reduced()) return;
    const delays = rollDelays(slots.length);
    const layer = this.find(FX_LAYER);
    slots.forEach((slotIndex, order) => {
      if (layer.childElementCount >= FX_NODE_LIMIT) return;
      const card = this.find(shopCard(slotIndex));
      const { left, top, width, height } = card.getBoundingClientRect();
      const ghost = card.cloneNode(true);
      if (!(ghost instanceof HTMLElement)) throw new Error('a Shop card clones to an HTMLElement');
      stripIdentity(ghost);
      ghost.inert = true;
      ghost.setAttribute('aria-hidden', 'true');
      ghost.dataset['fx'] = 'roll-out';
      Object.assign(ghost.style, {
        position: 'absolute',
        left: `${Math.round(left)}px`,
        top: `${Math.round(top)}px`,
        width: `${width}px`,
        height: `${height}px`,
        margin: '0',
        transform: 'none',
        pointerEvents: 'none',
      });
      layer.append(ghost);
      this.playOnce(ghost, [...ROLL_OUT.keyframes], {
        duration: ROLL_OUT.durationMs,
        delay: delays[order],
        easing: ROLL_OUT.easing,
        fill: 'backwards',
      });
    });
    this.afterRender(() =>
      slots.forEach((slotIndex, order) =>
        this.find(shopCard(slotIndex)).animate([...ROLL_IN.keyframes], {
          duration: ROLL_IN.durationMs,
          delay: delays[order],
          easing: ROLL_IN.easing,
          fill: 'backwards',
        }),
      ),
    );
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

  private craftGhost(
    origin: { readonly x: number; readonly y: number },
    sprite: SpriteBox,
    slide: { readonly x: number; readonly y: number },
  ): void {
    const layer = this.find(FX_LAYER);
    if (layer.childElementCount >= FX_NODE_LIMIT) return;
    const ghost = this.document.createElement('div');
    ghost.dataset['fx'] = 'craft-ghost';
    Object.assign(ghost.style, {
      position: 'absolute',
      left: `${Math.round(origin.x)}px`,
      top: `${Math.round(origin.y)}px`,
      pointerEvents: 'none',
    });
    const image = this.document.createElement('img');
    Object.assign(image, { src: sprite.src, alt: '', width: sprite.width, height: sprite.height });
    image.className = 'pixelated absolute max-w-none';
    Object.assign(image.style, {
      left: `${sprite.left}px`,
      top: `${sprite.top}px`,
      transform: sprite.transform,
    });
    ghost.append(image);
    layer.append(ghost);
    ghost.animate([...CRAFT_FLASH.keyframes], { duration: CRAFT_FLASH.durationMs });
    this.playOnce(
      ghost,
      [
        { transform: 'translate(0px, 0px)' },
        { transform: `translate(${slide.x}px, ${slide.y}px)` },
      ],
      {
        delay: CRAFT_SLIDE.delayMs,
        duration: CRAFT_SLIDE.durationMs,
        easing: 'ease-in',
        fill: 'backwards',
      },
    );
  }
  private craftImpact(at: { readonly x: number; readonly y: number }): void {
    const layer = this.find(FX_LAYER);
    if (layer.childElementCount >= FX_NODE_LIMIT) return;
    const spark = this.document.createElement('img');
    Object.assign(spark, {
      src: IMPACT_SRC,
      alt: '',
      width: IMPACT_SIZE_PX,
      height: IMPACT_SIZE_PX,
    });
    spark.className = 'pixelated';
    spark.dataset['fx'] = 'craft-impact';
    Object.assign(spark.style, {
      position: 'absolute',
      left: `${at.x - IMPACT_SIZE_PX / 2}px`,
      top: `${at.y - IMPACT_SIZE_PX / 2}px`,
      opacity: '0',
      pointerEvents: 'none',
    });
    layer.append(spark);
    this.playOnce(spark, [...CRAFT_IMPACT.keyframes], {
      delay: CRAFT_IMPACT.delayMs,
      duration: CRAFT_IMPACT.durationMs,
      easing: 'linear',
    });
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
