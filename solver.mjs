// Two-phase search: phase-1 IDA* enumeration + phase-2 IDA*, anytime improvement
// under a deterministic node budget (never the clock).
import * as C from './coords.mjs';
import { P2_MOVES } from './tables.mjs';

const OPP = { 0: 3, 3: 0, 1: 4, 4: 1, 2: 5, 5: 2 };

export function createSolver(T, P) {
  const twistM = T.twist, flipM = T.flip, sliceM = T.slice;
  const cpM = T.cornerPerm, epM = T.edgePerm, spM = T.slicePerm;
  const prTS = P.twistSlice, prFS = P.flipSlice, prCSP = P.cornerSlicePerm, prESP = P.edgeSlicePerm;
  const h1 = (tw, fl, sl) => Math.max(prTS[tw * 495 + sl], prFS[fl * 495 + sl]);
  const h2 = (cp, ep, sp) => Math.max(prCSP[cp * 24 + sp], prESP[ep * 24 + sp]);

  let nodes = 0;
  let nodeCap = Infinity;

  // ---- phase 2: IDA* up to maxDepth; returns move array or null ----
  const path2 = new Array(24);
  function dfs2(cp, ep, sp, g, bound, lastFace) {
    const f = g + h2(cp, ep, sp);
    if (f > bound) return f;
    if (cp === 0 && ep === 0 && sp === 0) return -1;
    if (nodes > nodeCap) return -2;
    let min = Infinity;
    for (let i = 0; i < P2_MOVES.length; i++) {
      const m = P2_MOVES[i];
      const face = (m / 3) | 0;
      if (face === lastFace) continue;
      if (lastFace >= 0 && OPP[face] === lastFace && face < lastFace) continue;
      nodes++;
      path2[g] = m;
      const t = dfs2(cpM[cp * 18 + m], epM[ep * 18 + m], spM[sp * 18 + m], g + 1, bound, face);
      if (t === -1 || t === -2) return t;
      if (t < min) min = t;
    }
    return min;
  }
  function solvePhase2(cp, ep, sp, maxDepth) {
    let bound = h2(cp, ep, sp);
    while (bound <= maxDepth) {
      const t = dfs2(cp, ep, sp, 0, bound, -1);
      if (t === -1) return path2.slice(0, bound);
      if (t === -2 || t === Infinity) return null;
      bound = t;
    }
    return null;
  }

  // ---- phase 1: enumerate G1 states at exact depth d1, callback tries phase 2 ----
  function solve(cube, budget) {
    nodes = 0;
    nodeCap = budget;
    const tw0 = C.twistCoord(cube.co), fl0 = C.flipCoord(cube.eo), sl0 = C.sliceCoord(cube.ep);
    let best = null, bestLen = 23; // accept at most 22
    const path1 = new Array(16);
    const scratch = { cp: new Array(8), co: new Array(8), ep: new Array(12), eo: new Array(12) };

    function tryPhase2(d1) {
      // replay path1 on the original cube to get phase-2 coords
      for (let i = 0; i < 8; i++) { scratch.cp[i] = cube.cp[i]; scratch.co[i] = cube.co[i]; }
      for (let i = 0; i < 12; i++) { scratch.ep[i] = cube.ep[i]; scratch.eo[i] = cube.eo[i]; }
      for (let i = 0; i < d1; i++) C.applyMove(scratch.cp, scratch.co, scratch.ep, scratch.eo, path1[i]);
      const cp = C.cornerPermCoord(scratch.cp), ep = C.edgePermCoord(scratch.ep), sp = C.slicePermCoord(scratch.ep);
      const maxP2 = bestLen - d1 - 1;
      if (maxP2 < 0) return;
      if (h2(cp, ep, sp) > maxP2) return;
      const sol2 = solvePhase2(cp, ep, sp, maxP2);
      if (sol2 !== null) {
        best = path1.slice(0, d1).concat(sol2);
        bestLen = best.length;
      }
    }

    function dfs1(tw, fl, sl, g, d1, lastFace) {
      if (nodes > nodeCap) return;
      if (g === d1) {
        if (tw === 0 && fl === 0 && sl === 0) tryPhase2(d1);
        return;
      }
      if (h1(tw, fl, sl) > d1 - g) return;
      for (let m = 0; m < 18; m++) {
        const face = (m / 3) | 0;
        if (face === lastFace) continue;
        if (lastFace >= 0 && OPP[face] === lastFace && face < lastFace) continue;
        nodes++;
        path1[g] = m;
        dfs1(twistM[tw * 18 + m], flipM[fl * 18 + m], sliceM[sl * 18 + m], g + 1, d1, face);
        if (nodes > nodeCap) return;
      }
    }

    const startH = h1(tw0, fl0, sl0);
    for (let d1 = startH; d1 <= 13; d1++) {
      if (d1 >= bestLen) break; // phase 2 needs >= 0 moves; cannot improve
      dfs1(tw0, fl0, sl0, 0, d1, -1);
      if (nodes > nodeCap) break;
      if (best !== null && d1 >= bestLen - 1) break;
    }
    return { moves: best, nodes };
  }

  // inverse of a cubie state
  function invertCube(cube) {
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let i = 0; i < 8; i++) { cp[cube.cp[i]] = i; co[cube.cp[i]] = (3 - cube.co[i]) % 3; }
    for (let i = 0; i < 12; i++) { ep[cube.ep[i]] = i; eo[cube.ep[i]] = cube.eo[i]; }
    return { cp, co, ep, eo };
  }
  function invertMoves(moves) {
    const out = [];
    for (let i = moves.length - 1; i >= 0; i--) {
      const face = (moves[i] / 3) | 0, p = moves[i] % 3;
      out.push(face * 3 + (p === 1 ? 1 : 2 - p));
    }
    return out;
  }

  // full solve: forward view, then (budget permitting) the inverse view; keep the shorter
  function solveBoth(cube, budgetFwd, budgetInv) {
    const fwd = solve(cube, budgetFwd);
    let best = fwd.moves;
    let used = fwd.nodes;
    if (best !== null && best.length <= 17) return { moves: best, nodes: used };
    if (budgetInv > 0) {
      const inv = solve(invertCube(cube), budgetInv);
      used += inv.nodes;
      if (inv.moves !== null) {
        const invSol = invertMoves(inv.moves);
        if (best === null || invSol.length < best.length) best = invSol;
      }
    }
    return { moves: best, nodes: used };
  }

  return { solve, solveBoth };
}
