// Orientation helpers for the Rubik's Cube solver (written for this entry).
//
// A whole-cube rotation (24 of them) or a mirror image (not used here) gives
// the same physical cube in a different frame. The two-phase solver treats
// the U/D axis specially, so the same cube in a different frame gets a
// different first solution; the shortest over all frames is often 1-3 moves
// shorter than the single-frame first solution. A solution for a rotated
// frame maps back to the original frame by the inverse face permutation
// (verified: mapping back solves the original cube for all 24 rotations).
//
// Geometry: faces U,R,F,D,L,B have outward normals +y,+x,+z,-y,-x,-z. A
// facelet's centre is 2*normal + up*(1-row) + right*(col-1), where (up,
// right) are the face's picture-up / picture-right directions as the face
// is seen from outside (U up for R,F,L,B; F at the bottom of U's picture
// and at the top of D's). A rotation matrix M sends a facelet to a new
// facelet and sends each face's centre colour to another face's colour;
// renaming colours by that map brings the centres back, so the rotated
// facelet string is a valid cube string again.
//
// Also: the inverse cube (cubie inverse) and inverting a move list.
// Everything here is pure and deterministic: no clock, no randomness.

import { Cube } from './cube.mjs';

export const FACES = 'URFDLB';

const N = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] };
const UP = { U: [0, 0, -1], D: [0, 0, 1], R: [0, 1, 0], L: [0, 1, 0], F: [0, 1, 0], B: [0, 1, 0] };
const RT = { U: [1, 0, 0], D: [1, 0, 0], R: [0, 0, -1], L: [0, 0, 1], F: [1, 0, 0], B: [-1, 0, 0] };

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const mul = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const matVec = (M, v) => [
  M[0][0] * v[0] + M[0][1] * v[1] + M[0][2] * v[2],
  M[1][0] * v[0] + M[1][1] * v[1] + M[1][2] * v[2],
  M[2][0] * v[0] + M[2][1] * v[1] + M[2][2] * v[2],
];

function faceletPos(i) {
  const f = FACES[Math.floor(i / 9)];
  const r = Math.floor((i % 9) / 3);
  const c = i % 3;
  return add(add(mul(N[f], 2), mul(UP[f], 1 - r)), mul(RT[f], c - 1));
}

function faceletIndexFromPos(p) {
  for (const f of FACES) {
    const n = N[f];
    if (dot(p, n) !== 2) continue;
    const ro = dot(p, UP[f]);
    const co = dot(p, RT[f]);
    if (Math.abs(ro) > 1 || Math.abs(co) > 1) continue;
    return FACES.indexOf(f) * 9 + (1 - ro) * 3 + (co + 1);
  }
  throw new Error('no face for facelet position ' + p);
}

/** The 24 rotation matrices (signed permutation matrices, determinant +1), in a fixed order. */
export function rotations() {
  const out = [];
  const perms = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
  for (const p of perms) {
    for (const s0 of [-1, 1]) for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
      const M = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
      M[0][p[0]] = s0; M[1][p[1]] = s1; M[2][p[2]] = s2;
      const det = M[0][0] * (M[1][1] * M[2][2] - M[1][2] * M[2][1])
        - M[0][1] * (M[1][0] * M[2][2] - M[1][2] * M[2][0])
        + M[0][2] * (M[1][0] * M[2][1] - M[1][1] * M[2][0]);
      if (det === 1) out.push(M);
    }
  }
  return out;
}

/**
 * The cube `s` (facelet string) in the frame rotated by M.
 * Returns {str, pi}: str is the rotated cube's facelet string, pi maps an
 * original face letter to the face letter it becomes in the rotated frame.
 */
export function rotateFacelets(s, M) {
  const P = new Array(54);
  for (let i = 0; i < 54; i++) P[i] = faceletIndexFromPos(matVec(M, faceletPos(i)));
  const pi = {};
  for (const f of FACES) {
    const nd = matVec(M, N[f]);
    pi[f] = [...FACES].find((g) => N[g][0] === nd[0] && N[g][1] === nd[1] && N[g][2] === nd[2]);
  }
  const out = new Array(54);
  for (let i = 0; i < 54; i++) out[P[i]] = pi[s[i]];
  return { str: out.join(''), pi };
}

/** Map moves solved in a rotated frame back to the original frame (inverse face permutation, same powers). */
export function mapBack(moves, pi) {
  const inv = {};
  for (const k of Object.keys(pi)) inv[pi[k]] = k;
  return moves.map((m) => FACES.indexOf(inv[FACES[(m / 3) | 0]]) * 3 + (m % 3));
}

/** The inverse of a move list: reverse order, invert each move. */
export function invMoves(moves) {
  return moves.slice().reverse().map((m) => {
    const f = (m / 3) | 0;
    const p = m % 3;
    return f * 3 + (p === 0 ? 2 : p === 2 ? 0 : 1);
  });
}

/** The cubie inverse of a cube: C * inv(C) and inv(C) * C are both solved. */
export function invCube(c) {
  const r = new Cube();
  for (let i = 0; i < 8; i++) { r.cp[c.cp[i]] = i; r.co[c.cp[i]] = (3 - c.co[i]) % 3; }
  for (let i = 0; i < 12; i++) { r.ep[c.ep[i]] = i; r.eo[c.ep[i]] = c.eo[i]; }
  return r;
}
