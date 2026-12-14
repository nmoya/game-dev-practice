# Mouse Alone

A desktop Three.js game set in the furnished Domus house. Guide a mouse from the living room upstairs to a wedge of cheese on the fourth-floor bed.

## Run

From `mouse-alone/` on Linux with Nix flakes enabled:

```sh
nix develop
make dev
```

Open the URL Vite prints in a WebGL 2 browser. The green `[mouse-alone]` prompt identifies the shell. First entry fetches the pinned tools and runs `npm ci`; subsequent entries reuse the install until the manifests change.

Choose **Start game**. Move with WASD, hold Shift to sprint, jump with Space. Move the mouse to look around (drag if pointer lock is unavailable), scroll to zoom, and press Esc to pause. Follow the arrow and press E near the cheese. **View house** shows all four levels; the stairs connect the entrance, living floor, bedroom floor and roof. Walk straight onto a flight or the folded quilt to climb automatically.

## Commands

- `make setup` — force a clean JavaScript dependency install.
- `make test` — simulate jumps and a route through the actual furnished level.
- `make lint` — ESLint and Prettier.
- `make build` — type-check and emit the static site to `dist/`.
- `make preview` — serve an existing build.
- `make check` — lint, test and build, also available as `nix develop --command make check`.

Publish the contents of `dist/` together. The repository Pages workflow builds `game-mouse-alone` and includes it at `games/mouse-alone/` on pushes to main. No backend or Domus checkout is needed.

See [agent instructions](AGENTS.md), [design](docs/GAME_DESIGN.md), [architecture](docs/ARCHITECTURE.md) and [roadmap](docs/ROADMAP.md).
