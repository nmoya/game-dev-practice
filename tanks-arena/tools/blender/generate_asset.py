"""Generate all models or selected models after Blender's -- separator.

Example: blender --background --python tools/blender/generate_asset.py -- tank wall
Models face +Y in Blender, which exports as Godot forward (-Z).
"""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from asset_kit import export_glb, reset_scene
from models import placeholder, tank, tank_opponent, wall, projectile

ASSETS = [placeholder, tank, tank_opponent, wall, projectile]


def run(names: list[str] | None = None) -> None:
    by_name = {model.NAME: model for model in ASSETS}
    if names is None:
        names = list(by_name)
    unknown = [name for name in names if name not in by_name]
    if unknown:
        raise ValueError(f"Unknown models: {', '.join(unknown)}; available: {', '.join(by_name)}")
    for name in names:
        reset_scene()
        by_name[name].build()
        export_glb(name)


def main() -> None:
    args = sys.argv
    names = args[args.index("--") + 1:] if "--" in args else None
    if names == []:
        raise ValueError("Specify at least one model after --")
    run(names)


if __name__ == "__main__":
    main()
