"""Generate all 3D models for tanks-arena with Blender's Python API.

Run headless from the tanks-arena directory (see `make assets`):

    blender --background --python tools/blender/generate_assets.py

Every model is written as a .glb into assets/models/ and must be committed
together with this script: CI builds the game with Godot only, so the
generated .glb artifacts are the source of truth at export time.

Rules for agents (see AGENTS.md):
- Add one builder function per model and register it in ASSETS below.
- Model variants (e.g. the player and opponent tanks) share one geometry
  helper and differ only through a palette parameter, so the shared shape,
  node structure and scale stay identical between variants.
- Each builder starts from a clean scene (main() resets it for you).
- Keep models deterministic: no randomness without a fixed seed.
- Blender is Z-up and glTF export converts to Y-up automatically. Build
  models facing +Y in Blender so they face "forward" in Godot (-Z is forward
  in Godot; rotate in the scene if needed, not in the asset).
"""

import math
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


def _finish_mesh_object(obj: "bpy.types.Object", material: "bpy.types.Material") -> "bpy.types.Object":
    """Assign a material and force flat shading on a primitive mesh object."""
    obj.data.materials.append(material)
    for poly in obj.data.polygons:
        poly.use_smooth = False
    return obj


def _apply_transforms(obj: "bpy.types.Object") -> None:
    """Bake rotation and scale into the mesh so bevels and joins behave."""
    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)


def _add_bevel(obj: "bpy.types.Object", width: float, segments: int = 2) -> None:
    """Add a small bevel modifier and apply it (keeps polygon counts low)."""
    mod = obj.modifiers.new("Bevel", "BEVEL")
    mod.width = width
    mod.segments = segments
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=mod.name)


def add_box(
    name: str,
    dims: tuple[float, float, float],
    location: tuple[float, float, float],
    material: "bpy.types.Material",
    bevel: float = 0.0,
    rotation: "tuple[float, float, float] | None" = None,
) -> "bpy.types.Object":
    """Add a beveled box (dims = full size in meters, Blender Z-up space)."""
    bpy.ops.mesh.primitive_cube_add(location=location)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = (dims[0] / 2.0, dims[1] / 2.0, dims[2] / 2.0)
    if rotation is not None:
        obj.rotation_euler = rotation
    _apply_transforms(obj)
    if bevel > 0.0:
        _add_bevel(obj, bevel)
    return _finish_mesh_object(obj, material)


def add_cylinder(
    name: str,
    radius: float,
    depth: float,
    location: tuple[float, float, float],
    material: "bpy.types.Material",
    rotation: "tuple[float, float, float] | None" = None,
    vertices: int = 12,
) -> "bpy.types.Object":
    """Add a flat-shaded low-vertex cylinder (wheels, barrel, hatch)."""
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=location)
    obj = bpy.context.active_object
    obj.name = name
    if rotation is not None:
        obj.rotation_euler = rotation
    _apply_transforms(obj)
    return _finish_mesh_object(obj, material)


def add_cone(
    name: str,
    radius1: float,
    radius2: float,
    depth: float,
    location: tuple[float, float, float],
    material: "bpy.types.Material",
    rotation: "tuple[float, float, float] | None" = None,
    vertices: int = 12,
) -> "bpy.types.Object":
    """Add a flat-shaded low-vertex cone/frustum (tips, caps, spikes).

    radius1 is the base (-Z end), radius2 the top (+Z end); radius2=0 gives a
    cone whose apex sits at +Z before rotation.
    """
    bpy.ops.mesh.primitive_cone_add(
        vertices=vertices, radius1=radius1, radius2=radius2, depth=depth, location=location
    )
    obj = bpy.context.active_object
    obj.name = name
    if rotation is not None:
        obj.rotation_euler = rotation
    _apply_transforms(obj)
    return _finish_mesh_object(obj, material)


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


# Hull/turret color palette of one tank build:
# (hull material name, hull base color, turret material name, turret base
# color). The tracks, wheels and barrel keep the same neutral materials for
# every tank, so two builds with different palettes differ only in hull and
# turret color, never in shape. Colors are linear-ish RGBA like Blender's.
TankPalette = tuple[str, tuple[float, float, float, float], str, tuple[float, float, float, float]]

# Player tank: olive green.
PLAYER_TANK_PALETTE: TankPalette = (
    "tank_olive",
    (0.25, 0.30, 0.14, 1.0),
    "tank_olive_dark",
    (0.20, 0.25, 0.12, 1.0),
)

# Opponent tank: clearly different rust/red so the two tanks read as enemies
# at a glance.
OPPONENT_TANK_PALETTE: TankPalette = (
    "tank_rust",
    (0.55, 0.18, 0.10, 1.0),
    "tank_rust_dark",
    (0.42, 0.13, 0.08, 1.0),
)


def _build_tank(palette: TankPalette) -> None:
    """Build the low-poly war tank geometry with the given hull/turret palette.

    Shared by every tank variant (player, opponent, ...): identical shape,
    node structure and scale, only the hull/turret materials differ.

    The hull parts (body, sloped glacis, two tracks, wheels) are joined into a
    single mesh object named "Hull". The turret is a separate top-level object
    named exactly "Turret" whose origin sits at its base center, with the
    barrel parented under it, so Godot can rotate the head (barrel included)
    independently of the hull.

    The tank faces +Y in Blender; the glTF export (Y-up) turns that into -Z,
    which is Godot's forward direction. Real-world scale: ~3.0 m wide,
    ~5.9 m long including the barrel, ~2.4 m tall. Fully deterministic.
    """
    hull_name, hull_color, turret_name, turret_color = palette
    hull_mat = add_material(hull_name, hull_color)
    turret_mat = add_material(turret_name, turret_color)
    track_mat = add_material("track_gray", (0.14, 0.14, 0.15, 1.0))
    wheel_mat = add_material("wheel_gray", (0.26, 0.26, 0.27, 1.0))
    barrel_mat = add_material("barrel_steel", (0.21, 0.22, 0.23, 1.0))

    # Hull: two side tracks with six wheels each, a boxy body and a sloped
    # front glacis plate.
    hull_parts: list["bpy.types.Object"] = []
    for side, tag in ((-1.0, "L"), (1.0, "R")):
        hull_parts.append(
            add_box(f"Track_{tag}", (0.5, 4.8, 0.78), (side * 1.25, 0.0, 0.55), track_mat, bevel=0.12)
        )
        for i in range(6):
            hull_parts.append(
                add_cylinder(
                    f"Wheel_{tag}_{i}",
                    0.34,
                    0.44,
                    (side * 1.27, -2.0 + i * 0.8, 0.52),
                    wheel_mat,
                    rotation=(0.0, math.pi / 2.0, 0.0),
                    vertices=10,
                )
            )
    body = add_box("HullBody", (2.3, 4.4, 0.9), (0.0, 0.0, 1.2), hull_mat, bevel=0.08)
    hull_parts.append(body)
    hull_parts.append(
        add_box(
            "Glacis",
            (2.3, 1.3, 0.12),
            (0.0, 2.05, 1.02),
            hull_mat,
            bevel=0.04,
            rotation=(-math.radians(52.0), 0.0, 0.0),
        )
    )

    # Join all hull parts into one mesh object named "Hull" (the turret stays
    # separate — do NOT join it in here).
    bpy.ops.object.select_all(action="DESELECT")
    for part in hull_parts:
        part.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    hull = bpy.context.active_object
    hull.name = "Hull"
    hull.data.name = "Hull"

    # Turret: boxy/rounded head as its own top-level object. Move its origin to
    # the base center so rotating it pivots around the hull top.
    turret = add_box("Turret", (1.7, 2.1, 0.68), (0.0, -0.3, 2.0), turret_mat, bevel=0.18)
    bpy.context.scene.cursor.location = (0.0, -0.3, 1.66)
    bpy.ops.object.select_all(action="DESELECT")
    turret.select_set(True)
    bpy.context.view_layer.objects.active = turret
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    # Barrel (plus muzzle brake and hatch) parented under the turret so they
    # rotate together with the head. The barrel points forward (+Y).
    barrel = add_cylinder(
        "Barrel", 0.09, 2.6, (0.0, 2.15, 2.0), barrel_mat, rotation=(-math.pi / 2.0, 0.0, 0.0), vertices=10
    )
    muzzle = add_cylinder(
        "MuzzleBrake", 0.13, 0.28, (0.0, 3.32, 2.0), barrel_mat, rotation=(-math.pi / 2.0, 0.0, 0.0), vertices=10
    )
    hatch = add_cylinder("Hatch", 0.28, 0.1, (0.45, -0.85, 2.36), turret_mat, vertices=10)
    for child in (barrel, muzzle, hatch):
        child.parent = turret
        child.matrix_parent_inverse = turret.matrix_world.inverted()


def build_tank() -> None:
    """Player tank model: assets/models/tank.glb in the olive palette."""
    _build_tank(PLAYER_TANK_PALETTE)
    export_glb("tank")


def build_tank_opponent() -> None:
    """Opponent tank model: assets/models/tank_opponent.glb in the rust palette.

    Same low-poly tank shape, node structure ("Hull" + separate "Turret" with
    the "Barrel" parented under it), facing and real-world scale as tank.glb —
    only the hull/turret color is different (rust/red instead of olive), so
    the two tanks are clearly distinguishable in the arena.
    """
    _build_tank(OPPONENT_TANK_PALETTE)
    export_glb("tank_opponent")


def build_wall() -> None:
    """Low-poly wall segment for the arena boundary and inner obstructions.

    One single mesh object named exactly "Wall": a beveled rectangular block
    (~4.0 m long in X, 2.5 m tall in Z, 0.5 m thick in Y) with a slightly
    wider top cap row on top of the body. The origin sits at the base center
    of the wall (bottom face at Z=0), so Godot can place a segment directly
    on the ground at its position without any offset math. The wall faces
    +Y in Blender; the glTF export (Y-up) maps that to -Z, Godot's forward.
    One flat concrete-gray material, flat shading, low poly, deterministic.
    """
    wall_mat = add_material("wall_concrete", (0.55, 0.56, 0.58, 1.0))

    # Main wall body: bottom face at Z=0, top at 2.3 m.
    body = add_box("WallBody", (4.0, 0.5, 2.3), (0.0, 0.0, 1.15), wall_mat, bevel=0.06)
    # Slightly wider cap row on top: brings the wall to 2.5 m and overhangs
    # the body a little on the long sides.
    cap = add_box("WallCap", (4.3, 0.62, 0.2), (0.0, 0.0, 2.4), wall_mat, bevel=0.05)

    # Join body + cap into one single mesh object named "Wall".
    bpy.ops.object.select_all(action="DESELECT")
    for part in (body, cap):
        part.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    wall = bpy.context.active_object
    wall.name = "Wall"
    wall.data.name = "Wall"

    # Move the origin to the base center (0, 0, 0): the wall then sits with
    # its bottom face on the ground at its own placement position.
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    bpy.ops.object.select_all(action="DESELECT")
    wall.select_set(True)
    bpy.context.view_layer.objects.active = wall
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    export_glb("wall")


def build_projectile() -> None:
    """Low-poly artillery shell for the fire mechanic: assets/models/projectile.glb.

    One single mesh object named exactly "Projectile": a squat cylinder body
    with a conical tip, ~0.25 m long and ~0.1 m wide, centered at the origin
    so Godot can spawn the shell at the muzzle and rotate it around its own
    center. The long axis runs along Blender +Y with the tip forward; the
    glTF export (Y-up) maps that to -Z, Godot's forward direction. One flat
    dark-metal material, flat shading, very low poly count, deterministic.
    """
    shell_mat = add_material("projectile_steel", (0.13, 0.14, 0.16, 1.0))
    bsdf = shell_mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Metallic"].default_value = 0.9
    bsdf.inputs["Roughness"].default_value = 0.45

    radius = 0.05
    body_depth = 0.18
    tip_depth = 0.07
    half_length = (body_depth + tip_depth) / 2.0  # 0.125 m

    # Body: cylinder along +Y, rear face at y = -half_length.
    body = add_cylinder(
        "ProjectileBody",
        radius,
        body_depth,
        (0.0, -half_length + body_depth / 2.0, 0.0),
        shell_mat,
        rotation=(-math.pi / 2.0, 0.0, 0.0),
        vertices=10,
    )
    # Tip: cone along +Y, apex forward (radius2 = 0 maps to +Y after rotation).
    tip = add_cone(
        "ProjectileTip",
        radius,
        0.0,
        tip_depth,
        (0.0, half_length - tip_depth / 2.0, 0.0),
        shell_mat,
        rotation=(-math.pi / 2.0, 0.0, 0.0),
        vertices=10,
    )

    # Join body + tip into one single mesh object named "Projectile".
    bpy.ops.object.select_all(action="DESELECT")
    for part in (body, tip):
        part.select_set(True)
    bpy.context.view_layer.objects.active = body
    bpy.ops.object.join()
    projectile = bpy.context.active_object
    projectile.name = "Projectile"
    projectile.data.name = "Projectile"
    for poly in projectile.data.polygons:
        poly.use_smooth = False

    # Center the origin at the shell's midpoint (the world origin): the mesh
    # then spans -half_length..+half_length on its long axis with no node
    # offset, so the projectile is centered at its own placement position.
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    bpy.ops.object.select_all(action="DESELECT")
    projectile.select_set(True)
    bpy.context.view_layer.objects.active = projectile
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")

    export_glb("projectile")


# One entry per generated model. Each builder runs on a clean scene.
ASSETS = [
    build_placeholder,
    build_tank,
    build_tank_opponent,
    build_wall,
    build_projectile,
]


def main() -> None:
    for build in ASSETS:
        reset_scene()
        build()


if __name__ == "__main__":
    main()
