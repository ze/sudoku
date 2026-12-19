import { describe, expect, it } from "vitest";
import { combinations } from "./util";

describe("combinations", () => {
  it("returns a single empty combination for k = 0", () => {
    expect(combinations([1, 2, 3], 0)).toEqual([[]]);
  });

  it("returns nothing when there are fewer items than k", () => {
    expect(combinations([1, 2], 3)).toEqual([]);
    expect(combinations([], 1)).toEqual([]);
  });

  it("lists k-combinations in lexicographic index order", () => {
    expect(combinations(["a", "b", "c"], 2)).toEqual([
      ["a", "b"],
      ["a", "c"],
      ["b", "c"],
    ]);
  });
});
