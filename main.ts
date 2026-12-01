// Improved Rubik's Cube solver for make.fun bounty rubiks-cube-solver-01-run-20261129.
//
// Built from the kit's house baseline (two-phase 1.0.0, Kociemba's two-phase
// algorithm as cubejs 1.3.2 implements it: twophase.mjs / cube.mjs, MIT, see
// NOTICE) by legitimate algorithmic means only:
//
//   1. All 24 whole-cube rotations: solve the cube in every frame and keep
//      the shortest first solution (the two-phase search treats the U/D
//      axis specially, so frames differ by 1-3 moves).
//   2. Continued search: for the identity frame and the two best frames,
//      keep searching after the first solution (solve() without `first`)
//      for shorter ones, within a fixed node budget of 5,000,000 nodes per
//      search -- deterministic by node count, never by wall clock.
//   3. The inverse cube: solving the inverse cube and inverting its
//      solution gives a solution of the same length for the original, but
//      the search finds different lengths there, so each frame is also
//      searched in its inverse form within the same node budget.
//   4. Adaptive pass: a cube still at 20+ moves after that gets the same
//      continued search on its 3rd and 4th best frames.
//
// IO contract (kit starter): env MAKEFUN_INPUT_DIR (default /input) holds
// <id>/cube.txt (54-letter facelet string); write
// MAKEFUN_OUTPUT_DIR (default /output)/<id>/solution.txt with
// space-separated moves (U R F D L B, with 2 or ' suffix), one line.
// Deterministic: budgets are node counts, no clock, no randomness, no
// environment or file outside /bot, /input, /output is read as a source
// of variation. Everything run is in this repo; no network at runtime.
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Cube, moveName } from './cube.mjs';
import { initTables, solve } from './twophase.mjs';
import { invCube, invMoves, mapBack, rotateFacelets, rotations } from './rot.mjs';

const I = process.env.MAKEFUN_INPUT_DIR ?? '/input';
const O = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

/** Node budget for each continued (non-first) search. */
const NODES = 5000000;
/** Longest solution the search will return. */
const MAX_LENGTH = 22;

const ROTS = rotations();

initTables();

for (const id of readdirSync(I).sort()) {
  const facelets = readFileSync(join(I, id, 'cube.txt'), 'utf8').trim();
  const cube = Cube.fromFacelets(facelets);
  if (cube === null) throw new Error(`${id}/cube.txt names no cube`);

  // --- 1. First solution in all 24 frames ---------------------------------
  const views = [];
  for (let ri = 0; ri < ROTS.length; ri++) {
    const { str, pi } = rotateFacelets(facelets, ROTS[ri]);
    const rotated = Cube.fromFacelets(str);
    if (rotated === null) continue;
    const sol = solve(rotated, { maxLength: MAX_LENGTH, first: true });
    if (sol.moves === null) continue;
    views.push({ ri, str, pi, len: sol.moves.length, moves: mapBack(sol.moves, pi) });
  }
  views.sort((a, b) => (a.len - b.len) || (a.ri - b.ri));
  if (views.length === 0) {
    mkdirSync(join(O, id), { recursive: true });
    writeFileSync(join(O, id, 'solution.txt'), '\n');
    continue;
  }
  let best = views[0].moves;
  const identity = views.find((v) => v.pi.U === 'U' && v.pi.R === 'R' && v.pi.F === 'F');

  // --- continued search on one frame, forward and inverse ------------------
  const searchFrame = (view) => {
    const rotated = Cube.fromFacelets(view.str);
    if (rotated === null) return;
    const sol = solve(rotated, { maxLength: MAX_LENGTH, nodes: NODES });
    if (sol.moves !== null) {
      const back = mapBack(sol.moves, view.pi);
      if (back.length < best.length) best = back;
    }
    const inv = solve(invCube(rotated), { maxLength: MAX_LENGTH, nodes: NODES });
    if (inv.moves !== null) {
      const back = invMoves(mapBack(inv.moves, view.pi));
      if (back.length < best.length) best = back;
    }
  };

  // --- 2+3. Continued search on identity + two best frames -----------------
  const targets = [];
  const seen = new Set();
  for (const v of [identity, views[0], views[1]]) {
    if (v && !seen.has(v.ri)) { seen.add(v.ri); targets.push(v); }
  }
  for (const v of targets) searchFrame(v);

  // --- 4. Adaptive pass for cubes still at 20+ moves -----------------------
  if (best.length >= 20) {
    for (const v of [views[2], views[3]]) {
      if (v && !seen.has(v.ri)) { seen.add(v.ri); searchFrame(v); }
    }
  }

  mkdirSync(join(O, id), { recursive: true });
  writeFileSync(join(O, id, 'solution.txt'), best.map(moveName).join(' ') + '\n');
}
