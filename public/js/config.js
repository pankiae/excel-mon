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

// Clean default sheet (every row's bottom gridline acts as a cell base)
export const blocks = [];
