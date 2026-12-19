import { describe, expect, it } from "vitest";
import { parse, solve } from "./index";
import type { Step } from "./types";

const byKind = (steps: Step[], kind: Step["kind"]): Step[] => steps.filter((s) => s.kind === kind);

describe("solve", () => {
  it("solves the classic wikipedia puzzle", () => {
    const board = parse(
      [
        "53..7....",
        "6..195...",
        ".98....6.",
        "8...6...3",
        "4..8.3..1",
        "7...2...6",
        ".6....28.",
        "...419..5",
        "....8..79",
      ].join(""),
    );
    const result = solve(board);
    expect(result.solved).toBe(true);
    expect(result.strategy).toBeDefined();
    const givens = board.filter((v) => v !== 0).length;
    expect(byKind(result.steps, "place")).toHaveLength(81 - givens);
    // this puzzle happens to fall entirely to naked singles
    const names = new Set(result.steps.map((s) => s.strategy));
    expect(names.has("Naked Single")).toBe(true);
  });

  it("solves an xyz-wing exemplar from sudokuwiki", () => {
    const board = parse(
      "000900300005821000190600000016000290000070000043000670000008069000213800004009000",
    );
    const result = solve(board);
    expect(result.solved).toBe(true);
  });

  it("stops cleanly on an empty board", () => {
    const result = solve(parse("."));
    expect(result.solved).toBe(false);
    expect(result.strategy).toBeUndefined();
    expect(result.steps).toHaveLength(81);
    expect(byKind(result.steps, "place")).toHaveLength(0);
    expect(byKind(result.steps, "eliminate")).toHaveLength(0);
    expect(result.steps.every((s) => s.kind === "mark")).toBe(true);
  });

  it("stops cleanly when no strategy applies", () => {
    const result = solve(parse("5"));
    expect(result.solved).toBe(false);
    expect(byKind(result.steps, "place")).toHaveLength(0);
    expect(byKind(result.steps, "eliminate")).toHaveLength(0);
  });

  it("rejects invalid boards", () => {
    const dup = parse("55");
    expect(() => solve(dup)).toThrow(/duplicate given/);
    expect(() => solve([10, ...new Array<number>(80).fill(0)])).toThrow(/not a digit/);
    expect(() => solve(new Array<number>(80).fill(0))).toThrow(/81 cells/);
  });

  it("emits only known strategy names", () => {
    const known: Record<string, true> = {
      Candidates: true,
      "Naked Single": true,
      "Hidden Single": true,
      "Naked Pair": true,
      "Naked Triple": true,
      "Naked Quad": true,
      "Hidden Pair": true,
      "Hidden Triple": true,
      "Hidden Quad": true,
      "Pointing Pair": true,
      "Box/Line Reduction": true,
      "X-Wing": true,
      "Y-Wing": true,
      Swordfish: true,
      "XYZ-Wing": true,
    };
    const board = parse(
      "000900300005821000190600000016000290000070000043000670000008069000213800004009000",
    );
    for (const step of solve(board).steps) expect(known[step.strategy]).toBe(true);
  });
});
