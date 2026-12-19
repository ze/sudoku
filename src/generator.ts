export type Difficulty = "easy" | "medium" | "hard" | "extreme" | "Custom";

export const DIFFICULTIES: Array<{ id: Difficulty; label: string; givens: number }> = [
  { id: "easy", label: "Easy", givens: 44 },
  { id: "medium", label: "Medium", givens: 36 },
  { id: "hard", label: "Hard", givens: 30 },
  { id: "extreme", label: "Extreme", givens: 24 },
];

const bit = (digit: number) => 1 << digit;

const boxOf = (id: number) => Math.floor(id / 27) * 3 + Math.floor((id % 9) / 3);

/** Counts solutions of `grid` (0 = empty), stopping at `limit`. Mutates and restores `grid`. */
export function countSolutions(grid: number[], limit = 2): number {
  const rows = new Uint16Array(9);
  const cols = new Uint16Array(9);
  const boxes = new Uint16Array(9);

  for (let id = 0; id < 81; id++) {
    const value = grid[id];
    if (value === 0) continue;
    rows[Math.floor(id / 9)] |= bit(value);
    cols[id % 9] |= bit(value);
    boxes[boxOf(id)] |= bit(value);
  }

  let count = 0;

  const solve = (id: number): void => {
    while (id < 81 && grid[id] !== 0) id++;
    if (id === 81) {
      count++;
      return;
    }

    const row = Math.floor(id / 9);
    const col = id % 9;
    const box = boxOf(id);
    const used = rows[row] | cols[col] | boxes[box];

    for (let digit = 1; digit <= 9; digit++) {
      if (used & bit(digit)) continue;

      grid[id] = digit;
      rows[row] |= bit(digit);
      cols[col] |= bit(digit);
      boxes[box] |= bit(digit);
      solve(id + 1);
      grid[id] = 0;
      rows[row] &= ~bit(digit);
      cols[col] &= ~bit(digit);
      boxes[box] &= ~bit(digit);

      if (count >= limit) return;
    }
  };

  solve(0);
  return count;
}

/** Fills `grid` with one random complete solution. Mutates `grid`. */
function fillSolution(grid: number[]): void {
  const solve = (id: number): boolean => {
    if (id === 81) return true;

    const row = Math.floor(id / 9);
    const col = id % 9;

    const candidates: number[] = [];
    for (let digit = 1; digit <= 9; digit++) {
      let used = false;
      for (let k = 0; k < 9; k++) {
        if (grid[row * 9 + k] === digit || grid[k * 9 + col] === digit) used = true;
      }
      if (!used) {
        const br = row - (row % 3);
        const bc = col - (col % 3);
        for (let i = 0; i < 3; i++) {
          for (let j = 0; j < 3; j++) {
            if (grid[(br + i) * 9 + bc + j] === digit) used = true;
          }
        }
      }
      if (!used) candidates.push(digit);
    }

    for (let k = candidates.length - 1; k > 0; k--) {
      const swap = Math.floor(Math.random() * (k + 1));
      [candidates[k], candidates[swap]] = [candidates[swap], candidates[k]];
    }

    for (const digit of candidates) {
      grid[id] = digit;
      if (solve(id + 1)) return true;
      grid[id] = 0;
    }
    return false;
  };

  solve(0);
}

/** Digs a unique-solution puzzle: removes cells while the solution stays unique. */
export function generate(difficulty: Difficulty): { givens: number[]; solution: number[] } {
  const target = DIFFICULTIES.find((d) => d.id === difficulty)?.givens ?? 36;

  const grid = new Array<number>(81).fill(0);
  fillSolution(grid);
  const solution = grid.slice();

  const order = Array.from({ length: 81 }, (_, id) => id);
  for (let i = order.length - 1; i > 0; i--) {
    const swap = Math.floor(Math.random() * (i + 1));
    [order[i], order[swap]] = [order[swap], order[i]];
  }

  let givens = 81;
  for (const id of order) {
    if (givens <= target) break;
    const saved = grid[id];
    grid[id] = 0;
    if (countSolutions(grid, 2) === 1) {
      givens--;
    } else {
      grid[id] = saved;
    }
  }

  return { givens: grid.slice(), solution };
}
