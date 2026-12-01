# Rubik's Cube solver — make.fun bounty rubiks-cube-solver-01-run-20261129

Improved solver built from the kit's house baseline (two-phase 1.0.0,
Kociemba's two-phase algorithm as cubejs 1.3.2 implements it; see NOTICE).

## How it works

- Solve in all 24 whole-cube rotations and keep the shortest first solution.
- Continued search (fixed 5,000,000-node budget per search, never wall clock)
  on the identity frame and the two best frames, forward and on the inverse
  cube; an adaptive pass does the same on the 3rd/4th best frames for cubes
  still at 20+ moves.
- Deterministic: budgets are node counts only. No network at runtime.

## Run locally

```sh
mkdir -p out && MAKEFUN_INPUT_DIR=<kit>/practice/input MAKEFUN_OUTPUT_DIR=out node main.ts
```

Practice score: **698,268** (avg 18.8 moves), house baseline 564,967 (avg 21.7).

## Submission

Owner: [chunhua-git](https://github.com/chunhua-git) —
repo `https://github.com/chunhua-git/chunhua-git-rubiks-cube-solver`.
