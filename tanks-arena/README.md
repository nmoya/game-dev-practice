# Tanks Arena

A simple 3D tank-duel prototype built with the **Godot** game engine (4.6).

Two tanks face each other in a square arena closed by walls, with a few inner
walls as obstructions (nothing is destructible). One tank is controlled by the
player, the other by the computer; they shoot at each other.

This project is developed **entirely by agents**: the Godot editor and the
Blender GUI are never used. All code, scenes, configurations and 3D models are
produced through CLI and scripts. Feature tasks are enqueued and ordered by the
separate **machina** project — see `AGENTS.md` for the rules agents follow.

## Quickstart

```sh
nix-shell        # dev shell: pinned Godot 4.6 + Blender (Python API) + make
make assets      # generate the 3D models with headless Blender (assets/models/)
make run         # play locally
```

## Dev loop

```sh
# 1. pick up the next task from machina
# 2. implement it (code in src/, tuning data in data/, models via tools/blender/)
# 3. commit
# 4. make check   # gate: headless import + Web export, identical to CI
# 5. make run     # run the game and see the improvement
```

| Command       | What it does                                              |
| ------------- | --------------------------------------------------------- |
| `make assets` | Regenerate all models with Blender's Python API (headless)|
| `make import` | Import project resources (needed before headless export)  |
| `make build`  | CI-identical Web export into `build/index.html`           |
| `make test`   | Static `tools/test_*.py` + headless `tools/test_*_headless.gd` |
| `make run`    | Run the game locally (imports first)                      |
| `make check`  | `build` + `test` — must pass before every commit          |
| `make clean`  | Remove `build/`                                           |

Note: `.godot/` is gitignored, so always use the Make targets (which run
`make import` automatically) rather than invoking `godot` directly on a fresh
checkout — otherwise `class_name` types and imported models fail to load.

## Layout

```
project.godot            # engine config (Godot 4.6, GL Compatibility renderer)
export_presets.cfg       # Web export preset (used by CI)
Makefile                 # dev loop targets
shell.nix                # pinned nix dev shell (godot_4_6 + blender + make)
src/                     # GDScript + scenes (main.tscn is the entry point)
data/                    # .tres data resources: tuning values, no logic
assets/models/           # generated .glb models (committed artifacts)
tools/blender/           # Blender Python scripts that generate assets/
```

## Design principles

- Scenes are pure composition; all behavior is in GDScript under `src/`.
- Game tuning lives in `data/*.tres` resources wired into scenes via `@export`;
  gameplay code never hardcodes numbers.
- Subsystems talk through signals; pure logic lives in `RefCounted` classes.
- Generated models are committed, so CI (Godot only, no Blender) always builds.

## CI

The repository's GitHub Pages workflow auto-discovers this project and exports
a Web build with Godot 4.6.0 on every push to `main`. Run `make check` locally
before committing — it runs the same steps.
