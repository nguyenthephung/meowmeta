import type { Rotation } from '../../api/contract';
import type { SpriteSrc } from '../../shop/piece-style';
import type { EndesgaColor } from './particle';
export interface SpriteRef {
  readonly src: SpriteSrc;
  readonly rotation: Rotation;
  readonly width: number;
  readonly height: number;
}
export interface OpaqueBlock {
  readonly x: number;
  readonly y: number;
}
export interface SpriteCopy {
  readonly solid: CanvasImageSource;
  readonly blocks: readonly OpaqueBlock[];
  silhouette(color: EndesgaColor): CanvasImageSource;
}
const CHANNELS = 4;
const ALPHA = 3;
const OPAQUE = 255;
const OPAQUE_FROM_ALPHA = 128;
const OUTLINE_INK: EndesgaColor = '#181425';
type Rgb = readonly [red: number, green: number, blue: number];
function rgbOf(color: EndesgaColor): Rgb {
  const value = Number.parseInt(color.slice(1), 16);
  return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}
/** Sprite pixels with alpha 0 or 255, and the #000000 outline of `tools/pixelize.py` recoloured to Endesga #181425. */
export function solidPixels(rgba: Uint8ClampedArray): Uint8ClampedArray<ArrayBuffer> {
  const solid = new Uint8ClampedArray(rgba.length);
  const [inkRed, inkGreen, inkBlue] = rgbOf(OUTLINE_INK);
  for (let at = 0; at < rgba.length; at += CHANNELS) {
    if (rgba[at + ALPHA] < OPAQUE_FROM_ALPHA) continue;
    const black = rgba[at] === 0 && rgba[at + 1] === 0 && rgba[at + 2] === 0;
    solid[at] = black ? inkRed : rgba[at];
    solid[at + 1] = black ? inkGreen : rgba[at + 1];
    solid[at + 2] = black ? inkBlue : rgba[at + 2];
    solid[at + ALPHA] = OPAQUE;
  }
  return solid;
}
/** Every opaque pixel of a solid sprite in one colour. */
export function tintedPixels(
  solid: Uint8ClampedArray,
  color: EndesgaColor,
): Uint8ClampedArray<ArrayBuffer> {
  const tinted = new Uint8ClampedArray(solid.length);
  const [red, green, blue] = rgbOf(color);
  for (let at = 0; at < solid.length; at += CHANNELS) {
    if (solid[at + ALPHA] !== OPAQUE) continue;
    tinted[at] = red;
    tinted[at + 1] = green;
    tinted[at + 2] = blue;
    tinted[at + ALPHA] = OPAQUE;
  }
  return tinted;
}
/** Top-left corners of the `size`×`size` grid blocks of a solid sprite that have no transparent pixel. */
export function opaqueBlocks(
  solid: Uint8ClampedArray,
  width: number,
  height: number,
  size: number,
): OpaqueBlock[] {
  const blocks: OpaqueBlock[] = [];
  for (let y = 0; y + size <= height; y += size) {
    for (let x = 0; x + size <= width; x += size) {
      let filled = true;
      for (let dy = 0; dy < size && filled; dy++) {
        for (let dx = 0; dx < size && filled; dx++) {
          filled = solid[((y + dy) * width + x + dx) * CHANNELS + ALPHA] === OPAQUE;
        }
      }
      if (filled) blocks.push({ x, y });
    }
  }
  return blocks;
}
function scratch(width: number, height: number): CanvasRenderingContext2D {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext('2d', { willReadFrequently: true });
  if (context === null) throw new Error('no 2D context for a sprite copy');
  context.imageSmoothingEnabled = false;
  return context;
}
function copyOf(image: HTMLImageElement, ref: SpriteRef, blockPx: number): SpriteCopy {
  const { width, height, rotation } = ref;
  const quarterTurned = rotation === 90 || rotation === 270;
  const [drawnWidth, drawnHeight] = quarterTurned ? [height, width] : [width, height];
  const context = scratch(width, height);
  context.translate(width / 2, height / 2);
  context.rotate((rotation * Math.PI) / 180);
  context.drawImage(image, -drawnWidth / 2, -drawnHeight / 2, drawnWidth, drawnHeight);
  const solid = solidPixels(context.getImageData(0, 0, width, height).data);
  context.putImageData(new ImageData(solid, width, height), 0, 0);
  const silhouettes = new Map<EndesgaColor, HTMLCanvasElement>();
  return {
    solid: context.canvas,
    blocks: opaqueBlocks(solid, width, height, blockPx),
    silhouette(color) {
      const known = silhouettes.get(color);
      if (known !== undefined) return known;
      const tinted = scratch(width, height);
      tinted.putImageData(new ImageData(tintedPixels(solid, color), width, height), 0, 0);
      silhouettes.set(color, tinted.canvas);
      return tinted.canvas;
    },
  };
}
/** Canvas-ready copies of item sprites, one per sprite and rotation; a sprite still decoding has no copy yet. */
export class SpriteCopies {
  private readonly copies = new Map<string, SpriteCopy | 'DECODING'>();
  constructor(private readonly blockPx: number) {}
  ready(ref: SpriteRef): SpriteCopy | undefined {
    const key = `${ref.src}@${ref.rotation}`;
    const known = this.copies.get(key);
    if (known !== undefined) return known === 'DECODING' ? undefined : known;
    this.copies.set(key, 'DECODING');
    const image = new Image();
    image.addEventListener('load', () => this.copies.set(key, copyOf(image, ref, this.blockPx)), {
      once: true,
    });
    image.src = ref.src;
    return undefined;
  }
}
