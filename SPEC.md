# Mini-Golf Game — Specification

## Overview

A browser-based mini-golf game where the player uses mouse drag to aim and control shot power. The game currently has 2 holes and is designed to expand to 3–5 holes (possibly up to 18 eventually).

---

## Tech Stack

| Concern | Choice |
|---|---|
| Game engine | Phaser 3 |
| Build tool | Vite |
| Package manager | bun |
| Level data format | JSON files (one per hole) |
| Rendering | Canvas (Phaser-managed) |
| Target platform | Desktop browser (responsive canvas) |

The canvas fills the browser window responsively. Phaser's `Scale.FIT` mode with a logical base resolution is used so the game looks correct at any window size.

---

## Project Structure

```
mini-golf/
├── src/
│   ├── main.js              # Phaser game config, entry point
│   ├── levels.js            # Level registry (LEVELS map + HOLE_SEQUENCE array)
│   ├── scenes/
│   │   ├── BootScene.js          # Asset preload
│   │   ├── MenuScene.js          # Title screen
│   │   ├── GameScene.js          # Main gameplay (input, physics loop, HUD)
│   │   ├── HoleCompleteScene.js  # Celebration overlay
│   │   └── ScorecardScene.js     # Final scorecard
│   ├── helpers/
│   │   ├── BallManager.js   # Ball creation, visuals, checkBallSink, sinkBall
│   │   └── CourseRenderer.js # Course drawing, boundary walls, obstacles, cup
│   ├── levels/
│   │   ├── hole01.json      # Level data for hole 1
│   │   └── hole02.json      # Level data for hole 2
│   └── __tests__/
│       ├── levels.test.js      # Level registry & JSON structure
│       ├── BallManager.test.js # checkBallSink physics math
│       └── scoring.test.js     # getScoreInfo, getRelative, getRelativeColor
├── index.html
├── package.json
└── vite.config.js
```

---

## Level Data Format (`hole01.json`)

Each hole is defined as a JSON file with the following structure:

```json
{
  "par": 3,
  "maxStrokes": 6,
  "boundary": [
    [x, y], ...  // polygon vertices defining the playable area (clockwise)
  ],
  "tee": { "x": 400, "y": 700 },
  "cup": { "x": 650, "y": 120 },
  "obstacles": [
    { "type": "wall", "x": 280, "y": 400, "width": 40, "height": 120 },
    { "type": "wall", "x": 380, "y": 400, "width": 40, "height": 120 }
  ]
}
```

Adding a new hole only requires creating a new JSON file and registering it in `src/levels.js` (add to `LEVELS` and `HOLE_SEQUENCE`).

---

## Hole 1 Layout

Based on `hole01.jpeg`. The course is an irregular F-shaped polygon:

- **Shape**: Wide corridor across the top, narrowing into a single-width vertical corridor down the left side, with a wider lower section at the bottom. The right side is cut out (open space, not playable).
- **Tee box**: Small rectangle near the bottom-center of the lower section. The ball starts here.
- **Cup**: Top-right area of the top corridor.
- **Obstacles**: Two solid rectangular walls side-by-side in the middle of the vertical corridor, forcing the player to aim around or between them.
- **Boundary**: The course edges act as hard invisible walls — the ball cannot leave the playable area. There is no out-of-bounds state.

---

## Gameplay Mechanics

### Aiming & Shooting

1. When the ball is stationary, the player **clicks on the ball** and **drags away** from it.
2. The shot direction is **opposite to the drag direction** (slingshot mechanic — drag left, ball goes right).
3. Shot power scales linearly with drag distance. Maximum drag distance corresponds to a shot that travels **2–3× the length of the hole** — enough to ricochet dramatically off walls.
4. While dragging, a **direction arrow** extends from the ball toward the shot direction, and a **power indicator** (e.g., a color-coded line length or growing bar) shows how hard the shot will be. No trajectory arc is shown.
5. **Releasing** the mouse fires the shot.
6. The player **cannot shoot again until the ball has fully stopped** (velocity falls below a minimum threshold). The aiming UI only appears once the ball is stationary.
7. There is **no mid-hole restart**. The player must complete the hole or exhaust max strokes.

### Physics

- **Engine**: Phaser 3 with Matter.js physics.
- **Friction**: Realistic rolling friction — ball gradually decelerates after each shot.
- **Wall collisions**: Angle of incidence equals angle of reflection. Collisions are elastic with a slight restitution coefficient (ball loses a small amount of energy per bounce, ~10–15%).
- **Ball**: A single circular body. No spin mechanics.
- **Boundary**: All course edges are static physics bodies (invisible walls). Ball cannot exit the course.
- **Obstacles**: Static rectangular rigid bodies. Ball bounces off them with the same restitution as walls.

### Sinking the Ball

- The cup has a **sink radius of approximately 1 ball-width** from the center.
- When the ball passes within the sink radius **and its speed is below a threshold** (slow roll / tap-in), the ball is sunk.
- A fast-moving ball that crosses the cup center does not sink — it must be moving slowly enough to "fall in."

### Stroke Limit

- If the player reaches **max strokes (6 for hole 1)** without sinking the ball, the hole ends automatically. The player's score for that hole is recorded as max strokes and the game advances.

---

## Scoring

- **Par**: Defined per hole in the JSON.
- **HUD**: A persistent overlay in the **top-left corner** of the screen shows:
  ```
  Hole 1   Stroke: 2 / 6   Par 3
  ```
- Score relative to par is calculated: -2 = Eagle, -1 = Birdie, E = Par, +1 = Bogey, etc.
- The scorecard tracks total strokes across all holes.

---

## Scenes

### MenuScene (Title Screen)
- Game title displayed prominently.
- Single **"Play"** button to start from hole 1.
- Background: stylized top-down course graphic or animated idle.

### GameScene (Gameplay)
- Renders the hole from level JSON.
- Fixed viewport — the **entire hole is visible at once** (no camera panning).
- Top-left HUD overlay.
- Ball, obstacles, course boundary rendered with flat cartoon style.

### HoleCompleteScene (Celebration overlay)
- Triggered when ball sinks.
- Ball drop animation (ball visually falls into cup).
- Brief celebration (e.g., confetti, score text).
- Shows strokes taken and score relative to par (e.g., "Birdie! 2 strokes").
- **Auto-advances** to next hole after ~2–3 seconds (or on click).

### ScorecardScene (Final screen)
- Shown after the last hole is completed.
- Table layout: Hole | Par | Strokes | +/–
- Total score vs total par.
- **"Play Again"** button resets all scores and returns to hole 1.

---

## Visual Style

- **Art direction**: Clean cartoon / flat design. Bright solid colors, thick outlines, no photographic textures.
- **Color palette** (suggested):
  - Fairway: `#4CAF50` (medium green)
  - Tee box: `#81C784` (lighter green)
  - Course border/walls: `#2E7D32` (dark green) with a thick black outline
  - Obstacles: `#795548` (brown/wood tone)
  - Ball: White circle with a thin grey shadow beneath
  - Cup: Black circle with a small flag icon
  - Background (outside course): `#1B5E20` (very dark green) or a neutral off-white
- **UI**: Clean sans-serif font (e.g., system-ui or a Google Font), bold for scores.
- **Direction arrow**: Bright yellow or white arrow extending from ball, with an arrowhead. Power shown as the arrow's length (short = weak, long = full power) and/or a color gradient (green → yellow → red).

---

## Audio

| Event | Sound |
|---|---|
| Shot fired | Club-hit / "thwack" |
| Ball bouncing off wall | Soft "tok" |
| Ball bouncing off obstacle | Slightly harder "tok" |
| Ball rolling | Low-volume rolling rumble (loops while moving) |
| Ball sinking in cup | Satisfying "plop" / drop sound |
| Hole complete | Short jingle / fanfare |
| Background | Upbeat looping music track (relaxed, not intrusive) |

Music loops throughout gameplay and fades during the scorecard scene.

---

## Input

| Action | Input |
|---|---|
| Aim shot | Click and hold on ball, drag |
| Fire shot | Release mouse button |
| (future) Menu navigation | Mouse click |

No keyboard input required for gameplay. Mobile / touch is **not** in scope for the initial version but the responsive canvas layout should not actively prevent it.

---

## Hole 2 Layout

Based on `holes/hole02.jpeg`. The course is a keyhole / golf-pin shape:

- **Shape**: A circular top section connected by a narrow vertical corridor to a longer rectangular fairway. The left wall of the corridor has a large triangular bay jutting outward roughly one-third of the way down, forcing the player to use the angled walls or carefully thread the corridor.
- **Tee box**: Bottom-center of the corridor. The ball starts here.
- **Cup**: Centered inside the circular top section, near the top of the circle.
- **Obstacles**: Two horizontal rectangular walls staggered across the corridor — the upper obstacle sits on the right half of the corridor, the lower obstacle sits on the left-center — creating a slalom the player must navigate.
- **Boundary polygon** (16 vertices, clockwise): Circle approximated with 8 points atop a rectangular corridor; the left wall has three extra vertices forming the triangular bay at `[240, 370]`.

---

## Unit Tests

Tests use **Vitest** (`bun run test`), configured via the `test` block in `vite.config.js`.

### What's tested

| File | Covers |
|---|---|
| `__tests__/levels.test.js` | `HOLE_SEQUENCE` ordering; `LEVELS` completeness; every level's boundary vertices, tee/cup coords, par, maxStrokes, and obstacle fields |
| `__tests__/BallManager.test.js` | `checkBallSink` — inside/outside sink radius, speed threshold, diagonal distance; `BALL_RADIUS` constant |
| `__tests__/scoring.test.js` | `getScoreInfo` (Albatross through +N), `getRelative` (E/+N/−N strings), `getRelativeColor` (gold/white/orange/red) |

### Strategy

- `BallManager.js` and `levels.js` have no Phaser imports and are tested directly.
- Scene modules that import Phaser are tested by mocking `phaser` with `vi.mock`. Only the exported pure functions are exercised — no Phaser scene lifecycle is invoked.
- `GameScene.js` is not directly unit-tested; its logic that is worth testing (shot physics, ball-state checks) is either covered through `BallManager` helpers or is integration-level behavior best verified by playing the game.

### Adding tests for a new hole

Creating a new JSON file and registering it in `levels.js` is sufficient — the `levels.test.js` suite validates all entries in `LEVELS` generically and will automatically cover the new hole.

---

## Future Holes (Architecture Notes)

- Each new hole = one new JSON file in `src/levels/`.
- `GameScene` is data-driven and renders any hole from its JSON — no code changes needed per hole.
- Hole sequence is defined in a config array: `['hole01', 'hole02', ...]`.
- Par, max strokes, obstacle types, and boundary shape are all configured per-hole in JSON.
- New obstacle types (sand traps, ramps, moving walls) can be added by extending the JSON schema and adding corresponding Phaser handlers in `GameScene`.
