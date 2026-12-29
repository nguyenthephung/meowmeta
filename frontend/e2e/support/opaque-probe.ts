export interface ProbeRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}
export interface OpaqueWatch {
  readonly name: string;
  readonly from: number;
  readonly to: number;
  readonly region: ProbeRect;
}
export interface OpaqueReading {
  readonly frames: number;
  readonly region: number;
  readonly whole: number;
  readonly ticks: number;
}
interface OpaqueProbe {
  watches: OpaqueWatch[];
  readings: Record<string, OpaqueReading>;
  palette: string[];
  canvasFrames: number;
  offPalette: string[];
}
declare global {
  interface Window {
    opaqueProbe: OpaqueProbe;
  }
}
/**
 * Each animation frame whose replay tick falls in a watch, composes the VFX canvas and every
 * `img[data-fx]` node of the arena onto a 1280×720 scratch canvas and records the largest count
 * of pixels with alpha > 0, inside the watch region and over the whole stage. When `palette` is
 * set, every pixel of the VFX canvas itself must be transparent or an opaque palette colour;
 * the first offenders are kept in `offPalette`.
 */
export function installOpaqueProbe(): void {
  const probe: OpaqueProbe = {
    watches: [],
    readings: {},
    palette: [],
    canvasFrames: 0,
    offPalette: [],
  };
  const seenTicks: Record<string, Set<number>> = {};
  const MAX_OFFENDERS = 8;
  const checkPalette = (canvas: HTMLCanvasElement, tick: number) => {
    const context = canvas.getContext('2d');
    if (context === null) return;
    const allowed = new Set(probe.palette.map((hex) => Number.parseInt(hex.slice(1), 16)));
    const { data } = context.getImageData(0, 0, canvas.width, canvas.height);
    probe.canvasFrames += 1;
    for (let i = 0; i < data.length && probe.offPalette.length < MAX_OFFENDERS; i += 4) {
      const alpha = data[i + 3] ?? 0;
      if (alpha === 0) continue;
      const rgb = ((data[i] ?? 0) << 16) | ((data[i + 1] ?? 0) << 8) | (data[i + 2] ?? 0);
      if (alpha === 255 && allowed.has(rgb)) continue;
      const pixel = i / 4;
      probe.offPalette.push(
        `tick ${tick} (${pixel % canvas.width}, ${Math.floor(pixel / canvas.width)}) #${rgb.toString(16).padStart(6, '0')} alpha ${alpha}`,
      );
    }
  };
  window.opaqueProbe = probe;
  const scratch = new OffscreenCanvas(1280, 720).getContext('2d', { willReadFrequently: true });
  if (scratch === null) throw new Error('no 2D context for the opaque probe');
  scratch.imageSmoothingEnabled = false;
  const sample = () => {
    requestAnimationFrame(sample);
    const arena = document.querySelector('[data-testid="arena-screen"]');
    const canvas = document.querySelector('[data-testid="vfx-canvas"]');
    if (arena === null || !(canvas instanceof HTMLCanvasElement)) return;
    const tick = Number(arena.getAttribute('data-tick'));
    const active = probe.watches.filter(({ from, to }) => tick >= from && tick <= to);
    if (active.length === 0) return;
    if (probe.palette.length > 0) checkPalette(canvas, tick);
    const origin = arena.getBoundingClientRect();
    scratch.clearRect(0, 0, 1280, 720);
    scratch.drawImage(canvas, 0, 0);
    for (const node of arena.querySelectorAll('img[data-fx]')) {
      if (!(node instanceof HTMLImageElement) || !node.complete) continue;
      const box = node.getBoundingClientRect();
      const degrees = Number(/rotate\((-?\d+)deg\)/.exec(node.style.transform)?.[1] ?? 0);
      scratch.save();
      scratch.globalAlpha = Number(getComputedStyle(node).opacity);
      scratch.translate(box.x - origin.x + box.width / 2, box.y - origin.y + box.height / 2);
      scratch.rotate((degrees * Math.PI) / 180);
      scratch.drawImage(node, -node.width / 2, -node.height / 2, node.width, node.height);
      scratch.restore();
    }
    const { data } = scratch.getImageData(0, 0, 1280, 720);
    let whole = 0;
    const inRegion = active.map(() => 0);
    for (let i = 3, pixel = 0; i < data.length; i += 4, pixel++) {
      if ((data[i] ?? 0) === 0) continue;
      whole++;
      const x = pixel % 1280;
      const y = Math.floor(pixel / 1280);
      active.forEach(({ region }, k) => {
        if (
          x >= region.x &&
          x < region.x + region.width &&
          y >= region.y &&
          y < region.y + region.height
        ) {
          inRegion[k] = (inRegion[k] ?? 0) + 1;
        }
      });
    }
    active.forEach(({ name }, k) => {
      const seen = probe.readings[name] ?? { frames: 0, region: 0, whole: 0, ticks: 0 };
      const ticks = (seenTicks[name] ??= new Set());
      ticks.add(tick);
      probe.readings[name] = {
        frames: seen.frames + 1,
        region: Math.max(seen.region, inRegion[k] ?? 0),
        whole: Math.max(seen.whole, whole),
        ticks: ticks.size,
      };
    });
  };
  requestAnimationFrame(sample);
}
