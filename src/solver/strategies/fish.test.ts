import { describe, expect, it } from "vitest";
import type { Deduction } from "../types";
import { Grid, bitOf } from "../grid";
import { swordfish, xWings } from "./fish";

/** Assign every cell a mask: listed cells get theirs, everything else `fallback`. */
function gridWith(marks: Array<[number, number]>, fallback: number): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  const map = new Map(marks);
  for (let id = 0; id < 81; id++) grid.candidates[id] = map.get(id) ?? fallback;
  return grid;
}

const keys = (ds: Deduction[]): number[] =>
  ds.map((d) => d.cell * 10 + d.digit).sort((a, b) => a - b);

describe("x-wing", () => {
  it("eliminates on the cover columns outside the base rows", () => {
    // digit 5: rows 1 and 4 hold it only in columns 3 and 6 (cells 2,5 / 29,32).
    // Cover cells keep 5 in exactly one cover column per other row, so no other
    // row becomes a usable base line.
    const five = bitOf(5);
    const grid = gridWith(
      [
        [2, five],
        [5, five],
        [29, five],
        [32, five],
        [11, 0x1ff],
        [23, 0x1ff],
        [38, 0x1ff],
        [50, 0x1ff],
        [56, 0x1ff],
        [68, 0x1ff],
        [74, 0x1ff],
      ],
      0x1ff & ~five,
    );
    const out = xWings(grid);
    expect(out.every((d) => d.strategy === "X-Wing" && d.digit === 5)).toBe(true);
    expect(keys(out)).toEqual([115, 235, 385, 505, 565, 685, 745]);
  });

  it("dedupes eliminations from overlapping base-line combos", () => {
    // digit 5: rows 1,2,3 each hold it only in columns 3 and 6, so all three
    // row pairs are base combos and their cover-column removals overlap
    const five = bitOf(5);
    const grid = gridWith(
      [
        [2, five],
        [5, five],
        [11, five],
        [14, five],
        [20, five],
        [23, five],
        [38, five],
      ],
      0x1ff & ~five,
    );
    const out = xWings(grid);
    expect(out.every((d) => d.strategy === "X-Wing" && d.digit === 5)).toBe(true);
    expect(keys(out)).toEqual([25, 55, 115, 145, 205, 235, 385]);
  });
});

describe("swordfish", () => {
  it("eliminates on the cover columns outside the base rows", () => {
    // digit 7: rows 1,3,5 hold it in columns 2,5 / 2,7 / 2,5,7 (cells 1,4 / 19,24 / 37,40,42).
    // Cover cells keep 7 in exactly one cover column per other row.
    const seven = bitOf(7);
    const grid = gridWith(
      [
        [1, seven],
        [4, seven],
        [19, seven],
        [24, seven],
        [37, seven],
        [40, seven],
        [42, seven],
        [10, 0x1ff],
        [31, 0x1ff],
        [51, 0x1ff],
        [55, 0x1ff],
        [67, 0x1ff],
        [78, 0x1ff],
      ],
      0x1ff & ~seven,
    );
    const out = swordfish(grid);
    expect(out.every((d) => d.strategy === "Swordfish" && d.digit === 7)).toBe(true);
    expect(keys(out)).toEqual([107, 317, 517, 557, 677, 787]);
  });
});
