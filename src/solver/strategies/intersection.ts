// Intersection Removal family: pointing pairs (box -> line) and
// box/line reduction (line -> box).

import type { Deduction } from "../types";
import type { Grid } from "../grid";
import { BOX_OF, BOXES, COL_OF, COLS, ROW_OF, ROWS, bitOf } from "../grid";

function positionsOf(grid: Grid, cells: number[], digit: number): number[] {
  const bit = bitOf(digit);
  return cells.filter((id) => grid.values[id] === 0 && (grid.candidatesOf(id) & bit) !== 0);
}

/** Pointing pair: a digit's candidates in a box all fall in one row/column. */
export function pointingPairs(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let b = 0; b < 9; b++) {
    const box = BOXES[b];
    for (let d = 1; d <= 9; d++) {
      const pos = positionsOf(grid, box, d);
      if (pos.length < 2 || pos.length > 3) continue;
      const rows = new Set(pos.map((id) => ROW_OF[id]));
      const cols = new Set(pos.map((id) => COL_OF[id]));
      const kind = pos.length === 3 ? "pointing triple" : "pointing pair";
      if (rows.size === 1) {
        const r = ROW_OF[pos[0]];
        for (const id of ROWS[r]) {
          if (BOX_OF[id] === b) continue;
          pushElim(out, seen, grid, id, d, "Pointing Pair", kind);
        }
      } else if (cols.size === 1) {
        const c = COL_OF[pos[0]];
        for (const id of COLS[c]) {
          if (BOX_OF[id] === b) continue;
          pushElim(out, seen, grid, id, d, "Pointing Pair", kind);
        }
      }
    }
  }
  return out;
}

/** Box/line reduction: a digit's candidates in a row (or column) all fall in one box. */
export function boxLineReduction(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let r = 0; r < 9; r++) {
    for (let d = 1; d <= 9; d++) {
      const pos = positionsOf(grid, ROWS[r], d);
      if (pos.length < 2 || pos.length > 3) continue;
      const boxes = new Set(pos.map((id) => BOX_OF[id]));
      if (boxes.size !== 1) continue;
      const b = BOX_OF[pos[0]];
      for (const id of BOXES[b]) {
        if (ROW_OF[id] === r) continue;
        pushElim(out, seen, grid, id, d, "Box/Line Reduction", `line reduction in ${boxLabel(b)}`);
      }
    }
  }
  for (let c = 0; c < 9; c++) {
    for (let d = 1; d <= 9; d++) {
      const pos = positionsOf(grid, COLS[c], d);
      if (pos.length < 2 || pos.length > 3) continue;
      const boxes = new Set(pos.map((id) => BOX_OF[id]));
      if (boxes.size !== 1) continue;
      const b = BOX_OF[pos[0]];
      for (const id of BOXES[b]) {
        if (COL_OF[id] === c) continue;
        pushElim(out, seen, grid, id, d, "Box/Line Reduction", `line reduction in ${boxLabel(b)}`);
      }
    }
  }
  return out;
}

function boxLabel(b: number): string {
  return `box ${b + 1}`;
}

function pushElim(
  out: Deduction[],
  seen: Set<number>,
  grid: Grid,
  cell: number,
  digit: number,
  strategy: string,
  note: string,
): void {
  if ((grid.candidatesOf(cell) & bitOf(digit)) === 0) return;
  const key = cell * 10 + digit;
  if (seen.has(key)) return;
  seen.add(key);
  out.push({ kind: "eliminate", cell, digit, strategy, note });
}
