"""Tests for the opponent tank scene composition (task #6).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_opponent_tank.py

Standard library only, like tools/test_scenes.py / tools/test_arena.py: these
tests parse the hand-written Godot files directly and validate the contract
the opponent tank relies on (see AGENTS.md):

- src/tank_opponent.tscn is pure composition: one StaticBody3D root named
  "OpponentTank" (a static prop with a hit signal but no player controls)
  that instances res://assets/models/tank_opponent.glb exactly once as a
  direct child (like src/tank.tscn wraps tank.glb), plus a hull
  CollisionShape3D so the opponent is collidable. res:// paths only.
- src/main.tscn instances src/tank_opponent.tscn exactly once at the root as
  "OpponentTank" (next to the unchanged player "Tank" instance) and keeps
  load_steps consistent.
- src/main.gd places the player tank at spawn point 0 (unchanged) and the
  opponent at spawn point 1, rotated to face the player tank's spawn point.
- src/tank.tscn (the player tank with its controls) is untouched.

Behavioral checks (opponent spawned at spawn point 1 facing the player,
red vs olive hull color, no player controls) live in
tools/test_opponent_headless.gd, run with:

    godot --headless --path . -s res://tools/test_opponent_headless.gd
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from test_scenes import attr, ext_id_by_path, ext_resources, instance_id, load_steps, nodes, sections, sub_resources

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
MAIN_TSCN = SRC_DIR / "main.tscn"
MAIN_GD = SRC_DIR / "main.gd"
TANK_TSCN = SRC_DIR / "tank.tscn"
TANK_OPPONENT_TSCN = SRC_DIR / "tank_opponent.tscn"


# --- Tests ---------------------------------------------------------------


def test_opponent_scene_wraps_the_opponent_glb() -> None:
    assert TANK_OPPONENT_TSCN.is_file(), f"missing {TANK_OPPONENT_TSCN}"
    text = TANK_OPPONENT_TSCN.read_text()
    assert "uid://" not in text, "hand-written scenes must use res:// paths only"
    glb_id = ext_id_by_path(text, "res://assets/models/tank_opponent.glb")
    assert glb_id is not None, "tank_opponent.tscn has no ext_resource for res://assets/models/tank_opponent.glb"
    res = next(r for r in ext_resources(text) if r["path"] == "res://assets/models/tank_opponent.glb")
    assert res["type"] == "PackedScene", f"tank_opponent.glb must be a PackedScene, got {res['type']!r}"
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert len(roots) == 1, f"tank_opponent.tscn must have exactly one root node, got {len(roots)}"
    assert roots[0]["name"] == "OpponentTank", f"root should be named OpponentTank, got {roots[0]['name']!r}"
    instances = [n for n in nodes(text) if instance_id(n) == glb_id]
    assert len(instances) == 1, f"must instance tank_opponent.glb exactly once, got {instances}"
    assert instances[0]["parent"] == ".", "the glb instance must be a direct child of the OpponentTank root"
    # load_steps must match the declared resource counts (checked for all
    # scenes by test_scenes.py as well, asserted here for this new scene).
    steps = load_steps(text)
    expected = len(ext_resources(text)) + len(sub_resources(text)) + 1
    assert steps == expected, f"load_steps={steps} but {expected} resources are declared"


def test_opponent_scene_is_a_static_prop_without_controls() -> None:
    text = TANK_OPPONENT_TSCN.read_text()
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert roots[0]["type"] == "StaticBody3D", (
        f"the opponent is a static prop: root should be a StaticBody3D, got {roots[0]['type']!r}"
    )
    # The opponent exposes its hit signal without carrying player controls.
    script_holders = [
        str(attr(a, "name"))
        for kind, a, body in sections(text)
        if kind == "node" and re.search(r"^script = ", body, re.MULTILINE)
    ]
    assert script_holders == ["OpponentTank"], f"only the opponent root should carry behavior, got {script_holders}"
    assert ext_id_by_path(text, "res://src/tank_opponent.gd") is not None
    # Collidable hull so the player tank (and later projectiles) hit it.
    assert any(n["type"] == "CollisionShape3D" for n in nodes(text)), (
        "tank_opponent.tscn needs a CollisionShape3D for the hull"
    )


def test_main_scene_instances_both_tanks() -> None:
    assert MAIN_TSCN.is_file(), f"missing {MAIN_TSCN}"
    text = MAIN_TSCN.read_text()
    assert "uid://" not in text, "main.tscn must use res:// paths only"
    opponent_id = ext_id_by_path(text, "res://src/tank_opponent.tscn")
    assert opponent_id is not None, "main.tscn has no ext_resource for res://src/tank_opponent.tscn"
    res = next(r for r in ext_resources(text) if r["path"] == "res://src/tank_opponent.tscn")
    assert res["type"] == "PackedScene", f"tank_opponent.tscn must be a PackedScene, got {res['type']!r}"
    opponent_nodes = [n for n in nodes(text) if n["parent"] == "." and instance_id(n) == opponent_id]
    assert len(opponent_nodes) == 1, f"main.tscn must add exactly one OpponentTank instance, got {opponent_nodes}"
    assert opponent_nodes[0]["name"] == "OpponentTank", f"got {opponent_nodes[0]['name']!r}"
    # The player tank instance is still there, exactly once.
    tank_id = ext_id_by_path(text, "res://src/tank.tscn")
    assert tank_id is not None, "main.tscn lost the res://src/tank.tscn ext_resource"
    tank_nodes = [n for n in nodes(text) if n["parent"] == "." and instance_id(n) == tank_id]
    assert len(tank_nodes) == 1 and tank_nodes[0]["name"] == "Tank", (
        f"main.tscn must keep exactly one player Tank instance, got {tank_nodes}"
    )
    # The arena is still declared before the tanks (it builds the spawn points).
    order = [str(attr(a, "name")) for kind, a, _body in sections(text) if kind == "node"]
    assert order.index("Arena") < order.index("Tank") < order.index("OpponentTank"), (
        f"node order should be Arena, Tank, OpponentTank, got {order}"
    )


def test_main_gd_places_both_tanks_on_the_spawn_points() -> None:
    assert MAIN_GD.is_file(), f"missing {MAIN_GD}"
    src = MAIN_GD.read_text()
    assert "func _ready() -> void:" in src, "main.gd must place the tanks in _ready (scenes stay pure composition)"
    # Player tank: unchanged behavior, spawn point 0.
    assert "arena.get_spawn_point(0)" in src, "main.gd must read spawn point 0 from the arena"
    assert re.search(r"tank\.global_transform\s*=", src), "main.gd must place the player tank via its transform"
    # Opponent tank: spawn point 1, rotated to face the player tank's spawn.
    assert "$OpponentTank" in src, "main.gd must reference the OpponentTank node"
    assert "arena.get_spawn_point(1)" in src, "main.gd must read spawn point 1 (opponent) from the arena"
    assert re.search(r"opponent\.(global_position|global_transform|look_at)\b", src), (
        "main.gd must place/rotate the opponent via its transform"
    )
    assert "look_at(" in src, "main.gd must rotate the opponent to face the player tank's spawn point"
    # No raw keycodes / input events in the entry script, res:// only.
    assert "KEY_" not in src and "InputEventKey" not in src, "main.gd must not use raw keycodes"
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"


def test_player_tank_scene_is_untouched() -> None:
    """The player tank keeps its controls: tank.tscn still wires the Tank
    script, the TankStats resource and the player tank.glb model."""
    assert TANK_TSCN.is_file(), f"missing {TANK_TSCN}"
    text = TANK_TSCN.read_text()
    assert "uid://" not in text
    script_id = ext_id_by_path(text, "res://src/tank.gd")
    stats_id = ext_id_by_path(text, "res://data/tank_stats.tres")
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    assert script_id is not None, "tank.tscn must still attach res://src/tank.gd (player controls)"
    assert stats_id is not None, "tank.tscn must still wire res://data/tank_stats.tres"
    assert glb_id is not None, "tank.tscn must still instance res://assets/models/tank.glb (not the opponent model)"
    root_body = next(body for kind, a, body in sections(text) if kind == "node" and attr(a, "parent") is None)
    assert f'script = ExtResource("{script_id}")' in root_body, "the player Tank root must keep its script"
    assert f'stats = ExtResource("{stats_id}")' in root_body, "the player Tank root must keep its stats"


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
