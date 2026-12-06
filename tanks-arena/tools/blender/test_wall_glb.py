"""Tests for the generated wall model (assets/models/wall.glb).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/blender/test_wall_glb.py

Standard library only, like test_tank_glb.py: the GLB container is parsed
directly, so these tests run anywhere (CI has no Blender) and validate the
committed artifact that Godot imports at export time. They check the
contract the game relies on for the arena walls / inner obstructions:

- wall.glb contains ONE single mesh object named exactly "Wall" (the scene
  has exactly one root node), so Godot can instance the segment as-is.
- Real-world size for the arena: ~4 m long (glTF X = Blender X), 2.5 m high
  (glTF Y = Blender Z, up), ~0.5 m thick (glTF Z = -Blender Y), with a
  slightly wider top cap row.
- Origin at the base center: the node has no offset and the mesh's bottom
  face sits at Y=0, centered in X/Z, so a wall can be placed directly on the
  ground at its position without offset math.
- The wall faces +Y in Blender, which glTF export maps to -Z (Godot's
  forward): the large flat faces have normals along glTF +/-Z.
- One flat concrete/stone gray material, flat shading (vertices are split
  per face), still low-poly, and the generator stays deterministic and
  keeps the existing builders registered.
"""

from __future__ import annotations

import ast
import struct
import sys
from pathlib import Path

from test_tank_glb import TankModel, _close, load_glb, read_positions

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[2]
GENERATOR = TANKS_ARENA_ROOT / "tools" / "blender" / "generate_assets.py"
WALL_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "wall.glb"
TANK_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank.glb"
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


def _wall_positions(model: TankModel) -> list[tuple[float, float, float]]:
    node = model.nodes[model.by_name["Wall"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    return read_positions(model.gltf, model.binary, prim["attributes"]["POSITION"])


# --- Tests ---------------------------------------------------------------


def test_wall_glb_is_valid_glb() -> None:
    assert WALL_GLB.is_file(), f"missing {WALL_GLB} (run `make assets` first)"
    model = TankModel(WALL_GLB)
    assert model.gltf["asset"]["version"].startswith("2"), "not a glTF 2.0 asset"
    assert len(model.gltf["scenes"]) >= 1 and len(model.gltf["nodes"]) >= 1


def test_wall_is_one_single_mesh_object_named_wall() -> None:
    model = TankModel(WALL_GLB)
    assert model.root_names == {"Wall"}, f"scene roots are {model.root_names}, expected exactly {{'Wall'}}"
    mesh_nodes = [i for i, n in enumerate(model.nodes) if "mesh" in n]
    assert len(mesh_nodes) == 1, f"wall.glb must contain exactly one mesh node, got {len(mesh_nodes)}"
    assert model.nodes[mesh_nodes[0]].get("name") == "Wall", "the mesh node must be named 'Wall'"
    assert len(model.gltf["meshes"]) == 1, f"expected one mesh, got {len(model.gltf['meshes'])}"
    assert model.gltf["meshes"][0].get("name") == "Wall", "the mesh data should be named 'Wall'"
    assert len(model.gltf["meshes"][0]["primitives"]) == 1, "the Wall mesh should have a single primitive"


def test_real_world_dimensions() -> None:
    model = TankModel(WALL_GLB)
    mins, maxs = model.overall_bounds()
    length = maxs[0] - mins[0]  # glTF X = Blender X (long axis)
    height = maxs[1] - mins[1]  # glTF Y = Blender Z (up)
    thickness = maxs[2] - mins[2]  # glTF Z = -Blender Y (the wall faces +/-Y)
    assert 3.8 <= length <= 4.6, f"wall length {length:.2f} m, expected ~4 m"
    assert 2.4 <= height <= 2.6, f"wall height {height:.2f} m, expected ~2.5 m"
    assert 0.45 <= thickness <= 0.7, f"wall thickness {thickness:.2f} m, expected ~0.5 m"


def test_origin_at_base_center() -> None:
    model = TankModel(WALL_GLB)
    node = model.nodes[model.by_name["Wall"]]
    # No node offset: the object origin is the mesh origin.
    assert "translation" not in node and "matrix" not in node, (
        f"Wall node should have no translation/matrix offset, got {sorted(node.keys())}"
    )
    mins, maxs = model.overall_bounds()
    assert _close(mins[1], 0.0), f"bottom face must sit at glTF Y=0 (base on the ground), got {mins[1]:.4f}"
    assert _close(mins[0] + maxs[0], 0.0, tol=1e-3), f"wall not centered in X: {mins[0]:.4f}..{maxs[0]:.4f}"
    assert _close(mins[2] + maxs[2], 0.0, tol=1e-3), f"wall not centered in Z: {mins[2]:.4f}..{maxs[2]:.4f}"


def test_wall_faces_godot_forward() -> None:
    # Blender +Y (wall normal) becomes glTF -Z after the Y-up export, i.e.
    # Godot's -Z forward: the large flat faces must have normals along glTF
    # +/-Z (and there must be no large faces along X, the long axis).
    model = TankModel(WALL_GLB)
    node = model.nodes[model.by_name["Wall"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    normals = _read_normals(model.gltf, model.binary, prim["attributes"]["NORMAL"])
    rounded = {(round(n[0], 3), round(n[1], 3), round(n[2], 3)) for n in normals}
    assert (0.0, 0.0, -1.0) in rounded, f"no face normal along glTF -Z (Blender +Y): {sorted(rounded)}"
    assert (0.0, 0.0, 1.0) in rounded, "no face normal along glTF +Z (Blender -Y)"
    assert (1.0, 0.0, 0.0) in rounded and (-1.0, 0.0, 0.0) in rounded, "wall ends should face +/-X"
    assert (0.0, 1.0, 0.0) in rounded, "top face should face up (+Y)"


def test_slightly_wider_top_cap_row() -> None:
    # The cap row overhangs the 4 m body on the long sides and in thickness.
    model = TankModel(WALL_GLB)
    pos = _wall_positions(model)
    body = [p for p in pos if p[1] <= 2.2]
    cap = [p for p in pos if p[1] > 2.2]
    assert body and cap, "wall should have vertices both below and above y=2.2 (body + cap)"
    assert max(abs(p[0]) for p in body) <= 2.05, "body must stay within the ~4 m length"
    assert max(abs(p[0]) for p in cap) > 2.05, f"cap row must be wider than the body, got {max(abs(p[0]) for p in cap):.3f}"
    assert max(abs(p[2]) for p in cap) > max(abs(p[2]) for p in body) + 0.05, (
        "cap row must also overhang the body in thickness"
    )
    _, maxs = model.overall_bounds()
    assert _close(maxs[1], 2.5, tol=1e-3), f"cap should bring the wall to 2.5 m, got {maxs[1]:.3f}"


def test_single_flat_concrete_material() -> None:
    model = TankModel(WALL_GLB)
    assert len(model.gltf["materials"]) == 1, f"wall.glb should have exactly one material, got {len(model.gltf['materials'])}"
    material = model.gltf["materials"][0]
    assert material.get("name") == "wall_concrete", f"material name is {material.get('name')!r}"
    pbr = material["pbrMetallicRoughness"]
    color = pbr["baseColorFactor"]
    r, g, b = color[:3]
    assert max(color[:3]) - min(color[:3]) < 0.05, f"concrete/stone gray should be near-neutral, got {color}"
    assert all(0.3 <= c <= 0.8 for c in (r, g, b)), f"gray base color out of range: {color}"
    assert pbr.get("metallicFactor", 0) == 0, "concrete should be non-metallic"
    assert 0.7 <= pbr.get("roughnessFactor", 0) <= 1.0, "concrete should be rough, not glossy"
    node = model.nodes[model.by_name["Wall"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    assert prim["material"] == 0, "the Wall primitive must use the single wall material"


def test_flat_shading_and_low_poly() -> None:
    model = TankModel(WALL_GLB)
    verts, tris = model.poly_counts()
    assert tris <= 500, f"{tris} triangles is not low-poly"
    assert verts <= 1000, f"{verts} vertices is not low-poly"
    pos = _wall_positions(model)
    unique_positions = {(round(p[0], 5), round(p[1], 5), round(p[2], 5)) for p in pos}
    assert len(unique_positions) < len(pos), (
        "flat shading splits vertices per face; if positions were unique the mesh would be smooth-shaded"
    )
    # A plain box has exactly 6 unique face normals; the beveled wall must
    # have many more (the bevel chamfers), while staying low-poly.
    node = model.nodes[model.by_name["Wall"]]
    prim = model.gltf["meshes"][node["mesh"]]["primitives"][0]
    normals = _read_normals(model.gltf, model.binary, prim["attributes"]["NORMAL"])
    unique_normals = {(round(n[0], 3), round(n[1], 3), round(n[2], 3)) for n in normals}
    assert len(unique_normals) > 6, f"expected a beveled box (more than 6 unique normals), got {len(unique_normals)}"


def test_generator_registers_build_wall_deterministically() -> None:
    tree = ast.parse(GENERATOR.read_text())
    defined = {n.name for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    assert "build_wall" in defined, "generate_assets.py does not define build_wall()"
    assert "build_tank" in defined, "build_tank() was removed"
    assert "build_placeholder" in defined, "build_placeholder() was removed"
    assets = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "ASSETS" for t in node.targets
        ):
            assets = {elt.id for elt in node.value.elts if isinstance(elt, ast.Name)}
    assert assets is not None, "ASSETS list not found"
    assert "build_wall" in assets, "build_wall is not registered in ASSETS"
    assert "build_tank" in assets, "build_tank is no longer registered in ASSETS"
    assert "build_placeholder" in assets, "build_placeholder is no longer registered in ASSETS"
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            assert "random" not in names, "generator must stay deterministic (no random module)"
    source = GENERATOR.read_text()
    assert 'export_glb("wall")' in source, "build_wall must export assets/models/wall.glb"
    assert 'export_glb("tank")' in source, "build_tank export was removed"
    assert 'export_glb("placeholder")' in source, "build_placeholder export was removed"
    # Each builder must still run on a clean scene: main() resets before every build.
    main_fn = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == "main")
    calls = {c.func.id for c in ast.walk(main_fn) if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)}
    assert "reset_scene" in calls, "main() must reset_scene() before each builder"


def test_existing_assets_still_present() -> None:
    assert TANK_GLB.is_file(), f"missing {TANK_GLB} (build_tank must stay intact)"
    assert PLACEHOLDER_GLB.is_file(), f"missing {PLACEHOLDER_GLB} (build_placeholder must stay intact)"
    # The pre-existing models must still parse as valid GLBs.
    for path in (TANK_GLB, PLACEHOLDER_GLB):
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
