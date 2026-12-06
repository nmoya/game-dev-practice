"""Tests for the tanks-arena scene composition (src/*.tscn).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_scenes.py

Standard library only, so these tests run anywhere (CI has no Godot editor):
they parse the hand-written .tscn files directly and validate the contract the
game relies on (see AGENTS.md):

- src/tank.tscn has a single CharacterBody3D root named "Tank" (so the hull
  can move and collide via move_and_slide) that instances
  res://assets/models/tank.glb through a res://-only PackedScene ext_resource
  as a child, without merging or reparenting the imported nodes, so the glb's
  "Turret" object stays an addressable descendant (Model/Turret) of the Tank
  root for the tank script to rotate from GDScript.
- src/main.tscn (the configured entry scene) instances src/tank.tscn at a
  visible position and keeps the WorldEnvironment / Sun nodes, plus a
  minimal static ground under the tank. The active camera is NOT a static
  root node anymore: since task #10 it is a Camera3D mounted on the player
  tank's turret (see src/tank.tscn and tools/test_camera.py), so main.tscn
  must not declare a Camera3D of its own.
- All scene files reference resources by res:// path only (never uid://) and
  keep load_steps consistent with their resource counts.
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
TANK_TSCN = SRC_DIR / "tank.tscn"
MAIN_TSCN = SRC_DIR / "main.tscn"
PROJECT_GODOT = TANKS_ARENA_ROOT / "project.godot"

SECTION_RE = re.compile(r'^\[(\w+)((?:[^\]"]|"[^"]*"|\[[^\]]*\])*)\]\n([^\[]*)', re.MULTILINE)


# --- .tscn parsing helpers -------------------------------------------------


def sections(text: str) -> list[tuple[str, str, str]]:
    """All bracket sections of a .tscn file as (kind, attribute-string, body)."""
    return [(m.group(1), m.group(2), m.group(3)) for m in SECTION_RE.finditer(text)]


def attr(attrs: str, key: str) -> str | None:
    """Value of a section attribute, quoted or bare (e.g. load_steps=7)."""
    m = re.search(rf'\b{re.escape(key)}\s*=\s*"([^"]*)"', attrs)
    if m:
        return m.group(1)
    m = re.search(rf"\b{re.escape(key)}\s*=\s*([^\s\]]+)", attrs)
    return m.group(1) if m else None


def ext_resources(text: str) -> list[dict[str, str | None]]:
    return [
        {"type": attr(a, "type"), "path": attr(a, "path"), "id": attr(a, "id")}
        for kind, a, _body in sections(text)
        if kind == "ext_resource"
    ]


def sub_resources(text: str) -> list[dict[str, str | None]]:
    return [
        {"type": attr(a, "type"), "id": attr(a, "id")}
        for kind, a, _body in sections(text)
        if kind == "sub_resource"
    ]


def nodes(text: str) -> list[dict[str, str | None]]:
    return [
        {
            "name": attr(a, "name"),
            "type": attr(a, "type"),
            "parent": attr(a, "parent"),
            "instance": attr(a, "instance"),
        }
        for kind, a, _body in sections(text)
        if kind == "node"
    ]


def load_steps(text: str) -> int | None:
    for kind, a, _body in sections(text):
        if kind == "gd_scene":
            raw = attr(a, "load_steps")
            return int(raw) if raw is not None else None
    return None


def ext_id_by_path(text: str, path: str) -> str | None:
    for res in ext_resources(text):
        if res["path"] == path:
            return str(res["id"])
    return None


def instance_id(node: dict[str, str | None]) -> str | None:
    """Ext-resource id a node instances, e.g. ExtResource("2_tank") -> "2_tank"."""
    instance = node["instance"]
    if instance is None:
        return None
    m = re.fullmatch(r'ExtResource\("([^"]*)"\)', instance)
    return m.group(1) if m else None


def scene_files() -> list[Path]:
    return sorted(SRC_DIR.glob("*.tscn"))


# --- Tests ---------------------------------------------------------------


GLB_OBJECT_NAMES = {"Hull", "Turret", "Barrel", "MuzzleBrake", "Hatch"}


def test_tank_scene_root_is_a_physics_body_instancing_the_glb() -> None:
    assert TANK_TSCN.is_file(), f"missing {TANK_TSCN}"
    text = TANK_TSCN.read_text()
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    assert glb_id is not None, "tank.tscn has no ext_resource for res://assets/models/tank.glb"
    res = next(r for r in ext_resources(text) if r["path"] == "res://assets/models/tank.glb")
    assert res["type"] == "PackedScene", f"tank.glb must be referenced as a PackedScene, got {res['type']!r}"
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert len(roots) == 1, f"tank.tscn must have exactly one root node, got {len(roots)}"
    assert roots[0]["name"] == "Tank", f"tank.tscn root should be named Tank, got {roots[0]['name']!r}"
    assert roots[0]["type"] == "CharacterBody3D", (
        f"tank root must be a CharacterBody3D so the hull can move_and_slide, got {roots[0]['type']!r}"
    )
    instances = [n for n in nodes(text) if instance_id(n) == glb_id]
    assert len(instances) == 1, f"tank.tscn must instance the tank.glb PackedScene exactly once, got {instances}"
    assert instances[0]["parent"] == ".", "the glb instance must be a direct child of the Tank root"


def test_tank_scene_keeps_glb_nodes_addressable() -> None:
    # The glb's named objects (Hull, Turret, Barrel, ...) import as children of
    # the instanced model node. tank.tscn may add its own nodes (the model
    # instance, a collision shape, ...) but must not shadow or reparent the glb
    # objects, so "<Model>/Turret" stays addressable from GDScript.
    text = TANK_TSCN.read_text()
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    model = next((n for n in nodes(text) if instance_id(n) == glb_id), None)
    assert model is not None, "tank.tscn must instance the tank.glb"
    added = [n for n in nodes(text) if n["parent"] not in (None, ".")]
    for n in added:
        assert n["name"] not in GLB_OBJECT_NAMES, f"added node {n['name']!r} shadows a glb object name"
    # Exactly one script (the tank behavior) may be attached, and only to the
    # root: scenes stay pure composition everywhere else.
    script_holders = [
        str(attr(a, "name"))
        for kind, a, body in sections(text)
        if kind == "node" and re.search(r"^script = ", body, re.MULTILINE)
    ]
    assert script_holders == ["Tank"], f"only the Tank root may attach a script, got {script_holders}"


def test_main_scene_instances_the_tank_scene() -> None:
    assert MAIN_TSCN.is_file(), f"missing {MAIN_TSCN}"
    text = MAIN_TSCN.read_text()
    tank_id = ext_id_by_path(text, "res://src/tank.tscn")
    assert tank_id is not None, "main.tscn has no ext_resource for res://src/tank.tscn"
    tank_nodes = [
        n for n in nodes(text) if n["parent"] == "." and instance_id(n) == tank_id
    ]
    assert len(tank_nodes) == 1, f"main.tscn must add exactly one Tank instance at the root, got {tank_nodes}"
    assert tank_nodes[0]["name"] == "Tank", f"tank instance should be named Tank, got {tank_nodes[0]['name']!r}"


def test_tank_is_at_a_visible_position() -> None:
    text = MAIN_TSCN.read_text()
    tank_id = ext_id_by_path(text, "res://src/tank.tscn")
    tank = next(n for n in nodes(text) if n["parent"] == "." and instance_id(n) == tank_id)
    # No transform means the tank sits at the origin; an explicit transform
    # must still be near the origin and above the ground plane.
    node_body = next(
        (body for k, a, body in sections(text) if k == "node" and attr(a, "name") == tank["name"]), ""
    )
    m = re.search(r"transform\s*=\s*Transform3D\(([^)]*)\)", node_body)
    if m is None:
        return  # default transform: position (0, 0, 0)
    values = [float(v) for v in m.group(1).split(",")]
    px, py, pz = values[9], values[10], values[11]
    assert abs(px) <= 5 and abs(pz) <= 5, f"tank at ({px}, {py}, {pz}) is not near the arena origin"
    assert -1 <= py <= 3, f"tank y={py} must sit on/above the ground plane at y=0"


def test_main_scene_keeps_environment_sun_and_no_static_camera() -> None:
    text = MAIN_TSCN.read_text()
    by_name = {n["name"]: n for n in nodes(text) if n["parent"] == "."}
    assert by_name.get("WorldEnvironment", {}).get("type") == "WorldEnvironment", "WorldEnvironment missing"
    assert by_name.get("Sun", {}).get("type") == "DirectionalLight3D", "Sun directional light missing"
    # Task #10: the static root camera was replaced by a third-person camera
    # mounted on the player tank's turret (src/tank.tscn), so main.tscn must
    # not declare a Camera3D of its own — exactly one active camera exists.
    root_cameras = [n for n in nodes(text) if n["parent"] == "." and n["type"] == "Camera3D"]
    assert not root_cameras, f"main.tscn must not keep a static root Camera3D, got {root_cameras}"
    all_cameras = [n for n in nodes(text) if n["type"] == "Camera3D"]
    assert not all_cameras, f"main.tscn must not declare any Camera3D (it lives in tank.tscn), got {all_cameras}"


def test_main_scene_has_a_static_ground_under_the_tank() -> None:
    text = MAIN_TSCN.read_text()
    root_nodes = [n for n in nodes(text) if n["parent"] == "."]
    ground = next((n for n in root_nodes if n["name"] == "Ground"), None)
    assert ground is not None, "main.tscn must add a Ground node at the root"
    assert ground["type"] in ("StaticBody3D", "MeshInstance3D"), f"Ground should be a static/mesh node, got {ground['type']!r}"
    # The ground must have something visible to rest on: a mesh, either on the
    # ground node itself or on a descendant.
    ground_children = [n for n in nodes(text) if n["parent"] == "Ground"]
    mesh_nodes = [n for n in ground_children if n["type"] == "MeshInstance3D"]
    if ground["type"] == "MeshInstance3D":
        mesh_nodes.append(ground)
    assert mesh_nodes, "Ground has no MeshInstance3D child with a visible mesh"
    # A static ground should also be collidable so tanks can rest on it.
    if ground["type"] == "StaticBody3D":
        assert any(n["type"] == "CollisionShape3D" for n in ground_children), "static Ground needs a CollisionShape3D"


def test_ground_mesh_is_large_enough_to_see() -> None:
    text = MAIN_TSCN.read_text()
    sizes = []
    # Parse sub-resource bodies for PlaneMesh sizes.
    for kind, attrs, body in sections(text):
        if kind == "sub_resource" and attr(attrs, "type") == "PlaneMesh":
            size = re.search(r"size\s*=\s*Vector2\(([^)]*)\)", body)
            assert size is not None, "PlaneMesh sub_resource without a size"
            w, d = (float(v) for v in size.group(1).split(","))
            sizes.append((w, d))
    assert sizes, "main.tscn has no PlaneMesh ground"
    assert all(w >= 20 and d >= 20 for w, d in sizes), f"ground plane too small to be visible: {sizes}"


def test_scenes_use_res_paths_only() -> None:
    files = scene_files()
    assert files, f"no .tscn files found in {SRC_DIR}"
    for path in files:
        text = path.read_text()
        assert "uid://" not in text, f"{path.name} references uid:// (hand-written files must use res:// paths only)"
        for res in ext_resources(text):
            assert res["path"] is not None and res["path"].startswith("res://"), (
                f"{path.name}: ext_resource {res['id']} has non-res:// path {res['path']!r}"
            )


def test_load_steps_match_resource_counts() -> None:
    for path in scene_files():
        text = path.read_text()
        steps = load_steps(text)
        expected = len(ext_resources(text)) + len(sub_resources(text)) + 1
        assert steps == expected, f"{path.name}: load_steps={steps} but {expected} resources are declared"


def test_main_scene_is_the_configured_entry_point() -> None:
    text = PROJECT_GODOT.read_text()
    m = re.search(r'run/main_scene\s*=\s*"([^"]*)"', text)
    assert m is not None, "project.godot has no run/main_scene"
    assert m.group(1) == "res://src/main.tscn", f"entry scene is {m.group(1)!r}, expected res://src/main.tscn"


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
