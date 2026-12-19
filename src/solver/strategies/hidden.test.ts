import { describe, expect, it } from "vitest";
import type { Deduction } from "../types";
import { Grid, bitOf } from "../grid";
import { hiddenSingles, hiddenSubsets } from "./hidden";

function synthetic(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

const keys = (ds: Deduction[]): number[] =>
  ds.map((d) => d.cell * 10 + d.digit).sort((a, b) => a - b);

const b = (d: number): number => bitOf(d);
const noDigits = (...ds: number[]): number => 0x1ff & ~ds.reduce((m, d) => m | b(d), 0);

/** Empty board with every candidate mask zeroed, then the listed overrides. */
function blank(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (let id = 0; id < 81; id++) grid.candidates[id] = 0;
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

describe("hidden singles", () => {
  it("places a digit that has one spot in a unit", () => {
    // row 1: cell 0 = {1,5}; every other cell of row 1 lacks 1
    const grid = synthetic([
      [0, b(1) | b(5)],
      [1, noDigits(1)],
      [2, noDigits(1)],
      [3, noDigits(1)],
      [4, noDigits(1)],
      [5, noDigits(1)],
      [6, noDigits(1)],
      [7, noDigits(1)],
      [8, noDigits(1)],
    ]);
    const out = hiddenSingles(grid);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ kind: "place", cell: 0, digit: 1, strategy: "Hidden Single" });
  });
});

describe("hidden subsets", () => {
  // shared stage for row 1: cells 0..3 hold the confined digits, cells 4..8
  // carry filler digits (5,9) that appear nowhere else in the unit, so they
  // are never confined; 6/7/8 live in cells 5/6/7 outside the subsets.
  const filler = noDigits(1, 2, 3, 4, 6, 7, 8); // digits 5,9

  it("finds a hidden pair", () => {
    // 1,2 confined to cells 0,1; 6 also in cell 5, 7 also in cell 6 (not confined)
    const grid = synthetic([
      [0, b(1) | b(2) | b(6)],
      [1, b(1) | b(2) | b(7)],
      [5, b(6)],
      [6, b(7)],
      [2, filler],
      [3, filler],
      [4, filler],
      [7, filler],
      [8, filler],
    ]);
    const pair = hiddenSubsets(grid, 2);
    expect(pair.every((d) => d.strategy === "Hidden Pair")).toBe(true);
    expect(keys(pair)).toEqual([0 * 10 + 6, 1 * 10 + 7].sort((a, x) => a - x));
  });

  it("finds a hidden triple", () => {
    // 1,2,3 confined to cells 0,1,2; 6 in cell 0 (+5), 7 in cell 1 (+6)
    const grid = synthetic([
      [0, b(1) | b(2) | b(6)],
      [1, b(2) | b(3) | b(7)],
      [2, b(2) | b(3)],
      [5, b(6)],
      [6, b(7)],
      [3, filler],
      [4, filler],
      [7, filler],
      [8, filler],
    ]);
    const triple = hiddenSubsets(grid, 3);
    expect(triple.every((d) => d.strategy === "Hidden Triple")).toBe(true);
    expect(keys(triple)).toEqual([6, 17].sort((a, x) => a - x));
  });

  it("dedupes an elimination shared by two units", () => {
    // digits 1,2 are confined to cells 0,3 of row 1 and to cells 0,9 of box 1;
    // cell 0 also carries a 3, which both hidden pairs try to remove
    const grid = blank([
      [0, b(1) | b(2) | b(3)],
      [3, b(1) | b(2)],
      [4, b(3)],
      [9, b(1) | b(2)],
      [18, b(3)],
      [27, b(3)],
    ]);
    const out = hiddenSubsets(grid, 2);
    expect(out.every((d) => d.strategy === "Hidden Pair")).toBe(true);
    expect(keys(out)).toEqual([3]);
  });

  it("finds a hidden quad", () => {
    // 1,2,3,4 confined to cells 0..3; 6 in cell 0 (+5), 7 in cell 1 (+6), 8 in cell 2 (+7)
    const grid = synthetic([
      [0, b(1) | b(2) | b(6)],
      [1, b(2) | b(3) | b(7)],
      [2, b(1) | b(3) | b(8)],
      [3, b(1) | b(2) | b(3) | b(4)],
      [5, b(6)],
      [6, b(7)],
      [7, b(8)],
      [4, filler],
      [8, filler],
    ]);
    const quad = hiddenSubsets(grid, 4);
    expect(quad.every((d) => d.strategy === "Hidden Quad")).toBe(true);
    expect(keys(quad)).toEqual([6, 17, 28].sort((a, x) => a - x));
  });
});
