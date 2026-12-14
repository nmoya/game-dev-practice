# Mouse Alone — agent instructions

Run from `mouse-alone/`. This is a standalone TypeScript / Three.js static game. Read `docs/ARCHITECTURE.md` before changing world coordinates or physics. Work on one playable change at a time.

## Environment

- Use `nix develop` before all development commands. For non-interactive work use `nix develop --command make check` or `nix develop --command bash -c '…'`. Do not rely on global tools or install global npm packages.
- System tools belong in `shell.nix`. Keep `flake.lock` committed. Add JS dependencies with npm inside the shell and include both package manifests. Use `make setup` for a clean install.
- Use scripted assets only. For new Blender assets, keep generators in `tools/blender/`, run `blender --background --python ...`, and commit runtime assets under `public/assets/` with their sources. Never require a GUI or an external checkout.

## Implementation

- Treat `src/world/domus/` as the imported visual model. Keep gameplay, collisions, triggers and navigation outside it. Avoid bulk formatting imported files. Use `src/config/game.ts` for gameplay tuning and `src/main.ts` for composition.
- Keep simulation independent of frame rate. Test behavior without a browser where possible. Use `make dev` for browser checks and `make preview` after a build for deployment checks.
- Keep URLs relative to the Vite base; Pages hosts the game in a subdirectory. Do not commit `dist/` or `node_modules/`.
- Before committing, run `make check`. For changes to controls or visuals also inspect the affected scene and test pause/resume. Report checks, remaining limitations and any new controls. Update docs when behavior changes.
