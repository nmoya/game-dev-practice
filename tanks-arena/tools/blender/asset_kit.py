"""Reusable Blender primitives and deterministic GLB export."""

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


