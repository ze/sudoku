// Sudoku grid model: cell/unit/peer tables, bitmask candidate tracking,
// and the parse/repr helpers matching the app's `?board=` representation.

export const ROW_OF: number[] = Array.from({ length: 81 }, (_, id) => Math.floor(id / 9));
export const COL_OF: number[] = Array.from({ length: 81 }, (_, id) => id % 9);
export const BOX_OF: number[] = Array.from(
  { length: 81 },
  (_, id) => Math.floor(id / 27) * 3 + Math.floor((id % 9) / 3),
);

const range = (start: number, count: number): number[] =>
  Array.from({ length: count }, (_, i) => start + i);

export const ROWS: number[][] = range(0, 9).map((r) => range(r * 9, 9));
export const COLS: number[][] = range(0, 9).map((c) => range(0, 9).map((r) => r * 9 + c));
export const BOXES: number[][] = range(0, 9).map((b) => {
  const topRow = Math.floor(b / 3) * 3;
  const leftCol = (b % 3) * 3;
  const cells: number[] = [];
  for (let dr = 0; dr < 3; dr++)
    for (let dc = 0; dc < 3; dc++) cells.push((topRow + dr) * 9 + leftCol + dc);
  return cells;
});

/** All 27 units; index 0..8 rows, 9..17 columns, 18..26 boxes. */
export const ALL_UNITS: number[][] = [...ROWS, ...COLS, ...BOXES];

/** The 3 unit indices (row, col, box) a cell belongs to. */
export const CELL_UNITS: number[][] = Array.from({ length: 81 }, (_, id) => [
  ROW_OF[id],
  9 + COL_OF[id],
  18 + BOX_OF[id],
]);

/** The 20 cells sharing a row, column or box with `id` (excluding itself). */
export const PEERS: number[][] = Array.from({ length: 81 }, (_, id) => {
  const set = new Set<number>();
  for (const u of CELL_UNITS[id]) for (const cell of ALL_UNITS[u]) if (cell !== id) set.add(cell);
  return [...set];
});

/** PEERS as sets, for O(1) membership tests. */
export const PEER_SET: Set<number>[] = PEERS.map((peers) => new Set(peers));

export function unitName(unit: number): string {
  if (unit < 9) return `row ${unit + 1}`;
  if (unit < 18) return `column ${unit - 8}`;
  return `box ${unit - 17}`;
}

// --- candidate bitmasks: bit i (0-based) <-> digit i+1 ---

export const FULL_MASK = 0x1ff;

/** Number of set bits in a 9-bit candidate mask. */
export function popcount(mask: number): number {
  let n = 0;
  while (mask) {
    mask &= mask - 1;
    n++;
  }
  return n;
}

export function bitOf(digit: number): number {
  return 1 << (digit - 1);
}

/** Digit of the single set bit in a one-candidate mask. */
export function digitOfMask(mask: number): number {
  return 32 - Math.clz32(mask);
}

/** Digits (ascending) present in a candidate mask. */
export function digitsOfMask(mask: number): number[] {
  const out: number[] = [];
  for (let d = 1; d <= 9; d++) if (mask & bitOf(d)) out.push(d);
  return out;
}

// --- parse / repr (the app's `?board=` encoding: "." or "0" = empty, "1".."9" = digit) ---

export function parse(code: string): number[] {
  const board = new Array<number>(81).fill(0);
  for (let i = 0; i < Math.min(81, code.length); i++) {
    const ch = code.charAt(i);
    if (ch >= "1" && ch <= "9") board[i] = ch.charCodeAt(0) - 48;
  }
  return board;
}

export function repr(board: number[]): string {
  let out = "";
  for (let i = 0; i < 81; i++) out += board[i] === 0 ? "." : String(board[i]);
  while (out.endsWith(".")) out = out.slice(0, -1);
  return out;
}

// --- grid ---

export class Grid {
  readonly values: number[];
  readonly candidates: number[];

  constructor(board: number[]) {
    if (board.length !== 81) throw new Error(`board must have 81 cells, got ${board.length}`);
    for (let id = 0; id < 81; id++) {
      const v = board[id];
      if (!Number.isInteger(v) || v < 0 || v > 9) {
        throw new Error(`cell ${id}: value ${v} is not a digit 0..9`);
      }
    }
    const seen = new Uint8Array(10);
    for (let u = 0; u < ALL_UNITS.length; u++) {
      seen.fill(0);
      for (const id of ALL_UNITS[u]) {
        const v = board[id];
        if (v === 0) continue;
        if (seen[v]) throw new Error(`duplicate given ${v} in ${unitName(u)}`);
        seen[v] = 1;
      }
    }
    this.values = [...board];
    this.candidates = new Array<number>(81).fill(0);
    for (let id = 0; id < 81; id++) {
      if (this.values[id] !== 0) continue;
      let mask = FULL_MASK;
      for (const peer of PEERS[id]) mask &= ~bitOf(this.values[peer]);
      this.candidates[id] = mask;
    }
  }

  candidatesOf(id: number): number {
    return this.values[id] === 0 ? this.candidates[id] : 0;
  }

  place(id: number, digit: number): void {
    if (this.values[id] !== 0) throw new Error(`cell ${id} is already filled`);
    const bit = bitOf(digit);
    for (const peer of PEERS[id]) {
      if (this.values[peer] === digit) {
        throw new Error(`cell ${id}: ${digit} already in a peer unit`);
      }
      if (this.values[peer] !== 0) continue; // filled peers have no candidates to prune
      const next = this.candidates[peer] & ~bit;
      if (next === 0) throw new Error(`cell ${peer}: candidates exhausted`);
      this.candidates[peer] = next;
    }
    this.values[id] = digit;
    this.candidates[id] = 0;
  }

  eliminate(id: number, digit: number): void {
    if (this.values[id] !== 0) throw new Error(`cell ${id} is filled`);
    const bit = bitOf(digit);
    if (!(this.candidates[id] & bit)) {
      throw new Error(`cell ${id}: ${digit} is not a candidate`);
    }
    this.candidates[id] &= ~bit;
    if (this.candidates[id] === 0) throw new Error(`cell ${id}: candidates exhausted`);
  }

  isSolved(): boolean {
    for (let id = 0; id < 81; id++) if (this.values[id] === 0) return false;
    return true;
  }
}
