// X-Wing family (k-line fish): k base lines each holding 2..k candidates of a
// digit, all confined to exactly k cover lines. k=2 is the X-Wing, k=3 the
// Swordfish. Eliminations land on the cover lines outside the base lines.

import type { Deduction } from "../types";
import type { Grid } from "../grid";
import { COL_OF, COLS, ROW_OF, ROWS, bitOf, popcount } from "../grid";
import { combinations } from "./util";

function fish(grid: Grid, digit: number, k: number, baseRows: boolean, name: string): Deduction[] {
  const out: Deduction[] = [];
  const bit = bitOf(digit);
  const baseLines = baseRows ? ROWS : COLS;
  const coverLines = baseRows ? COLS : ROWS;
  const linePos: number[][] = baseLines.map((line) =>
    line.filter((id) => grid.values[id] === 0 && (grid.candidatesOf(id) & bit) !== 0),
  );
  const usable: number[] = [];
  for (let i = 0; i < baseLines.length; i++) {
    const n = linePos[i].length;
    if (n >= 2 && n <= k) usable.push(i);
  }
  if (usable.length < k) return out;
  for (const combo of combinations(usable, k)) {
    let cover = 0;
    for (const i of combo) {
      for (const id of linePos[i]) cover |= bitOf((baseRows ? COL_OF[id] : ROW_OF[id]) + 1);
    }
    if (popcount(cover) !== k) continue;
    const baseSet = new Set(combo);
    for (let c = 0; c < coverLines.length; c++) {
      if ((cover & bitOf(c + 1)) === 0) continue;
      for (const id of coverLines[c]) {
        const base = baseRows ? ROW_OF[id] : COL_OF[id];
        if (baseSet.has(base)) continue;
        if ((grid.candidatesOf(id) & bit) === 0) continue;
        out.push({
          kind: "eliminate",
          cell: id,
          digit,
          strategy: name,
          note: `${name.toLowerCase()} on ${digit}`,
        });
      }
    }
  }
  return out;
}

function dedup(deductions: Deduction[], seen: Set<number>, out: Deduction[]): void {
  for (const ded of deductions) {
    const key = ded.cell * 10 + ded.digit;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(ded);
  }
}

export function xWings(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let d = 1; d <= 9; d++) {
    dedup(fish(grid, d, 2, true, "X-Wing"), seen, out);
    dedup(fish(grid, d, 2, false, "X-Wing"), seen, out);
  }
  return out;
}

export function swordfish(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let d = 1; d <= 9; d++) {
    dedup(fish(grid, d, 3, true, "Swordfish"), seen, out);
    dedup(fish(grid, d, 3, false, "Swordfish"), seen, out);
  }
  return out;
}
