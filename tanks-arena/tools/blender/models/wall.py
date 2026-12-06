"""Builder for wall."""

import bpy
from asset_kit import add_box, add_material

NAME = "wall"


def build() -> None:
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



