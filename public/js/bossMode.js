import { HEADER_W, HEADER_H, CELL_W, CELL_H } from './config.js';

// Realistic AI Study Plan spreadsheet cells rendered when Boss Mode (Esc) is active
// [col, row, spanCols, text, fillColor, textColor, align, bold]
const STUDY_PLAN_CELLS = [
  // Title Banner (Row 1)
  [1, 1, 12, 'AI & Machine Learning Study Plan — 2026 Roadmap', '#1f4e79', '#ffffff', 'left', true],

  // Table Headers (Row 3)
  [1, 3, 1, 'Phase', '#d9e1f2', '#1f4e79', 'center', true],
  [2, 3, 3, 'AI Topic', '#d9e1f2', '#1f4e79', 'left', true],
  [5, 3, 4, 'Key Concepts & Practice', '#d9e1f2', '#1f4e79', 'left', true],
  [9, 3, 1, 'Hrs/Day', '#d9e1f2', '#1f4e79', 'right', true],
  [10, 3, 1, 'Total Hrs', '#d9e1f2', '#1f4e79', 'right', true],
  [11, 3, 2, 'Status', '#d9e1f2', '#1f4e79', 'center', true],

  // Rows 4-15: AI Study Plan Topics
  [1, 4, 1, 'P1', '#ffffff', '#333333', 'center', false],
  [2, 4, 3, 'Python & NumPy', '#ffffff', '#111111', 'left', true],
  [5, 4, 4, 'Vectorization, Pandas, Data Cleaning', '#ffffff', '#444444', 'left', false],
  [9, 4, 1, '2.0', '#ffffff', '#111111', 'right', false],
  [10, 4, 1, '14', '#ffffff', '#111111', 'right', false],
  [11, 4, 2, 'Completed', '#e2efda', '#375623', 'center', true],

  [1, 5, 1, 'P1', '#f9fafb', '#333333', 'center', false],
  [2, 5, 3, 'Math for AI', '#f9fafb', '#111111', 'left', true],
  [5, 5, 4, 'Linear Algebra, Calculus, Probability', '#f9fafb', '#444444', 'left', false],
  [9, 5, 1, '2.0', '#f9fafb', '#111111', 'right', false],
  [10, 5, 1, '20', '#f9fafb', '#111111', 'right', false],
  [11, 5, 2, 'Completed', '#e2efda', '#375623', 'center', true],

  [1, 6, 1, 'P2', '#ffffff', '#333333', 'center', false],
  [2, 6, 3, 'ML Fundamentals', '#ffffff', '#111111', 'left', true],
  [5, 6, 4, 'Regression, Trees, XGBoost, Eval Metrics', '#ffffff', '#444444', 'left', false],
  [9, 6, 1, '2.5', '#ffffff', '#111111', 'right', false],
  [10, 6, 1, '25', '#ffffff', '#111111', 'right', false],
  [11, 6, 2, 'In Progress', '#fff2cc', '#7f6000', 'center', true],

  [1, 7, 1, 'P2', '#f9fafb', '#333333', 'center', false],
  [2, 7, 3, 'Neural Networks', '#f9fafb', '#111111', 'left', true],
  [5, 7, 4, 'Backprop, Loss Functions, Optimizers', '#f9fafb', '#444444', 'left', false],
  [9, 7, 1, '2.5', '#f9fafb', '#111111', 'right', false],
  [10, 7, 1, '20', '#f9fafb', '#111111', 'right', false],
  [11, 7, 2, 'In Progress', '#fff2cc', '#7f6000', 'center', true],

  [1, 8, 1, 'P3', '#ffffff', '#333333', 'center', false],
  [2, 8, 3, 'PyTorch & Deep Learning', '#ffffff', '#111111', 'left', true],
  [5, 8, 4, 'Tensors, Autograd, Training Loops, GPUs', '#ffffff', '#444444', 'left', false],
  [9, 8, 1, '3.0', '#ffffff', '#111111', 'right', false],
  [10, 8, 1, '30', '#ffffff', '#111111', 'right', false],
  [11, 8, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 9, 1, 'P3', '#f9fafb', '#333333', 'center', false],
  [2, 9, 3, 'CNNs & Computer Vision', '#f9fafb', '#111111', 'left', true],
  [5, 9, 4, 'ResNet, ViT, Object Detection, OpenCV', '#f9fafb', '#444444', 'left', false],
  [9, 9, 1, '2.0', '#f9fafb', '#111111', 'right', false],
  [10, 9, 1, '22', '#f9fafb', '#111111', 'right', false],
  [11, 9, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 10, 1, 'P4', '#ffffff', '#333333', 'center', false],
  [2, 10, 3, 'Transformers & Attention', '#ffffff', '#111111', 'left', true],
  [5, 10, 4, 'Self-Attention, Positional Encoding, GPT', '#ffffff', '#444444', 'left', false],
  [9, 10, 1, '3.0', '#ffffff', '#111111', 'right', false],
  [10, 10, 1, '28', '#ffffff', '#111111', 'right', false],
  [11, 10, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 11, 1, 'P4', '#f9fafb', '#333333', 'center', false],
  [2, 11, 3, 'LLMs & Fine-Tuning', '#f9fafb', '#111111', 'left', true],
  [5, 11, 4, 'LoRA, QLoRA, RLHF, Prompt Engineering', '#f9fafb', '#444444', 'left', false],
  [9, 11, 1, '3.0', '#f9fafb', '#111111', 'right', false],
  [10, 11, 1, '30', '#f9fafb', '#111111', 'right', false],
  [11, 11, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 12, 1, 'P5', '#ffffff', '#333333', 'center', false],
  [2, 12, 3, 'RAG & Vector DBs', '#ffffff', '#111111', 'left', true],
  [5, 12, 4, 'Embeddings, Chunking, Hybrid Search', '#ffffff', '#444444', 'left', false],
  [9, 12, 1, '2.5', '#ffffff', '#111111', 'right', false],
  [10, 12, 1, '20', '#ffffff', '#111111', 'right', false],
  [11, 12, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 13, 1, 'P5', '#f9fafb', '#333333', 'center', false],
  [2, 13, 3, 'AI Agents & Tool Use', '#f9fafb', '#111111', 'left', true],
  [5, 13, 4, 'Function Calling, Planning, Multi-Agent', '#f9fafb', '#444444', 'left', false],
  [9, 13, 1, '2.5', '#f9fafb', '#111111', 'right', false],
  [10, 13, 1, '24', '#f9fafb', '#111111', 'right', false],
  [11, 13, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 14, 1, 'P6', '#ffffff', '#333333', 'center', false],
  [2, 14, 3, 'MLOps & Deployment', '#ffffff', '#111111', 'left', true],
  [5, 14, 4, 'Docker, vLLM, Evals, Monitoring', '#ffffff', '#444444', 'left', false],
  [9, 14, 1, '2.0', '#ffffff', '#111111', 'right', false],
  [10, 14, 1, '18', '#ffffff', '#111111', 'right', false],
  [11, 14, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  [1, 15, 1, 'P6', '#f9fafb', '#333333', 'center', false],
  [2, 15, 3, 'AI Capstone Project', '#f9fafb', '#111111', 'left', true],
  [5, 15, 4, 'End-to-End Agentic App + Benchmarks', '#f9fafb', '#444444', 'left', false],
  [9, 15, 1, '3.0', '#f9fafb', '#111111', 'right', false],
  [10, 15, 1, '35', '#f9fafb', '#111111', 'right', false],
  [11, 15, 2, 'Planned', '#edf2fa', '#174ea6', 'center', false],

  // Summary Total Row (Row 16)
  [1, 16, 8, 'TOTAL STUDY COMMITMENT (12 TOPICS)', '#e2efda', '#375623', 'right', true],
  [9, 16, 1, '2.5 avg', '#e2efda', '#375623', 'right', true],
  [10, 16, 1, '286 hrs', '#e2efda', '#375623', 'right', true],
  [11, 16, 2, '16.7% Done', '#e2efda', '#375623', 'center', true],

  // Side Weekly Schedule Summary (Cols 14-18, Rows 3-9)
  [14, 3, 5, 'Weekly Study Allocation', '#1f4e79', '#ffffff', 'left', true],
  [14, 4, 3, 'Mon - Wed (Theory)', '#f9fafb', '#333333', 'left', false],
  [17, 4, 2, '7.5 hrs', '#f9fafb', '#111111', 'right', true],
  [14, 5, 3, 'Thu - Fri (Coding Labs)', '#ffffff', '#333333', 'left', false],
  [17, 5, 2, '5.0 hrs', '#ffffff', '#111111', 'right', true],
  [14, 6, 3, 'Saturday (Mini Project)', '#f9fafb', '#333333', 'left', false],
  [17, 6, 2, '3.5 hrs', '#f9fafb', '#111111', 'right', true],
  [14, 7, 3, 'Sunday (Paper Review)', '#ffffff', '#333333', 'left', false],
  [17, 7, 2, '1.5 hrs', '#ffffff', '#111111', 'right', true],
  [14, 8, 3, 'Weekly Total', '#e2efda', '#375623', 'left', true],
  [17, 8, 2, '17.5 hrs', '#e2efda', '#375623', 'right', true]
];

export function renderStudyPlan(ctx) {
  for (const [c, r, span, text, fill, color, align, bold] of STUDY_PLAN_CELLS) {
    const x = HEADER_W + c * CELL_W;
    const y = HEADER_H + r * CELL_H;
    const w = span * CELL_W;
    const h = CELL_H;

    ctx.fillStyle = fill;
    ctx.fillRect(x + 1, y + 1, w - 1, h - 1);

    ctx.strokeStyle = '#bfbfbf';
    ctx.lineWidth = 1;
    ctx.strokeRect(x + 0.5, y + 0.5, w, h);

    ctx.fillStyle = color;
    ctx.font = `${bold ? '600' : '400'} 10.5px Calibri, "Segoe UI", Arial, sans-serif`;
    ctx.textBaseline = 'middle';

    if (align === 'right') {
      ctx.textAlign = 'right';
      ctx.fillText(text, x + w - 5, y + h / 2 + 0.5);
    } else if (align === 'center') {
      ctx.textAlign = 'center';
      ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
    } else {
      ctx.textAlign = 'left';
      ctx.fillText(text, x + 5, y + h / 2 + 0.5);
    }
  }
}
