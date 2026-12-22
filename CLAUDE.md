# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

Vanilla JavaScript Tetris on HTML5 Canvas. No dependencies, no `package.json`, no build step, no linter, no test suite.

## Running

Open `index.html` directly, or serve the folder statically (recommended):

```bash
python3 -m http.server 8000   # then open http://localhost:8000
```

There are no automated tests; verify changes by playing the game in a browser.

## Architecture

Three files: `index.html` (DOM: board canvas, side panel, overlay), `style.css` (dark retro theme), and `game.js`, which holds all game logic as top-level functions sharing module-level mutable state (`board`, `current`, `next`, `score`, `lines`, `level`, `paused`, `gameOver`, `dropInterval`, `animId`, ...). `init()` resets all of it and is also the restart button handler.

Key invariants that span multiple functions:

- **One integer means piece type and color.** `PIECES[type]` matrices store `type` (1–8) in their filled cells, `merge()` copies those values into `board`, and `drawBlock()` indexes `COLORS` with them. `0` is empty. Index `0` of `PIECES` and `COLORS` is `null`. Adding a piece means extending both arrays in step and updating the draw in `randomPiece()`: types 1–7 are uniform, while type 8 (`NUT`, a 3×3 ring with an empty center) appears with probability `NUT_CHANCE`.
- **`collide(shape, x, y)` is the single legality check** for moving, rotating (`tryRotate` tries kicks `[0, -1, 1, -2, 2]`), gravity, soft/hard drop, ghost projection (`ghostY`) and game-over detection (a freshly spawned piece colliding in `spawn()` calls `endGame()`). Cells above the board (`y < 0`) are allowed.
- **Piece lifecycle:** `lockPiece()` → `merge()` → `clearLines()` (updates lines/score/level/`dropInterval`) → `spawn()` (promotes `next` to `current`, rolls a new `next`, redraws the preview).
- **Game loop:** `loop()` runs on `requestAnimationFrame`, accumulates `dt` into `dropAccum`, and applies gravity when it reaches `dropInterval`. Pause and game over stop it via `cancelAnimationFrame(animId)`.
- **Canvas size is coupled to constants.** `<canvas id="board">` must be `COLS × BLOCK` by `ROWS × BLOCK` (300×600). The preview canvas assumes a 4×4 grid of 30px cells (120×120) in `drawNext()`.

## Conventions

- The existing UI copy (`index.html`, overlay text in `game.js`) and `README.md` are in Spanish; keep new UI strings consistent with that unless asked otherwise.
- Keep the project dependency-free and build-free.
