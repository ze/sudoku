import type { Grid } from "./grid";

/** A single deduction produced by a strategy, before it is applied to the grid. */
export type Deduction = {
  kind: "place" | "eliminate";
  /** Cell id 0..80, row-major. */
  cell: number;
  /** Digit 1..9 being placed or eliminated. */
  digit: number;
  strategy: string;
  note?: string;
};

/** A strategy transforms the grid by returning deductions; empty array = no progress. */
export type Strategy = {
  name: string;
  run(grid: Grid): Deduction[];
};

/** One step of the solve trace, in the shape the UI consumes. */
export type Step = {
  strategy: string;
  /** Cell id 0..80, row-major. */
  id: number;
  digit: number | null;
  kind: "place" | "mark" | "eliminate";
  note?: string;
};

export type SolveResult = {
  solved: boolean;
  steps: Step[];
  /** Name of the strategy behind the last deduction, if any. */
  strategy?: string;
};
