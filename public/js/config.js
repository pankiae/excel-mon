// Fixed logical sheet dimensions (16 cols A-P x 12 rows 1-12)
export const COLS = 16;
export const ROWS = 12;
export const HEADER_W = 46;
export const HEADER_H = 26;
export const CELL_W = 78;
export const CELL_H = 52;
export const WORLD_W = HEADER_W + COLS * CELL_W; // 1294
export const WORLD_H = HEADER_H + ROWS * CELL_H; // 650

// Physics constants
export const GRAVITY = 1350;
export const MOVE_ACCEL = 2200;
export const MAX_RUN_SPEED = 360;
export const JUMP_SPEED = -560;
export const WALL_SLIDE_MAX = 110;
export const PLAYER_R = 15;

// Solid Excel cells styled like real spreadsheet headers/data cells
// [col, row, text, fillColor, textColor, align, bold]
const SOLID_CELLS = [
  // Top ceiling anchor cells
  [2, 1, 'Revenue', '#d9ead3', '#137333', 'left', true],
  [3, 1, '$48,200', '#d9ead3', '#137333', 'right', true],
  [7, 1, 'Q4 Target', '#c9daf8', '#174ea6', 'left', true],
  [8, 1, '$125,000', '#c9daf8', '#174ea6', 'right', true],
  [12, 1, 'Margin', '#d9ead3', '#137333', 'left', true],
  [13, 1, '34.5%', '#d9ead3', '#137333', 'right', true],

  // Side wall-cling pillars
  [1, 4, 'OpEx', '#fff2cc', '#7f6000', 'left', true],
  [1, 5, '$12,400', '#fff2cc', '#7f6000', 'right', false],
  [14, 4, 'CapEx', '#fff2cc', '#7f6000', 'left', true],
  [14, 5, '$18,900', '#fff2cc', '#7f6000', 'right', false],

  // Center floating data table
  [6, 5, 'Region', '#e8eaed', '#202124', 'left', true],
  [7, 5, 'Q1', '#e8eaed', '#202124', 'right', true],
  [8, 5, 'Q2', '#e8eaed', '#202124', 'right', true],
  [9, 5, 'YoY', '#e8eaed', '#202124', 'right', true],

  // Lower-left & lower-right spawn platforms
  [2, 8, 'North', '#fce8e6', '#a50e0e', 'left', true],
  [3, 8, '14,250', '#fce8e6', '#a50e0e', 'right', false],
  [4, 8, '+12.4%', '#fce8e6', '#137333', 'right', false],

  [11, 8, 'South', '#e8f0fe', '#174ea6', 'left', true],
  [12, 8, '16,890', '#e8f0fe', '#174ea6', 'right', false],
  [13, 8, '+15.1%', '#e8f0fe', '#137333', 'right', false],

  // Bottom center total row
  [6, 10, 'TOTAL', '#e6f4ea', '#137333', 'left', true],
  [7, 10, '$84,120', '#e6f4ea', '#137333', 'right', true],
  [8, 10, '$96,450', '#e6f4ea', '#137333', 'right', true],
  [9, 10, '+14.7%', '#e6f4ea', '#137333', 'right', true]
];

export const blocks = SOLID_CELLS.map(([c, r, label, color, textColor, align, bold]) => ({
  c,
  r,
  x: HEADER_W + c * CELL_W,
  y: HEADER_H + r * CELL_H,
  w: CELL_W,
  h: CELL_H,
  label,
  color,
  textColor,
  align,
  bold
}));
