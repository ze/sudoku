// Public solver API. The solver is standalone: nothing outside src/solver
// imports it (UI wiring is a separate flow).

export { parse, repr } from "./grid";
export { solve } from "./runner";
export type { SolveResult, Step } from "./types";
