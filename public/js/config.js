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

// Physics constants (zero gravity — free 2D movement across the sheet)
export const GRAVITY = 0;
export const MOVE_ACCEL = 2400;
export const MAX_MOVE_SPEED = 340;
export const PLAYER_R = 12;

// No pre-placed blocks — clean default sheet
export const blocks = [];
