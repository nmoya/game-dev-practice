"""Generate all 3D models for tanks-arena with Blender's Python API.

Run headless from the tanks-arena directory (see `make assets`):

    blender --background --python tools/blender/generate_assets.py

Every model is written as a .glb into assets/models/ and must be committed
together with this script: CI builds the game with Godot only, so the
generated .glb artifacts are the source of truth at export time.

Rules for agents (see AGENTS.md):
- Add one builder function per model and register it in ASSETS below.
- Each builder starts from a clean scene (main() resets it for you).
- Keep models deterministic: no randomness without a fixed seed.
- Blender is Z-up and glTF export converts to Y-up automatically. Build
  models facing +Y in Blender so they face "forward" in Godot (-Z is forward
  in Godot; rotate in the scene if needed, not in the asset).
"""

from pathlib import Path

import bpy

PROJECT_ROOT = Path(__file__).resolve().parents[2]
MODELS_DIR = PROJECT_ROOT / "assets" / "models"


def reset_scene() -> None:
    """Start from an empty factory scene."""
    bpy.ops.wm.read_factory_settings(use_empty=True)


def add_material(name: str, color: tuple[float, float, float, float]) -> "bpy.types.Material":
    """Create a simple Principled BSDF material with a flat base color."""
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Roughness"].default_value = 0.8
    return mat


def export_glb(name: str) -> Path:
    """Export the current scene as assets/models/<name>.glb."""
    MODELS_DIR.mkdir(parents=True, exist_ok=True)
    path = MODELS_DIR / f"{name}.glb"
    bpy.ops.export_scene.gltf(
        filepath=str(path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
    )
    print(f"[generate_assets] wrote {path}")
    return path


def build_placeholder() -> None:
    """Placeholder model that proves the pipeline works end to end.

    Real models (tank hull, turret, walls, projectiles, ...) are added here
    by machina feature tasks.
    """
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0.5))
    cube = bpy.context.active_object
    cube.scale = (0.5, 0.5, 0.5)
    cube.data.materials.append(add_material("placeholder", (0.28, 0.54, 0.75, 1.0)))
    export_glb("placeholder")


# One entry per generated model. Each builder runs on a clean scene.
ASSETS = [
    build_placeholder,
]


def main() -> None:
    for build in ASSETS:
        reset_scene()
        build()


if __name__ == "__main__":
    main()
