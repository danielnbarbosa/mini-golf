# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
bun run dev       # start Vite dev server
bun run build     # production build
bun run test      # run all tests (vitest)
bun run test -- --reporter=verbose   # run tests with details
```

To run a single test file:
```bash
bun run test src/__tests__/BallManager.test.js
```

## Architecture

**Tech stack:** Phaser 3 + Matter.js physics, Vite, bun

**Entry point:** `src/main.js` — Phaser config (900×700, Matter.js, Scale.FIT). Scene order matters: `[BootScene, MenuScene, GameScene, HoleCompleteScene, ScorecardScene]`.

**Scene flow:**
```
BootScene (preload audio) → MenuScene → GameScene → HoleCompleteScene → GameScene (next hole)
                                                  └→ ScorecardScene (after last hole)
```

**Level data:** JSON files in `src/levels/`. Imported directly via Vite (no Phaser preload). Register new holes in `src/levels.js` — add to both `LEVELS` and `HOLE_SEQUENCE`.

**Level JSON schema:**
```json
{
  "par": 3,
  "maxStrokes": 6,
  "boundary": [[x,y], ...],   // polygon vertices, auto-walled by CourseRenderer
  "tee": { "x": 0, "y": 0 },
  "cup": { "x": 0, "y": 0 },
  "obstacles": [
    { "type": "wall", "x": 0, "y": 0, "width": 0, "height": 0 },
    { "type": "sand", "x": 0, "y": 0, "width": 0, "height": 0 }
  ]
}
```

**Helpers:**
- `src/helpers/CourseRenderer.js` — draws fairway, creates boundary walls and obstacles, draws cup/flag. Sand traps are visual only (no physics body); friction applied per-frame in GameScene.
- `src/helpers/BallManager.js` — creates ball (Matter circle + visual + shadow/highlight/dimples), `updateBallVisuals()`, `checkBallSink()`, `sinkBall()`.

**Ball physics pattern:** `scene.matter.add.gameObject(arcObj, {shape:{type:'circle'}})` — physics body syncs position to the visual arc. The `ball` object returned by `createBall` has: `{ body, visual, shadow, highlight, dimples, angle, lastTravelAngle }`.

**Key physics constants** (in source files):
- `BALL_RADIUS = 12`, `MAX_VELOCITY = 15`, `frictionAir = 0.022` (0.18 in sand)
- `STOP_THRESHOLD = 0.4`, `CUP_SINK_RADIUS = 22`, `CUP_SINK_SPEED = 3`
- `WALL_THICKNESS = 20`, `MAX_DRAG = 200`

**Scoring helpers** exported for testing (not just scene-internal):
- `getScoreInfo(strokes, par)` from `HoleCompleteScene.js`
- `getRelative(strokes, par)`, `getRelativeColor(strokes, par)` from `ScorecardScene.js`

**Tests** (`src/__tests__/`): Pure logic only. Phaser is mocked with `vi.mock('phaser', ...)` where needed. `BallManager.test.js` tests `checkBallSink` directly (no Phaser import required). `scoring.test.js` mocks Phaser to import scene modules.

**Audio:** All loaded in `BootScene.preload()`. Sound markers (e.g., `sinkSound.addMarker`) are used to play sub-clips of longer audio files.
