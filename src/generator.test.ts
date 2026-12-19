// Generator verification: uniqueness, given/solution consistency, and solver
// completion. The solution counter below is written independently of both
// src/generator and src/solver.

import { describe, expect, it } from "vitest";
import { DIFFICULTIES, countSolutions, generate } from "./generator";
import { solve } from "./solver/index";
import type { Step } from "./solver/types";

const rowOf = (id: number): number => Math.floor(id / 9);
const colOf = (id: number): number => id % 9;
const boxOf = (id: number): number => Math.floor(id / 27) * 3 + Math.floor((id % 9) / 3);

/** Counts completions independently (unit-seen arrays, cell-order recursion). */
function countIndependent(grid: number[], cap = 2): number {
  const unitIds: number[][] = Array.from({ length: 27 }, (_, u) => {
    const ids: number[] = [];
    for (let id = 0; id < 81; id++) {
      const inUnit = u < 9 ? rowOf(id) === u : u < 18 ? colOf(id) === u - 9 : boxOf(id) === u - 18;
      if (inUnit) ids.push(id);
    }
    return ids;
  });
  const seen: boolean[][] = Array.from({ length: 27 }, () => new Array<boolean>(10).fill(false));
  for (let id = 0; id < 81; id++) {
    const v = grid[id];
    if (v === 0) continue;
    for (let u = 0; u < 27; u++) if (unitIds[u].includes(id)) seen[u][v] = true;
  }
  let count = 0;
  const rec = (id: number): void => {
    if (count >= cap) return;
    while (id < 81 && grid[id] !== 0) id++;
    if (id === 81) {
      count++;
      return;
    }
    const units: number[] = [];
    for (let u = 0; u < 27; u++) if (unitIds[u].includes(id)) units.push(u);
    for (let d = 1; d <= 9; d++) {
      if (units.some((u) => seen[u][d])) continue;
      grid[id] = d;
      for (const u of units) seen[u][d] = true;
      rec(id + 1);
      grid[id] = 0;
      for (const u of units) seen[u][d] = false;
      if (count >= cap) return;
    }
  };
  rec(0);
  return count;
}

function isFullValidSolution(board: number[]): boolean {
  for (let u = 0; u < 27; u++) {
    const digits = new Set<number>();
    for (let id = 0; id < 81; id++) {
      const inUnit = u < 9 ? rowOf(id) === u : u < 18 ? colOf(id) === u - 9 : boxOf(id) === u - 18;
      if (inUnit) digits.add(board[id]);
    }
    if (digits.size !== 9 || digits.has(0)) return false;
  }
  return true;
}

/** Rebuilds the board the solver reached from its place steps. */
function finalFromSteps(givens: number[], steps: Step[]): number[] {
  const final = [...givens];
  for (const s of steps) if (s.kind === "place" && s.digit !== null) final[s.id] = s.digit;
  return final;
}

describe("countSolutions", () => {
  it("caps at the limit on an empty board", () => {
    expect(countSolutions(new Array<number>(81).fill(0), 2)).toBe(2);
  });

  it("counts one for a completed valid board", () => {
    const board: number[] = [];
    for (let r = 0; r < 9; r++)
      for (let c = 0; c < 9; c++) board.push((((r % 3) * 3 + Math.floor(r / 3) + c) % 9) + 1);
    expect(countSolutions(board, 2)).toBe(1);
  });

  it("agrees with the independent counter on generated puzzles", () => {
    for (let i = 0; i < 5; i++) {
      const { givens } = generate("medium");
      expect(countSolutions([...givens], 2)).toBe(countIndependent([...givens], 2));
    }
  });
});

describe("generate", () => {
  for (const { id, givens: target } of DIFFICULTIES) {
    const samples = id === "easy" || id === "medium" ? 10 : 6;
    it(`${id}: consistent givens, unique solution, solver completes where expected`, () => {
      let solverSolved = 0;
      for (let i = 0; i < samples; i++) {
        const { givens, solution } = generate(id);
        // the dig is single-pass: a locked puzzle (every remaining given
        // critical) can stop above the target, so the target is best-effort
        expect(givens.filter((v) => v !== 0).length, `givens count`).toBeGreaterThanOrEqual(target);
        expect(isFullValidSolution(solution), "solution valid").toBe(true);
        for (let cell = 0; cell < 81; cell++) {
          if (givens[cell] !== 0) expect(givens[cell], `given at ${cell}`).toBe(solution[cell]);
        }
        expect(countIndependent([...givens], 2), `unique at ${i}`).toBe(1);
        const result = solve(givens);
        if (result.solved) {
          solverSolved++;
          expect(finalFromSteps(givens, result.steps), `final at ${i}`).toEqual(solution);
        }
      }
      // easy/medium puzzles always fall to the strategy set; hard/extreme may
      // legitimately stall (the wiki grades those with strategies this solver
      // does not implement), so only the invariant above is pinned there.
      if (id === "easy" || id === "medium") expect(solverSolved).toBe(samples);
    }, 120000);
  }
});
