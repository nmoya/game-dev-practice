"""Tests for the arena generator of tanks-arena (walled arena + spawn points).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_arena.py

Standard library only, like tools/test_scenes.py: these tests parse the
hand-written Godot files directly and validate the contract of the arena
(see AGENTS.md):

- src/arena_stats.gd (class_name ArenaStats, extends Resource) exports the
  arena size, the wall model, the obstruction layout, the spawn points and
  the ground tuning; src/wall_placement.gd (class_name WallPlacement) holds
  one obstruction's position + Y rotation.
- data/arena_stats.tres serializes them with res:// paths only, declares
  script_class, and keeps the data sane: a square/rectangle big enough for
  two ~5 m tanks, two spawn points on opposite sides of the arena facing
  each other, and inner obstructions around the middle that do not block
  the straight line between the spawn points.
- src/arena.gd (class_name Arena, extends Node3D) exports stats: ArenaStats,
  measures the wall segment size from the model (never hardcodes it), wraps
  every wall in a StaticBody3D with a BoxShape3D, builds the ground plane
  and the closed perimeter rows, and exposes get_spawn_point(index).
- src/main.tscn wires the Arena node with data/arena_stats.tres via @export
  (pure composition, res:// paths only) and src/main.gd places the player
  tank at spawn point 0 in _ready.

Behavioral checks (closed perimeter, collision boxes, spawn facing,
determinism, tank placement) live in tools/test_arena_headless.gd, run with:

    godot --headless --path . -s res://tools/test_arena_headless.gd
"""

from __future__ import annotations

import math
import re
import sys
from pathlib import Path

from test_scenes import attr, ext_id_by_path, ext_resources, nodes, sections

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
DATA_DIR = TANKS_ARENA_ROOT / "data"
ARENA_GD = SRC_DIR / "arena.gd"
ARENA_STATS_GD = SRC_DIR / "arena_stats.gd"
WALL_PLACEMENT_GD = SRC_DIR / "wall_placement.gd"
ARENA_STATS_TRES = DATA_DIR / "arena_stats.tres"
MAIN_GD = SRC_DIR / "main.gd"
MAIN_TSCN = SRC_DIR / "main.tscn"
WALL_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "wall.glb"

# Wall model dimensions come from the committed GLB (parsed the same way the
# blender tests do), so these tests never assume hardcoded wall sizes.
sys.path.insert(0, str(TANKS_ARENA_ROOT / "tools" / "blender"))
from test_tank_glb import TankModel  # noqa: E402


# --- .tres parsing helpers -------------------------------------------------


def wall_model_size() -> tuple[float, float, float]:
    """(length, height, thickness) of wall.glb in Godot axes (X, Y, Z)."""
    model = TankModel(WALL_GLB)
    mins, maxs = model.overall_bounds()
    return (maxs[0] - mins[0], maxs[1] - mins[1], maxs[2] - mins[2])


def resource_body(text: str) -> str:
    """Body of the [resource] section (the last one, so everything after it).

    Unlike sections(), this keeps '[' characters: array properties such as
    obstructions/spawn_points contain brackets and must stay parseable.
    """
    lines = text.splitlines()
    start = next(i for i, line in enumerate(lines) if line.startswith("[resource]"))
    return "\n".join(lines[start + 1:])


def sub_resources_by_id(text: str) -> dict[str, str]:
    return {
        str(attr(a, "id")): body
        for kind, a, body in sections(text)
        if kind == "sub_resource"
    }


def float_prop(body: str, name: str) -> float:
    m = re.search(rf"^{name}\s*=\s*([\d.eE+-]+)\s*$", body, re.MULTILINE)
    assert m is not None, f"missing numeric property {name!r}"
    return float(m.group(1))


def parse_vector3(value: str) -> tuple[float, float, float]:
    m = re.fullmatch(r"Vector3\(([^)]*)\)", value.strip())
    assert m is not None, f"not a Vector3: {value!r}"
    return tuple(float(v) for v in m.group(1).split(","))  # type: ignore[return-value]


def parse_transform3d(value: str) -> tuple[tuple[float, ...], tuple[float, float, float]]:
    """Transform3D text -> (12 basis/origin floats as written, origin)."""
    m = re.fullmatch(r"Transform3D\(([^)]*)\)", value.strip())
    assert m is not None, f"not a Transform3D: {value!r}"
    vals = [float(v) for v in m.group(1).split(",")]
    assert len(vals) == 12, f"Transform3D needs 12 numbers, got {len(vals)}: {value!r}"
    return tuple(vals), (vals[9], vals[10], vals[11])


def parse_spawn_points(tres: str) -> list[tuple[tuple[float, ...], tuple[float, float, float]]]:
    body = resource_body(tres)
    m = re.search(r"^spawn_points\s*=\s*Array\[Transform3D\]\(\[(.*)\]\)\s*$", body, re.MULTILINE)
    assert m is not None, "arena_stats.tres must set spawn_points as Array[Transform3D]"
    return [parse_transform3d(v) for v in re.findall(r"Transform3D\([^)]*\)", m.group(1))]


def parse_obstructions(tres: str) -> list[dict]:
    body = resource_body(tres)
    m = re.search(r"^obstructions\s*=\s*Array\[[^\]]*\]\(\[(.*)\]\)\s*$", body, re.MULTILINE)
    assert m is not None, "arena_stats.tres must set obstructions as a typed array of WallPlacement"
    ids = re.findall(r'SubResource\("([^"]+)"\)', m.group(1))
    subs = sub_resources_by_id(tres)
    result: list[dict] = []
    for res_id in ids:
        assert res_id in subs, f"obstruction SubResource {res_id!r} has no sub_resource section"
        sub = subs[res_id]
        pos_m = re.search(r"^position\s*=\s*(Vector3\([^)]*\))\s*$", sub, re.MULTILINE)
        yaw_m = re.search(r"^rotation_y\s*=\s*([\d.eE+-]+)\s*$", sub, re.MULTILINE)
        assert pos_m is not None and yaw_m is not None, f"obstruction {res_id!r} needs position + rotation_y"
        result.append({"position": parse_vector3(pos_m.group(1)), "rotation_y": float(yaw_m.group(1))})
    return result


def forward_of(spawn: tuple[tuple[float, ...], tuple[float, float, float]]) -> tuple[float, float, float]:
    """Godot forward (-Z) of a serialized Transform3D: minus its Z basis row."""
    basis = spawn[0]
    return (-basis[6], -basis[7], -basis[8])


# --- Tests ---------------------------------------------------------------


def test_arena_stats_resource_class() -> None:
    assert ARENA_STATS_GD.is_file(), f"missing {ARENA_STATS_GD}"
    src = ARENA_STATS_GD.read_text()
    assert re.search(r"^class_name ArenaStats\b", src, re.MULTILINE), "arena_stats.gd must declare class_name ArenaStats"
    assert re.search(r"^extends Resource\b", src, re.MULTILINE), "ArenaStats must extend Resource"
    for prop, typ in (
        ("wall_scene", "PackedScene"),
        ("width", "float"),
        ("depth", "float"),
        ("obstructions", "Array[WallPlacement]"),
        ("spawn_points", "Array[Transform3D]"),
        ("ground_thickness", "float"),
        ("ground_color", "Color"),
    ):
        assert re.search(rf"^@export var {prop}: {re.escape(typ)}(?=\s|$)", src, re.MULTILINE), (
            f"arena_stats.gd must export '{prop}: {typ}'"
        )
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"


def test_wall_placement_resource_class() -> None:
    assert WALL_PLACEMENT_GD.is_file(), f"missing {WALL_PLACEMENT_GD}"
    src = WALL_PLACEMENT_GD.read_text()
    assert re.search(r"^class_name WallPlacement\b", src, re.MULTILINE), "wall_placement.gd must declare class_name WallPlacement"
    assert re.search(r"^extends Resource\b", src, re.MULTILINE), "WallPlacement must extend Resource"
    assert re.search(r"^@export var position: Vector3\b", src, re.MULTILINE), "WallPlacement must export position: Vector3"
    assert re.search(r"^@export var rotation_y: float\b", src, re.MULTILINE), "WallPlacement must export rotation_y: float"
    assert "uid://" not in src


def test_arena_script_contract() -> None:
    assert ARENA_GD.is_file(), f"missing {ARENA_GD}"
    src = ARENA_GD.read_text()
    assert re.search(r"^class_name Arena\b", src, re.MULTILINE), "arena.gd must declare class_name Arena"
    assert re.search(r"^extends Node3D\b", src, re.MULTILINE), "Arena must extend Node3D"
    assert re.search(r"^@export var stats: ArenaStats\b", src, re.MULTILINE), "arena.gd must export 'stats: ArenaStats'"
    # spawn points are exposed to the rest of the game
    assert "func get_spawn_point(index: int) -> Transform3D" in src, "arena.gd must expose get_spawn_point(index)"
    # every wall is a StaticBody3D carrying a BoxShape3D
    assert "StaticBody3D.new()" in src, "arena.gd must wrap walls in StaticBody3D"
    assert "BoxShape3D.new()" in src, "arena.gd must give walls a BoxShape3D"
    # the wall segment size comes from the model itself, never from constants
    assert "get_aabb()" in src, "wall size must be measured from the wall model"
    assert "box.size = _wall_size" in src, "the wall collision box must use the measured wall size"
    assert not re.search(r"box\.size\s*=\s*Vector3\(\s*\d", src), "the wall box size must not be hardcoded"
    # the layout is fully data-driven from the stats resource
    for token in ("stats.width", "stats.depth", "stats.obstructions", "stats.spawn_points", "stats.wall_scene"):
        assert token in src, f"arena.gd must read {token} from the stats resource"
    assert "plane.size = Vector2(stats.width, stats.depth)" in src, "the ground plane must be sized from stats"
    assert "uid://" not in src


def test_arena_stats_tres_structure() -> None:
    assert ARENA_STATS_TRES.is_file(), f"missing {ARENA_STATS_TRES}"
    tres = ARENA_STATS_TRES.read_text()
    assert "uid://" not in tres, "hand-written resources must use res:// paths only"
    assert 'script_class="ArenaStats"' in tres, "arena_stats.tres must declare script_class ArenaStats"
    stats_id = ext_id_by_path(tres, "res://src/arena_stats.gd")
    placement_id = ext_id_by_path(tres, "res://src/wall_placement.gd")
    wall_id = ext_id_by_path(tres, "res://assets/models/wall.glb")
    assert stats_id is not None, "arena_stats.tres must reference res://src/arena_stats.gd"
    assert placement_id is not None, "arena_stats.tres must reference res://src/wall_placement.gd"
    assert wall_id is not None, "arena_stats.tres must reference res://assets/models/wall.glb"
    wall_res = next(r for r in ext_resources(tres) if r["path"] == "res://assets/models/wall.glb")
    assert wall_res["type"] == "PackedScene", "the wall model must be referenced as a PackedScene"
    body = resource_body(tres)
    assert f'script = ExtResource("{stats_id}")' in body, "the .tres must attach the ArenaStats script"
    assert f'wall_scene = ExtResource("{wall_id}")' in body, "the .tres must wire the wall model into wall_scene"
    width = float_prop(body, "width")
    depth = float_prop(body, "depth")
    # square or rectangle, big enough for two ~5 m tanks to duel
    assert width >= 20.0 and depth >= 20.0, f"arena {width}x{depth} m is too small for two ~5 m tanks"
    assert float_prop(body, "ground_thickness") > 0.0, "ground_thickness must be positive"


def test_arena_stats_tres_spawn_points() -> None:
    tres = ARENA_STATS_TRES.read_text()
    body = resource_body(tres)
    width = float_prop(body, "width")
    depth = float_prop(body, "depth")
    spawns = parse_spawn_points(tres)
    assert len(spawns) == 2, f"expected exactly 2 spawn points (player + opponent), got {len(spawns)}"
    origins = [s[1] for s in spawns]
    for o in origins:
        assert abs(o[1]) < 1e-6, f"spawn point must sit on the ground plane (y=0), got {o}"
        assert abs(o[0]) < width / 2 and abs(o[2]) < depth / 2, f"spawn point {o} is outside the {width}x{depth} arena"
    # opposite sides of the arena
    assert origins[0][0] * origins[1][0] < 0 or origins[0][2] * origins[1][2] < 0, (
        f"spawn points must be on opposite sides of the arena, got {origins}"
    )
    assert math.dist(origins[0], origins[1]) >= min(width, depth) / 4.0, f"spawn points are too close: {origins}"
    # facing each other
    f0 = forward_of(spawns[0])
    f1 = forward_of(spawns[1])
    dot = sum(a * b for a, b in zip(f0, f1))
    assert dot < -0.99, f"spawn points must face each other, forwards {f0} and {f1} (dot={dot:.4f})"
    d01 = tuple(b - a for a, b in zip(origins[0], origins[1]))
    assert sum(a * b for a, b in zip(f0, d01)) > 0, f"spawn 0 forward {f0} must point toward spawn 1 at {origins[1]}"
    assert sum(a * b for a, b in zip(f1, [-v for v in d01])) > 0, f"spawn 1 forward {f1} must point toward spawn 0 at {origins[0]}"


def test_expanded_arena_layout() -> None:
    tres = ARENA_STATS_TRES.read_text()
    body = resource_body(tres)
    width, depth = float_prop(body, "width"), float_prop(body, "depth")
    assert (width, depth) == (80.0, 80.0), "the expanded arena must be 80 x 80 m"
    origins = [spawn[1] for spawn in parse_spawn_points(tres)]
    assert origins == [(0.0, 0.0, -0.4 * depth), (0.0, 0.0, 0.4 * depth)]
    positions = {o["position"] for o in parse_obstructions(tres)}
    assert positions == {
        (-0.15 * width, 0.0, -0.075 * depth), (-0.15 * width, 0.0, 0.075 * depth),
        (0.15 * width, 0.0, -0.075 * depth), (0.15 * width, 0.0, 0.075 * depth),
        (-0.3 * width, 0.0, 0.0), (0.3 * width, 0.0, 0.0),
    }, "cover must retain its scaled layout"
    assert len(parse_obstructions(tres)) == 6, "the layout must have exactly six cover walls"


def test_arena_stats_tres_obstructions() -> None:
    tres = ARENA_STATS_TRES.read_text()
    body = resource_body(tres)
    width = float_prop(body, "width")
    depth = float_prop(body, "depth")
    length, _height, thickness = wall_model_size()
    obs = parse_obstructions(tres)
    assert len(obs) >= 3, f"a few inner obstruction walls are expected, got {len(obs)}"
    for o in obs:
        x, y, z = o["position"]
        assert abs(y) < 1e-6, f"obstruction must sit on the ground plane (y=0), got {o['position']}"
        assert abs(x) < width / 2 and abs(z) < depth / 2, f"obstruction {o['position']} is outside the {width}x{depth} arena"
    # no obstruction blocks the straight line between the two spawn points
    spawns = parse_spawn_points(tres)
    a, b = spawns[0][1], spawns[1][1]
    steps = max(1, int(math.dist(a, b) / 0.25))
    for i in range(steps + 1):
        t = i / steps
        p = tuple(a[k] + (b[k] - a[k]) * t for k in range(3))
        for o in obs:
            r = o["rotation_y"]
            dx, dz = p[0] - o["position"][0], p[2] - o["position"][2]
            # wall-local coordinates: local X = (cos r, 0, -sin r), local Z = (sin r, 0, cos r)
            local_x = math.cos(r) * dx - math.sin(r) * dz
            local_z = math.sin(r) * dx + math.cos(r) * dz
            assert not (abs(local_x) <= length / 2 and abs(local_z) <= thickness / 2), (
                f"obstruction at {o['position']} (yaw {r}) blocks the spawn line at {p}"
            )


def test_main_scene_wires_the_arena() -> None:
    assert MAIN_TSCN.is_file(), f"missing {MAIN_TSCN}"
    text = MAIN_TSCN.read_text()
    arena_id = ext_id_by_path(text, "res://src/arena.gd")
    stats_id = ext_id_by_path(text, "res://data/arena_stats.tres")
    assert arena_id is not None, "main.tscn must reference res://src/arena.gd"
    assert stats_id is not None, "main.tscn must reference res://data/arena_stats.tres"
    arena_nodes = [n for n in nodes(text) if n["parent"] == "." and n["name"] == "Arena"]
    assert len(arena_nodes) == 1, f"main.tscn must add exactly one Arena node at the root, got {arena_nodes}"
    assert arena_nodes[0]["type"] == "Node3D", f"the Arena node must be a plain Node3D, got {arena_nodes[0]['type']!r}"
    arena_body = next(body for kind, a, body in sections(text) if kind == "node" and attr(a, "name") == "Arena")
    assert f'script = ExtResource("{arena_id}")' in arena_body, "the Arena node must attach res://src/arena.gd"
    assert f'stats = ExtResource("{stats_id}")' in arena_body, "the Arena node must wire data/arena_stats.tres via @export"
    # the player tank instance is still there, and the arena builds before it
    tank_id = ext_id_by_path(text, "res://src/tank.tscn")
    tank_nodes = [n for n in nodes(text) if n["parent"] == "." and n["instance"] == f'ExtResource("{tank_id}")']
    assert len(tank_nodes) == 1 and tank_nodes[0]["name"] == "Tank", "main.tscn must keep exactly one player Tank instance"
    order = [str(attr(a, "name")) for kind, a, _body in sections(text) if kind == "node"]
    assert order.index("Arena") < order.index("Tank"), "the Arena node must be declared before the Tank node"


def test_main_gd_places_the_player_tank_at_spawn_zero() -> None:
    assert MAIN_GD.is_file(), f"missing {MAIN_GD}"
    src = MAIN_GD.read_text()
    assert "func _ready() -> void:" in src, "main.gd must place the tank in _ready (scenes stay pure composition)"
    assert "arena.get_spawn_point(0)" in src, "main.gd must read spawn point 0 from the arena"
    assert re.search(r"tank\.global_transform\s*=", src), "main.gd must place the tank via its transform"
    assert "KEY_" not in src and "InputEventKey" not in src, "main.gd must not use raw keycodes"
    assert "uid://" not in src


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
