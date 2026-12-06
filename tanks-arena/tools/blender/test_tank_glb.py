"""Tests for the generated tank model (assets/models/tank.glb).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/blender/test_tank_glb.py

Standard library only: the GLB container is parsed directly, so these tests
run anywhere (CI has no Blender) and validate the committed artifact that
Godot imports at export time. They check the contract the game relies on:
"Hull" and "Turret" are separate top-level objects (not joined), the barrel
is a child of "Turret" so the head rotates as one, the tank faces Godot's
forward (-Z in glTF space) at a real-world scale, and the model stays
low-poly with a small flat-color palette.
"""

from __future__ import annotations

import ast
import json
import struct
import sys
from pathlib import Path

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[2]
GENERATOR = TANKS_ARENA_ROOT / "tools" / "blender" / "generate_assets.py"
TANK_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank.glb"
PLACEHOLDER_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "placeholder.glb"

IDENTITY = [
    [1.0, 0.0, 0.0, 0.0],
    [0.0, 1.0, 0.0, 0.0],
    [0.0, 0.0, 1.0, 0.0],
    [0.0, 0.0, 0.0, 1.0],
]


# --- GLB parsing helpers -------------------------------------------------


def load_glb(path: Path) -> tuple[dict, bytes]:
    """Parse a GLB file into (glTF JSON dict, binary chunk)."""
    data = path.read_bytes()
    magic, version, length = struct.unpack_from("<4sII", data, 0)
    assert magic == b"glTF", f"{path} is not a GLB (magic={magic!r})"
    assert version == 2, f"unexpected glTF container version {version}"
    assert length == len(data), "GLB header length does not match file size"
    offset = 12
    gltf: dict | None = None
    binary = b""
    while offset < len(data):
        chunk_len, chunk_type = struct.unpack_from("<I4s", data, offset)
        offset += 8
        chunk = data[offset : offset + chunk_len]
        offset += chunk_len
        if chunk_type == b"JSON":
            gltf = json.loads(chunk.decode("utf-8"))
        elif chunk_type == b"BIN\x00":
            binary = chunk
    assert gltf is not None, "GLB has no JSON chunk"
    return gltf, binary


def read_positions(gltf: dict, binary: bytes, accessor_index: int) -> list[tuple[float, float, float]]:
    """Read a VEC3 float POSITION accessor from the binary chunk."""
    acc = gltf["accessors"][accessor_index]
    assert acc["componentType"] == 5126, "POSITION accessor is not float32"
    assert acc["type"] == "VEC3", "POSITION accessor is not VEC3"
    view = gltf["bufferViews"][acc["bufferView"]]
    base = view.get("byteOffset", 0) + acc.get("byteOffset", 0)
    stride = view.get("byteStride", 12)
    return [struct.unpack_from("<3f", binary, base + i * stride) for i in range(acc["count"])]


def _quat_matrix(q: list[float]) -> list[list[float]]:
    x, y, z, w = q
    return [
        [1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w), 0.0],
        [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w), 0.0],
        [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y), 0.0],
        [0.0, 0.0, 0.0, 1.0],
    ]


def _matmul(a: list[list[float]], b: list[list[float]]) -> list[list[float]]:
    return [[sum(a[i][k] * b[k][j] for k in range(4)) for j in range(4)] for i in range(4)]


def _local_matrix(node: dict) -> list[list[float]]:
    if "matrix" in node:
        m = node["matrix"]  # glTF matrices are column-major
        return [[m[c * 4 + r] for c in range(4)] for r in range(4)]
    t = node.get("translation", [0.0, 0.0, 0.0])
    r = _quat_matrix(node.get("rotation", [0.0, 0.0, 0.0, 1.0]))
    s = node.get("scale", [1.0, 1.0, 1.0])
    return [[r[i][j] * s[j] for j in range(3)] + [t[i]] for i in range(3)] + [IDENTITY[3]]


def _transform(m: list[list[float]], p: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(sum(m[i][j] * p[j] for j in range(3)) + m[i][3] for i in range(3))  # type: ignore[return-value]


class TankModel:
    """Parsed tank.glb with node lookup, parenting and world-space bounds."""

    def __init__(self, path: Path) -> None:
        self.gltf, self.binary = load_glb(path)
        self.nodes = self.gltf["nodes"]
        self.by_name = {n.get("name"): i for i, n in enumerate(self.nodes)}
        self.parents: dict[int, int] = {}
        self.world: dict[int, list[list[float]]] = {}
        scene = self.gltf["scenes"][self.gltf.get("scene", 0)]
        for root in scene["nodes"]:
            self._walk(root, IDENTITY)
        self.root_names = {self.nodes[i].get("name") for i in scene["nodes"]}

    def _walk(self, index: int, parent_matrix: list[list[float]]) -> None:
        matrix = _matmul(parent_matrix, _local_matrix(self.nodes[index]))
        self.world[index] = matrix
        for child in self.nodes[index].get("children", []):
            self.parents[child] = index
            self._walk(child, matrix)

    def node_bounds(self, index: int) -> tuple[list[float], list[float]]:
        """Exact world-space AABB of a node's mesh (per-vertex transform)."""
        node = self.nodes[index]
        assert "mesh" in node, f"node {node.get('name')!r} has no mesh"
        matrix = self.world[index]
        mins = [float("inf")] * 3
        maxs = [float("-inf")] * 3
        for prim in self.gltf["meshes"][node["mesh"]]["primitives"]:
            for p in read_positions(self.gltf, self.binary, prim["attributes"]["POSITION"]):
                w = _transform(matrix, p)
                for axis in range(3):
                    mins[axis] = min(mins[axis], w[axis])
                    maxs[axis] = max(maxs[axis], w[axis])
        return mins, maxs

    def overall_bounds(self) -> tuple[list[float], list[float]]:
        mins = [float("inf")] * 3
        maxs = [float("-inf")] * 3
        for i in range(len(self.nodes)):
            if "mesh" in self.nodes[i]:
                nmins, nmaxs = self.node_bounds(i)
                for axis in range(3):
                    mins[axis] = min(mins[axis], nmins[axis])
                    maxs[axis] = max(maxs[axis], nmaxs[axis])
        return mins, maxs

    def material_of(self, node_index: int) -> dict:
        node = self.nodes[node_index]
        prim = self.gltf["meshes"][node["mesh"]]["primitives"][0]
        return self.gltf["materials"][prim["material"]]

    def poly_counts(self) -> tuple[int, int]:
        verts = tris = 0
        for mesh in self.gltf["meshes"]:
            for prim in mesh["primitives"]:
                count = self.gltf["accessors"][prim["attributes"]["POSITION"]]["count"]
                verts += count
                if "indices" in prim:
                    tris += self.gltf["accessors"][prim["indices"]]["count"] // 3
                else:
                    tris += count // 3
        return verts, tris


def _base_color(material: dict) -> list[float]:
    return material["pbrMetallicRoughness"]["baseColorFactor"]


def _close(a: float, b: float, tol: float = 1e-4) -> bool:
    return abs(a - b) <= tol


# --- Tests ---------------------------------------------------------------


def test_tank_glb_is_valid_glb() -> None:
    assert TANK_GLB.is_file(), f"missing {TANK_GLB} (run `make assets` first)"
    model = TankModel(TANK_GLB)
    assert model.gltf["asset"]["version"].startswith("2"), "not a glTF 2.0 asset"
    assert len(model.gltf["scenes"]) >= 1 and len(model.gltf["nodes"]) >= 2


def test_hull_and_turret_are_separate_top_level_objects() -> None:
    model = TankModel(TANK_GLB)
    assert "Hull" in model.root_names, f"scene roots are {model.root_names}"
    assert "Turret" in model.root_names, f"scene roots are {model.root_names}"
    hull = model.by_name["Hull"]
    turret = model.by_name["Turret"]
    assert hull != turret
    # Not joined into one mesh: distinct mesh data.
    assert model.nodes[hull]["mesh"] != model.nodes[turret]["mesh"], "Hull and Turret share one mesh (joined)"
    assert len(model.gltf["meshes"]) >= 2


def test_barrel_is_child_of_turret() -> None:
    model = TankModel(TANK_GLB)
    assert "Barrel" in model.by_name, "no node named 'Barrel'"
    barrel = model.by_name["Barrel"]
    turret = model.by_name["Turret"]
    assert model.parents.get(barrel) == turret, "Barrel is not parented under Turret"
    assert barrel in model.nodes[turret].get("children", []), "Turret children do not include Barrel"


def test_real_world_dimensions() -> None:
    model = TankModel(TANK_GLB)
    mins, maxs = model.overall_bounds()
    width = maxs[0] - mins[0]  # glTF X = Blender X
    height = maxs[1] - mins[1]  # glTF Y = Blender Z (up)
    length = maxs[2] - mins[2]  # glTF Z = -Blender Y (forward axis)
    assert 2.5 <= width <= 3.5, f"tank width {width:.2f} m, expected ~3 m"
    assert 4.0 <= length <= 6.0, f"tank length {length:.2f} m, expected 4-6 m"
    assert 1.8 <= height <= 3.0, f"tank height {height:.2f} m, expected ~2-3 m"


def test_tank_faces_godot_forward() -> None:
    # Blender +Y forward becomes glTF -Z, i.e. Godot's -Z forward: the barrel
    # must stick out past the hull front towards negative Z.
    model = TankModel(TANK_GLB)
    hull_mins, _ = model.node_bounds(model.by_name["Hull"])
    barrel_mins, barrel_maxs = model.node_bounds(model.by_name["Barrel"])
    assert barrel_mins[2] < hull_mins[2] - 0.5, "barrel does not extend beyond the hull front"
    _, overall_maxs = model.overall_bounds()
    overall_mins, _ = model.overall_bounds()
    assert _close(barrel_mins[2], overall_mins[2], tol=0.2), "barrel tip is not the foremost point (-Z)"
    assert overall_maxs[2] > 0, "tank rear should be at +Z"


def test_flat_material_palette() -> None:
    model = TankModel(TANK_GLB)
    names = {m.get("name") for m in model.gltf["materials"]}
    expected = {"tank_olive", "tank_olive_dark", "track_gray", "wheel_gray", "barrel_steel"}
    assert expected <= names, f"materials {sorted(names)} missing {sorted(expected - names)}"
    colors = {m.get("name"): _base_color(m) for m in model.gltf["materials"]}
    olive = colors["tank_olive"]
    assert olive[1] > olive[0] and olive[1] > olive[2], f"hull material not olive-green: {olive}"
    track = colors["track_gray"]
    assert sum(track[:3]) < sum(olive[:3]), "tracks should be darker than the hull"
    turret = colors["tank_olive_dark"]
    assert turret != olive, "turret should use a slightly different shade than the hull"
    # Hull uses the olive material on its body primitives, barrel uses steel.
    hull_mats = {
        model.gltf["materials"][p["material"]].get("name")
        for p in model.gltf["meshes"][model.nodes[model.by_name["Hull"]]["mesh"]]["primitives"]
    }
    assert "tank_olive" in hull_mats and "track_gray" in hull_mats, f"hull materials: {hull_mats}"
    assert model.material_of(model.by_name["Barrel"]).get("name") == "barrel_steel"
    assert model.material_of(model.by_name["Turret"]).get("name") == "tank_olive_dark"


def test_low_poly() -> None:
    model = TankModel(TANK_GLB)
    verts, tris = model.poly_counts()
    assert tris <= 2000, f"{tris} triangles is not low-poly"
    assert verts <= 2500, f"{verts} vertices is not low-poly"


def test_generator_registers_builders_without_randomness() -> None:
    tree = ast.parse(GENERATOR.read_text())
    defined = {n.name for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    assert "build_tank" in defined, "generate_assets.py does not define build_tank()"
    assert "build_placeholder" in defined, "build_placeholder() was removed"
    assets = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "ASSETS" for t in node.targets
        ):
            assets = {elt.id for elt in node.value.elts if isinstance(elt, ast.Name)}
    assert assets is not None, "ASSETS list not found"
    assert "build_tank" in assets, "build_tank is not registered in ASSETS"
    assert "build_placeholder" in assets, "build_placeholder is no longer registered in ASSETS"
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            assert "random" not in names, "generator must stay deterministic (no random module)"
    source = GENERATOR.read_text()
    assert 'export_glb("tank")' in source, "build_tank must export assets/models/tank.glb"


def test_placeholder_asset_still_generated() -> None:
    assert PLACEHOLDER_GLB.is_file(), f"missing {PLACEHOLDER_GLB} (build_placeholder must stay intact)"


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
