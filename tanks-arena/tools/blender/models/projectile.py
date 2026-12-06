"""Builder for projectile."""

import math
import bpy
from asset_kit import add_cone, add_cylinder, add_material

NAME = "projectile"


def build() -> None:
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



