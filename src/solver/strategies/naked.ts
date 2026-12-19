// Naked Candidates family: naked singles plus naked pairs/triples/quads.

import type { Deduction } from "../types";
import type { Grid } from "../grid";
import { ALL_UNITS, digitOfMask, digitsOfMask, popcount, unitName } from "../grid";
import { combinations } from "./util";

const SUBSET_NAME: Record<number, string> = {
  2: "Naked Pair",
  3: "Naked Triple",
  4: "Naked Quad",
};

export function nakedSingles(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  for (let id = 0; id < 81; id++) {
    if (grid.values[id] !== 0) continue;
    const mask = grid.candidatesOf(id);
    if (popcount(mask) === 1) {
      const digit = digitOfMask(mask);
      out.push({
        kind: "place",
        cell: id,
        digit,
        strategy: "Naked Single",
        note: `${digit} is the only candidate`,
      });
    }
  }
  return out;
}

/** Naked k-subset: k cells in a unit whose candidates union to exactly k digits. */
export function nakedSubsets(grid: Grid, k: number): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  const name = SUBSET_NAME[k];
  for (let u = 0; u < ALL_UNITS.length; u++) {
    const unit = ALL_UNITS[u];
    const empties = unit.filter((id) => grid.values[id] === 0);
    const cells = empties.filter((id) => {
      const n = popcount(grid.candidatesOf(id));
      return n >= 2 && n <= 4;
    });
    if (cells.length < k) continue;
    for (const combo of combinations(cells, k)) {
      let union = 0;
      for (const id of combo) union |= grid.candidatesOf(id);
      if (popcount(union) !== k) continue;
      const inCombo = new Set(combo);
      const digits = digitsOfMask(union).join(",");
      for (const id of empties) {
        if (inCombo.has(id)) continue;
        const mask = grid.candidatesOf(id);
        for (let d = 1; d <= 9; d++) {
          const bit = 1 << (d - 1);
          if (!(union & bit) || !(mask & bit)) continue;
          const key = id * 10 + d;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            kind: "eliminate",
            cell: id,
            digit: d,
            strategy: name,
            note: `${digits} locked in ${unitName(u)}`,
          });
        }
      }
    }
  }
  return out;
}
