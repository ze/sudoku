import { describe, expect, it } from "vitest";
import type { Deduction } from "../types";
import { Grid, bitOf, parse } from "../grid";
import { nakedSingles, nakedSubsets } from "./naked";

/** Synthetic candidate state: empty board, fallback mask everywhere, overrides on top. */
function synthetic(marks: Array<[number, number]>, fallback: number): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (let id = 0; id < 81; id++) grid.candidates[id] = fallback;
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

const keys = (ds: Deduction[]): number[] =>
  ds.map((d) => d.cell * 10 + d.digit).sort((a, b) => a - b);

const b = (d: number): number => bitOf(d);

describe("naked singles", () => {
  it("places the only candidate on a real board", () => {
    // row 1 holds 1,2,3,4,6,7,8,9 -> cell 8 (r1c9) is forced to 5
    const board = parse("12346789" + ".".repeat(73));
    const out = nakedSingles(new Grid(board));
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "place", cell: 8, digit: 5, strategy: "Naked Single" });
  });
});

describe("naked subsets", () => {
  it("finds a naked pair in a row", () => {
    // cells 0,1 = {1,2}; cell 2 = {8,9} (no triple); cells 3..8 = full.
    // Fallback excludes 1,2 so only row 1 can lose them.
    const grid = synthetic(
      [
        [0, b(1) | b(2)],
        [1, b(1) | b(2)],
        [2, b(8) | b(9)],
        [3, 0x1ff],
        [4, 0x1ff],
        [5, 0x1ff],
        [6, 0x1ff],
        [7, 0x1ff],
        [8, 0x1ff],
      ],
      0x1ff & ~(b(1) | b(2)),
    );
    const pair = nakedSubsets(grid, 2);
    expect(pair.every((d) => d.strategy === "Naked Pair")).toBe(true);
    expect(keys(pair)).toEqual(
      [3, 4, 5, 6, 7, 8].flatMap((c) => [c * 10 + 1, c * 10 + 2]).sort((a, x) => a - x),
    );
    expect(nakedSubsets(grid, 3)).toEqual([]);
    expect(nakedSubsets(grid, 4)).toEqual([]);
  });

  it("finds a naked triple without a pair or quad", () => {
    // cells 0,1,2 = {1,2},{2,3},{1,3}; cells 3..8 full; fallback excludes 1,2,3
    const grid = synthetic(
      [
        [0, b(1) | b(2)],
        [1, b(2) | b(3)],
        [2, b(1) | b(3)],
        [3, 0x1ff],
        [4, 0x1ff],
        [5, 0x1ff],
        [6, 0x1ff],
        [7, 0x1ff],
        [8, 0x1ff],
      ],
      0x1ff & ~(b(1) | b(2) | b(3)),
    );
    const triple = nakedSubsets(grid, 3);
    expect(triple.every((d) => d.strategy === "Naked Triple")).toBe(true);
    expect(keys(triple)).toEqual(
      [3, 4, 5, 6, 7, 8].flatMap((c) => [c * 10 + 1, c * 10 + 2, c * 10 + 3]).sort((a, x) => a - x),
    );
    expect(nakedSubsets(grid, 2)).toEqual([]);
    expect(nakedSubsets(grid, 4)).toEqual([]);
  });

  it("dedupes an elimination shared by two units", () => {
    // row 1 and box 1 each hold a naked pair on digits 1,2 (cells 0,3 and
    // 0,9); cell 1 (r1c2, in both units) carries a 1 both pairs want removed
    const grid = synthetic(
      [
        [0, b(1) | b(2)],
        [1, b(1) | b(4)],
        [3, b(1) | b(2)],
        [9, b(1) | b(2)],
      ],
      0,
    );
    const out = nakedSubsets(grid, 2);
    expect(out.every((d) => d.strategy === "Naked Pair")).toBe(true);
    expect(keys(out)).toEqual([11]);
  });

  it("finds a naked quad without a smaller subset", () => {
    // four 2-subsets of {1,2,3,4} whose every 3-subset unions to 4 digits;
    // fallback excludes 1..4 so only row 1 can lose them
    const grid = synthetic(
      [
        [0, b(1) | b(2)],
        [1, b(3) | b(4)],
        [2, b(1) | b(3)],
        [3, b(2) | b(4)],
        [4, 0x1ff],
        [5, 0x1ff],
        [6, 0x1ff],
        [7, 0x1ff],
        [8, 0x1ff],
      ],
      0x1ff & ~(b(1) | b(2) | b(3) | b(4)),
    );
    const quad = nakedSubsets(grid, 4);
    expect(quad.every((d) => d.strategy === "Naked Quad")).toBe(true);
    expect(keys(quad)).toEqual(
      [4, 5, 6, 7, 8]
        .flatMap((c) => [c * 10 + 1, c * 10 + 2, c * 10 + 3, c * 10 + 4])
        .sort((a, x) => a - x),
    );
    expect(nakedSubsets(grid, 2)).toEqual([]);
    expect(nakedSubsets(grid, 3)).toEqual([]);
  });
});
