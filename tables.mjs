// Move tables on coordinates + pruning tables (BFS), all flat typed arrays.
import * as C from './coords.mjs';

export const P2_MOVES = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16]; // U U2 U' D D2 D' R2 F2 L2 B2

export function buildAllMoveTables() {
  const t = {};
  { // twist
    const tab = new Uint16Array(2187 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 2187; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setTwist(co, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        tab[c * 18 + m] = C.twistCoord(b);
      }
    }
    t.twist = tab;
  }
  { // flip
    const tab = new Uint16Array(2048 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 2048; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setFlip(eo, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        tab[c * 18 + m] = C.flipCoord(e);
      }
    }
    t.flip = tab;
  }
  { // slice
    const tab = new Uint16Array(495 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 495; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setSlice(ep, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        tab[c * 18 + m] = C.sliceCoord(d);
      }
    }
    t.slice = tab;
  }
  { // cornerPerm
    const tab = new Uint16Array(40320 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 40320; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setPerm(cp, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        tab[c * 18 + m] = C.cornerPermCoord(a);
      }
    }
    t.cornerPerm = tab;
  }
  { // edgePerm (phase-2; valid for G1 moves)
    const tab = new Uint16Array(40320 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 40320; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setEdgePerm(ep, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        // only meaningful when the move keeps slice cubies in slots 8..11
        let ok = true;
        for (let i = 8; i < 12; i++) if (d[i] < 8) { ok = false; break; }
        tab[c * 18 + m] = ok ? C.edgePermCoord(d) : 0;
      }
    }
    t.edgePerm = tab;
  }
  { // slicePerm (phase-2; valid for G1 moves)
    const tab = new Uint16Array(24 * 18);
    const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
    for (let c = 0; c < 24; c++) {
      for (let i = 0; i < 8; i++) { cp[i] = i; co[i] = 0; }
      for (let i = 0; i < 12; i++) { ep[i] = i; eo[i] = 0; }
      C.setSlicePerm(ep, c);
      for (let m = 0; m < 18; m++) {
        const a = cp.slice(), b = co.slice(), d = ep.slice(), e = eo.slice();
        C.applyMove(a, b, d, e, m);
        let ok = true;
        for (let i = 8; i < 12; i++) if (d[i] < 8) { ok = false; break; }
        tab[c * 18 + m] = ok ? C.slicePermCoord(d) : 0;
      }
    }
    t.slicePerm = tab;
  }
  return t;
}

// BFS pruning table over (coordA x coordB) using two move tables and a move list.
export function buildPruning(sizeA, sizeB, moveA, moveB, moves) {
  const size = sizeA * sizeB;
  const dist = new Uint8Array(size).fill(255);
  const queue = new Uint32Array(size);
  let qh = 0, qt = 0;
  dist[0] = 0; queue[qt++] = 0;
  while (qh < qt) {
    const cur = queue[qh++];
    const a = (cur / sizeB) | 0, b = cur % sizeB;
    const d = dist[cur] + 1;
    for (const m of moves) {
      const na = moveA[a * 18 + m], nb = moveB[b * 18 + m];
      const nidx = na * sizeB + nb;
      if (dist[nidx] === 255) { dist[nidx] = d; queue[qt++] = nidx; }
    }
  }
  return dist;
}

export function buildPruningTables(t) {
  const ALL = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17];
  return {
    twistSlice: buildPruning(2187, 495, t.twist, t.slice, ALL),
    flipSlice: buildPruning(2048, 495, t.flip, t.slice, ALL),
    cornerSlicePerm: buildPruning(40320, 24, t.cornerPerm, t.slicePerm, P2_MOVES),
    edgeSlicePerm: buildPruning(40320, 24, t.edgePerm, t.slicePerm, P2_MOVES),
  };
}
