// Two-phase solver core (Kociemba), written for make.fun rubiks-cube-solver-01.
// Coordinates: twist(2187), flip(2048), slice(495) for phase 1;
// cornerPerm(40320), edgePerm(40320), slicePerm(24) for phase 2.
// Move numbering matches the kit: move = face*3 + power (0=CW, 1=half, 2=CCW), faces U R F D L B.

// ---- cubie move tables (verified against the kit's cube.mjs BASIC tables) ----
export const CP_MOVE = [
  [3,0,1,2,4,5,6,7], [4,1,2,0,7,5,6,3], [1,5,2,3,0,4,6,7],
  [0,1,2,3,5,6,7,4], [0,2,6,3,4,1,5,7], [0,1,3,7,4,5,2,6] ];
export const CO_MOVE = [
  [0,0,0,0,0,0,0,0], [2,0,0,1,1,0,0,2], [1,2,0,0,2,1,0,0],
  [0,0,0,0,0,0,0,0], [0,1,2,0,0,2,1,0], [0,0,1,2,0,0,2,1] ];
export const EP_MOVE = [
  [3,0,1,2,4,5,6,7,8,9,10,11], [8,1,2,3,11,5,6,7,4,9,10,0], [0,9,2,3,4,8,6,7,1,5,10,11],
  [0,1,2,3,5,6,7,4,8,9,10,11], [0,1,10,3,4,5,9,7,8,2,6,11], [0,1,2,11,4,5,6,10,8,9,3,7] ];
export const EO_MOVE = [
  [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0,0,0,0,0], [0,1,0,0,0,1,0,0,1,1,0,0],
  [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,0,0,0,0,0,0,0,0,0], [0,0,0,1,0,0,0,1,0,0,1,1] ];

export function applyBasic(cp, co, ep, eo, face) {
  const P = CP_MOVE[face], O = CO_MOVE[face], Q = EP_MOVE[face], W = EO_MOVE[face];
  const tcp = cp.slice(), tco = co.slice(), tep = ep.slice(), teo = eo.slice();
  for (let i=0;i<8;i++){ cp[i]=tcp[P[i]]; co[i]=(tco[P[i]]+O[i])%3; }
  for (let i=0;i<12;i++){ ep[i]=tep[Q[i]]; eo[i]=(teo[Q[i]]+W[i])%2; }
}
export function applyMove(cp, co, ep, eo, move) {
  const face = (move/3)|0, power = move%3;
  for (let k=0;k<=power;k++) applyBasic(cp, co, ep, eo, face);
}

// ---- coordinates ----
export function twistCoord(co) { let t=0; for (let i=0;i<7;i++) t = t*3 + co[i]; return t; }
export function setTwist(co, t) { let s=0; for (let i=6;i>=0;i--){ co[i]=t%3; s+=co[i]; t=(t/3)|0; } co[7]=(3-(s%3))%3; }
export function flipCoord(eo) { let f=0; for (let i=0;i<11;i++) f = f*2 + eo[i]; return f; }
export function setFlip(eo, f) { let s=0; for (let i=10;i>=0;i--){ eo[i]=f%2; s+=eo[i]; f=(f/2)|0; } eo[11]=s%2; }
const CNK = []; for (let n=0;n<=12;n++){ CNK[n]=[]; for (let k=0;k<=12;k++) CNK[n][k] = (k<0||k>n)?0:(k===0||k===n)?1:CNK[n-1][k-1]+CNK[n-1][k]; }
// slice: positions of slice edges (cubies 8..11) among the 12 edge slots
export function sliceCoord(ep) {
  let s=0, k=4;
  for (let i=11;i>=0;i--) if (ep[i]>=8) { s += CNK[i][k]; k--; }
  return 494 - s; // standard: count from the solved end so solved = 0
}
export function setSlice(ep, coord) {
  // inverse of sliceCoord: rank = C(p4,4)+C(p3,3)+C(p2,2)+C(p1,1), greedy from the top
  let rank = 494 - coord, k = 4;
  const isSlice = new Array(12).fill(false);
  for (let i=11;i>=0 && k>0;i--) {
    if (CNK[i][k] <= rank) { isSlice[i]=true; rank -= CNK[i][k]; k--; }
  }
  let ns = 8, os = 0;
  for (let i=0;i<12;i++) ep[i] = isSlice[i] ? ns++ : os++;
}
export function permCoord(p) { // Lehmer rank of a permutation array (length n)
  let r=0; const n=p.length;
  for (let i=0;i<n-1;i++){ let c=0; for (let j=i+1;j<n;j++) if (p[j]<p[i]) c++; r = r*(n-i) + c; }
  return r;
}
export function setPerm(p, coord) {
  const n=p.length; const used=new Array(n).fill(false); let c=coord;
  const fact=[1,1,2,6,24,120,720,5040,40320];
  for (let i=0;i<n;i++){ const f=fact[n-1-i]; const d=(c/f)|0; c%=f; let s=-1, cnt=-1; while (cnt<d){ s++; if(!used[s]) cnt++; } p[i]=s; used[s]=true; }
}
export function cornerPermCoord(cp) { return permCoord(cp); }
// phase-2 edgePerm: permutation of the 8 UD edges (cubies 0..7) as they appear in slot order
// (valid in G1, where slice cubies occupy slots 8..11)
export function edgePermCoord(ep) {
  const seq = [];
  for (let i=0;i<12;i++) if (ep[i]<8) seq.push(ep[i]);
  return permCoord(seq);
}
export function setEdgePerm(ep, coord) {
  const seq = new Array(8); setPerm(seq, coord);
  for (let i=0;i<8;i++) ep[i]=seq[i];
  for (let i=8;i<12;i++) ep[i]=i;
}
// slicePerm: permutation of slice cubies (8..11) within slice slots 8..11, in slot order (G1)
export function slicePermCoord(ep) {
  const seq = [];
  for (let i=8;i<12;i++) seq.push(ep[i]-8);
  return permCoord(seq);
}
export function setSlicePerm(ep, coord) {
  const seq = new Array(4); setPerm(seq, coord);
  for (let i=0;i<8;i++) ep[i]=i;
  for (let i=0;i<4;i++) ep[8+i]=seq[i]+8;
}

// ---- facelet string <-> cubie (Kociemba order U,R,F,D,L,B; layout per the task spec) ----
const CORNER_FACELET = [[8,9,20],[6,18,38],[0,36,47],[2,45,11],[29,26,15],[27,44,24],[33,53,42],[35,17,51]];
const EDGE_FACELET = [[5,10],[7,19],[3,37],[1,46],[32,16],[28,25],[30,43],[34,52],[23,12],[21,41],[50,39],[48,14]];
const CORNER_COLOR = ['URF','UFL','ULB','UBR','DFR','DLF','DBL','DRB'];
const EDGE_COLOR = ['UR','UF','UL','UB','DR','DF','DL','DB','FR','FL','BL','BR'];
export function fromFacelets(s) {
  if (typeof s !== 'string' || s.length !== 54) return null;
  const cp = new Array(8), co = new Array(8), ep = new Array(12), eo = new Array(12);
  for (let i = 0; i < 8; i++) {
    let ori = 0;
    while (ori < 3 && s[CORNER_FACELET[i][ori]] !== 'U' && s[CORNER_FACELET[i][ori]] !== 'D') ori++;
    if (ori === 3) return null;
    const want = s[CORNER_FACELET[i][ori]] + s[CORNER_FACELET[i][(ori + 1) % 3]] + s[CORNER_FACELET[i][(ori + 2) % 3]];
    const j = CORNER_COLOR.indexOf(want);
    if (j < 0) return null;
    cp[i] = j; co[i] = ori;
  }
  for (let i = 0; i < 12; i++) {
    const a = s[EDGE_FACELET[i][0]], b = s[EDGE_FACELET[i][1]];
    let j = EDGE_COLOR.indexOf(a + b), o = 0;
    if (j < 0) { j = EDGE_COLOR.indexOf(b + a); o = 1; }
    if (j < 0) return null;
    ep[i] = j; eo[i] = o;
  }
  return { cp, co, ep, eo };
}
export function isSolvedCubie(c) {
  for (let i = 0; i < 8; i++) if (c.cp[i] !== i || c.co[i] !== 0) return false;
  for (let i = 0; i < 12; i++) if (c.ep[i] !== i || c.eo[i] !== 0) return false;
  return true;
}
