import { describe, expect, it } from "vitest";
import type { Deduction } from "../types";
import { Grid, bitOf } from "../grid";
import { boxLineReduction, pointingPairs } from "./intersection";

function synthetic(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

const keys = (ds: Deduction[]): number[] =>
  ds.map((d) => d.cell * 10 + d.digit).sort((a, b) => a - b);

const FIVE = bitOf(5);
const NO_FIVE = 0x1ff & ~FIVE;

/** Empty board with every candidate mask zeroed, then the listed overrides. */
function blank(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (let id = 0; id < 81; id++) grid.candidates[id] = 0;
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

describe("pointing pair", () => {
  it("eliminates along the row the box's 5s point into", () => {
    // box 1: 5s only in cells 0,1 (row 1); row 1 outside the box carries 5
    const grid = synthetic([
      [0, FIVE],
      [1, FIVE],
      [3, FIVE],
      [4, FIVE],
      [5, FIVE],
      [6, FIVE],
      [7, FIVE],
      [8, FIVE],
      [2, NO_FIVE],
      [9, NO_FIVE],
      [10, NO_FIVE],
      [11, NO_FIVE],
      [18, NO_FIVE],
      [19, NO_FIVE],
      [20, NO_FIVE],
    ]);
    const out = pointingPairs(grid);
    expect(out.every((d) => d.strategy === "Pointing Pair")).toBe(true);
    expect(keys(out)).toEqual([35, 45, 55, 65, 75, 85]);
  });

  it("dedupes an elimination shared by two pointing shapes", () => {
    // boxes 1 and 2 confine their 5s to row 1; the row-1 removals overlap,
    // so box 1's triple and box 2's triple re-remove cells box 1 already hit
    const grid = blank([
      [0, FIVE],
      [1, FIVE],
      [3, FIVE],
      [4, FIVE],
      [5, FIVE],
      [6, FIVE],
      [7, FIVE],
      [8, FIVE],
    ]);
    const out = pointingPairs(grid);
    expect(out.every((d) => d.strategy === "Pointing Pair")).toBe(true);
    expect(keys(out)).toEqual([5, 15, 35, 45, 55, 65, 75, 85]);
  });
});

describe("box/line reduction", () => {
  it("eliminates in the box the row's 5s are confined to", () => {
    // row 1: 5s only in cells 0,1 (box 1); the rest of box 1 carries 5
    const grid = synthetic([
      [0, FIVE],
      [1, FIVE],
      [2, NO_FIVE],
      [3, NO_FIVE],
      [4, NO_FIVE],
      [5, NO_FIVE],
      [6, NO_FIVE],
      [7, NO_FIVE],
      [8, NO_FIVE],
    ]);
    const out = boxLineReduction(grid);
    expect(out.every((d) => d.strategy === "Box/Line Reduction")).toBe(true);
    expect(keys(out)).toEqual([95, 105, 115, 185, 195, 205]);
  });
});
