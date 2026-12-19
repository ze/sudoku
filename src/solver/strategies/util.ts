import { CELL_UNITS } from "../grid";

/** All k-element combinations of `items`, in lexicographic index order. */
export function combinations<T>(items: T[], k: number): T[][] {
  if (k === 0) return [[]];
  if (items.length < k) return [];
  const out: T[][] = [];
  const combo: T[] = [];
  const rec = (start: number): void => {
    if (combo.length === k) {
      out.push([...combo]);
      return;
    }
    for (let i = start; i <= items.length - (k - combo.length); i++) {
      combo.push(items[i]);
      rec(i + 1);
      combo.pop();
    }
  };
  rec(0);
  return out;
}

/** True when cells a and b share a row, column or box. */
export function seeEachOther(a: number, b: number): boolean {
  const ua = CELL_UNITS[a];
  const ub = CELL_UNITS[b];
  return ua.some((u) => ub.includes(u));
}
