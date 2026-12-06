// rubiks-cube-solver-01 entry: a two-phase (Kociemba) solver tuned for shallow
// scrambles. Unlike a first-solution search, this one keeps improving each
// cube's solution under a deterministic node budget (never the clock): it
// enumerates phase-1 completions, solves phase 2 for each, tries the inverse
// cube as a second view, and keeps the shortest solution found.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fromFacelets } from './coords.mjs';
import { buildAllMoveTables, buildPruningTables } from './tables.mjs';
import { createSolver } from './solver.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';
const FACES = 'URFDLB';
const moveName = (m) => FACES[(m / 3) | 0] + ['', '2', "'"][m % 3];

const BUDGET_FWD = 16_000_000;
const BUDGET_INV = 14_000_000;
const GLOBAL_NODE_FAILSAFE = 330_000_000;

const tables = buildAllMoveTables();
const solver = createSolver(tables, buildPruningTables(tables));

let totalNodes = 0;
for (const id of readdirSync(I).sort()) {
  const cube = fromFacelets(readFileSync(join(I, id, 'cube.txt'), 'utf8').trim());
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);
  let fwd = BUDGET_FWD, inv = BUDGET_INV;
  if (totalNodes > GLOBAL_NODE_FAILSAFE) { fwd = 3_000_000; inv = 0; }
  let { moves, nodes } = solver.solveBoth(cube, fwd, inv);
  totalNodes += nodes;
  if (moves === null) { // last resort: one deep forward-only retry for this cube
    ({ moves, nodes } = solver.solve(cube, 60_000_000));
    totalNodes += nodes;
  }
  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), (moves ?? []).map(moveName).join(' ') + '\n');
}
