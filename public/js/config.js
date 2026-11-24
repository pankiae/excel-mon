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

// Physics constants (tuned for realistic cell scale)
export const GRAVITY = 1300;
export const MOVE_ACCEL = 2200;
export const MAX_RUN_SPEED = 350;
export const JUMP_SPEED = -520;
export const WALL_SLIDE_MAX = 100;
export const PLAYER_R = 12;

// Solid Excel cells styled like real Office spreadsheet data/tables
// [col, row, text, fillColor, textColor, align, bold]
const SOLID_CELLS = [
  // Top ceiling anchor bars (Row 3)
  [2, 3, 'Q1 Plan', '#d9e1f2', '#1f4e79', 'left', true],
  [3, 3, '$48,200', '#d9e1f2', '#1f4e79', 'right', true],
  [4, 3, '100%', '#d9e1f2', '#1f4e79', 'right', false],

  [8, 3, 'FY26 Target', '#e2efda', '#375623', 'left', true],
  [9, 3, '$125,000', '#e2efda', '#375623', 'right', true],
  [10, 3, '$142,500', '#e2efda', '#375623', 'right', true],
  [11, 3, '+14.0%', '#e2efda', '#375623', 'right', true],

  [15, 3, 'Margin', '#d9e1f2', '#1f4e79', 'left', true],
  [16, 3, '34.5%', '#d9e1f2', '#1f4e79', 'right', true],
  [17, 3, 'OK', '#d9e1f2', '#1f4e79', 'right', false],

  // Side wall-cling columns (Rows 9-13)
  [1, 9, 'OpEx', '#fff2cc', '#7f6000', 'left', true],
  [1, 10, '$4,100', '#fff2cc', '#7f6000', 'right', false],
  [1, 11, '$4,250', '#fff2cc', '#7f6000', 'right', false],
  [1, 12, '$4,050', '#fff2cc', '#7f6000', 'right', false],
  [1, 13, '$12,400', '#ffe699', '#7f6000', 'right', true],

  [18, 9, 'CapEx', '#fff2cc', '#7f6000', 'left', true],
  [18, 10, '$6,200', '#fff2cc', '#7f6000', 'right', false],
  [18, 11, '$6,400', '#fff2cc', '#7f6000', 'right', false],
  [18, 12, '$6,300', '#fff2cc', '#7f6000', 'right', false],
  [18, 13, '$18,900', '#ffe699', '#7f6000', 'right', true],

  // Center floating summary table (Rows 12-13)
  [7, 12, 'Region', '#4472c4', '#ffffff', 'left', true],
  [8, 12, 'Q1', '#4472c4', '#ffffff', 'right', true],
  [9, 12, 'Q2', '#4472c4', '#ffffff', 'right', true],
  [10, 12, 'Q3', '#4472c4', '#ffffff', 'right', true],
  [11, 12, 'Q4', '#4472c4', '#ffffff', 'right', true],
  [12, 12, 'YoY', '#4472c4', '#ffffff', 'right', true],

  [7, 13, 'Global', '#d9e1f2', '#000000', 'left', false],
  [8, 13, '21,400', '#d9e1f2', '#000000', 'right', false],
  [9, 13, '23,800', '#d9e1f2', '#000000', 'right', false],
  [10, 13, '25,100', '#d9e1f2', '#000000', 'right', false],
  [11, 13, '28,900', '#d9e1f2', '#000000', 'right', false],
  [12, 13, '+18.2%', '#d9e1f2', '#375623', 'right', true],

  // Lower-left spawn platform (Row 19)
  [2, 19, 'North', '#fce4d6', '#833c0c', 'left', true],
  [3, 19, '14,250', '#fce4d6', '#000000', 'right', false],
  [4, 19, '15,100', '#fce4d6', '#000000', 'right', false],
  [5, 19, '+12.4%', '#fce4d6', '#375623', 'right', true],

  // Lower-right spawn platform (Row 19)
  [14, 19, 'South', '#ddebf7', '#1f4e79', 'left', true],
  [15, 19, '16,890', '#ddebf7', '#000000', 'right', false],
  [16, 19, '17,420', '#ddebf7', '#000000', 'right', false],
  [17, 19, '+15.1%', '#ddebf7', '#375623', 'right', true],

  // Bottom center total row (Row 24)
  [7, 24, 'TOTAL', '#e2efda', '#375623', 'left', true],
  [8, 24, '$84,120', '#e2efda', '#000000', 'right', true],
  [9, 24, '$96,450', '#e2efda', '#000000', 'right', true],
  [10, 24, '$104,200', '#e2efda', '#000000', 'right', true],
  [11, 24, '$118,900', '#e2efda', '#000000', 'right', true],
  [12, 24, '+14.7%', '#e2efda', '#375623', 'right', true]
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
