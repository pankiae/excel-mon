// Authentic default Microsoft 365 Excel / Office sheet dimensions
// 20 columns (A-T) x 28 rows (1-28) at realistic 64x21 cell size, fixed with zero scrollbars
export const COLS = 20;
export const ROWS = 28;
export const HEADER_W = 38;
export const HEADER_H = 22;
export const CELL_W = 64;
export const CELL_H = 21;
export const WORLD_W = HEADER_W + COLS * CELL_W; // 1318
export const WORLD_H = HEADER_H + ROWS * CELL_H; // 610

// Alan Becker-inspired snappy gravity & cell-base physics
export const GRAVITY = 1450;
export const MOVE_ACCEL = 2500;
export const MAX_MOVE_SPEED = 320;
export const JUMP_SPEED = -420;
export const CLIMB_SPEED = 185;
export const PLAYER_R = 21;
export const PLAYER_HALF_H = 21; // 2 cell rows tall (42px total) so feet rest directly on cell base

// Clean default sheet + selectable Sheet Tab maps
export const blocks = [];

export const MAPS = {
  sheet1: {
    id: 'sheet1',
    name: 'Sheet1',
    blocks: []
  },
  sheet2: {
    id: 'sheet2',
    name: 'Merged Cells',
    blocks: [
      { x: HEADER_W + 4 * CELL_W, y: HEADER_H + 8 * CELL_H, w: 3 * CELL_W, h: 3 * CELL_H, label: 'MERGED E9:G11', solid: true },
      { x: HEADER_W + 13 * CELL_W, y: HEADER_H + 8 * CELL_H, w: 3 * CELL_W, h: 3 * CELL_H, label: 'MERGED N9:P11', solid: true },
      { x: HEADER_W + 8 * CELL_W, y: HEADER_H + 15 * CELL_H, w: 4 * CELL_W, h: 2 * CELL_H, label: 'MERGED I16:L17', solid: true },
      { x: HEADER_W + 8 * CELL_W, y: HEADER_H + 22 * CELL_H, w: 4 * CELL_W, h: 2 * CELL_H, label: 'MERGED I23:L24', solid: true }
    ]
  },
  sheet3: {
    id: 'sheet3',
    name: 'Pivot Table',
    blocks: [
      { x: HEADER_W + 3 * CELL_W, y: HEADER_H + 19 * CELL_H, w: 3 * CELL_W, h: CELL_H, label: '▲ PIVOT SPRING', bounce: true },
      { x: HEADER_W + 14 * CELL_W, y: HEADER_H + 19 * CELL_H, w: 3 * CELL_W, h: CELL_H, label: '▲ PIVOT SPRING', bounce: true },
      { x: HEADER_W + 8 * CELL_W, y: HEADER_H + 12 * CELL_H, w: 4 * CELL_W, h: CELL_H, label: '▲ PIVOT LAUNCH', bounce: true },
      { x: HEADER_W + 8 * CELL_W, y: HEADER_H + 24 * CELL_H, w: 4 * CELL_W, h: CELL_H, label: '▲ PIVOT BASE', bounce: true }
    ]
  }
};
