# Mouse Alone

A desktop Three.js game set in the furnished Domus house. Guide a mouse from the bottom-floor entrance to a wedge of cheese on the fourth-floor bed.

## Run

From `mouse-alone/` on Linux with Nix flakes enabled:

```sh
nix develop
make dev
```

Open the URL Vite prints in a WebGL 2 browser. The green `[mouse-alone]` prompt identifies the shell. First entry fetches the pinned tools and runs `npm ci`; subsequent entries reuse the install until the manifests change.

Press Enter on **Start game** or click it. The mouse turns toward the stairs and the objective appears as the camera settles. Reduced motion skips the camera move.

Move with WASD, hold Shift to sprint, jump with Space. Move the mouse to look around (drag if pointer lock is unavailable), scroll to zoom, and press Esc to pause. The mouse can’t climb the oak steps. Walk or sprint up the pale skirt board along the right wall, then turn left on the landing. The same boards lead back down.

Stuck in the house or ducts? Press **Esc**, then **Tab** from **Resume** and **Enter** on **Restart at entrance**. You can also click it. This starts the climb over immediately and keeps your mute and volume settings. Falling below the world returns you to the same entrance. A wrong duct exit leaves you in a bathroom; find your way back to the roof to try again.

During play press **M** to mute or unmute, **[** to lower the volume and **]** to raise it. Sound starts with the game and pauses with it. Listen for drips, rushing air or a low AC hum near the duct exits. The game also works without audio.

Explore the house to find a way onto the bed. Watch for drifting specks, drafts and warm light, and notice when the mouse sniffs. Crumbs are clues, not pickups.

Land on the mattress from the bedroom duct and the mouse takes over, scampers to the cheese, eats it and turns toward the pillows. He pulls up a quilt and sleeps for a few seconds as night falls. Pause and sound controls still work. When the scene fades into **Victory!**, choose **Play again** to return to the start screen.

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
