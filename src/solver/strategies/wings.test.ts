import { describe, expect, it } from "vitest";
import type { Deduction } from "../types";
import { Grid, bitOf } from "../grid";
import { xyzWings, yWings } from "./wings";

function synthetic(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

/** Empty board with every candidate mask zeroed, then the listed overrides. */
function blank(marks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (let id = 0; id < 81; id++) grid.candidates[id] = 0;
  for (const [id, mask] of marks) grid.candidates[id] = mask;
  return grid;
}

const keys = (ds: Deduction[]): number[] =>
  ds.map((d) => d.cell * 10 + d.digit).sort((a, b) => a - b);
const b = (d: number): number => bitOf(d);

describe("y-wing", () => {
  it("eliminates the shared candidate from cells seeing both pincers", () => {
    // pivot 0 = {1,2}; pincers 9 = {1,3} and 10 = {2,3} see each other (row 2
    // and box 1). Every common peer of 9 and 10 carries 3.
    const grid = synthetic([
      [0, b(1) | b(2)],
      [9, b(1) | b(3)],
      [10, b(2) | b(3)],
    ]);
    const threes = yWings(grid).filter((d) => d.digit === 3);
    expect(threes.every((d) => d.strategy === "Y-Wing")).toBe(true);
    expect(keys(threes)).toEqual([13, 23, 113, 123, 133, 143, 153, 163, 173, 183, 193, 203]);
  });

  it("skips pincer pairs that do not see each other", () => {
    // pivot 0 = {1,2}; q = 9 (r2c1) = {1,3} and r = 4 (r1c5) = {2,3} both see
    // the pivot but not each other, so nothing may be eliminated
    const grid = blank([
      [0, b(1) | b(2)],
      [4, b(2) | b(3)],
      [9, b(1) | b(3)],
    ]);
    expect(yWings(grid)).toEqual([]);
  });
});

describe("xyz-wing", () => {
  it("eliminates the common candidate from cells seeing hinge and pincers", () => {
    // hinge 0 = {1,2,4}; pincers 9 = {1,2} and 1 = {1,4} share candidate 1.
    // Cells 2, 10, 11, 18, 19, 20 see all three cells and carry 1.
    const grid = synthetic([
      [0, b(1) | b(2) | b(4)],
      [9, b(1) | b(2)],
      [1, b(1) | b(4)],
      [10, b(1)],
    ]);
    const out = xyzWings(grid);
    expect(out.every((d) => d.strategy === "XYZ-Wing" && d.digit === 1)).toBe(true);
    expect(keys(out)).toEqual([21, 101, 111, 181, 191, 201]);
  });

  it("dedupes an elimination shared by two hinges", () => {
    // hinges 0 and 2 both pair pincers {1,4}/{1,2} sharing digit 1; cell 10
    // sees both wings, so the second hinge's removal of 1 there is a duplicate
    const grid = blank([
      [0, b(1) | b(2) | b(4)],
      [1, b(1) | b(4)],
      [2, b(1) | b(2) | b(4)],
      [9, b(1) | b(2)],
      [10, b(1)],
    ]);
    const out = xyzWings(grid);
    expect(out.every((d) => d.strategy === "XYZ-Wing" && d.digit === 1)).toBe(true);
    expect(keys(out)).toEqual([1, 21, 101]);
  });
});
