// Hidden Candidates family: hidden singles plus hidden pairs/triples/quads.

import type { Deduction } from "../types";
import type { Grid } from "../grid";
import { ALL_UNITS, bitOf, digitsOfMask, unitName } from "../grid";
import { combinations } from "./util";

const SUBSET_NAME: Record<number, string> = {
  2: "Hidden Pair",
  3: "Hidden Triple",
  4: "Hidden Quad",
};

export function hiddenSingles(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  for (let u = 0; u < ALL_UNITS.length; u++) {
    const unit = ALL_UNITS[u];
    for (let d = 1; d <= 9; d++) {
      const bit = bitOf(d);
      let only = -1;
      let count = 0;
      for (const id of unit) {
        if (grid.values[id] !== 0) continue;
        if (grid.candidatesOf(id) & bit) {
          count++;
          only = id;
        }
      }
      if (count === 1) {
        out.push({
          kind: "place",
          cell: only,
          digit: d,
          strategy: "Hidden Single",
          note: `${d} has only one spot in ${unitName(u)}`,
        });
      }
    }
  }
  return out;
}

/** Hidden k-subset: k digits confined to the same k cells of a unit. */
export function hiddenSubsets(grid: Grid, k: number): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  const name = SUBSET_NAME[k];
  for (let u = 0; u < ALL_UNITS.length; u++) {
    const unit = ALL_UNITS[u];
    const empties = unit.filter((id) => grid.values[id] === 0);
    if (empties.length < k) continue;
    // positions of each digit within the unit (empty cells only)
    const positions: number[][] = Array.from({ length: 10 }, () => []);
    for (const id of empties) {
      const mask = grid.candidatesOf(id);
      for (let d = 1; d <= 9; d++) if (mask & bitOf(d)) positions[d].push(id);
    }
    for (const combo of combinations(empties, k)) {
      const inCombo = new Set(combo);
      let subset = 0;
      let n = 0;
      for (let d = 1; d <= 9; d++) {
        const pos = positions[d];
        if (pos.length === 0 || pos.length > k) continue;
        if (pos.every((id) => inCombo.has(id))) {
          subset |= bitOf(d);
          n++;
        }
      }
      if (n !== k) continue;
      const digits = digitsOfMask(subset).join(",");
      for (const id of combo) {
        const outside = grid.candidatesOf(id) & ~subset;
        for (let d = 1; d <= 9; d++) {
          if (!(outside & bitOf(d))) continue;
          const key = id * 10 + d;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            kind: "eliminate",
            cell: id,
            digit: d,
            strategy: name,
            note: `${digits} confined to ${k} cells of ${unitName(u)}`,
          });
        }
      }
    }
  }
  return out;
}
