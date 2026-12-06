"""Builder for placeholder."""

import bpy
from asset_kit import add_material

NAME = "placeholder"


def build() -> None:
    """Placeholder model that proves the pipeline works end to end.

    Other models live in their own builder modules.
    """
    bpy.ops.mesh.primitive_cube_add(location=(0, 0, 0.5))
    cube = bpy.context.active_object
    cube.scale = (0.5, 0.5, 0.5)
    cube.data.materials.append(add_material("placeholder", (0.28, 0.54, 0.75, 1.0)))

