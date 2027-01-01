import type { SoundController } from './audio-merchant';

const GRID_SIZE = 5;

type Rotation = 0 | 1 | 2 | 3;

interface Coord {
  readonly col: number;
  readonly row: number;
}

interface MiniItemDef {
  readonly id: 'pop-cat' | 'chili' | 'banh-mi';
  readonly name: string;
  readonly src: string;
  readonly accent: string;
  readonly baseWidth: number;
  readonly baseHeight: number;
  readonly starOffsets: readonly Coord[];
  readonly initialCol: number;
  readonly initialRow: number;
  readonly initialRotation: Rotation;
}

interface MiniItemState {
  readonly def: MiniItemDef;
  col: number;
  row: number;
  rotation: Rotation;
}

const MINI_ITEMS: readonly MiniItemDef[] = [
  {
    id: 'pop-cat',
    name: 'Pop Cat',
    src: '/assets/items/POP_CAT.png',
    accent: '#feae34',
    baseWidth: 2,
    baseHeight: 1,
    starOffsets: [
      { col: 2, row: 0 },
      { col: 0, row: 1 },
    ],
    initialCol: 0,
    initialRow: 1,
    initialRotation: 0,
  },
  {
    id: 'chili',
    name: 'Ớt Hiểm',
    src: '/assets/items/BIRD_EYE_CHILI.png',
    accent: '#e43b44',
    baseWidth: 1,
    baseHeight: 2,
    starOffsets: [],
    initialCol: 4,
    initialRow: 2,
    initialRotation: 0,
  },
  {
    id: 'banh-mi',
    name: 'Bánh Mì Cay',
    src: '/assets/items/SPICY_BANH_MI.png',
    accent: '#f77622',
    baseWidth: 2,
    baseHeight: 1,
    starOffsets: [],
    initialCol: 1,
    initialRow: 4,
    initialRotation: 0,
  },
];

function getDims(def: MiniItemDef, rotation: Rotation): { w: number; h: number } {
  return rotation % 2 === 0
    ? { w: def.baseWidth, h: def.baseHeight }
    : { w: def.baseHeight, h: def.baseWidth };
}

function getOccupiedCells(col: number, row: number, w: number, h: number): Coord[] {
  const cells: Coord[] = [];
  for (let dr = 0; dr < h; dr += 1) {
    for (let dc = 0; dc < w; dc += 1) {
      cells.push({ col: col + dc, row: row + dr });
    }
  }
  return cells;
}

function rotateOffset(offset: Coord, baseW: number, baseH: number, rotation: Rotation): Coord {
  let c = offset.col;
  let r = offset.row;
  let w = baseW;
  let h = baseH;

  for (let step = 0; step < rotation; step += 1) {
    const nextC = h - 1 - r;
    const nextR = c;
    c = nextC;
    r = nextR;
    const tmp = w;
    w = h;
    h = tmp;
  }

  return { col: c, row: r };
}

function getStarCells(item: MiniItemState): Coord[] {
  return item.def.starOffsets
    .map((offset) => rotateOffset(offset, item.def.baseWidth, item.def.baseHeight, item.rotation))
    .map((rotated) => ({ col: item.col + rotated.col, row: item.row + rotated.row }))
    .filter((pt) => pt.col >= 0 && pt.col < GRID_SIZE && pt.row >= 0 && pt.row < GRID_SIZE);
}

function areAdjacent(a: MiniItemState, b: MiniItemState): boolean {
  const dimsA = getDims(a.def, a.rotation);
  const dimsB = getDims(b.def, b.rotation);
  const cellsA = getOccupiedCells(a.col, a.row, dimsA.w, dimsA.h);
  const cellsB = getOccupiedCells(b.col, b.row, dimsB.w, dimsB.h);

  for (const ca of cellsA) {
    for (const cb of cellsB) {
      if (Math.abs(ca.col - cb.col) + Math.abs(ca.row - cb.row) === 1) {
        return true;
      }
    }
  }
  return false;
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
  const starLayer = document.querySelector<HTMLElement>('[data-mini-star-layer]');
  const previewLayer = document.querySelector<HTMLElement>('[data-mini-preview-layer]');
  const beamSvg = document.querySelector<SVGSVGElement>('[data-mini-beam-svg]');
  const beamLine = document.querySelector<SVGLineElement>('[data-mini-beam-line]');
  const beamA = document.querySelector<SVGCircleElement>('[data-mini-beam-a]');
  const beamB = document.querySelector<SVGCircleElement>('[data-mini-beam-b]');

  const rotateBtn = document.querySelector<HTMLButtonElement>('[data-mini-rotate]');
  const resetBtn = document.querySelector<HTMLButtonElement>('[data-mini-reset]');
  const selectedLabel = document.querySelector<HTMLElement>('[data-mini-selected]');
  const starCountEl = document.querySelector<HTMLElement>('[data-mini-star-count]');
  const recipeStateEl = document.querySelector<HTMLElement>('[data-mini-recipe-state]');
  const craftBanner = document.querySelector<HTMLElement>('[data-mini-craft-banner]');

  if (!diveView || !sandboxView || !gridEl || !piecesLayer || !starLayer || !previewLayer) {
    return { setSandboxActive: () => {} };
  }

  let isSandbox = false;
  let selectedId: MiniItemDef['id'] = 'chili';
  let wasCrafted = false;
  let draggingId: MiniItemDef['id'] | null = null;
  let dragStartX = 0;
  let dragStartY = 0;
  let didDragMove = false;
  let hoverTarget: Coord | null = null;

  const states: MiniItemState[] = MINI_ITEMS.map((def) => ({
    def,
    col: def.initialCol,
    row: def.initialRow,
    rotation: def.initialRotation,
  }));

  const findItem = (id: MiniItemDef['id']): MiniItemState =>
    states.find((s) => s.def.id === id) ?? states[0];

  const canPlace = (
    itemId: MiniItemDef['id'],
    col: number,
    row: number,
    rotation: Rotation,
  ): boolean => {
    const target = findItem(itemId);
    const { w, h } = getDims(target.def, rotation);
    if (col < 0 || row < 0 || col + w > GRID_SIZE || row + h > GRID_SIZE) {
      return false;
    }

    const wanted = new Set(getOccupiedCells(col, row, w, h).map((c) => `${c.col},${c.row}`));
    for (const other of states) {
      if (other.def.id === itemId) {
        continue;
      }
      const od = getDims(other.def, other.rotation);
      for (const cell of getOccupiedCells(other.col, other.row, od.w, od.h)) {
        if (wanted.has(`${cell.col},${cell.row}`)) {
          return false;
        }
      }
    }
    return true;
  };

  const renderPreview = (): void => {
    previewLayer.innerHTML = '';
    if (!draggingId || !hoverTarget) {
      return;
    }
    const item = findItem(draggingId);
    const { w, h } = getDims(item.def, item.rotation);
    const clampedCol = Math.max(0, Math.min(GRID_SIZE - w, hoverTarget.col));
    const clampedRow = Math.max(0, Math.min(GRID_SIZE - h, hoverTarget.row));
    const valid = canPlace(draggingId, clampedCol, clampedRow, item.rotation);

    const ghost = document.createElement('div');
    ghost.style.gridColumn = `${clampedCol + 1} / span ${w}`;
    ghost.style.gridRow = `${clampedRow + 1} / span ${h}`;
    ghost.className = valid
      ? 'rounded-lg border-2 border-emerald-400 bg-emerald-400/25'
      : 'rounded-lg border-2 border-crimson-400 bg-crimson-400/25';
    previewLayer.appendChild(ghost);
  };

  const render = (): void => {
    piecesLayer.innerHTML = '';
    starLayer.innerHTML = '';

    const occupiedByOther = new Map<string, MiniItemDef['id']>();
    for (const item of states) {
      const { w, h } = getDims(item.def, item.rotation);
      for (const c of getOccupiedCells(item.col, item.row, w, h)) {
        occupiedByOther.set(`${c.col},${c.row}`, item.def.id);
      }
    }

    const popCat = findItem('pop-cat');
    const chili = findItem('chili');
    const popStars = getStarCells(popCat);
    let litStars = 0;

    for (const star of popStars) {
      const occupant = occupiedByOther.get(`${star.col},${star.row}`);
      const isLit = Boolean(occupant && occupant !== 'pop-cat');
      if (isLit) {
        litStars += 1;
      }

      const cell = document.createElement('div');
      cell.style.gridColumn = String(star.col + 1);
      cell.style.gridRow = String(star.row + 1);
      cell.className = 'flex items-center justify-center';
      cell.innerHTML = `<span class="font-pixel text-base sm:text-lg ${isLit ? 'animate-star-pulse text-cyan-400' : 'text-gold-400/75'}" style="text-shadow: 0 0 12px ${isLit ? '#2ce8f5' : '#feae34'};">★</span>`;
      starLayer.appendChild(cell);
    }

    const isCrafted = areAdjacent(popCat, chili);
    if (isCrafted && !wasCrafted) {
      sound.playFoley('craft');
    }
    wasCrafted = isCrafted;

    if (beamSvg && beamLine && beamA && beamB) {
      if (isCrafted) {
        const popDims = getDims(popCat.def, popCat.rotation);
        const chiliDims = getDims(chili.def, chili.rotation);
        const x1 = ((popCat.col + popDims.w / 2) / GRID_SIZE) * 500;
        const y1 = ((popCat.row + popDims.h / 2) / GRID_SIZE) * 500;
        const x2 = ((chili.col + chiliDims.w / 2) / GRID_SIZE) * 500;
        const y2 = ((chili.row + chiliDims.h / 2) / GRID_SIZE) * 500;
        beamLine.setAttribute('x1', String(x1));
        beamLine.setAttribute('y1', String(y1));
        beamLine.setAttribute('x2', String(x2));
        beamLine.setAttribute('y2', String(y2));
        beamA.setAttribute('cx', String(x1));
        beamA.setAttribute('cy', String(y1));
        beamB.setAttribute('cx', String(x2));
        beamB.setAttribute('cy', String(y2));
        beamSvg.classList.remove('hidden');
      } else {
        beamSvg.classList.add('hidden');
      }
    }

    for (const item of states) {
      const { w, h } = getDims(item.def, item.rotation);
      const isSelected = item.def.id === selectedId;
      const isPartOfCraft =
        isCrafted && (item.def.id === 'pop-cat' || item.def.id === 'chili');

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.miniPiece = item.def.id;
      btn.style.gridColumn = `${item.col + 1} / span ${w}`;
      btn.style.gridRow = `${item.row + 1} / span ${h}`;
      btn.style.borderColor = isSelected ? '#fff4e0' : isPartOfCraft ? '#feae34' : `${item.def.accent}bb`;
      btn.style.background = `radial-gradient(circle at 50% 50%, ${item.def.accent}38, rgba(22, 16, 12, 0.92))`;
      btn.className = `pointer-events-auto relative flex cursor-grab active:cursor-grabbing flex-col items-center justify-center rounded-lg border-2 p-1 transition-shadow ${
        isSelected ? 'z-20 shadow-[0_0_20px_rgba(254,174,52,0.55)]' : 'z-10'
      }`;

      const img = document.createElement('img');
      img.src = item.def.src;
      img.alt = item.def.name;
      img.draggable = false;
      img.className = 'pixelated h-[78%] w-[78%] object-contain pointer-events-none';
      img.style.transform = `rotate(${item.rotation * 90}deg)`;
      btn.appendChild(img);

      btn.addEventListener('pointerdown', (event) => {
        event.preventDefault();
        selectedId = item.def.id;
        draggingId = item.def.id;
        dragStartX = event.clientX;
        dragStartY = event.clientY;
        didDragMove = false;
        hoverTarget = { col: item.col, row: item.row };
        sound.playFoley(item.def.id === 'pop-cat' ? 'pick-cat' : 'pick-food');
        render();
        renderPreview();
      });

      piecesLayer.appendChild(btn);
    }

    const activeItem = findItem(selectedId);
    const activeDims = getDims(activeItem.def, activeItem.rotation);
    if (selectedLabel) {
      selectedLabel.textContent = `${activeItem.def.name} (${activeDims.w}×${activeDims.h})`;
    }
    if (starCountEl) {
      starCountEl.textContent = `${litStars} / ${popStars.length} ★`;
      starCountEl.className =
        litStars > 0 ? 'font-pixel text-xs text-cyan-400' : 'font-pixel text-xs text-gold-400';
    }
    if (recipeStateEl) {
      recipeStateEl.textContent = isCrafted ? '★ ĐÃ GHÉP FLAMETHROWER!' : 'Kéo Ớt Hiểm sát Pop Cat';
      recipeStateEl.className = isCrafted
        ? 'font-bold text-gold-400'
        : 'font-bold text-parchment-500';
    }
    if (craftBanner) {
      craftBanner.classList.toggle('hidden', !isCrafted);
      craftBanner.classList.toggle('flex', isCrafted);
    }
  };

  const getCellFromPointer = (clientX: number, clientY: number): Coord | null => {
    const rect = gridEl.getBoundingClientRect();
    const pad = 6;
    const innerW = rect.width - pad * 2;
    const innerH = rect.height - pad * 2;
    const rx = clientX - rect.left - pad;
    const ry = clientY - rect.top - pad;
    if (rx < 0 || ry < 0 || rx >= innerW || ry >= innerH) {
      return null;
    }
    return {
      col: Math.min(GRID_SIZE - 1, Math.floor((rx / innerW) * GRID_SIZE)),
      row: Math.min(GRID_SIZE - 1, Math.floor((ry / innerH) * GRID_SIZE)),
    };
  };

  const placeSelectedAt = (targetCol: number, targetRow: number): void => {
    const item = findItem(selectedId);
    const { w, h } = getDims(item.def, item.rotation);
    const col = Math.max(0, Math.min(GRID_SIZE - w, targetCol));
    const row = Math.max(0, Math.min(GRID_SIZE - h, targetRow));

    if (canPlace(selectedId, col, row, item.rotation)) {
      item.col = col;
      item.row = row;
      sound.playFoley(item.def.id === 'pop-cat' ? 'place-cat' : 'place-item');
      render();
    } else {
      sound.playFoley('misplace');
    }
  };

  const rotateSelected = (): void => {
    const item = findItem(selectedId);
    const nextRot = ((item.rotation + 1) % 4) as Rotation;
    const { w, h } = getDims(item.def, nextRot);
    const tryCoords: Coord[] = [
      { col: Math.min(item.col, GRID_SIZE - w), row: Math.min(item.row, GRID_SIZE - h) },
      { col: Math.max(0, item.col - 1), row: item.row },
      { col: item.col, row: Math.max(0, item.row - 1) },
    ];

    for (const pt of tryCoords) {
      if (canPlace(selectedId, pt.col, pt.row, nextRot)) {
        item.col = pt.col;
        item.row = pt.row;
        item.rotation = nextRot;
        sound.playFoley('rotate');
        render();
        return;
      }
    }
    sound.playFoley('misplace');
  };

  const resetSandbox = (): void => {
    for (const item of states) {
      item.col = item.def.initialCol;
      item.row = item.def.initialRow;
      item.rotation = item.def.initialRotation;
    }
    selectedId = 'chili';
    wasCrafted = false;
    sound.playFoley('click');
    render();
  };

  gridEl.querySelectorAll<HTMLButtonElement>('[data-mini-cell]').forEach((cellBtn) => {
    cellBtn.addEventListener('click', () => {
      if (!isSandbox) {
        return;
      }
      const raw = cellBtn.dataset.miniCell;
      if (!raw) {
        return;
      }
      const [c, r] = raw.split(',').map(Number);
      placeSelectedAt(c, r);
    });
  });

  window.addEventListener('pointermove', (event) => {
    if (!draggingId || !isSandbox) {
      return;
    }
    if (Math.hypot(event.clientX - dragStartX, event.clientY - dragStartY) > 6) {
      didDragMove = true;
    }
    const cell = getCellFromPointer(event.clientX, event.clientY);
    if (cell) {
      hoverTarget = cell;
      renderPreview();
    }
  });

  window.addEventListener('pointerup', (event) => {
    if (!draggingId || !isSandbox) {
      return;
    }
    const dropId = draggingId;
    draggingId = null;
    const cell = getCellFromPointer(event.clientX, event.clientY);
    hoverTarget = null;
    renderPreview();

    if (didDragMove && cell) {
      selectedId = dropId;
      placeSelectedAt(cell.col, cell.row);
    }
  });

  rotateBtn?.addEventListener('click', rotateSelected);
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
      rotateSelected();
    }
  });

  const setSandboxActive = (active: boolean): void => {
    isSandbox = active;
    diveView.classList.toggle('hidden', active);
    sandboxView.classList.toggle('hidden', !active);

    modeButtons.forEach((btn) => {
      const isBtnSandbox = btn.dataset.modeBtn === 'sandbox';
      const selected = isBtnSandbox === active;
      btn.setAttribute('aria-selected', selected ? 'true' : 'false');
      if (selected) {
        btn.className =
          'cursor-pointer rounded-md bg-gold-400 px-3 py-1 font-pixel text-[10px] font-bold text-wood-950 transition-colors sm:text-[11px]';
      } else {
        btn.className =
          'cursor-pointer rounded-md px-3 py-1 font-pixel text-[10px] font-bold text-cyan-400 transition-colors hover:bg-wood-800 sm:text-[11px]';
      }
    });

    if (phasePill && active) {
      phasePill.textContent = 'CHẾ ĐỘ CHƠI THỬ · 2D PHẲNG 100%';
    }

    onModeChange(active);
    if (active) {
      render();
    }
  };

  modeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.playFoley('tab');
      setSandboxActive(btn.dataset.modeBtn === 'sandbox');
    });
  });

  render();

  return { setSandboxActive };
}
