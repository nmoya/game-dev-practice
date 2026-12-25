# Mouse Alone

A desktop Three.js game set in the furnished Domus house. Guide a mouse from the bottom-floor entrance to a wedge of cheese on the fourth-floor bed.

## Run

From `mouse-alone/` on Linux with Nix flakes enabled:

```sh
nix develop
make dev
```

Open the URL Vite prints in a WebGL 2 browser. The green `[mouse-alone]` prompt identifies the shell. First entry fetches the pinned tools and runs `npm ci`; subsequent entries reuse the install until the manifests change.

Choose **Start game**. Move with WASD, hold Shift to sprint, jump with Space. Move the mouse to look around (drag if pointer lock is unavailable), scroll to zoom, and press Esc to pause. **View house** shows all four levels; the stairs connect the entrance, living floor, bedroom floor and roof. Walk straight onto a flight to climb automatically.

Follow the arrow past floor 4 to the roof. When the HUD says **Crawl into either end**, walk into either amber-rimmed opening beside the AC to drop into the maze. Explore the branches with the usual controls. The blue outlets return you to the upstairs toilet water or the downstairs bathroom ceiling vent. Follow the arrow back to try again. The amber outlet matches the light in the bedroom AC and drops you onto the bed, where you can press E near the cheese to win.

Taking the cheese opens the **Victory!** screen. Choose **Play again** to return to the start screen, or **View house** to explore the overview before replaying.

## House review (local development)

Choose **Review house** from the start or pause menu. Use 1–4 to isolate the entrance, living floor, bedroom floor or roof. Drag to look, scroll toward or away from the cursor, fly with WASD, use Q/E to descend/ascend and hold Shift for speed. **Reset view** returns to the selected floor’s overhead view.

Click a surface, choose Add, Move, Remove, Modify or General, describe the change and **Save note**. For moves, pin the object and describe its destination, or reference a second pin. Click a numbered pin to edit or delete it. Select a row under **Notes** to return to its camera view.

Notes stay in memory until **Finish review** or Esc (inside the note dialog, Esc cancels the edit). Finish before reloading. The dev server writes `reviews/<timestamp>-<id>/notes.json` and marked JPEGs. Each note includes the room when identifiable, mesh path, world and floor-local coordinates, surface normal and camera pose. Reviews are git-ignored. Ask the coding agent to “apply the latest review” to make the changes.

## Commands

- `make setup` — force a clean JavaScript dependency install.
- `make test` — simulate jumps and a route through the actual furnished level.
- `make lint` — ESLint and Prettier.
- `make build` — type-check and emit the static site to `dist/`.
- `make preview` — serve an existing build.
- `make check` — lint, test and build, also available as `nix develop --command make check`.

Publish the contents of `dist/` together. The repository Pages workflow builds `game-mouse-alone` and includes it at `games/mouse-alone/` on pushes to main. No backend or Domus checkout is needed.

See [agent instructions](AGENTS.md), [design](docs/GAME_DESIGN.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md).
