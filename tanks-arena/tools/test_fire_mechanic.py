"""Tests for the fire mechanic of tanks-arena (task #8: non-instant projectile).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_fire_mechanic.py

Standard library only, like tools/test_scenes.py: these tests parse the
hand-written Godot files directly and validate the contract the fire mechanic
relies on (see AGENTS.md):

- project.godot declares the `fire` input action under [input], bound to the
  left mouse button (InputEventMouseButton button_index 1).
- src/projectile_stats.gd (class_name ProjectileStats, extends Resource)
  exports the flight tuning (speed, max_range); data/projectile_stats.tres
  serializes it with res:// paths only, and the numbers make the shell
  dodgeable: across the arena the flight takes >= 1 s, and max_range
  covers the arena.
- src/projectile.gd (class_name Projectile, extends CharacterBody3D) moves at
  the constant data-driven speed via move_and_slide(), tracks travel distance
  against max_range, and on impact emits impacted(position, normal, collider)
  and frees itself. No raw keycodes, no magic tuning numbers in the script.
- src/projectile.tscn is pure composition: a single CharacterBody3D root
  named "Projectile" with the script only on the root, instancing
  res://assets/models/projectile.glb, wiring res://data/projectile_stats.tres
  and carrying a CollisionShape3D so it collides with walls, ground, tanks.
- src/tank.gd fires on Input.is_action_just_pressed("fire") with a reload
  cooldown from TankStats (reload_time), spawns the projectile at the muzzle
  marker along the turret aim direction, and emits fired(projectile) instead
  of reaching into siblings; src/tank.tscn wires projectile_scene + muzzle_path
  and declares the Muzzle marker under the model's Barrel node.
- src/main.tscn owns a dedicated Projectiles node and src/main.gd connects
  tank.fired to add the shell there. The opponent tank gets NO fire controls.

Behavioral checks (spawn at muzzle, finite dodgeable speed, reload cooldown,
wall/ground/tank/max-range impact) live in tools/test_fire_headless.gd, run
with:

    godot --headless --path . -s res://tools/test_fire_headless.gd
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
PROJECT_GODOT = TANKS_ARENA_ROOT / "project.godot"
PROJECTILE_GD = SRC_DIR / "projectile.gd"
PROJECTILE_STATS_GD = SRC_DIR / "projectile_stats.gd"
PROJECTILE_STATS_TRES = DATA_DIR / "projectile_stats.tres"
PROJECTILE_TSCN = SRC_DIR / "projectile.tscn"
TANK_GD = SRC_DIR / "tank.gd"
TANK_STATS_GD = SRC_DIR / "tank_stats.gd"
TANK_STATS_TRES = DATA_DIR / "tank_stats.tres"
TANK_TSCN = SRC_DIR / "tank.tscn"
MAIN_GD = SRC_DIR / "main.gd"
MAIN_TSCN = SRC_DIR / "main.tscn"
OPPONENT_TSCN = SRC_DIR / "tank_opponent.tscn"
ARENA_STATS_TRES = DATA_DIR / "arena_stats.tres"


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


def tres_resource_body(text: str) -> str:
    return next(body for kind, _a, body in sections(text) if kind == "resource")


def gd_block(src: str, header: str) -> str:
    """Extract a GDScript block through the next line at the same indentation."""
    match = re.search(rf"^(?P<indent>[ \t]*){header}[^\n]*\n", src, re.MULTILINE)
    assert match is not None, f"tank.gd is missing fire logic matching {header!r}"
    indent = match.group("indent")
    end = re.search(rf"^{re.escape(indent)}(?=\S)", src[match.end():], re.MULTILINE)
    return src[match.start():match.end() + end.start() if end else len(src)]


def assert_fire_logic_has_no_tuning_floats(src: str) -> None:
    physics = gd_block(src, r"func _physics_process\(")
    drive = gd_block(src, r"func _drive\(")
    fire_logic = "\n".join((
        gd_block(physics, r'if Input\.is_action_just_pressed\("fire"\)'),
        gd_block(drive, r"if _cooldown_left\s*>"),
        gd_block(src, r"func _fire\("),
    ))
    literals = re.findall(r"(?<![\w.])\d+\.\d+(?![\d])", fire_logic)
    assert set(literals) <= {"1.0"}, f"tank.gd fire logic hardcodes tuning floats: {sorted(set(literals))}"


# --- Tests ---------------------------------------------------------------


def test_fire_action_is_declared_and_bound_to_left_mouse_button() -> None:
    section = input_section(PROJECT_GODOT.read_text())
    block = action_block(section, "fire")
    assert "Object(InputEventMouseButton" in block, "fire must be bound to an InputEventMouseButton"
    m = re.search(r'"button_index":(\d+)', block)
    assert m is not None and int(m.group(1)) == 1, (
        f"fire must be bound to the left mouse button (button_index 1), got {m and m.group(1)}"
    )


def test_projectile_stats_resource_class_and_tres() -> None:
    assert PROJECTILE_STATS_GD.is_file(), f"missing {PROJECTILE_STATS_GD}"
    src = PROJECTILE_STATS_GD.read_text()
    assert re.search(r"^class_name ProjectileStats\b", src, re.MULTILINE), "projectile_stats.gd must declare class_name ProjectileStats"
    assert re.search(r"^extends Resource\b", src, re.MULTILINE), "ProjectileStats must extend Resource"
    assert re.search(r"@export var speed: float", src), "ProjectileStats must export speed"
    assert re.search(r"@export var max_range: float", src), "ProjectileStats must export max_range"
    assert PROJECTILE_STATS_TRES.is_file(), f"missing {PROJECTILE_STATS_TRES}"
    tres = PROJECTILE_STATS_TRES.read_text()
    assert "uid://" not in tres, "hand-written resources must use res:// paths only"
    script_id = ext_id_by_path(tres, "res://src/projectile_stats.gd")
    assert script_id is not None, "projectile_stats.tres must reference res://src/projectile_stats.gd"
    assert 'script_class="ProjectileStats"' in tres, "projectile_stats.tres must declare script_class ProjectileStats"
    body = tres_resource_body(tres)
    assert f'script = ExtResource("{script_id}")' in body, "the .tres must attach the ProjectileStats script"
    speed = re.search(r"^speed = ([\d.]+)$", body, re.MULTILINE)
    max_range = re.search(r"^max_range = ([\d.]+)$", body, re.MULTILINE)
    assert speed is not None and float(speed.group(1)) > 0.0, "projectile_stats.tres must set a positive speed"
    assert max_range is not None and float(max_range.group(1)) > 0.0, "projectile_stats.tres must set a positive max_range"
    # Dodgeable: across the arena the flight must take on the order of a
    # second or more, and max_range must cover the arena.
    arena = ARENA_STATS_TRES.read_text()
    width = re.search(r"^width = ([\d.]+)$", tres_resource_body(arena), re.MULTILINE)
    depth = re.search(r"^depth = ([\d.]+)$", tres_resource_body(arena), re.MULTILINE)
    assert width is not None and depth is not None, "arena must specify width and depth"
    arena_width = float(width.group(1))
    diagonal = math.hypot(arena_width, float(depth.group(1)))
    flight_time = arena_width / float(speed.group(1))
    assert flight_time >= 1.0, f"a shell crosses the {arena_width} m arena in {flight_time:.2f} s (< 1 s, not dodgeable)"
    assert float(max_range.group(1)) >= diagonal, f"max_range must cover the arena diagonal ({diagonal:.2f} m)"


def test_projectile_script_contract() -> None:
    assert PROJECTILE_GD.is_file(), f"missing {PROJECTILE_GD}"
    src = PROJECTILE_GD.read_text()
    assert re.search(r"^class_name Projectile\b", src, re.MULTILINE), "projectile.gd must declare class_name Projectile"
    assert re.search(r"^extends CharacterBody3D\b", src, re.MULTILINE), "Projectile must extend CharacterBody3D"
    assert re.search(r"^signal impacted\(position: Vector3, normal: Vector3, collider: Object\)", src, re.MULTILINE), (
        "projectile.gd must declare signal impacted(position, normal, collider)"
    )
    assert re.search(r"@export var stats: ProjectileStats\b", src), "projectile.gd must export 'stats: ProjectileStats'"
    assert "move_and_slide(" in src, "the shell must move via move_and_slide() so it collides with walls/ground/tanks"
    assert "stats.speed" in src, "flight speed must come from the stats resource"
    assert "stats.max_range" in src, "max range must come from the stats resource"
    assert "queue_free(" in src, "the shell must free itself on impact"
    assert "func launch(" in src, "the shell must be launched with a direction (launch)"
    # No raw input handling in gameplay scripts.
    assert "KEY_" not in src, "projectile.gd must not use raw keycodes (KEY_*)"
    assert "InputEventKey" not in src, "projectile.gd must not build key events"
    assert "is_key_pressed" not in src, "projectile.gd must not use Input.is_key_pressed"
    assert ".keycode" not in src, "projectile.gd must not read keycodes"
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"


def test_projectile_scene_composition() -> None:
    assert PROJECTILE_TSCN.is_file(), f"missing {PROJECTILE_TSCN}"
    text = PROJECTILE_TSCN.read_text()
    assert "uid://" not in text, "hand-written scenes must use res:// paths only"
    for res in ext_resources(text):
        assert res["path"] is not None and res["path"].startswith("res://"), (
            f"projectile.tscn: ext_resource {res['id']} has non-res:// path {res['path']!r}"
        )
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert len(roots) == 1 and roots[0]["name"] == "Projectile", f"projectile.tscn root must be a single node named Projectile: {roots}"
    assert roots[0]["type"] == "CharacterBody3D", f"projectile root must be a CharacterBody3D, got {roots[0]['type']!r}"
    root_body = root_node_body(text)
    script_id = ext_id_by_path(text, "res://src/projectile.gd")
    stats_id = ext_id_by_path(text, "res://data/projectile_stats.tres")
    glb_id = ext_id_by_path(text, "res://assets/models/projectile.glb")
    assert script_id is not None, "projectile.tscn must reference res://src/projectile.gd"
    assert stats_id is not None, "projectile.tscn must wire res://data/projectile_stats.tres"
    assert glb_id is not None, "projectile.tscn must instance res://assets/models/projectile.glb"
    glb_res = next(r for r in ext_resources(text) if r["path"] == "res://assets/models/projectile.glb")
    assert glb_res["type"] == "PackedScene", "projectile.glb must be referenced as a PackedScene"
    assert f'script = ExtResource("{script_id}")' in root_body, "the Projectile root must attach res://src/projectile.gd"
    assert f"stats = ExtResource(\"{stats_id}\")" in root_body, "the Projectile root must wire the projectile_stats.tres resource"
    instances = [n for n in nodes(text) if n["instance"] == f'ExtResource("{glb_id}")']
    assert len(instances) == 1 and instances[0]["parent"] == ".", "the glb must be instanced exactly once as a direct child of the root"
    # Scenes are pure composition: only the root carries a script.
    script_holders = [
        name for name, _type, body in node_bodies(text)
        if re.search(r"^script = ", body, re.MULTILINE)
    ]
    assert script_holders == ["Projectile"], f"only the Projectile root may attach a script, got {script_holders}"
    # The shell must be collidable with walls, the ground and tanks.
    assert any(t == "CollisionShape3D" for _name, t, _body in node_bodies(text)), "projectile.tscn needs a CollisionShape3D"
    # load_steps consistency (checked for every scene by test_scenes.py too).
    steps = next(int(attr(a, "load_steps")) for kind, a, _b in sections(text) if kind == "gd_scene")
    expected = len(ext_resources(text)) + len([1 for kind, _a, _b in sections(text) if kind == "sub_resource"]) + 1
    assert steps == expected, f"projectile.tscn load_steps={steps} but {expected} resources are declared"


def test_tank_stats_has_reload_cooldown() -> None:
    assert TANK_STATS_GD.is_file(), f"missing {TANK_STATS_GD}"
    src = TANK_STATS_GD.read_text()
    assert re.search(r"@export var reload_time: float", src), "TankStats must export reload_time (reload cooldown)"
    assert TANK_STATS_TRES.is_file(), f"missing {TANK_STATS_TRES}"
    body = tres_resource_body(TANK_STATS_TRES.read_text())
    m = re.search(r"^reload_time = ([\d.]+)$", body, re.MULTILINE)
    assert m is not None and float(m.group(1)) > 0.0, "tank_stats.tres must set a positive reload_time"


def test_tank_script_fires_projectile_from_muzzle_with_cooldown() -> None:
    assert TANK_GD.is_file(), f"missing {TANK_GD}"
    src = TANK_GD.read_text()
    assert re.search(r"^signal fired\(projectile: Projectile\)", src, re.MULTILINE), "tank.gd must declare signal fired(projectile)"
    assert 'Input.is_action_just_pressed("fire")' in src, 'tank.gd must fire on Input.is_action_just_pressed("fire")'
    assert "stats.reload_time" in src, "the reload cooldown must come from the stats resource"
    assert re.search(r"@export var projectile_scene: PackedScene\b", src), "tank.gd must export projectile_scene: PackedScene"
    assert re.search(r"@export var muzzle_path: NodePath\b", src), "tank.gd must export muzzle_path: NodePath"
    assert "muzzle.global_transform" in src, "the projectile must spawn at the muzzle marker's global transform"
    assert "get_aim_direction()" in src, "the projectile must be aimed along the turret aim direction"
    assert "fired.emit(" in src, "the tank must emit fired(projectile) instead of reaching into siblings"
    # No raw input handling in gameplay scripts.
    assert "KEY_" not in src and "InputEventKey" not in src and "is_key_pressed" not in src and ".keycode" not in src, (
        "tank.gd must not use raw keycodes / key events"
    )
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"
    assert_fire_logic_has_no_tuning_floats(src)


def test_fire_float_check_ignores_unrelated_movement() -> None:
    src = TANK_GD.read_text().replace(
        "\tvar move := Vector3.ZERO", "\tvar forward := Vector3.FORWARD\n\tforward.y = 0.0\n\tvar move := Vector3.ZERO"
    )
    assert "forward.y = 0.0" in src
    assert_fire_logic_has_no_tuning_floats(src)


def test_fire_float_check_rejects_tuning_in_each_fire_block() -> None:
    src = TANK_GD.read_text()
    for original, replacement in (
        ('if Input.is_action_just_pressed("fire") and _cooldown_left <= 0:',
         'if Input.is_action_just_pressed("fire") and _cooldown_left <= 2.5:'),
        ("_cooldown_left -= delta", "_cooldown_left -= 2.5 * delta"),
        ("_cooldown_left = stats.reload_time", "_cooldown_left = 2.5"),
    ):
        assert original in src, f"regression fixture missing {original!r}"
        try:
            assert_fire_logic_has_no_tuning_floats(src.replace(original, replacement))
        except AssertionError as exc:
            assert "2.5" in str(exc), f"unexpected failure: {exc}"
        else:
            raise AssertionError(f"fire float check accepted {replacement!r}")


def test_tank_scene_wires_projectile_scene_and_muzzle_marker() -> None:
    assert TANK_TSCN.is_file(), f"missing {TANK_TSCN}"
    text = TANK_TSCN.read_text()
    assert "uid://" not in text, "hand-written scenes must use res:// paths only"
    proj_id = ext_id_by_path(text, "res://src/projectile.tscn")
    assert proj_id is not None, "tank.tscn must reference res://src/projectile.tscn"
    proj_res = next(r for r in ext_resources(text) if r["path"] == "res://src/projectile.tscn")
    assert proj_res["type"] == "PackedScene", "src/projectile.tscn must be referenced as a PackedScene"
    root_body = root_node_body(text)
    assert f"projectile_scene = ExtResource(\"{proj_id}\")" in root_body, "the Tank root must wire projectile_scene"
    m = re.search(r'^muzzle_path = NodePath\("([^"]+)"\)$', root_body, re.MULTILINE)
    assert m is not None, "the Tank root must wire muzzle_path as a NodePath"
    muzzle_path = m.group(1)
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    model = next(n for n in nodes(text) if n["instance"] == f'ExtResource("{glb_id}")')
    assert muzzle_path == f"{model['name']}/Turret/Barrel/Muzzle", (
        f"muzzle_path must point at the Muzzle marker under the glb's Barrel node, got {muzzle_path!r}"
    )
    # The Muzzle marker is declared as a child of the instanced Barrel node.
    muzzle = next((n for n in nodes(text) if n["name"] == "Muzzle"), None)
    assert muzzle is not None, "tank.tscn must declare the Muzzle marker node"
    assert muzzle["type"] == "Marker3D", f"Muzzle must be a Marker3D, got {muzzle['type']!r}"
    assert muzzle["parent"] == f"{model['name']}/Turret/Barrel", (
        f"Muzzle must be a child of the model's Barrel node, got parent {muzzle['parent']!r}"
    )
    muzzle_body = next(body for kind, a, body in sections(text) if kind == "node" and attr(a, "name") == "Muzzle")
    tm = re.search(r"transform\s*=\s*Transform3D\(([^)]*)\)", muzzle_body)
    assert tm is not None, "the Muzzle marker must sit at the barrel tip via a local transform"
    values = [float(v) for v in tm.group(1).split(",")]
    assert values[11] < 0.0, "the Muzzle marker must sit at the barrel's -Z (forward) end, the muzzle tip"
    # Only the Tank root carries a script (scenes stay pure composition).
    script_holders = [
        name for name, _type, body in node_bodies(text)
        if re.search(r"^script = ", body, re.MULTILINE)
    ]
    assert script_holders == ["Tank"], f"only the Tank root may attach a script, got {script_holders}"
    steps = next(int(attr(a, "load_steps")) for kind, a, _b in sections(text) if kind == "gd_scene")
    expected = len(ext_resources(text)) + len([1 for kind, _a, _b in sections(text) if kind == "sub_resource"]) + 1
    assert steps == expected, f"tank.tscn load_steps={steps} but {expected} resources are declared"


def test_main_scene_owns_a_projectiles_node_and_main_gd_wires_the_signal() -> None:
    text = MAIN_TSCN.read_text()
    assert "uid://" not in text, "main.tscn must use res:// paths only"
    proj_nodes = [n for n in nodes(text) if n["parent"] == "." and n["name"] == "Projectiles"]
    assert len(proj_nodes) == 1 and proj_nodes[0]["type"] == "Node3D", (
        f"main.tscn must add exactly one Projectiles Node3D at the root, got {proj_nodes}"
    )
    src = MAIN_GD.read_text()
    assert "uid://" not in src and "KEY_" not in src and "InputEventKey" not in src, "main.gd must use res:// paths and no raw keycodes"
    assert "$Projectiles" in src, "main.gd must reference the Projectiles node"
    assert "tank.fired.connect(" in src, "main.gd must connect the tank's fired signal"
    assert re.search(r"projectiles\.add_child\(", src), "main.gd must add fired projectiles under the Projectiles node"


def test_opponent_tank_gets_no_fire_controls() -> None:
    text = OPPONENT_TSCN.read_text()
    assert ext_id_by_path(text, "res://src/tank_opponent.gd") is not None
    opponent_script = (SRC_DIR / "tank_opponent.gd").read_text()
    assert "Input." not in opponent_script and "projectile" not in opponent_script.lower(), (
        "opponent behavior must not include player fire controls"
    )
    assert "fire" not in text.lower(), "the opponent scene must not reference the fire action"
    main_text = MAIN_TSCN.read_text()
    # Only the player Tank instance is wired to the projectile scene: the
    # OpponentTank node body must not reference projectiles at all.
    opponent_body = next(
        body for kind, a, body in sections(main_text)
        if kind == "node" and attr(a, "name") == "OpponentTank"
    )
    assert "projectile" not in opponent_body.lower(), "main.tscn must not wire projectiles into the opponent"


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
