// Y-Wing and XYZ-Wing.
//
// Y-Wing: pivot {a,b}; pincers {a,c} and {b,c} (c outside the pivot), both
// seeing the pivot and each other. Eliminate c from cells seeing both pincers.
// XYZ-Wing: hinge {x,y,z}; pincers are two distinct 2-subsets of the hinge's
// candidates sharing exactly one candidate z (e.g. {z,x} and {z,y}), both
// seeing the hinge. Eliminate z from cells seeing all three cells.

import type { Deduction } from "../types";
import type { Grid } from "../grid";
import { PEERS, PEER_SET, digitOfMask, popcount } from "../grid";
import { seeEachOther } from "./util";

export function yWings(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let p = 0; p < 81; p++) {
    if (grid.values[p] !== 0) continue;
    const pm = grid.candidatesOf(p);
    if (popcount(pm) !== 2) continue;
    const first = pm & -pm;
    const second = pm ^ first;
    for (const q of PEERS[p]) {
      if (grid.values[q] !== 0) continue;
      const qm = grid.candidatesOf(q);
      if (popcount(qm) !== 2) continue;
      // hold: the pivot candidate q shares; c: q's other candidate
      for (const [hold, other] of [
        [first, second],
        [second, first],
      ] as const) {
        if ((qm & pm) !== hold) continue;
        const c = qm & ~hold;
        for (const r of PEERS[p]) {
          if (r === q || grid.values[r] !== 0) continue;
          const rm = grid.candidatesOf(r);
          if (rm !== (other | c)) continue;
          if (!seeEachOther(q, r)) continue;
          const cd = digitOfMask(c);
          for (const t of PEERS[q]) {
            if (t === r) continue;
            if ((grid.candidatesOf(t) & c) === 0) continue;
            if (!PEER_SET[r].has(t)) continue;
            const key = t * 10 + cd;
            if (seen.has(key)) continue;
            seen.add(key);
            out.push({
              kind: "eliminate",
              cell: t,
              digit: cd,
              strategy: "Y-Wing",
              note: `pincers ${q},${r} on ${cd} see each other and the pivot ${p}`,
            });
          }
        }
      }
    }
  }
  return out;
}

export function xyzWings(grid: Grid): Deduction[] {
  const out: Deduction[] = [];
  const seen = new Set<number>();
  for (let p = 0; p < 81; p++) {
    if (grid.values[p] !== 0) continue;
    const pm = grid.candidatesOf(p);
    if (popcount(pm) !== 3) continue;
    const pincers: number[] = [];
    for (const q of PEERS[p]) {
      if (grid.values[q] !== 0) continue;
      const qm = grid.candidatesOf(q);
      if (popcount(qm) === 2 && (qm & ~pm) === 0) pincers.push(q);
    }
    for (let i = 0; i < pincers.length; i++) {
      for (let j = i + 1; j < pincers.length; j++) {
        const q = pincers[i];
        const r = pincers[j];
        const qm = grid.candidatesOf(q);
        const rm = grid.candidatesOf(r);
        if (qm === rm) continue;
        const z = qm & rm; // the one candidate shared by both pincers
        const zd = digitOfMask(z);
        for (const t of PEERS[p]) {
          if (!PEER_SET[q].has(t) || !PEER_SET[r].has(t)) continue;
          if ((grid.candidatesOf(t) & z) === 0) continue;
          const key = t * 10 + zd;
          if (seen.has(key)) continue;
          seen.add(key);
          out.push({
            kind: "eliminate",
            cell: t,
            digit: zd,
            strategy: "XYZ-Wing",
            note: `common candidate ${zd} of hinge ${p} and pincers ${q},${r}`,
          });
        }
      }
    }
  }
  return out;
}
