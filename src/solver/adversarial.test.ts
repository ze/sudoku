// Adversarial verification of the solver against an independent reference
// implementation and the SudokuWiki strategy definitions
// (https://www.sudokuwiki.org/strategy_families). The reference below shares
// no code with src/solver: its own unit tables, candidate computation,
// backtracking solver and solution counter.

import { describe, expect, it } from "vitest";
import { generate } from "../generator";
import { Grid, PEERS } from "./grid";
import { parse, solve } from "./index";
import { hiddenSubsets } from "./strategies/hidden";
import { boxLineReduction, pointingPairs } from "./strategies/intersection";
import { swordfish, xWings } from "./strategies/fish";
import { nakedSubsets } from "./strategies/naked";
import { xyzWings, yWings } from "./strategies/wings";
import type { Deduction } from "./types";
import type { Step } from "./types";

// ---------------------------------------------------------------------------
// Independent reference implementation
// ---------------------------------------------------------------------------

const rowOf = (id: number): number => Math.floor(id / 9);
const colOf = (id: number): number => id % 9;
const boxOf = (id: number): number => Math.floor(id / 27) * 3 + Math.floor((id % 9) / 3);

const REF_PEERS: number[][] = (() => {
  const out: number[][] = [];
  for (let id = 0; id < 81; id++) {
    const peers = new Set<number>();
    for (let other = 0; other < 81; other++) {
      if (other === id) continue;
      if (rowOf(other) === rowOf(id) || colOf(other) === colOf(id) || boxOf(other) === boxOf(id)) {
        peers.add(other);
      }
    }
    out.push([...peers]);
  }
  return out;
})();

const REF_UNITS: number[][] = (() => {
  const units: number[][] = [];
  for (let r = 0; r < 9; r++) units.push(Array.from({ length: 9 }, (_, c) => r * 9 + c));
  for (let c = 0; c < 9; c++) units.push(Array.from({ length: 9 }, (_, r) => r * 9 + c));
  for (let b = 0; b < 9; b++) {
    const cells: number[] = [];
    const top = Math.floor(b / 3) * 3;
    const left = (b % 3) * 3;
    for (let dr = 0; dr < 3; dr++)
      for (let dc = 0; dc < 3; dc++) cells.push((top + dr) * 9 + left + dc);
    units.push(cells);
  }
  return units;
})();

const refSees = (a: number, b: number): boolean => REF_PEERS[a].includes(b);
const refBit = (d: number): number => 1 << (d - 1);
const refPcs = (m: number): number => {
  let n = 0;
  while (m) {
    m &= m - 1;
    n++;
  }
  return n;
};

/** Candidates for cell id on `board`: digits absent from all peers. */
function refCandidates(board: number[], id: number): number[] {
  if (board[id] !== 0) return [];
  const blocked = new Set<number>();
  for (const p of REF_PEERS[id]) if (board[p] !== 0) blocked.add(board[p]);
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (!blocked.has(d)) out.push(d);
  return out;
}

function refValidFull(board: number[]): boolean {
  return REF_UNITS.every(
    (u) => u.every((id) => board[id] !== 0) && new Set(u.map((id) => board[id])).size === 9,
  );
}

/** Candidates of the unfilled cell with the fewest options (MRV); null when every cell is filled. */
function refMostRestricted(board: number[]): { cell: number; digits: number[] } | null {
  let bestCell = -1;
  let bestDigits: number[] = [];
  for (let id = 0; id < 81; id++) {
    if (board[id] !== 0) continue;
    const used = new Set<number>();
    for (const p of REF_PEERS[id]) if (board[p] !== 0) used.add(board[p]);
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) if (!used.has(d)) digits.push(d);
    if (digits.length === 0) return null; // dead end: no candidate for this cell
    if (bestCell === -1 || digits.length < bestDigits.length) {
      bestCell = id;
      bestDigits = digits;
      if (digits.length === 1) break;
    }
  }
  return bestCell === -1 ? null : { cell: bestCell, digits: bestDigits };
}

/** Backtracking solver (MRV): returns a complete solution or null. On success the board stays filled. */
function refSolve(board: number[]): number[] | null {
  const rec = (): boolean => {
    let empties = 0;
    for (let id = 0; id < 81; id++) if (board[id] === 0) empties++;
    if (empties === 0) return true;
    // refMostRestricted returns null on a dead end (a cell left with no candidates)
    const pick = refMostRestricted(board);
    if (pick === null) return false;
    for (const d of pick.digits) {
      board[pick.cell] = d;
      if (rec()) return true;
      board[pick.cell] = 0;
    }
    return false;
  };
  return rec() ? [...board] : null;
}

/** Counts completions of `board` (MRV), stopping at `cap`. Mutates and restores `board`. */
function refCountSolutions(board: number[], cap = 2): number {
  let count = 0;
  const rec = (): void => {
    if (count >= cap) return;
    let empties = 0;
    for (let id = 0; id < 81; id++) if (board[id] === 0) empties++;
    if (empties === 0) {
      count++;
      return;
    }
    const pick = refMostRestricted(board);
    if (pick === null) return;
    for (const d of pick.digits) {
      board[pick.cell] = d;
      rec();
      board[pick.cell] = 0;
      if (count >= cap) return;
    }
  };
  rec();
  return count;
}

/** True when no completion of `board` can hold `digit` in `cell`. */
function refEliminationSound(board: number[], cell: number, digit: number): boolean {
  const copy = [...board];
  if (copy[cell] !== 0) return true;
  copy[cell] = digit;
  for (const p of REF_PEERS[cell]) if (copy[p] === digit) return true;
  return refSolve(copy) === null;
}

// ---------------------------------------------------------------------------
// Deterministic randomness + board construction
// ---------------------------------------------------------------------------

function mulberry32(seed: number): () => number {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** One random complete solution via shuffled backtracking. */
function refFill(rnd: () => number): number[] {
  const grid = new Array<number>(81).fill(0);
  const rec = (id: number): boolean => {
    if (id === 81) return true;
    const digits: number[] = [];
    for (let d = 1; d <= 9; d++) {
      let clash = false;
      for (const p of REF_PEERS[id]) if (grid[p] === d) clash = true;
      if (!clash) digits.push(d);
    }
    for (let i = digits.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [digits[i], digits[j]] = [digits[j], digits[i]];
    }
    for (const d of digits) {
      grid[id] = d;
      if (rec(id + 1)) return true;
      grid[id] = 0;
    }
    return false;
  };
  rec(0);
  return grid;
}

function shuffle<T>(items: T[], rnd: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Digs givens out of a complete solution while uniqueness holds, down to `target` givens. */
function digToUnique(solution: number[], target: number, rnd: () => number): number[] {
  const b = [...solution];
  let givens = 81;
  for (const id of shuffle(
    Array.from({ length: 81 }, (_, i) => i),
    rnd,
  )) {
    if (givens <= target) break;
    const saved = b[id];
    b[id] = 0;
    if (refCountSolutions([...b], 2) === 1) givens--;
    else b[id] = saved;
  }
  return b;
}

/** Perturbs one given to a non-duplicating digit until the board has no solution. */
function makeContradictory(board: number[], rnd: () => number): number[] | null {
  const b = [...board];
  for (let attempt = 0; attempt < 40; attempt++) {
    const givenIds = b.map((v, id) => (v !== 0 ? id : -1)).filter((id) => id >= 0);
    if (givenIds.length === 0) return null;
    const id = givenIds[Math.floor(rnd() * givenIds.length)];
    const options: number[] = [];
    for (let d = 1; d <= 9; d++) {
      if (d === b[id]) continue;
      let dup = false;
      for (const p of REF_PEERS[id]) if (b[p] === d) dup = true;
      if (!dup) options.push(d);
    }
    if (options.length === 0) continue;
    const saved = b[id];
    b[id] = options[Math.floor(rnd() * options.length)];
    if (refCountSolutions([...b], 2) === 0) return b;
    b[id] = saved;
  }
  return null;
}

// ---------------------------------------------------------------------------
// Step replay + soundness checking
// ---------------------------------------------------------------------------

/** Replays place/eliminate steps into values + pruned candidate masks (the solver's own state). */
function replayState(board: number[], steps: Step[]): { values: number[]; cands: number[] } {
  const values = [...board];
  const cands = new Array<number>(81).fill(0);
  for (let id = 0; id < 81; id++) {
    if (values[id] !== 0) continue;
    let m = 0x1ff;
    for (const p of REF_PEERS[id]) if (values[p] !== 0) m &= ~refBit(values[p]);
    cands[id] = m;
  }
  for (const s of steps) {
    if (s.digit === null) continue;
    if (s.kind === "place") {
      values[s.id] = s.digit;
      cands[s.id] = 0;
      for (const p of REF_PEERS[s.id]) if (values[p] === 0) cands[p] &= ~refBit(s.digit);
    } else {
      cands[s.id] &= ~refBit(s.digit);
    }
  }
  return { values, cands };
}

function replayViolations(
  board: number[],
  steps: Step[],
): { violations: string[]; final: number[] } {
  const state = [...board];
  const violations: string[] = [];
  steps.forEach((s, i) => {
    if (s.kind === "mark") return;
    const { id, digit } = s;
    if (digit === null || id < 0 || id > 80) {
      violations.push(`step ${i}: bad id/digit`);
      return;
    }
    if (s.kind === "place") {
      if (state[id] !== 0) {
        violations.push(`step ${i}: place into filled cell ${id}`);
        return;
      }
      for (const p of REF_PEERS[id]) {
        if (state[p] === digit) {
          violations.push(`step ${i}: ${digit} at ${id} conflicts with peer ${p} (${s.strategy})`);
          return;
        }
      }
      state[id] = digit;
      return;
    }
    if (state[id] !== 0) {
      violations.push(`step ${i}: eliminate on filled cell ${id}`);
      return;
    }
    if (!refCandidates(state, id).includes(digit)) {
      violations.push(
        `step ${i}: eliminated ${digit} at ${id} which is not a candidate (${s.strategy})`,
      );
    }
  });
  return { violations, final: state };
}

/** Every elimination must be impossible in every completion of the board at that point. */
function eliminationViolations(board: number[], steps: Step[]): string[] {
  const state = [...board];
  const out: string[] = [];
  steps.forEach((s, i) => {
    if (s.digit === null) return;
    if (s.kind === "place") {
      state[s.id] = s.digit;
      return;
    }
    if (state[s.id] !== 0) return;
    if (!refCandidates(state, s.id).includes(s.digit)) return; // already impossible: trivially sound
    if (!refEliminationSound(state, s.id, s.digit)) {
      out.push(`step ${i}: unsound elimination of ${s.digit} at ${s.id} (${s.strategy})`);
    }
  });
  return out;
}

function checkBoard(board: number[], label: string): void {
  let result;
  try {
    result = solve(board);
  } catch (e) {
    throw new Error(`${label}: solve() threw: ${(e as Error).message}`, { cause: e });
  }
  const { violations, final } = replayViolations(board, result.steps);
  if (result.solved) {
    if (!final.every((v) => v !== 0)) violations.push("solved but board incomplete");
    if (!refValidFull(final)) violations.push("solved board is not a valid solution");
  }
  expect(violations, `${label}: ${violations[0]}`).toEqual([]);
  const elimV = eliminationViolations(board, result.steps);
  expect(elimV, `${label}: ${elimV[0]}`).toEqual([]);
}

// ---------------------------------------------------------------------------
// Independent completeness scan: any deduction available from an implemented
// family on the solver's own pruned state? Used to prove stalls are genuine
// strategy-set gaps (the wiki's solver also has Rectangle Elimination,
// colouring, chains, ...) rather than strategy bugs.
// ---------------------------------------------------------------------------

function combosOf<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const out: T[][] = [];
  const rec = (start: number, combo: T[]): void => {
    if (combo.length === k) {
      out.push([...combo]);
      return;
    }
    for (let i = start; i <= items.length - (k - combo.length); i++) {
      combo.push(items[i]);
      rec(i + 1, combo);
      combo.pop();
    }
  };
  rec(0, []);
  return out;
}

function availableDeductions(values: number[], cands: number[]): string[] {
  const found: string[] = [];
  const empty = (id: number): boolean => values[id] === 0;
  const candsOf = (id: number): number => (empty(id) ? cands[id] : 0);

  for (let id = 0; id < 81; id++)
    if (empty(id) && refPcs(candsOf(id)) === 1) found.push(`nakedSingle ${id}`);

  for (const u of REF_UNITS) {
    for (let d = 1; d <= 9; d++) {
      const pos = u.filter((id) => empty(id) && (candsOf(id) & refBit(d)) !== 0);
      if (pos.length === 1) found.push(`hiddenSingle d${d} cell ${pos[0]}`);
    }
    const els = u.filter(empty);
    const cells = els.filter((id) => {
      const n = refPcs(candsOf(id));
      return n >= 2 && n <= 4;
    });
    for (let k = 2; k <= 4; k++) {
      if (cells.length >= k) {
        for (const combo of combosOf(cells, k)) {
          let union = 0;
          for (const id of combo) union |= candsOf(id);
          if (refPcs(union) !== k) continue;
          for (const id of els) {
            if (combo.includes(id)) continue;
            if ((candsOf(id) & union) !== 0) {
              found.push(`nakedSubset k${k} [${combo}] -> ${id}`);
              break;
            }
          }
        }
      }
      if (els.length >= k) {
        const posByD: number[][] = Array.from({ length: 10 }, () => []);
        for (const id of els) {
          for (let d = 1; d <= 9; d++) if ((candsOf(id) & refBit(d)) !== 0) posByD[d].push(id);
        }
        for (const combo of combosOf(els, k)) {
          let n = 0;
          let subset = 0;
          for (let d = 1; d <= 9; d++) {
            const pos = posByD[d];
            if (pos.length === 0 || pos.length > k) continue;
            if (pos.every((id) => combo.includes(id))) {
              n++;
              subset |= refBit(d);
            }
          }
          if (n !== k) continue;
          for (const id of combo) {
            if ((candsOf(id) & ~subset) !== 0) {
              found.push(`hiddenSubset k${k} [${combo}] cell ${id}`);
              break;
            }
          }
        }
      }
    }
  }

  for (let b = 0; b < 9; b++) {
    const box = REF_UNITS[18 + b];
    for (let d = 1; d <= 9; d++) {
      const pos = box.filter((id) => empty(id) && (candsOf(id) & refBit(d)) !== 0);
      if (pos.length < 2 || pos.length > 3) continue;
      const rows = new Set(pos.map(rowOf));
      const cols = new Set(pos.map(colOf));
      if (rows.size === 1) {
        for (const id of REF_UNITS[rowOf(pos[0])]) {
          if (boxOf(id) !== b && (candsOf(id) & refBit(d)) !== 0)
            found.push(`pointing d${d} box${b} -> ${id}`);
        }
      } else if (cols.size === 1) {
        for (const id of REF_UNITS[9 + colOf(pos[0])]) {
          if (boxOf(id) !== b && (candsOf(id) & refBit(d)) !== 0)
            found.push(`pointing d${d} box${b} -> ${id}`);
        }
      }
    }
  }
  for (let r = 0; r < 9; r++) {
    for (let d = 1; d <= 9; d++) {
      const pos = REF_UNITS[r].filter((id) => empty(id) && (candsOf(id) & refBit(d)) !== 0);
      if (pos.length < 2 || pos.length > 3) continue;
      if (new Set(pos.map(boxOf)).size !== 1) continue;
      const b = boxOf(pos[0]);
      for (const id of REF_UNITS[18 + b]) {
        if (rowOf(id) !== r && (candsOf(id) & refBit(d)) !== 0)
          found.push(`lineRed row${r} d${d} -> ${id}`);
      }
    }
  }
  for (let c = 0; c < 9; c++) {
    for (let d = 1; d <= 9; d++) {
      const pos = REF_UNITS[9 + c].filter((id) => empty(id) && (candsOf(id) & refBit(d)) !== 0);
      if (pos.length < 2 || pos.length > 3) continue;
      if (new Set(pos.map(boxOf)).size !== 1) continue;
      const b = boxOf(pos[0]);
      for (const id of REF_UNITS[18 + b]) {
        if (colOf(id) !== c && (candsOf(id) & refBit(d)) !== 0)
          found.push(`lineRed col${c} d${d} -> ${id}`);
      }
    }
  }

  for (let d = 1; d <= 9; d++) {
    for (const baseRows of [true, false]) {
      const baseLines = baseRows ? REF_UNITS.slice(0, 9) : REF_UNITS.slice(9, 18);
      const coverLines = baseRows ? REF_UNITS.slice(9, 18) : REF_UNITS.slice(0, 9);
      const linePos = baseLines.map((line) =>
        line.filter((id) => empty(id) && (candsOf(id) & refBit(d)) !== 0),
      );
      for (const k of [2, 3]) {
        const usable: number[] = [];
        for (let i = 0; i < 9; i++) {
          const n = linePos[i].length;
          if (n >= 2 && n <= k) usable.push(i);
        }
        if (usable.length < k) continue;
        for (const combo of combosOf(usable, k)) {
          let cover = 0;
          for (const i of combo) {
            for (const id of linePos[i]) cover |= refBit((baseRows ? colOf(id) : rowOf(id)) + 1);
          }
          if (refPcs(cover) !== k) continue;
          const baseSet = new Set(combo);
          for (let c = 0; c < 9; c++) {
            if ((cover & refBit(c + 1)) === 0) continue;
            for (const id of coverLines[c]) {
              const base = baseRows ? rowOf(id) : colOf(id);
              if (baseSet.has(base)) continue;
              if ((candsOf(id) & refBit(d)) !== 0) found.push(`fish k${k} d${d} -> ${id}`);
            }
          }
        }
      }
    }
  }

  for (let p = 0; p < 81; p++) {
    if (!empty(p)) continue;
    const pm = candsOf(p);
    if (refPcs(pm) !== 2) continue;
    const first = pm & -pm;
    const second = pm ^ first;
    for (const q of REF_PEERS[p]) {
      if (!empty(q)) continue;
      const qm = candsOf(q);
      if (refPcs(qm) !== 2) continue;
      for (const [hold, other] of [
        [first, second],
        [second, first],
      ] as const) {
        if ((qm & pm) !== hold) continue;
        const c = qm & ~hold;
        for (const r of REF_PEERS[p]) {
          if (r === q || !empty(r)) continue;
          if (candsOf(r) !== (other | c)) continue;
          if (!refSees(q, r)) continue;
          const cd = 32 - Math.clz32(c);
          for (let t = 0; t < 81; t++) {
            if (t === r || !empty(t)) continue;
            if ((candsOf(t) & c) === 0) continue;
            if (!refSees(q, t) || !refSees(r, t)) continue;
            found.push(`yWing p${p} q${q} r${r} -> ${t} d${cd}`);
          }
        }
      }
    }
  }

  for (let p = 0; p < 81; p++) {
    if (!empty(p)) continue;
    const pm = candsOf(p);
    if (refPcs(pm) !== 3) continue;
    const pincers: number[] = [];
    for (const q of REF_PEERS[p]) {
      if (!empty(q)) continue;
      const qm = candsOf(q);
      if (refPcs(qm) === 2 && (qm & ~pm) === 0) pincers.push(q);
    }
    for (let i = 0; i < pincers.length; i++) {
      for (let j = i + 1; j < pincers.length; j++) {
        const q = pincers[i];
        const r = pincers[j];
        const qm = candsOf(q);
        const rm = candsOf(r);
        if (qm === rm) continue;
        const z = qm & rm;
        if (z === 0) continue;
        const zd = 32 - Math.clz32(z);
        for (let t = 0; t < 81; t++) {
          if (!empty(t)) continue;
          if ((candsOf(t) & z) === 0) continue;
          if (!refSees(p, t) || !refSees(q, t) || !refSees(r, t)) continue;
          found.push(`xyzWing p${p} q${q} r${r} -> ${t} d${zd}`);
        }
      }
    }
  }
  return found;
}

// ---------------------------------------------------------------------------
// White-box pattern masks (wiki definitions, candidates forced by hand)
// ---------------------------------------------------------------------------

const M = (...digits: number[]): number => digits.reduce((m, d) => m | refBit(d), 0);

function maskGrid(masks: Array<[number, number]>): Grid {
  const grid = new Grid(new Array<number>(81).fill(0));
  for (const [id, mask] of masks) grid.candidates[id] = mask;
  return grid;
}

const dedKeys = (deductions: Deduction[]): string[] =>
  deductions.map((d) => `${d.cell}:${d.digit}`).sort();

// ---------------------------------------------------------------------------
// Wiki exemplar puzzles (From the Start boards on sudokuwiki.org)
// ---------------------------------------------------------------------------

// Solvable with the implemented strategy set:
const WIKI_SOLVED: Array<[string, string]> = [
  [
    "x-wing example 1",
    "100000569402000008050009040000640801000010000208035000040500010900000402621000005",
  ],
  [
    "x-wing exemplar 4",
    "900020000506000109007501000000008060601000507090400000000602700409000806000080004",
  ],
  [
    "x-wing exemplar 10",
    "005000400020940000900700008003000290100203007079000300400008001000014060006000700",
  ],
  [
    "double y-wing",
    "607945023395062000402037569743516298569283741821000635970650312136020050250301006",
  ],
  [
    "y-wing exemplar 1",
    "050000080000086000000201070009020601280000054703060900090605000000170000030000010",
  ],
  [
    "y-wing exemplar 2",
    "009600000000025090400001078901040800000000000002070906370800002020510000000002400",
  ],
  [
    "xyz-wing exemplar 2",
    "000400600050030000309100200180605004000000000700901053001009408000060010002007000",
  ],
  [
    "xyz-wing exemplar 3",
    "075000148002000000003070000000760209000108000109045000000010400000000600967000530",
  ],
  [
    "xyz-wing exemplar 7",
    "080003740090020000006500200023000000700908004000000860009005400000070030012800000",
  ],
  [
    "xyz-wing exemplar 9",
    "900000701034005200000006400000050080800904002010080000009000000006100570508000003",
  ],
  [
    "perfect 3-3-3 swordfish",
    "500010003006003002003200000002300076000050000190007500000009400200800600900040005",
  ],
  [
    "swordfish example 2 (3-2-3)",
    "020040069003806200060020000890500010000000000030001026000010070009604300270050090",
  ],
  [
    "swordfish exemplar 2",
    "500608000008009060260000050006004090700020004010800200090000037080300500000105006",
  ],
  [
    "swordfish exemplar 6",
    "004910700200806001500000000050000020006070900080000010000000006400603002007028500",
  ],
  [
    "swordfish exemplar 8",
    "300040000000007048000000907010003080400050020050008070500300000000000090609025300",
  ],
];

// These need families the solver does not implement (Rectangle Elimination,
// colouring, chains per the wiki); the stall must be genuine: at the stall
// point no implemented family has any deduction available.
const WIKI_STUCK: Array<[string, string]> = [
  [
    "x-wing example 2",
    "000000004760010050090002081070050010000709000080030060240100070010090045900000000",
  ],
  [
    "x-wing page example (52 givens)",
    "009002374004070590700904001861349257090761438437825169900407003070000940048290715",
  ],
  [
    "y-wing example 1",
    "034500000802060400600008000003900004050000090900005800000300008001040605000007120",
  ],
  [
    "xyz-wing example 1",
    "090001700500200008000030200070004960200060005069700030008090000700003009003800040",
  ],
  [
    "swordfish example 1 (2-2-2)",
    "900000000037010420840000603000034810000060000068120000102000084085070360000000001",
  ],
];

describe("independent reference checks", () => {
  it("peer table matches the reference", () => {
    for (let id = 0; id < 81; id++) {
      expect([...PEERS[id]].sort((a, b) => a - b)).toEqual(
        [...REF_PEERS[id]].sort((a, b) => a - b),
      );
    }
  });

  it("initial candidate masks match the reference", () => {
    const rnd = mulberry32(99);
    for (let i = 0; i < 5; i++) {
      const sol = refFill(rnd);
      const board = sol.map((v) => (rnd() < 0.5 ? v : 0));
      const grid = new Grid(board);
      for (let id = 0; id < 81; id++) {
        if (board[id] !== 0) continue;
        const mask = grid.candidatesOf(id);
        const ref = new Set(refCandidates(board, id));
        for (let d = 1; d <= 9; d++) {
          expect((mask & refBit(d)) !== 0, `cell ${id} digit ${d}`).toBe(ref.has(d));
        }
      }
    }
  });
});

describe("soundness fuzz", () => {
  it("every deduction is sound on random solvable masks", () => {
    const rnd = mulberry32(0x5eed1);
    for (let i = 0; i < 360; i++) {
      const sol = refFill(rnd);
      const density = [0.3, 0.45, 0.6][i % 3];
      const board = sol.map((v) => (rnd() < density ? v : 0));
      checkBoard(board, `solvable#${i} density=${density}`);
    }
    // generous: ~60s solo, stretches under 10-file parallel load
  }, 600000);

  it("sound on near-unique hard-residue boards", () => {
    const rnd = mulberry32(0xba11);
    let made = 0;
    for (let i = 0; i < 250 && made < 60; i++) {
      const sol = refFill(rnd);
      const dug = digToUnique(sol, 17 + Math.floor(rnd() * 6), rnd);
      if (dug.filter((v) => v !== 0).length < 17) continue;
      if (refCountSolutions([...dug], 2) !== 1) continue;
      made++;
      checkBoard(dug, `near-unique#${made}`);
      const result = solve(dug);
      if (result.solved) {
        const { final } = replayViolations(dug, result.steps);
        expect(final, `near-unique#${made} final`).toEqual(refSolve([...dug]));
      }
    }
    expect(made).toBe(60);
  }, 600000);

  it("never crashes or claims success on contradictory boards", () => {
    const rnd = mulberry32(0xc0ffee);
    let made = 0;
    for (let i = 0; i < 500 && made < 80; i++) {
      const sol = refFill(rnd);
      const board = sol.map((v) => (rnd() < 0.5 ? v : 0));
      const bad = makeContradictory(board, rnd);
      if (bad === null) continue;
      made++;
      let result;
      try {
        result = solve(bad);
      } catch (e) {
        throw new Error(`contradictory#${made}: solve() threw: ${(e as Error).message}`, {
          cause: e,
        });
      }
      expect(result.solved, `contradictory#${made}`).toBe(false);
      const { violations } = replayViolations(bad, result.steps);
      expect(violations, `contradictory#${made}: ${violations[0]}`).toEqual([]);
    }
    expect(made).toBe(80);
  }, 600000);
});

describe("runner robustness", () => {
  it("skips contradicting deductions instead of crashing", () => {
    // Row 1: cells (0,0) and (0,1) are both reduced to the single candidate 9
    // (row holds 1..7, box holds 8). Unsolvable: a naked-single batch would
    // place 9 twice; Grid.place used to throw "candidates exhausted".
    const b = new Array<number>(81).fill(0);
    b[2] = 1;
    b[3] = 2;
    b[4] = 3;
    b[5] = 4;
    b[6] = 5;
    b[7] = 6;
    b[8] = 7;
    b[9] = 8;
    const result = solve(b);
    expect(result.solved).toBe(false);
    const { violations } = replayViolations(b, result.steps);
    expect(violations).toEqual([]);
  });

  it("does not crash on an empty grid: no strategy fires, solved stays false", () => {
    const result = solve(new Array<number>(81).fill(0));
    expect(result.solved).toBe(false);
    expect(result.strategy).toBeUndefined();
    // only the initial candidate-marking steps, nothing else
    expect(result.steps.every((s) => s.kind === "mark" && s.strategy === "Candidates")).toBe(true);
  });

  it("solves a fully filled valid grid without steps", () => {
    const sol = refFill(mulberry32(7));
    const result = solve(sol);
    expect(result.solved).toBe(true);
    expect(result.steps).toEqual([]);
    expect(result.strategy).toBeUndefined();
  });

  it("rejects a fully filled invalid grid", () => {
    const sol = refFill(mulberry32(7));
    sol[1] = sol[0]; // duplicate in row 1
    expect(() => solve(sol)).toThrow(/duplicate given/);
  });
});

describe("wiki exemplar puzzles", () => {
  for (const [name, code] of WIKI_SOLVED) {
    it(`solves: ${name}`, () => {
      expect(solve(parse(code)).solved, name).toBe(true);
    });
  }

  for (const [name, code] of WIKI_STUCK) {
    it(`stalls with no available deduction (coverage gap, not a bug): ${name}`, () => {
      const board = parse(code);
      const result = solve(board);
      expect(result.solved, name).toBe(false);
      const { values, cands } = replayState(board, result.steps);
      expect(availableDeductions(values, cands), name).toEqual([]);
    });
  }
});

describe("strategy patterns (white-box masks per wiki definitions)", () => {
  it("naked pair fires when two cells share exactly two candidates", () => {
    const grid = maskGrid([
      [0, M(1, 2)],
      [1, M(1, 2)],
    ]);
    const out = nakedSubsets(grid, 2);
    expect(out.length).toBe(26); // row 1 (7 cells) + box 1 (6 new cells), digits 1,2
    expect(out.every((d) => d.digit <= 2)).toBe(true);
    expect(dedKeys(out)).toContain("2:1");
    expect(dedKeys(out)).toContain("9:1");
    expect(dedKeys(out)).toContain("18:2");
    expect(nakedSubsets(grid, 3)).toEqual([]);
    expect(nakedSubsets(grid, 4)).toEqual([]);
  });

  it("naked pair does not fire when the union holds three digits", () => {
    const grid = maskGrid([
      [0, M(1, 2, 3)],
      [1, M(1, 2)],
    ]);
    expect(nakedSubsets(grid, 2)).toEqual([]);
    expect(nakedSubsets(grid, 3)).toEqual([]);
  });

  it("naked pair ignores a univalent cell", () => {
    const grid = maskGrid([
      [0, M(1)],
      [1, M(1, 2)],
    ]);
    expect(nakedSubsets(grid, 2)).toEqual([]);
  });

  it("naked triple fires on three cells holding exactly three digits", () => {
    const grid = maskGrid([
      [0, M(1, 2, 3)],
      [1, M(1, 2, 3)],
      [2, M(1, 2, 3)],
    ]);
    const out = nakedSubsets(grid, 3);
    expect(out.length).toBe(36); // row 1 (6 cells) + box 1 (6 new cells), digits 1..3
    expect(out.every((d) => d.digit <= 3)).toBe(true);
    expect(dedKeys(out)).toContain("3:1");
    expect(dedKeys(out)).toContain("9:2");
    expect(dedKeys(out)).toContain("18:3");
    expect(nakedSubsets(grid, 2)).toEqual([]);
  });

  it("naked triple does not fire when the union holds four digits", () => {
    const grid = maskGrid([
      [0, M(1, 2, 3)],
      [1, M(1, 2, 3)],
      [2, M(1, 2, 4)],
    ]);
    expect(nakedSubsets(grid, 3)).toEqual([]);
    expect(nakedSubsets(grid, 2)).toEqual([]);
  });

  it("hidden pair fires when two digits are confined to two cells", () => {
    const grid = maskGrid([
      [0, M(1, 2, 8)],
      [1, M(1, 2)],
      [2, M(3, 4, 5, 6, 7, 8, 9)],
      [3, M(3, 4, 5, 6, 7, 8, 9)],
      [4, M(3, 4, 5, 6, 7, 8, 9)],
      [5, M(3, 4, 5, 6, 7, 8, 9)],
      [6, M(3, 4, 5, 6, 7, 8, 9)],
      [7, M(3, 4, 5, 6, 7, 8, 9)],
      [8, M(3, 4, 5, 6, 7, 8, 9)],
    ]);
    const out = hiddenSubsets(grid, 2);
    expect(dedKeys(out)).toEqual(["0:8"]);
    expect(out[0].strategy).toBe("Hidden Pair");
  });

  it("hidden pair does not fire when two digits sit in three cells", () => {
    const grid = maskGrid([
      [0, M(1, 2, 8)],
      [1, M(1, 2, 8)],
      [2, M(1, 2)],
      [3, M(3, 4, 5, 6, 7, 8, 9)],
      [4, M(3, 4, 5, 6, 7, 8, 9)],
      [5, M(3, 4, 5, 6, 7, 8, 9)],
      [6, M(3, 4, 5, 6, 7, 8, 9)],
      [7, M(3, 4, 5, 6, 7, 8, 9)],
      [8, M(3, 4, 5, 6, 7, 8, 9)],
    ]);
    expect(hiddenSubsets(grid, 2)).toEqual([]);
    expect(hiddenSubsets(grid, 3)).toEqual([]);
  });

  it("pointing pair fires when a box digit sits in one row", () => {
    const noFive = M(1, 2, 3, 4, 7, 8, 9);
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [2, noFive],
      [5, noFive],
      [6, noFive],
      [7, noFive],
      [8, noFive],
      [9, noFive],
      [10, noFive],
      [11, noFive],
      [18, noFive],
      [19, noFive],
      [20, noFive],
      [3, M(5, 6)],
      [4, M(5, 6)],
    ]);
    const out = pointingPairs(grid);
    expect(dedKeys(out)).toEqual(["3:5", "4:5"]);
    expect(out[0].strategy).toBe("Pointing Pair");
  });

  it("pointing pair does not fire across two rows and two columns", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [10, M(5, 7)],
    ]);
    expect(pointingPairs(grid)).toEqual([]);
  });

  it("pointing pair skips four positions in a box (wiki: pair or triple only)", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 6)],
      [9, M(5, 6)],
      [10, M(5, 6)],
    ]);
    expect(pointingPairs(grid)).toEqual([]);
  });

  it("box/line reduction fires when a row digit sits in one box", () => {
    const noFive = M(1, 2, 3, 4, 7, 8, 9);
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [2, noFive],
      [3, noFive],
      [4, noFive],
      [5, noFive],
      [6, noFive],
      [7, noFive],
      [8, noFive],
      [9, M(5, 6)],
      [10, noFive],
      [11, noFive],
      [18, noFive],
      [19, noFive],
      [20, noFive],
    ]);
    const out = boxLineReduction(grid);
    expect(dedKeys(out)).toEqual(["9:5"]);
    expect(out[0].strategy).toBe("Box/Line Reduction");
  });

  it("box/line reduction does not fire across two boxes", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [3, M(5, 7)],
    ]);
    expect(boxLineReduction(grid)).toEqual([]);
  });

  it("x-wing fires on two rows sharing two columns", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [9, M(5, 8)],
      [10, M(5, 9)],
      [18, M(5, 6)],
      [2, M(1)],
      [3, M(1)],
      [4, M(1)],
      [5, M(1)],
      [6, M(1)],
      [7, M(1)],
      [8, M(1)],
      [11, M(1)],
      [12, M(1)],
      [13, M(1)],
      [14, M(1)],
      [15, M(1)],
      [16, M(1)],
      [17, M(1)],
      [19, M(1)],
      [27, M(1)],
      [28, M(1)],
      [36, M(1)],
      [37, M(1)],
      [45, M(1)],
      [46, M(1)],
      [54, M(1)],
      [55, M(1)],
      [63, M(1)],
      [64, M(1)],
      [72, M(1)],
      [73, M(1)],
    ]);
    const out = xWings(grid);
    expect(dedKeys(out)).toEqual(["18:5"]);
    expect(out[0].strategy).toBe("X-Wing");
  });

  it("x-wing does not fire when a base row holds three positions", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [9, M(5, 8)],
      [10, M(5, 9)],
      [11, M(5, 7)], // third position in row 2: cover would span three columns
      [18, M(5, 6)],
      [2, M(1)],
      [3, M(1)],
      [4, M(1)],
      [5, M(1)],
      [6, M(1)],
      [7, M(1)],
      [8, M(1)],
      [12, M(1)],
      [13, M(1)],
      [14, M(1)],
      [15, M(1)],
      [16, M(1)],
      [17, M(1)],
      [19, M(1)],
      [27, M(1)],
      [28, M(1)],
      [36, M(1)],
      [37, M(1)],
      [45, M(1)],
      [46, M(1)],
      [54, M(1)],
      [55, M(1)],
      [63, M(1)],
      [64, M(1)],
      [72, M(1)],
      [73, M(1)],
    ]);
    expect(xWings(grid)).toEqual([]);
    expect(swordfish(grid)).toEqual([]);
  });

  it("swordfish fires on three rows spanning three columns", () => {
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [2, M(1)],
      [3, M(1)],
      [4, M(1)],
      [5, M(1)],
      [6, M(1)],
      [7, M(1)],
      [8, M(1)],
      [9, M(5, 8)],
      [10, M(5, 9)],
      [11, M(1)],
      [12, M(1)],
      [13, M(1)],
      [14, M(1)],
      [15, M(1)],
      [16, M(1)],
      [17, M(1)],
      [18, M(5, 6)],
      [19, M(5, 7)],
      [20, M(5, 8)],
      [21, M(1)],
      [22, M(1)],
      [23, M(1)],
      [24, M(1)],
      [25, M(1)],
      [26, M(1)],
      [27, M(5, 6)],
      [28, M(1)],
      [36, M(1)],
      [45, M(1)],
      [54, M(1)],
      [63, M(1)],
      [72, M(1)],
      [37, M(5, 7)],
      [29, M(1)],
      [38, M(1)],
      [46, M(1)],
      [55, M(1)],
      [64, M(1)],
      [73, M(1)],
      [47, M(5, 8)],
      [56, M(1)],
      [65, M(1)],
      [74, M(1)],
    ]);
    const out = swordfish(grid);
    expect(dedKeys(out)).toEqual(["27:5", "37:5", "47:5"]);
    expect(out[0].strategy).toBe("Swordfish");
  });

  it("swordfish does not fire when a base row holds one position", () => {
    const noFive = M(1, 2, 3, 4, 6, 7, 8, 9);
    const grid = maskGrid([
      [0, M(5, 6)],
      [1, M(5, 7)],
      [2, noFive],
      [3, noFive],
      [4, noFive],
      [5, noFive],
      [6, noFive],
      [7, noFive],
      [8, noFive],
      [9, M(5, 8)],
      [10, M(5, 9)],
      [11, noFive],
      [12, noFive],
      [13, noFive],
      [14, noFive],
      [15, noFive],
      [16, noFive],
      [17, noFive],
      [18, M(1)],
      [19, M(5, 7)], // row 3's only 5: one position short of a swordfish base
      [20, M(1)],
      [21, noFive],
      [22, noFive],
      [23, noFive],
      [24, noFive],
      [25, noFive],
      [26, noFive],
      [27, M(5, 6)],
      [28, noFive],
      [29, noFive],
      [30, noFive],
      [31, noFive],
      [32, noFive],
      [33, noFive],
      [34, noFive],
      [35, noFive],
      [36, noFive],
      [37, M(5, 7)],
      [38, noFive],
      [39, noFive],
      [40, noFive],
      [41, noFive],
      [42, noFive],
      [43, noFive],
      [44, noFive],
      [45, noFive],
      [46, noFive],
      [47, M(5, 8)],
      [48, noFive],
      [49, noFive],
      [50, noFive],
      [51, noFive],
      [52, noFive],
      [53, noFive],
      [54, noFive],
      [55, noFive],
      [56, noFive],
      [57, noFive],
      [58, noFive],
      [59, noFive],
      [60, noFive],
      [61, noFive],
      [62, noFive],
      [63, noFive],
      [64, noFive],
      [65, noFive],
      [66, noFive],
      [67, noFive],
      [68, noFive],
      [69, noFive],
      [70, noFive],
      [71, noFive],
      [72, noFive],
      [73, noFive],
      [74, noFive],
      [75, noFive],
      [76, noFive],
      [77, noFive],
      [78, noFive],
      [79, noFive],
      [80, noFive],
    ]);
    expect(swordfish(grid)).toEqual([]);
  });

  it("y-wing fires when pincers see each other and the pivot", () => {
    expect(REF_PEERS[0]).toContain(4);
    expect(REF_PEERS[0]).toContain(8);
    expect(refSees(4, 8)).toBe(true);
    const grid = maskGrid([
      [0, M(1, 2)],
      [4, M(1, 3)],
      [8, M(2, 3)],
      [5, M(3, 7)],
      [1, M(1)],
      [2, M(1)],
      [3, M(1)],
      [6, M(1)],
      [7, M(1)],
    ]);
    const out = yWings(grid);
    expect(dedKeys(out)).toEqual(["1:1", "2:1", "3:1", "5:3", "6:1", "7:1"]);
    expect(out[0].strategy).toBe("Y-Wing");
  });

  it("y-wing does not fire when the pincers cannot see each other", () => {
    expect(refSees(4, 36)).toBe(false);
    const grid = maskGrid([
      [0, M(1, 2)],
      [4, M(1, 3)],
      [36, M(2, 3)], // sees the pivot (column 1) but not pincer cell 4
      [5, M(3, 7)],
      [1, M(1)],
      [2, M(1)],
      [3, M(1)],
      [6, M(1)],
      [7, M(1)],
    ]);
    expect(yWings(grid)).toEqual([]);
  });

  it("xyz-wing fires when pincers share the common candidate", () => {
    const grid = maskGrid([
      [77, M(1, 2, 4)], // hinge
      [75, M(1, 2)], // pincer, sees hinge (box + row)
      [5, M(1, 4)], // pincer, sees hinge (column)
      [59, M(1, 7)], // target: sees all three
      [57, M(1, 7)], // sees hinge + one pincer only: not eliminated
      [71, M(7, 8)], // sees hinge + one pincer, lacks the common candidate anyway
      [68, M(7, 8)], // sees all three but lacks the common candidate
    ]);
    const out = xyzWings(grid);
    expect(dedKeys(out)).toEqual(["59:1"]);
    expect(out[0].strategy).toBe("XYZ-Wing");
  });

  it("xyz-wing does not fire when a pincer cannot see the hinge", () => {
    expect(REF_PEERS[77]).not.toContain(3);
    const grid = maskGrid([
      [77, M(1, 2, 4)],
      [3, M(1, 2)], // would be a pincer but does not see the hinge
      [5, M(1, 4)],
      [59, M(1, 7)],
    ]);
    expect(xyzWings(grid)).toEqual([]);
  });
});

describe("generated puzzles", () => {
  it("solves generated extreme puzzles quickly", () => {
    for (let i = 0; i < 6; i++) {
      const { givens } = generate("extreme");
      const t0 = performance.now();
      const result = solve(givens);
      const ms = performance.now() - t0;
      expect(ms, `extreme puzzle ${i} took ${ms.toFixed(1)}ms`).toBeLessThan(2000);
      if (result.solved) {
        const { violations } = replayViolations(givens, result.steps);
        expect(violations).toEqual([]);
      }
    }
  }, 60000);

  it("generated stalls are genuine strategy-set gaps", () => {
    const stalls: Array<{ board: number[]; steps: Step[] }> = [];
    for (let i = 0; i < 80 && stalls.length < 3; i++) {
      const { givens } = generate(i < 40 ? "hard" : "extreme");
      const result = solve(givens);
      if (result.solved) continue;
      stalls.push({ board: givens, steps: result.steps });
    }
    expect(stalls.length).toBe(3);
    for (const { board, steps } of stalls) {
      const { values, cands } = replayState(board, steps);
      expect(availableDeductions(values, cands)).toEqual([]);
    }
  }, 120000);
});
