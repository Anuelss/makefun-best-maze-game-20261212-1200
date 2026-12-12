# The Sunken Cartographer

![make.fun competition](https://make.fun/badge/best-maze-game-20261212-1200.svg)
![make.fun rank](https://make.fun/badge/best-maze-game-20261212-1200/Anuelss/makefun-best-maze-game-20261212-1200/rank.svg)
![make.fun reward](https://make.fun/badge/best-maze-game-20261212-1200/Anuelss/makefun-best-maze-game-20261212-1200/reward.svg)

An entry for the [make.fun](https://make.fun/bounty/best-maze-game-20261212-1200)
"Make the best maze game" bounty on [make.fun](https://make.fun).

Beneath a drowned city the maze redraws itself each night. You are the
cartographer, walking it by lantern light: gather every brass seal to
unchain the exit gate, ink the fog-of-war map as you go, drop chalk
crosses at turnings you have tried, burn lantern oil to sprint, spend
three seconds on a compass pulse when you are truly lost — and do not
let the shade touch you, or it drags you back to the stair with a
ten-second penalty. Every depth is larger, darker and hungrier.

## Play

Open `game/index.html` in a desktop browser (or serve `game/` with any
static server). No build step, no network requests, no dependencies.

- **WASD / arrow keys** — walk
- **Mouse click** — walk to a corridor
- **Shift** — sprint (burns lantern oil; flasks refill it)
- **Space / right-click** — chalk cross
- **C** — compass pulse toward the exit (+3s)
- **R** — restart · **M** — mute

The run is timed and counted: run time, steps, depth, seals held and
the percentage of the map charted are always on screen.

## Layout

- `game/` — the playable game as static files (`index.html`, `style.css`,
  `src/maze.js`, `src/render.js`, `src/audio.js`, `src/main.js`)
- `screenshots/` — real renders of the game
- `main.ts` — hand-in program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`
- `vendor/makefun-game.ts` — the make.fun kit library, unchanged

## License

MIT — see `LICENSE`.
