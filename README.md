# Rubik's Cube Solver — two-phase, tuned for shallow scrambles

Entry for make.fun's "Build the best Rubik's Cube solver" bounty
(rubiks-cube-solver-01, 6 December 2026).

A Kociemba two-phase solver in plain Node.js (no dependencies), tuned for
this contest's shallow scrambles (16–18 moves, par = scramble − 2):

- **Coordinates**: twist (2187), flip (2048), slice (495) for phase 1;
  cornerPerm (40320), edgePerm (40320), slicePerm (24) for phase 2.
  All move and pruning tables are generated at startup (~2 s) — the repo
  ships no table files.
- **Anytime search**: instead of stopping at the first solution, the solver
  enumerates phase-1 completions by increasing length, solves phase 2 for
  each, and keeps improving under a deterministic node budget (16M nodes
  forward + 14M for the inverse view per cube). It never reads the clock,
  so two runs on the same input are byte-identical.
- **Second view**: each cube is also solved via its inverse; the inverted
  solution competes with the forward one and the shorter wins.

On the kit's practice set it averages **19.1 moves** (house two-phase
baseline: ~21.7) and finishes the set in ~20 s of the 60-second wall.

## Layout

- `main.ts` — entrypoint: reads `$MAKEFUN_INPUT_DIR/<id>/cube.txt`, writes
  `$MAKEFUN_OUTPUT_DIR/<id>/solution.txt`.
- `coords.mjs` — cubie model, coordinates, facelet parser.
- `tables.mjs` — coordinate move tables and BFS pruning tables.
- `solver.mjs` — phase-1/phase-2 IDA* search and the improvement loop.

## Run

```
MAKEFUN_INPUT_DIR=/input MAKEFUN_OUTPUT_DIR=/output node main.ts
```
