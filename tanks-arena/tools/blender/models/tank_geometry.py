"""Shared tank geometry and palettes."""

import math
import bpy
from asset_kit import add_box, add_cylinder, add_material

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


