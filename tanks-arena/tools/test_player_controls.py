"""Tests for the player controls of tanks-arena (task: WASD hull + mouse turret).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_player_controls.py

Standard library only, like tools/test_scenes.py: these tests parse the
hand-written Godot files directly and validate the contract the controls rely
on (see AGENTS.md):

- project.godot declares the move_forward / move_back / move_left /
  move_right input actions under [input], bound to the W / S / A / D keys.
- src/tank.gd (class_name Tank, extends CharacterBody3D) reads input only via
  Input.is_action_pressed("move_*") — never raw keycodes — moves the hull with
  move_and_slide(), and yaws the turret head on InputEventMouseMotion. Movement
  is view-relative: the direction comes from the turret's yaw (the same node
  the camera rides on), not the hull's fixed world basis. All tuning comes
  from the wired TankStats resource.
- src/tank_stats.gd (class_name TankStats, extends Resource) holds the tuning
  exports; data/tank_stats.tres serializes them and references the script by
  res:// path only.
- src/tank.tscn wires script + stats + turret path into the CharacterBody3D
  root by hand with res:// paths only, and instances the tank.glb model so the
  "Turret" object stays addressable under the model instance.

Behavioral checks (input simulation, wall collision, turret yaw, and
view-relative movement after yawing the turret) live in
tools/test_tank_controls_headless.gd, run with:

    godot --headless --path . -s res://tools/test_tank_controls_headless.gd
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from test_scenes import attr, ext_id_by_path, instance_id, nodes, sections

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
DATA_DIR = TANKS_ARENA_ROOT / "data"
PROJECT_GODOT = TANKS_ARENA_ROOT / "project.godot"
TANK_GD = SRC_DIR / "tank.gd"
TANK_STATS_GD = SRC_DIR / "tank_stats.gd"
TANK_STATS_TRES = DATA_DIR / "tank_stats.tres"
TANK_TSCN = SRC_DIR / "tank.tscn"

MOVE_ACTIONS = {
    "move_forward": 87,  # KEY_W
    "move_back": 83,  # KEY_S
    "move_left": 65,  # KEY_A
    "move_right": 68,  # KEY_D
}


def input_section(text: str) -> str:
    m = re.search(r"^\[input\]\n(.*?)(?=^\[|\Z)", text, re.MULTILINE | re.DOTALL)
    assert m is not None, "project.godot has no [input] section"
    return m.group(1)


def action_block(section: str, action: str) -> str:
    m = re.search(rf"^{action}=\{{\n(.*?)\n\}}", section, re.MULTILINE | re.DOTALL)
    assert m is not None, f"project.godot [input] does not declare '{action}'"
    return m.group(1)


def root_node_body(text: str) -> str:
    for kind, attrs, body in sections(text):
        if kind == "node" and attr(attrs, "parent") is None:
            return body
    raise AssertionError("no root node found")


def node_bodies(text: str) -> list[tuple[str, str, str]]:
    """All node sections as (name, type, body)."""
    return [
        (str(attr(a, "name")), str(attr(a, "type")), body)
        for kind, a, body in sections(text)
        if kind == "node"
    ]


# --- Tests ---------------------------------------------------------------


def test_move_actions_are_declared_and_bound_to_wasd() -> None:
    section = input_section(PROJECT_GODOT.read_text())
    for action, keycode in MOVE_ACTIONS.items():
        block = action_block(section, action)
        assert "Object(InputEventKey" in block, f"{action} has no InputEventKey event"
        phys = re.search(r'"physical_keycode":(\d+)', block)
        key = re.search(r'"keycode":(\d+)', block)
        assert phys is not None and int(phys.group(1)) == keycode, (
            f"{action} must be bound to physical keycode {keycode}, got {phys and phys.group(1)}"
        )
        assert key is not None and int(key.group(1)) == keycode, (
            f"{action} must be bound to keycode {keycode}, got {key and key.group(1)}"
        )


def test_tank_script_reads_input_actions_only() -> None:
    assert TANK_GD.is_file(), f"missing {TANK_GD}"
    src = TANK_GD.read_text()
    assert re.search(r"^class_name Tank\b", src, re.MULTILINE), "tank.gd must declare class_name Tank"
    assert re.search(r"^extends CharacterBody3D\b", src, re.MULTILINE), "Tank must extend CharacterBody3D"
    for action in MOVE_ACTIONS:
        assert f'Input.is_action_pressed("{action}")' in src, f"tank.gd must use Input.is_action_pressed(\"{action}\")"
    # Raw keycodes / key events are forbidden in gameplay scripts.
    assert "KEY_" not in src, "tank.gd must not use raw keycodes (KEY_*)"
    assert "InputEventKey" not in src, "tank.gd must not build key events"
    assert "is_key_pressed" not in src, "tank.gd must not use Input.is_key_pressed"
    assert ".keycode" not in src, "tank.gd must not read keycodes"


def test_tank_script_moves_hull_and_rotates_turret() -> None:
    src = TANK_GD.read_text()
    assert "move_and_slide(" in src, "hull movement must use move_and_slide()"
    assert "InputEventMouseMotion" in src, "turret rotation must react to InputEventMouseMotion"
    assert "rotate_y(" in src, "the turret head must be rotated around its local Y axis"
    assert re.search(r"@export var stats: TankStats\b", src), "tank.gd must export 'stats: TankStats'"
    assert "stats.move_speed" in src, "hull speed must come from the stats resource"
    assert "stats.turret_turn_speed" in src, "turret speed must come from the stats resource"
    # No hardcoded tuning numbers: the only numeric literals allowed are the
    # unit vector components of the input direction.
    literals = re.findall(r"(?<![\w.])\d+\.\d+(?![\d])", src)
    assert set(literals) <= {"0.0", "1.0"}, f"tank.gd hardcodes tuning floats: {sorted(set(literals))}"


def test_movement_basis_follows_the_camera_turret_not_the_hull() -> None:
    """WASD must be view-relative: the camera rides on the turret (task #10),
    so movement is derived from the turret's yaw, never from the hull's fixed
    world basis (whose forward never changes — only the turret rotates)."""
    src = TANK_GD.read_text()
    # The old bug: moving along the hull's own basis.
    assert not re.search(r"\bbasis \* move\.normalized\(\)", src), (
        "tank.gd must not move along the hull basis (basis * move.normalized()): "
        "the hull never rotates, so W would be a fixed world direction"
    )
    assert "turret.global_basis" in src, "movement must derive from the turret's global basis (the camera/turret yaw)"
    # The movement basis is flattened onto XZ (yaw only) and used for velocity.
    assert re.search(r"move_basis \* move\.normalized\(\)", src), (
        "tank.gd must move along the turret-derived movement basis"
    )
    flattened = re.search(r"func _movement_basis\(\) -> Basis:\n((?:\t.*\n?)+)", src)
    assert flattened is not None, "tank.gd must expose a _movement_basis() helper for the turret-derived basis"
    body = flattened.group(1)
    assert re.search(r"forward\.y = 0\.0", body), "the movement basis must be flattened onto the XZ plane (yaw only)"
    assert "global_basis" in body, "the movement basis must fall back to the hull only when no turret is wired"
    # The hull itself must still only translate: nothing rotates the tank root.
    for pattern in (r"^rotate_y\(", r"^global_rotation", r"^rotation\b", r"^basis\s*="):
        assert not re.search(pattern, src, re.MULTILINE), f"tank.gd must not rotate/steer the hull ({pattern!r})"



def test_tank_stats_resource_class_and_tres() -> None:
    assert TANK_STATS_GD.is_file(), f"missing {TANK_STATS_GD}"
    src = TANK_STATS_GD.read_text()
    assert re.search(r"^class_name TankStats\b", src, re.MULTILINE), "tank_stats.gd must declare class_name TankStats"
    assert re.search(r"^extends Resource\b", src, re.MULTILINE), "TankStats must extend Resource"
    assert re.search(r"@export var move_speed: float", src), "TankStats must export move_speed"
    assert re.search(r"@export var turret_turn_speed: float", src), "TankStats must export turret_turn_speed"
    assert TANK_STATS_TRES.is_file(), f"missing {TANK_STATS_TRES}"
    tres = TANK_STATS_TRES.read_text()
    assert "uid://" not in tres, "hand-written resources must use res:// paths only"
    script_id = ext_id_by_path(tres, "res://src/tank_stats.gd")
    assert script_id is not None, "tank_stats.tres must reference res://src/tank_stats.gd"
    assert 'script_class="TankStats"' in tres, "tank_stats.tres must declare script_class TankStats"
    body = next(body for kind, _a, body in sections(tres) if kind == "resource")
    assert f"script = ExtResource(\"{script_id}\")" in body, "the .tres must attach the TankStats script"
    for prop in ("move_speed", "turret_turn_speed"):
        m = re.search(rf"^{prop} = ([\d.]+)$", body, re.MULTILINE)
        assert m is not None and float(m.group(1)) > 0.0, f"tank_stats.tres must set a positive {prop}"


def test_tank_scene_wires_script_stats_and_turret() -> None:
    assert TANK_TSCN.is_file(), f"missing {TANK_TSCN}"
    text = TANK_TSCN.read_text()
    assert "uid://" not in text, "hand-written scenes must use res:// paths only"
    script_id = ext_id_by_path(text, "res://src/tank.gd")
    assert script_id is not None, "tank.tscn must reference res://src/tank.gd"
    stats_id = ext_id_by_path(text, "res://data/tank_stats.tres")
    assert stats_id is not None, "tank.tscn must reference res://data/tank_stats.tres"
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    assert glb_id is not None, "tank.tscn must instance res://assets/models/tank.glb"
    root_body = root_node_body(text)
    assert f"script = ExtResource(\"{script_id}\")" in root_body, "the Tank root must attach res://src/tank.gd"
    assert f"stats = ExtResource(\"{stats_id}\")" in root_body, "the Tank root must wire the tank_stats.tres resource"
    m = re.search(r'^turret_path = NodePath\("([^"]+)"\)$', root_body, re.MULTILINE)
    assert m is not None, "the Tank root must wire turret_path as a NodePath"
    turret_path = m.group(1)
    model = next(n for n in nodes(text) if n["instance"] is not None and instance_id(n) == glb_id)
    assert turret_path == f"{model['name']}/Turret", (
        f"turret_path must point at the glb's Turret object under the model instance, got {turret_path!r}"
    )
    # The hull must be collidable so it can hit walls later.
    bodies = node_bodies(text)
    assert any(t == "CollisionShape3D" for _name, t, _body in bodies), "tank.tscn needs a CollisionShape3D for the hull"


def test_tank_scene_root_is_character_body_with_script_only_on_root() -> None:
    text = TANK_TSCN.read_text()
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert len(roots) == 1 and roots[0]["name"] == "Tank", f"tank.tscn root must be a single node named Tank: {roots}"
    assert roots[0]["type"] == "CharacterBody3D", f"tank root must be a CharacterBody3D, got {roots[0]['type']!r}"
    for name, _type, body in node_bodies(text):
        has_script = re.search(r"^script = ", body, re.MULTILINE) is not None
        if name == "Tank":
            assert has_script, "the Tank root must carry the gameplay script"
        else:
            assert not has_script, f"node {name!r} must not attach logic (scenes are pure composition)"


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
