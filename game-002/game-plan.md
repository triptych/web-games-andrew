# Gemcore — Match-3 Puzzle

**Genre:** Match-three puzzle
**Engine:** Vanilla HTML, CSS, Canvas 2D, and JavaScript modules; no framework or runtime dependency
**Status:** v2.0.0 — responsive rebuild, touch play, cascades, missions, and juice

## Concept and loop

Swap adjacent jewels on an 8×8 board, make matches of three or more, and chain falling gems into cascades. Score 2,400 points in 30 moves. Four-gem matches create a radiant line blaster; matching it clears its row and column. Six collection meters, a combo meter, floating score, sparkle particles, synthesized sounds, and bounce easing make each move readable and rewarding.

## Inputs

- Pointer or touch: swipe/drag a gem into a neighbor, or tap two adjacent gems.
- Keyboard: arrows choose/move; Enter or Space selects; P/Escape pauses; R shuffles.
- Hint and Starlight Shuffle buttons are available to mouse, keyboard focus, and touch.

## Structure

- `index.html`: accessible game shell, HUD, modal, install metadata, and the first-in-body Games link.
- `style.css`: phone-first responsive layout, safe-area spacing, high contrast panels, and reduced-motion support.
- `js/main.js`: seeded board generation, match detection, swaps, cascade resolution, pointer/keyboard routing, Canvas renderer, particles, sound, HUD, and guarded best-score storage.
- `manifest.webmanifest`, `manifest.json`, `gemcore.config.json`: synchronized web install and desktop packaging metadata.
- `icons/`, `avatar/`: original artwork retained.

## Rules

1. A valid swap creates a horizontal or vertical match of at least three, or moves a special gem into a match.
2. Invalid swaps spring back and do not consume a move.
3. Each resolved match scores 60 per cleared gem, multiplied by the cascade depth.
4. A match of four creates one special gem; matching a special gem clears its row and column.
5. New gems fall into empty spaces; cascades resolve until no match remains.
6. The run ends at 2,400 points or zero moves. A run's best score is saved when storage is available.
7. A board without a legal move is remixed automatically. The shuffle power move spends one turn.

## Version history

- **2.0.0 (2026-11-29):** Removed Kaplay, rebuilt the board in Canvas 2D, added mobile responsive layout, swipe controls, cascades, special gems, missions, combo feedback, procedural sound, pause, hints, shuffle, and updated metadata.
