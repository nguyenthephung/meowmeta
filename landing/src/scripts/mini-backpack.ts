import type { SoundController } from './audio-merchant';

const GRID_COLS = 7;
const GRID_ROWS = 5;
const SVG_CELL = 64;
const STAR_POINTS =
  '0,-18 5.2,-6.8 17.5,-5.7 8.2,2.8 10.8,14.8 0,8.5 -10.8,14.8 -8.2,2.8 -17.5,-5.7 -5.2,-6.8';

type Rotation = 0 | 90 | 180 | 270;
type Tag = 'CAT' | 'WEAPON' | 'FOOD';

interface Offset {
  readonly dx: number;
  readonly dy: number;
}

interface GridPoint {
  readonly x: number;
  readonly y: number;
}

interface StarSlot extends Offset {
  readonly accepts: readonly Tag[];
}

interface RealItemDef {
  readonly code: 'POP_CAT' | 'BIRD_EYE_CHILI' | 'SPICY_BANH_MI';
  readonly name: string;
  readonly src: string;
  readonly tags: readonly Tag[];
  readonly cells: readonly Offset[];
  readonly starSlots: readonly StarSlot[];
  readonly initialAnchor: GridPoint;
  readonly initialRotation: Rotation;
}

interface PlacedItem {
  readonly def: RealItemDef;
  anchor: GridPoint;
  rotation: Rotation;
}

interface HeldItem {
  readonly code: RealItemDef['code'];
  readonly fromAnchor: GridPoint;
  readonly fromRotation: Rotation;
  readonly touchLiftY: number;
  rotation: Rotation;
  clientX: number;
  clientY: number;
  grabColOffset: number;
  grabRowOffset: number;
  moved: boolean;
}

const OPEN_CELLS = new Set<string>([
  '1,1', '2,1', '3,1', '4,1',
  '1,2', '2,2', '3,2', '4,2',
  '1,3', '2,3', '3,3', '4,3',
  '5,1', '6,1',
  '5,2', '6,2',
]);

const REAL_ITEMS: readonly RealItemDef[] = [
  {
    code: 'POP_CAT',
    name: 'Pop Cat',
    src: '/assets/items/POP_CAT.png',
    tags: ['CAT', 'WEAPON'],
    cells: [
      { dx: 0, dy: 0 },
      { dx: 0, dy: 1 },
    ],
    starSlots: [
      { dx: -1, dy: 0, accepts: ['FOOD'] },
      { dx: 1, dy: 0, accepts: ['FOOD'] },
      { dx: -1, dy: 1, accepts: ['FOOD'] },
      { dx: 1, dy: 1, accepts: ['FOOD'] },
    ],
    initialAnchor: { x: 2, y: 1 },
    initialRotation: 0,
  },
  {
    code: 'BIRD_EYE_CHILI',
    name: 'Ớt Chỉ Thiên',
    src: '/assets/items/BIRD_EYE_CHILI.png',
    tags: ['FOOD'],
    cells: [{ dx: 0, dy: 0 }],
    starSlots: [],
    initialAnchor: { x: 5, y: 1 },
    initialRotation: 0,
  },
  {
    code: 'SPICY_BANH_MI',
    name: 'Bánh Mì Siêu Cay',
    src: '/assets/items/SPICY_BANH_MI.png',
    tags: ['FOOD'],
    cells: [
      { dx: 0, dy: 0 },
      { dx: 1, dy: 0 },
    ],
    starSlots: [],
    initialAnchor: { x: 2, y: 3 },
    initialRotation: 0,
  },
];

const NEXT_ROTATION: Readonly<Record<Rotation, Rotation>> = {
  0: 90,
  90: 180,
  180: 270,
  270: 0,
};

function turnOffset(offset: Offset, rotation: Rotation): Offset {
  const turns = rotation / 90;
  let { dx, dy } = offset;
  for (let i = 0; i < turns; i += 1) {
    [dx, dy] = [-dy, dx];
  }
  return { dx, dy };
}

function minCorner(cells: readonly Offset[]): Offset {
  return {
    dx: Math.min(...cells.map((c) => c.dx)),
    dy: Math.min(...cells.map((c) => c.dy)),
  };
}

function rotateCells(cells: readonly Offset[], rotation: Rotation): Offset[] {
  const turned = cells.map((c) => turnOffset(c, rotation));
  const shift = minCorner(turned);
  return turned.map((c) => ({ dx: c.dx - shift.dx, dy: c.dy - shift.dy }));
}

function carryStar(cells: readonly Offset[], slot: Offset, rotation: Rotation): Offset {
  const turnedCells = cells.map((c) => turnOffset(c, rotation));
  const shift = minCorner(turnedCells);
  const turnedSlot = turnOffset(slot, rotation);
  return { dx: turnedSlot.dx - shift.dx, dy: turnedSlot.dy - shift.dy };
}

function footprintOf(cells: readonly Offset[]): { cols: number; rows: number } {
  return {
    cols: Math.max(...cells.map((c) => c.dx)) + 1,
    rows: Math.max(...cells.map((c) => c.dy)) + 1,
  };
}

function placedCellsOf(def: RealItemDef, anchor: GridPoint, rotation: Rotation): GridPoint[] {
  return rotateCells(def.cells, rotation).map(({ dx, dy }) => ({
    x: anchor.x + dx,
    y: anchor.y + dy,
  }));
}

function placedStarsOf(
  def: RealItemDef,
  anchor: GridPoint,
  rotation: Rotation,
): { x: number; y: number; accepts: readonly Tag[] }[] {
  return def.starSlots
    .map((slot) => {
      const carried = carryStar(def.cells, slot, rotation);
      return { x: anchor.x + carried.dx, y: anchor.y + carried.dy, accepts: slot.accepts };
    })
    .filter((pt) => pt.x >= 0 && pt.x < GRID_COLS && pt.y >= 0 && pt.y < GRID_ROWS);
}

function areCellsAdjacent(a: readonly GridPoint[], b: readonly GridPoint[]): boolean {
  for (const ca of a) {
    for (const cb of b) {
      if (Math.abs(ca.x - cb.x) + Math.abs(ca.y - cb.y) === 1) {
        return true;
      }
    }
  }
  return false;
}

function centerOfCells(cells: readonly GridPoint[]): { x: number; y: number } {
  const minX = Math.min(...cells.map((c) => c.x));
  const maxX = Math.max(...cells.map((c) => c.x));
  const minY = Math.min(...cells.map((c) => c.y));
  const maxY = Math.max(...cells.map((c) => c.y));
  return { x: (minX + maxX + 1) / 2, y: (minY + maxY + 1) / 2 };
}

function isRecipePair(a: RealItemDef['code'], b: RealItemDef['code']): boolean {
  return (
    (a === 'POP_CAT' && b === 'BIRD_EYE_CHILI') || (a === 'BIRD_EYE_CHILI' && b === 'POP_CAT')
  );
}

function spriteBoxPx(
  def: RealItemDef,
  anchor: GridPoint,
  rotation: Rotation,
  cellPx: number,
): { left: number; top: number; width: number; height: number } {
  const { cols, rows } = footprintOf(def.cells);
  const width = cols * cellPx;
  const height = rows * cellPx;
  const quarterTurned = rotation === 90 || rotation === 270;
  const turnedW = quarterTurned ? height : width;
  const turnedH = quarterTurned ? width : height;
  return {
    left: anchor.x * cellPx + (turnedW - width) / 2,
    top: anchor.y * cellPx + (turnedH - height) / 2,
    width,
    height,
  };
}

export interface MiniBackpackHandle {
  setSandboxActive: (active: boolean) => void;
}

export function initMiniBackpack(
  sound: SoundController,
  onModeChange: (isSandbox: boolean) => void,
): MiniBackpackHandle {
  const diveView = document.querySelector<HTMLElement>('[data-dive-view]');
  const sandboxView = document.querySelector<HTMLElement>('[data-sandbox-view]');
  const modeButtons = Array.from(document.querySelectorAll<HTMLButtonElement>('[data-mode-btn]'));
  const phasePill = document.querySelector<HTMLElement>('[data-dive-phase-pill]');

  const gridEl = document.querySelector<HTMLElement>('[data-mini-grid]');
  const piecesLayer = document.querySelector<HTMLElement>('[data-mini-pieces-layer]');
  const svgLayer = document.querySelector<SVGSVGElement>('[data-mini-svg-layer]');
  const lockLayer = document.querySelector<HTMLElement>('[data-mini-lock-layer]');
  const ghostLayer = document.querySelector<HTMLElement>('[data-mini-ghost-layer]');

  const rotateBtn = document.querySelector<HTMLButtonElement>('[data-mini-rotate]');
  const resetBtn = document.querySelector<HTMLButtonElement>('[data-mini-reset]');
  const selectedLabel = document.querySelector<HTMLElement>('[data-mini-selected]');
  const starCountEl = document.querySelector<HTMLElement>('[data-mini-star-count]');
  const recipeStateEl = document.querySelector<HTMLElement>('[data-mini-recipe-state]');
  const statusBox = document.querySelector<HTMLElement>('[data-mini-status-box]');
  const craftIcon = document.querySelector<HTMLImageElement>('[data-mini-craft-icon]');

  if (!diveView || !sandboxView || !gridEl || !piecesLayer || !svgLayer || !lockLayer || !ghostLayer) {
    return { setSandboxActive: () => {} };
  }

  let isSandbox = false;
  let selectedCode: RealItemDef['code'] = 'BIRD_EYE_CHILI';
  let hoveredCode: RealItemDef['code'] | null = null;
  let held: HeldItem | null = null;
  let recipeLocked = false;
  let wasCrafted = false;

  const floatingEl = document.createElement('div');
  floatingEl.className = 'pointer-events-none fixed top-0 left-0 z-[70] hidden';
  document.body.appendChild(floatingEl);

  const items: PlacedItem[] = REAL_ITEMS.map((def) => ({
    def,
    anchor: { ...def.initialAnchor },
    rotation: def.initialRotation,
  }));

  const findItem = (code: RealItemDef['code']): PlacedItem =>
    items.find((it) => it.def.code === code) ?? items[0];

  const getCellPx = (): number => gridEl.clientWidth / GRID_COLS || SVG_CELL;

  const cellAtClient = (clientX: number, clientY: number): GridPoint | null => {
    const rect = gridEl.getBoundingClientRect();
    const x = Math.floor(((clientX - rect.left) / rect.width) * GRID_COLS);
    const y = Math.floor(((clientY - rect.top) / rect.height) * GRID_ROWS);
    if (x < 0 || x >= GRID_COLS || y < 0 || y >= GRID_ROWS) {
      return null;
    }
    return { x, y };
  };

  const anchorForHeld = (h: HeldItem): GridPoint | null => {
    const rect = gridEl.getBoundingClientRect();
    const cellW = rect.width / GRID_COLS;
    const cellH = rect.height / GRID_ROWS;
    if (
      h.clientX < rect.left - cellW * 0.5 ||
      h.clientX > rect.right + cellW * 0.5 ||
      h.clientY < rect.top - cellH * 0.5 ||
      h.clientY > rect.bottom + cellH * 0.5
    ) {
      return null;
    }
    const item = findItem(h.code);
    const rotated = rotateCells(item.def.cells, h.rotation);
    const { cols, rows } = footprintOf(rotated);
    const x = Math.round((h.clientX - rect.left) / cellW - cols / 2);
    const y = Math.round((h.clientY - rect.top) / cellH - rows / 2);
    return { x, y };
  };

  const canPlace = (
    code: RealItemDef['code'],
    anchor: GridPoint,
    rotation: Rotation,
  ): boolean => {
    const target = findItem(code);
    const cells = placedCellsOf(target.def, anchor, rotation);
    for (const c of cells) {
      if (!OPEN_CELLS.has(`${c.x},${c.y}`)) {
        return false;
      }
    }
    const wanted = new Set(cells.map((c) => `${c.x},${c.y}`));
    for (const other of items) {
      if (other.def.code === code) {
        continue;
      }
      for (const oc of placedCellsOf(other.def, other.anchor, other.rotation)) {
        if (wanted.has(`${oc.x},${oc.y}`)) {
          return false;
        }
      }
    }
    return true;
  };

  const updateFloatingSprite = (): void => {
    if (!held) {
      floatingEl.classList.add('hidden');
      gridEl.classList.remove('mm-cursor-grab');
      return;
    }
    gridEl.classList.add('mm-cursor-grab');
    const item = findItem(held.code);
    const cellPx = getCellPx();
    const { cols, rows } = footprintOf(item.def.cells);
    const w = cols * cellPx;
    const h = rows * cellPx;

    floatingEl.classList.remove('hidden');
    floatingEl.style.transform = `translate3d(${held.clientX - w / 2}px, ${held.clientY - h / 2 - held.touchLiftY}px, 0)`;
    floatingEl.innerHTML = `<img src="${item.def.src}" alt="" width="${w}" height="${h}" class="pixelated mm-held-lift block" style="width:${w}px;height:${h}px;transform:rotate(${held.rotation}deg);" />`;
  };

  const render = (): void => {
    const cellPx = getCellPx();
    piecesLayer.innerHTML = '';
    svgLayer.innerHTML = '';
    lockLayer.innerHTML = '';
    ghostLayer.innerHTML = '';

    const boardItems = held ? items.filter((i) => i.def.code !== held?.code) : items;
    const cellOccupant = new Map<string, PlacedItem>();
    for (const item of boardItems) {
      for (const c of placedCellsOf(item.def, item.anchor, item.rotation)) {
        cellOccupant.set(`${c.x},${c.y}`, item);
      }
    }

    const heldGhostAnchor = held ? anchorForHeld(held) : null;
    const heldGhostValid =
      held && heldGhostAnchor ? canPlace(held.code, heldGhostAnchor, held.rotation) : false;
    const heldGhostCells =
      held && heldGhostAnchor
        ? placedCellsOf(findItem(held.code).def, heldGhostAnchor, held.rotation)
        : [];

    for (const item of boardItems) {
      const box = spriteBoxPx(item.def, item.anchor, item.rotation, cellPx);
      const isCraftPartner = Boolean(held && isRecipePair(held.code, item.def.code));
      const isSelected = !held && item.def.code === selectedCode;

      const wrap = document.createElement('div');
      wrap.className = 'pointer-events-none absolute inset-0';

      const img = document.createElement('img');
      img.src = item.def.src;
      img.alt = item.def.name;
      img.draggable = false;
      img.style.left = `${box.left}px`;
      img.style.top = `${box.top}px`;
      img.style.width = `${box.width}px`;
      img.style.height = `${box.height}px`;
      img.style.transform = `rotate(${item.rotation}deg)`;
      img.className = `pixelated absolute max-w-none transition-transform duration-100 ${
        isCraftPartner
          ? 'mm-craft-hint-gold'
          : isSelected
            ? 'mm-craft-hint-cyan'
            : 'mm-item-outline'
      }`;
      wrap.appendChild(img);

      if (isCraftPartner) {
        const rotated = rotateCells(item.def.cells, item.rotation);
        const { cols } = footprintOf(rotated);
        const badge = document.createElement('span');
        badge.textContent = '✦';
        badge.className =
          'pointer-events-none absolute z-20 rounded bg-[#181425] px-1 font-pixel text-xs text-gold-400';
        badge.style.left = `${(item.anchor.x + cols) * cellPx - 16}px`;
        badge.style.top = `${item.anchor.y * cellPx + 2}px`;
        wrap.appendChild(badge);
      }

      piecesLayer.appendChild(wrap);
    }

    const svgParts: string[] = [];
    const popCat = findItem('POP_CAT');
    const chili = findItem('BIRD_EYE_CHILI');

    const popCatActiveAnchor =
      held && held.code === 'POP_CAT' && heldGhostAnchor && heldGhostValid
        ? heldGhostAnchor
        : held?.code === 'POP_CAT'
          ? null
          : popCat.anchor;
    const popCatActiveRot = held?.code === 'POP_CAT' ? held.rotation : popCat.rotation;

    let litStars = 0;
    const heldDef = held ? findItem(held.code).def : null;
    const showStars =
      hoveredCode === 'POP_CAT' ||
      selectedCode === 'POP_CAT' ||
      Boolean(heldDef && (heldDef.code === 'POP_CAT' || heldDef.tags.includes('FOOD'))) ||
      true;

    if (popCatActiveAnchor && showStars) {
      const stars = placedStarsOf(popCat.def, popCatActiveAnchor, popCatActiveRot);
      const holdingFood = Boolean(heldDef && heldDef.tags.includes('FOOD'));
      const ghostCellSet = new Set(heldGhostCells.map((c) => `${c.x},${c.y}`));
      const matchedItems = new Set<RealItemDef['code']>();

      for (const star of stars) {
        const occupant = cellOccupant.get(`${star.x},${star.y}`);
        const matchingBoardCode =
          occupant && occupant.def.tags.some((t) => star.accepts.includes(t))
            ? occupant.def.code
            : null;
        const matchingGhostCode =
          holdingFood && heldGhostValid && ghostCellSet.has(`${star.x},${star.y}`) && heldDef
            ? heldDef.code
            : null;
        const matchCode = matchingBoardCode ?? matchingGhostCode;

        let state: 'lit' | 'deduped' | 'incoming' | 'idle' = 'idle';
        if (matchCode) {
          if (matchedItems.has(matchCode)) {
            state = 'deduped';
          } else {
            matchedItems.add(matchCode);
            state = 'lit';
            litStars += 1;
          }
        } else if (holdingFood) {
          state = 'incoming';
        }

        const cx = star.x * SVG_CELL + SVG_CELL / 2;
        const cy = star.y * SVG_CELL + SVG_CELL / 2;

        if (state === 'lit') {
          svgParts.push(
            `<g transform="translate(${cx},${cy})" class="mm-star-lit-glow"><polygon points="${STAR_POINTS}" class="mm-star-outline" /></g>`,
          );
        } else if (state === 'deduped') {
          svgParts.push(
            `<g transform="translate(${cx},${cy})"><polygon points="${STAR_POINTS}" class="mm-star-deduped" /></g>`,
          );
        } else if (state === 'incoming') {
          svgParts.push(
            `<g transform="translate(${cx},${cy})" class="mm-star-incoming-glow"><polygon points="${STAR_POINTS}" class="mm-star-incoming" /></g>`,
          );
        } else {
          svgParts.push(
            `<g transform="translate(${cx},${cy})"><polygon points="${STAR_POINTS}" class="mm-star-idle-halo" /><polygon points="${STAR_POINTS}" class="mm-star-idle-dash" /></g>`,
          );
        }
      }
    }

    let isCraftedNow = false;
    if (held && heldGhostValid && heldGhostAnchor) {
      const partnerCode = held.code === 'POP_CAT' ? 'BIRD_EYE_CHILI' : held.code === 'BIRD_EYE_CHILI' ? 'POP_CAT' : null;
      if (partnerCode) {
        const partner = findItem(partnerCode);
        const partnerCells = placedCellsOf(partner.def, partner.anchor, partner.rotation);
        if (areCellsAdjacent(heldGhostCells, partnerCells)) {
          const from = centerOfCells(heldGhostCells);
          const to = centerOfCells(partnerCells);
          svgParts.push(
            `<line x1="${from.x * SVG_CELL}" y1="${from.y * SVG_CELL}" x2="${to.x * SVG_CELL}" y2="${to.y * SVG_CELL}" stroke="#feae34" stroke-width="4" stroke-linecap="round" stroke-dasharray="6 4" />`,
          );
        }
      }
    } else if (!held) {
      const popCells = placedCellsOf(popCat.def, popCat.anchor, popCat.rotation);
      const chiliCells = placedCellsOf(chili.def, chili.anchor, chili.rotation);
      if (areCellsAdjacent(popCells, chiliCells)) {
        isCraftedNow = true;
        const from = centerOfCells(popCells);
        const to = centerOfCells(chiliCells);
        const dash = recipeLocked ? ' stroke-dasharray="6 4"' : '';
        svgParts.push(
          `<line x1="${from.x * SVG_CELL}" y1="${from.y * SVG_CELL}" x2="${to.x * SVG_CELL}" y2="${to.y * SVG_CELL}" stroke="#feae34" stroke-width="4" stroke-linecap="round"${dash} />`,
        );

        const midX = ((from.x + to.x) / 2) * cellPx - 14;
        const midY = ((from.y + to.y) / 2) * cellPx - 14;
        const lockBtn = document.createElement('button');
        lockBtn.type = 'button';
        lockBtn.textContent = recipeLocked ? '🔒' : '🔓';
        lockBtn.title = recipeLocked ? 'Mở khóa ghép công thức' : 'Khóa không ghép công thức';
        lockBtn.className =
          'pointer-events-auto absolute flex h-7 w-7 cursor-pointer items-center justify-center rounded border-2 border-[#fff4e0] bg-gold-400 text-xs shadow-[0_3px_0_#6e2d0b]';
        lockBtn.style.left = `${midX}px`;
        lockBtn.style.top = `${midY}px`;
        lockBtn.addEventListener('pointerdown', (e) => e.stopPropagation());
        lockBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          recipeLocked = !recipeLocked;
          sound.playFoley('click');
          render();
        });
        lockLayer.appendChild(lockBtn);
      }
    }

    svgLayer.innerHTML = svgParts.join('');

    if (held && heldGhostAnchor) {
      for (const c of heldGhostCells) {
        if (c.x < 0 || c.x >= GRID_COLS || c.y < 0 || c.y >= GRID_ROWS) {
          continue;
        }
        const tile = document.createElement('div');
        tile.className = heldGhostValid
          ? 'absolute border-2 border-[#63c74d] bg-[#63c74d]/45'
          : 'absolute border-2 border-[#e43b44] bg-[#e43b44]/45';
        tile.style.left = `${c.x * cellPx}px`;
        tile.style.top = `${c.y * cellPx}px`;
        tile.style.width = `${cellPx}px`;
        tile.style.height = `${cellPx}px`;
        ghostLayer.appendChild(tile);
      }
    }

    if (isCraftedNow && !wasCrafted) {
      sound.playFoley('craft');
    }
    wasCrafted = isCraftedNow;

    const focusItem = findItem(held?.code ?? selectedCode);
    const focusDims = footprintOf(rotateCells(focusItem.def.cells, held?.rotation ?? focusItem.rotation));
    if (selectedLabel) {
      selectedLabel.textContent = `${focusItem.def.name} (${focusDims.cols}×${focusDims.rows})`;
    }
    if (starCountEl) {
      starCountEl.textContent = `${litStars} / 4 ★`;
      starCountEl.className =
        litStars > 0
          ? 'shrink-0 font-pixel text-[11px] text-gold-400'
          : 'shrink-0 font-pixel text-[11px] text-cyan-400';
    }
    if (recipeStateEl && statusBox && craftIcon) {
      if (isCraftedNow && !recipeLocked) {
        recipeStateEl.textContent = '★ Ghép: Pop Cat Flamethrower!';
        recipeStateEl.className = 'min-w-0 truncate font-mono text-[11px] font-bold text-gold-400';
        statusBox.classList.add('border-gold-400', 'animate-craft-glow');
        statusBox.classList.remove('border-wood-700');
        craftIcon.classList.remove('opacity-0', 'w-0');
        craftIcon.classList.add('opacity-100', 'w-7');
      } else if (isCraftedNow && recipeLocked) {
        recipeStateEl.textContent = '🔒 Đã khóa công thức (giữ nguyên món)';
        recipeStateEl.className = 'min-w-0 truncate font-mono text-[11px] font-bold text-parchment-300';
        statusBox.classList.remove('border-gold-400', 'animate-craft-glow');
        statusBox.classList.add('border-wood-700');
        craftIcon.classList.add('opacity-0', 'w-0');
        craftIcon.classList.remove('opacity-100', 'w-7');
      } else {
        recipeStateEl.textContent = 'Đặt Ớt Chỉ Thiên cạnh Pop Cat';
        recipeStateEl.className = 'min-w-0 truncate font-mono text-[11px] font-bold text-parchment-300';
        statusBox.classList.remove('border-gold-400', 'animate-craft-glow');
        statusBox.classList.add('border-wood-700');
        craftIcon.classList.add('opacity-0', 'w-0');
        craftIcon.classList.remove('opacity-100', 'w-7');
      }
    }

    updateFloatingSprite();
  };

  const findItemAtCell = (pt: GridPoint): PlacedItem | null => {
    for (const item of items) {
      if (placedCellsOf(item.def, item.anchor, item.rotation).some((c) => c.x === pt.x && c.y === pt.y)) {
        return item;
      }
    }
    return null;
  };

  const rotateCurrent = (): void => {
    if (held) {
      held.rotation = NEXT_ROTATION[held.rotation];
      sound.playFoley('rotate');
      render();
      return;
    }
    const item = findItem(selectedCode);
    const nextRot = NEXT_ROTATION[item.rotation];
    const candidates: GridPoint[] = [
      item.anchor,
      { x: item.anchor.x - 1, y: item.anchor.y },
      { x: item.anchor.x, y: item.anchor.y - 1 },
      { x: item.anchor.x + 1, y: item.anchor.y },
      { x: item.anchor.x, y: item.anchor.y + 1 },
    ];
    for (const pt of candidates) {
      if (canPlace(item.def.code, pt, nextRot)) {
        item.anchor = pt;
        item.rotation = nextRot;
        sound.playFoley('rotate');
        render();
        return;
      }
    }
    sound.playFoley('misplace');
  };

  const resetSandbox = (): void => {
    held = null;
    recipeLocked = false;
    wasCrafted = false;
    selectedCode = 'BIRD_EYE_CHILI';
    for (const item of items) {
      item.anchor = { ...item.def.initialAnchor };
      item.rotation = item.def.initialRotation;
    }
    sound.playFoley('click');
    render();
  };

  gridEl.addEventListener('pointerdown', (event) => {
    if (!isSandbox || event.button !== 0) {
      return;
    }
    const cell = cellAtClient(event.clientX, event.clientY);
    if (!cell) {
      return;
    }
    const hit = findItemAtCell(cell);
    if (hit) {
      event.preventDefault();
      selectedCode = hit.def.code;
      held = {
        code: hit.def.code,
        fromAnchor: { ...hit.anchor },
        fromRotation: hit.rotation,
        touchLiftY: event.pointerType === 'touch' ? 28 : 0,
        rotation: hit.rotation,
        clientX: event.clientX,
        clientY: event.clientY,
        grabColOffset: cell.x - hit.anchor.x,
        grabRowOffset: cell.y - hit.anchor.y,
        moved: false,
      };
      sound.playFoley(hit.def.code === 'POP_CAT' ? 'pick-cat' : 'pick-food');
      render();
      return;
    }

    if (OPEN_CELLS.has(`${cell.x},${cell.y}`)) {
      const target = findItem(selectedCode);
      if (canPlace(target.def.code, cell, target.rotation)) {
        target.anchor = cell;
        sound.playFoley(target.def.code === 'POP_CAT' ? 'place-cat' : 'place-item');
        render();
      } else {
        sound.playFoley('misplace');
      }
    }
  });

  gridEl.addEventListener('contextmenu', (event) => {
    if (!isSandbox) {
      return;
    }
    event.preventDefault();
    rotateCurrent();
  });

  gridEl.addEventListener('pointermove', (event) => {
    if (!isSandbox || held) {
      return;
    }
    const cell = cellAtClient(event.clientX, event.clientY);
    const hit = cell ? findItemAtCell(cell) : null;
    const nextHover = hit?.def.code ?? null;
    if (nextHover !== hoveredCode) {
      hoveredCode = nextHover;
      render();
    }
  });

  gridEl.addEventListener('pointerleave', () => {
    if (hoveredCode !== null) {
      hoveredCode = null;
      render();
    }
  });

  window.addEventListener('pointermove', (event) => {
    if (!held || !isSandbox) {
      return;
    }
    if (Math.hypot(event.clientX - held.clientX, event.clientY - held.clientY) > 3) {
      held.moved = true;
    }
    held.clientX = event.clientX;
    held.clientY = event.clientY;
    render();
  });

  window.addEventListener('pointerup', () => {
    if (!held || !isSandbox) {
      return;
    }
    const current = held;
    const dropAnchor = anchorForHeld(current);
    const item = findItem(current.code);
    held = null;

    if (current.moved && dropAnchor && canPlace(current.code, dropAnchor, current.rotation)) {
      item.anchor = dropAnchor;
      item.rotation = current.rotation;
      sound.playFoley(current.code === 'POP_CAT' ? 'place-cat' : 'place-item');
    } else if (current.moved) {
      item.anchor = current.fromAnchor;
      item.rotation = current.fromRotation;
      sound.playFoley('misplace');
    } else {
      item.anchor = current.fromAnchor;
      item.rotation = current.rotation;
    }
    render();
  });

  rotateBtn?.addEventListener('click', rotateCurrent);
  resetBtn?.addEventListener('click', resetSandbox);

  window.addEventListener('keydown', (event) => {
    if (!isSandbox) {
      return;
    }
    if (event.key === 'r' || event.key === 'R') {
      const tag = (event.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'TEXTAREA') {
        return;
      }
      event.preventDefault();
      rotateCurrent();
    } else if (event.key === 'Escape' && held) {
      const item = findItem(held.code);
      item.anchor = held.fromAnchor;
      item.rotation = held.fromRotation;
      held = null;
      render();
    }
  });

  window.addEventListener('resize', () => {
    if (isSandbox) {
      render();
    }
  });

  const setSandboxActive = (active: boolean): void => {
    isSandbox = active;
    held = null;
    diveView.classList.toggle('hidden', active);
    sandboxView.classList.toggle('hidden', !active);

    modeButtons.forEach((btn) => {
      const isBtnSandbox = btn.dataset.modeBtn === 'sandbox';
      const selected = isBtnSandbox === active;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      btn.className = selected
        ? 'cursor-pointer rounded-md bg-gold-400 px-3 py-1 font-pixel text-[10px] font-bold text-wood-950 transition-colors sm:text-[11px]'
        : 'cursor-pointer rounded-md px-3 py-1 font-pixel text-[10px] font-bold text-cyan-400 transition-colors hover:bg-wood-800 sm:text-[11px]';
    });

    if (phasePill && active) {
      phasePill.textContent = 'CHẾ ĐỘ CHƠI THỬ · 1:1 GAME THẬT';
    }

    onModeChange(active);
    if (active) {
      requestAnimationFrame(render);
    } else {
      updateFloatingSprite();
    }
  };

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playFoley('tab');
      setSandboxActive(btn.dataset.modeBtn === 'sandbox');
    });
  });

  return { setSandboxActive };
}
