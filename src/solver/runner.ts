import type { Deduction, SolveResult, Step, Strategy } from "./types";
import { Grid, PEERS, bitOf, digitsOfMask } from "./grid";
import { nakedSingles, nakedSubsets } from "./strategies/naked";
import { hiddenSingles, hiddenSubsets } from "./strategies/hidden";
import { boxLineReduction, pointingPairs } from "./strategies/intersection";
import { swordfish, xWings } from "./strategies/fish";
import { xyzWings, yWings } from "./strategies/wings";

/**
 * Strategies in SudokuWiki difficulty order (strategy_families): the basic
 * families first (Naked Candidates, Hidden Candidates, Intersection Removal),
 * then the tough ones (X-Wing, Y-Wing, Swordfish, XYZ-Wing). Singles from both
 * basic pages run first, then subsets, then intersection removal.
 */
const STRATEGIES: Strategy[] = [
  { name: "Naked Single", run: nakedSingles },
  { name: "Hidden Single", run: hiddenSingles },
  { name: "Naked Pair", run: (grid) => nakedSubsets(grid, 2) },
  { name: "Naked Triple", run: (grid) => nakedSubsets(grid, 3) },
  { name: "Naked Quad", run: (grid) => nakedSubsets(grid, 4) },
  { name: "Hidden Pair", run: (grid) => hiddenSubsets(grid, 2) },
  { name: "Hidden Triple", run: (grid) => hiddenSubsets(grid, 3) },
  { name: "Hidden Quad", run: (grid) => hiddenSubsets(grid, 4) },
  { name: "Pointing Pair", run: pointingPairs },
  { name: "Box/Line Reduction", run: boxLineReduction },
  { name: "X-Wing", run: xWings },
  { name: "Y-Wing", run: yWings },
  { name: "Swordfish", run: swordfish },
  { name: "XYZ-Wing", run: xyzWings },
];

export function solve(board: number[]): SolveResult {
  const grid = new Grid(board);
  const steps: Step[] = [];
  for (let id = 0; id < 81; id++) {
    if (grid.values[id] !== 0) continue;
    steps.push({
      strategy: "Candidates",
      id,
      digit: null,
      kind: "mark",
      note: `candidates: ${digitsOfMask(grid.candidatesOf(id)).join(", ")}`,
    });
  }

  let last: string | undefined;
  while (!grid.isSolved()) {
    let progressed = false;
    for (const strat of STRATEGIES) {
      const deductions = strat.run(grid);
      if (deductions.length === 0) continue;
      let applied = 0;
      for (const ded of deductions) {
        if (apply(grid, ded, steps)) applied++;
      }
      if (applied === 0) break; // every deduction contradicted the board: stop cleanly
      progressed = true;
      last = deductions[deductions.length - 1].strategy;
      break; // the grid changed; restart from the first strategy
    }
    if (!progressed) break; // no implemented strategy applies: stop cleanly
  }
  return { solved: grid.isSolved(), steps, strategy: last };
}

/**
 * A deduction is applicable only when it does not contradict the grid as it
 * stands. A contradictory board can make a strategy batch offer stale or
 * impossible deductions (a digit a peer just took, a placement that would
 * exhaust a peer, an elimination of a cell's last candidate); those are
 * skipped instead of crashing the solve.
 */
function applicable(grid: Grid, ded: Deduction): boolean {
  const bit = bitOf(ded.digit);
  if (grid.values[ded.cell] !== 0) return false;
  const mask = grid.candidates[ded.cell];
  if ((mask & bit) === 0) return false;
  if (ded.kind === "eliminate" && (mask & ~bit) === 0) return false;
  if (ded.kind === "place") {
    for (const peer of PEERS[ded.cell]) {
      if (grid.values[peer] !== 0) continue;
      if ((grid.candidates[peer] & ~bit) === 0) return false;
    }
  }
  return true;
}

/** Applies one deduction to the grid and records it as a step. */
function apply(grid: Grid, ded: Deduction, steps: Step[]): boolean {
  if (!applicable(grid, ded)) return false;
  if (ded.kind === "place") {
    grid.place(ded.cell, ded.digit);
    steps.push({
      strategy: ded.strategy,
      id: ded.cell,
      digit: ded.digit,
      kind: "place",
      note: ded.note,
    });
    return true;
  }
  grid.eliminate(ded.cell, ded.digit);
  steps.push({
    strategy: ded.strategy,
    id: ded.cell,
    digit: ded.digit,
    kind: "eliminate",
    note: ded.note,
  });
  return true;
}
