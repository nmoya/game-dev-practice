"""Tests for the generated projectile model (assets/models/projectile.glb).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/blender/test_projectile_glb.py

Standard library only, like test_tank_glb.py / test_wall_glb.py: the GLB
container is parsed directly, so these tests run anywhere (CI has no Blender)
and validate the committed artifact that Godot imports at export time. They
check the contract the fire mechanic relies on for the shell model:

- projectile.glb contains ONE single mesh object named exactly "Projectile"
  (the scene has exactly one root node), so Godot can instance the shell as-is.
- Real-world size of an artillery shell: ~0.2-0.3 m long, ~0.1 m wide, and
  centered at the origin (no node offset, mesh spans +/- half length on every
  axis), so a spawned shell is positioned/rotated around its own center.
- The shell faces +Y in Blender, which glTF export maps to -Z (Godot's
  forward): the long axis is glTF Z and the conical tip points to -Z.
- Shape: a squat cylinder body with a conical tip (vertex rings at the rear
  cap, the cone base and the apex only).
- One flat dark-metal material, flat shading (vertices are split per face),
  very low poly, and the generator stays deterministic, registers
  build_projectile() in ASSETS and keeps every previous builder registered.
"""

from __future__ import annotations

import ast
import math
import struct
import sys
from pathlib import Path

from test_tank_glb import TankModel, _close, load_glb, read_positions

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[2]
GENERATOR = TANKS_ARENA_ROOT / "tools" / "blender" / "generate_assets.py"
PROJECTILE_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "projectile.glb"
TANK_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank.glb"
OPPONENT_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank_opponent.glb"
WALL_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "wall.glb"
PLACEHOLDER_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "placeholder.glb"


def _read_normals(gltf: dict, binary: bytes, accessor_index: int) -> list[tuple[float, float, float]]:
    """Read a VEC3 float NORMAL accessor from the binary chunk."""
    acc = gltf["accessors"][accessor_index]
    assert acc["componentType"] == 5126, "NORMAL accessor is not float32"
    assert acc["type"] == "VEC3", "NORMAL accessor is not VEC3"
    view = gltf["bufferViews"][acc["bufferView"]]
    base = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = view.get("byteStride", 12)
    return [struct.unpack_from("<3f", binary, base + i * stride) for i in range(acc["count"])]


def _projectile_positions(model: TankModel) -> list[tuple[float, float, float]]:
    node = model.nodes[model.by_name["Projectile"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    return read_positions(model.gltf, model.binary, prim["attributes"]["POSITION"])


def _unique_positions(model: TankModel) -> set[tuple[float, float, float]]:
    return {(round(p[0], 5), round(p[1], 5), round(p[2], 5)) for p in _projectile_positions(model)}


def _radius(p: tuple[float, float, float]) -> float:
    """Distance from the shell's long axis (glTF Z) in the X/Y plane."""
    return math.hypot(p[0], p[1])


# --- Tests ---------------------------------------------------------------


def test_projectile_glb_is_valid_glb() -> None:
    assert PROJECTILE_GLB.is_file(), f"missing {PROJECTILE_GLB} (run `make assets` first)"
    model = TankModel(PROJECTILE_GLB)
    assert model.gltf["asset"]["version"].startswith("2"), "not a glTF 2.0 asset"
    assert len(model.gltf["scenes"]) >= 1 and len(model.gltf["nodes"]) >= 1


def test_projectile_is_one_single_mesh_object_named_projectile() -> None:
    model = TankModel(PROJECTILE_GLB)
    assert model.root_names == {"Projectile"}, (
        f"scene roots are {model.root_names}, expected exactly {{'Projectile'}}"
    )
    mesh_nodes = [i for i, n in enumerate(model.nodes) if "mesh" in n]
    assert len(mesh_nodes) == 1, f"projectile.glb must contain exactly one mesh node, got {len(mesh_nodes)}"
    assert model.nodes[mesh_nodes[0]].get("name") == "Projectile", "the mesh node must be named 'Projectile'"
    assert len(model.gltf["meshes"]) == 1, f"expected one mesh, got {len(model.gltf['meshes'])}"
    assert model.gltf["meshes"][0].get("name") == "Projectile", "the mesh data should be named 'Projectile'"
    assert len(model.gltf["meshes"][0]["primitives"]) == 1, "the Projectile mesh should have a single primitive"


def test_real_world_dimensions_and_centered_at_origin() -> None:
    model = TankModel(PROJECTILE_GLB)
    node = model.nodes[model.by_name["Projectile"]]
    # No node offset: the object origin is the mesh origin (the shell center).
    assert "translation" not in node and "matrix" not in node, (
        f"Projectile node should have no translation/matrix offset, got {sorted(node.keys())}"
    )
    mins, maxs = model.overall_bounds()
    length = maxs[2] - mins[2]  # glTF Z = -Blender Y (the shell's long axis)
    width = maxs[0] - mins[0]  # glTF X = Blender X
    height = maxs[1] - mins[1]  # glTF Y = Blender Z (up)
    assert 0.2 <= length <= 0.3, f"shell length {length:.3f} m, expected ~0.2-0.3 m"
    assert 0.08 <= width <= 0.12, f"shell width {width:.3f} m, expected ~0.1 m diameter"
    assert 0.08 <= height <= 0.12, f"shell height {height:.3f} m, expected ~0.1 m diameter"
    # Centered at the origin on every axis.
    for axis in range(3):
        assert _close(mins[axis] + maxs[axis], 0.0, tol=1e-3), (
            f"shell not centered on axis {axis}: {mins[axis]:.4f}..{maxs[axis]:.4f}"
        )
    assert _close(length / 2.0, -mins[2], tol=1e-3) and _close(length / 2.0, maxs[2], tol=1e-3), (
        "the long axis must be symmetric around the origin (glTF Z)"
    )


def test_shell_faces_godot_forward() -> None:
    # Blender +Y (tip direction) becomes glTF -Z after the Y-up export, i.e.
    # Godot's -Z forward: the long axis is glTF Z and the pointed tip must be
    # the foremost point at -Z, with the flat rear cap at +Z.
    model = TankModel(PROJECTILE_GLB)
    mins, maxs = model.overall_bounds()
    length = maxs[2] - mins[2]
    assert length > max(maxs[0] - mins[0], maxs[1] - mins[1]), "the long axis must be glTF Z"
    unique = _unique_positions(model)
    tip = [p for p in unique if _close(p[2], mins[2], tol=1e-3)]
    assert len(tip) == 1, f"expected exactly one apex vertex at glTF -Z, got {tip}"
    assert _radius(tip[0]) < 0.01, f"the tip apex must sit on the long axis, got r={_radius(tip[0]):.4f}"
    rear = [p for p in unique if _close(p[2], maxs[2], tol=1e-3)]
    assert len(rear) >= 8, f"the flat rear cap should be a vertex ring at +Z, got {len(rear)} vertices"
    assert all(_close(_radius(p), 0.05, tol=1e-3) for p in rear), "rear ring should sit at the shell radius"
    # The conical tip leans forward: some side normals point towards -Z.
    node = model.nodes[model.by_name["Projectile"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    normals = _read_normals(model.gltf, model.binary, prim["attributes"]["NORMAL"])
    assert any(n[2] < -0.4 for n in normals), "no tip face normal leans towards glTF -Z (forward)"
    assert (0.0, 0.0, 1.0) in {(round(n[0], 3), round(n[1], 3), round(n[2], 3)) for n in normals}, (
        "no flat rear cap facing glTF +Z (Blender -Y)"
    )


def test_squat_cylinder_with_conical_tip() -> None:
    # Vertex rings only at the three cross-sections: rear cap (+half length),
    # cone base (where the body meets the tip) and the apex (-half length).
    model = TankModel(PROJECTILE_GLB)
    mins, maxs = model.overall_bounds()
    half = (maxs[2] - mins[2]) / 2.0
    unique = _unique_positions(model)
    levels = {-half, -0.055, half}
    for p in unique:
        assert any(_close(p[2], level, tol=1e-3) for level in levels), (
            f"unexpected vertex ring at z={p[2]:.4f} (expected one of {sorted(levels)})"
        )
    apex = [p for p in unique if _close(p[2], -half, tol=1e-3)]
    cone_base = [p for p in unique if _close(p[2], -0.055, tol=1e-3)]
    rear = [p for p in unique if _close(p[2], half, tol=1e-3)]
    assert len(apex) == 1 and _radius(apex[0]) < 0.01, "the conical tip must end in a single apex"
    assert len(cone_base) >= 8 and all(_close(_radius(p), 0.05, tol=1e-3) for p in cone_base), (
        "cone base ring should sit at the full shell radius"
    )
    assert len(rear) >= 8, "rear cap should be a full vertex ring"


def test_single_flat_dark_metal_material() -> None:
    model = TankModel(PROJECTILE_GLB)
    assert len(model.gltf["materials"]) == 1, (
        f"projectile.glb should have exactly one material, got {len(model.gltf['materials'])}"
    )
    material = model.gltf["materials"][0]
    assert material.get("name") == "projectile_steel", f"material name is {material.get('name')!r}"
    pbr = material["pbrMetallicRoughness"]
    color = pbr["baseColorFactor"]
    r, g, b = color[:3]
    assert max(r, g, b) <= 0.35, f"dark-metal base color should be dark, got {color}"
    assert max(r, g, b) - min(r, g, b) < 0.1, f"dark metal should be near-neutral, got {color}"
    assert pbr.get("metallicFactor", 0) >= 0.8, f"shell should be metallic, got {pbr.get('metallicFactor')}"
    assert 0.3 <= pbr.get("roughnessFactor", 1) <= 0.7, f"roughness out of range: {pbr.get('roughnessFactor')}"
    node = model.nodes[model.by_name["Projectile"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    assert prim["material"] == 0, "the Projectile primitive must use the single shell material"


def test_flat_shading_and_very_low_poly() -> None:
    model = TankModel(PROJECTILE_GLB)
    verts, tris = model.poly_counts()
    assert tris <= 200, f"{tris} triangles is not very low-poly"
    assert verts <= 400, f"{verts} vertices is not very low-poly"
    pos = _projectile_positions(model)
    assert len(_unique_positions(model)) < len(pos), (
        "flat shading splits vertices per face; if positions were unique the mesh would be smooth-shaded"
    )


def test_generator_registers_build_projectile_deterministically() -> None:
    tree = ast.parse(GENERATOR.read_text())
    defined = {n.name for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    for builder in ("build_projectile", "build_tank", "build_tank_opponent", "build_wall", "build_placeholder"):
        assert builder in defined, f"generate_assets.py does not define {builder}()"
    assets = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "ASSETS" for t in node.targets
        ):
            assets = {elt.id for elt in node.value.elts if isinstance(elt, ast.Name)}
    assert assets is not None, "ASSETS list not found"
    for builder in ("build_projectile", "build_tank", "build_tank_opponent", "build_wall", "build_placeholder"):
        assert builder in assets, f"{builder} is not registered in ASSETS"
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            assert "random" not in names, "generator must stay deterministic (no random module)"
    source = GENERATOR.read_text()
    assert 'export_glb("projectile")' in source, "build_projectile must export assets/models/projectile.glb"
    for name in ("tank", "tank_opponent", "wall", "placeholder"):
        assert f'export_glb("{name}")' in source, f"build_{name} export was removed"
    assert 'projectile.name = "Projectile"' in source, "the joined shell mesh must be named 'Projectile'"
    # Each builder must still run on a clean scene: main() resets before every build.
    main_fn = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == "main")
    calls = {c.func.id for c in ast.walk(main_fn) if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)}
    assert "reset_scene" in calls, "main() must reset_scene() before each builder"


def test_existing_assets_still_present() -> None:
    for path in (TANK_GLB, OPPONENT_GLB, WALL_GLB, PLACEHOLDER_GLB):
        assert path.is_file(), f"missing {path} (previous builders must stay intact)"
        gltf, _binary = load_glb(path)
        assert gltf["asset"]["version"].startswith("2"), f"{path.name} is no longer a glTF 2.0 asset"


# --- Runner ---------------------------------------------------------------


def main() -> int:
    tests = [
        (name, fn)
        for name, fn in sorted(globals().items())
        if name.startswith("test_") and callable(fn)
    ]
    failures = 0
    for name, fn in tests:
        try:
            fn()
            print(f"PASS {name}")
        except AssertionError as exc:
            failures += 1
            print(f"FAIL {name}: {exc}")
    if failures:
        print(f"{failures}/{len(tests)} tests failed")
        return 1
    print(f"all {len(tests)} tests passed")
    return 0


if __name__ == "__main__":
    sys.exit(main())
