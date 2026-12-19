import { describe, expect, it } from "vitest";
import { Grid, PEERS, bitOf, digitsOfMask, parse, popcount, repr } from "./grid";

const empty = (): number[] => new Array<number>(81).fill(0);

describe("parse / repr", () => {
  it("parses the app's ?board= encoding", () => {
    const board = parse("53..7....6");
    expect(board.slice(0, 10)).toEqual([5, 3, 0, 0, 7, 0, 0, 0, 0, 6]);
    expect(board).toHaveLength(81);
  });

  it("treats 0 and junk characters as empty, pads short input", () => {
    // like the app's ?board= parser, every character position counts
    expect(parse("0x5")).toEqual([0, 0, 5, ...empty().slice(3)]);
    expect(parse("")).toEqual(empty());
  });

  it("repr round-trips and trims trailing empties", () => {
    expect(repr(empty())).toBe("");
    const board = parse("5.....3");
    expect(repr(board)).toBe("5.....3");
    expect(parse(repr(board))).toEqual(board);
  });
});

describe("Grid candidate generation", () => {
  it("computes initial candidates from givens", () => {
    const board = empty();
    board[0] = 5; // r1c1
    const grid = new Grid(board);
    expect(grid.candidatesOf(0)).toBe(0); // filled
    expect(digitsOfMask(grid.candidatesOf(1))).toEqual([1, 2, 3, 4, 6, 7, 8, 9]); // row
    expect(digitsOfMask(grid.candidatesOf(9))).toEqual([1, 2, 3, 4, 6, 7, 8, 9]); // column
    expect(digitsOfMask(grid.candidatesOf(10))).toEqual([1, 2, 3, 4, 6, 7, 8, 9]); // box
    expect(digitsOfMask(grid.candidatesOf(40))).toHaveLength(9); // unrelated
    expect(popcount(grid.candidatesOf(40))).toBe(9);
  });

  it("builds peers and prunes on place", () => {
    expect([...PEERS[0]].sort((a, b) => a - b)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 18, 19, 20, 27, 36, 45, 54, 63, 72,
    ]);
    const board = empty();
    board[40] = 7;
    const g2 = new Grid(board);
    expect(g2.candidatesOf(41) & bitOf(7)).toBe(0); // row peer
    expect(g2.candidatesOf(31) & bitOf(7)).toBe(0); // column peer
    expect(g2.candidatesOf(49) & bitOf(7)).toBe(0); // box peer
    expect(g2.candidatesOf(33) & bitOf(7)).toBe(bitOf(7)); // unrelated keeps 7
  });
});

describe("Grid mutations", () => {
  it("place clears the cell and prunes peers", () => {
    const board = empty();
    const grid = new Grid(board);
    grid.place(40, 7);
    expect(grid.values[40]).toBe(7);
    expect(grid.candidatesOf(40)).toBe(0);
    expect(grid.candidatesOf(41) & bitOf(7)).toBe(0);
    expect(grid.isSolved()).toBe(false);
  });

  it("rejects invalid boards and mutations", () => {
    expect(() => new Grid(empty().slice(1))).toThrow(/81 cells/);
    const bad = empty();
    bad[0] = 10;
    expect(() => new Grid(bad)).toThrow(/not a digit/);
    const dup = empty();
    dup[0] = 5;
    dup[1] = 5;
    expect(() => new Grid(dup)).toThrow(/duplicate given 5 in row 1/);
    const g = new Grid(empty());
    g.place(40, 7);
    expect(() => g.place(40, 3)).toThrow(/already filled/);
    expect(() => g.eliminate(40, 3)).toThrow(/is filled/);
    expect(() => g.eliminate(41, 3)).not.toThrow();
    expect(() => g.eliminate(41, 3)).toThrow(/not a candidate/);
    expect(() => g.place(41, 7)).toThrow(/already in a peer unit/);
    const exhausted = new Grid(empty());
    exhausted.candidates[5] = bitOf(4);
    expect(() => exhausted.eliminate(5, 4)).toThrow(/candidates exhausted/);
    const cornered = new Grid(empty());
    cornered.candidates[40] = bitOf(5); // r5c5 keeps only 5
    expect(() => cornered.place(49, 5)).toThrow(/candidates exhausted/);
  });

  it("isSolved on a full valid grid", () => {
    const solution: number[] = [];
    for (let r = 0; r < 9; r++) {
      for (let c = 0; c < 9; c++) solution.push((((r % 3) * 3 + Math.floor(r / 3) + c) % 9) + 1);
    }
    const grid = new Grid(solution);
    expect(grid.isSolved()).toBe(true);
  });
});
