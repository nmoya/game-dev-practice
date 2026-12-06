"""Tests for the explosion effect on projectile impact (task #9).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_explosion.py

Standard library only, like tools/test_scenes.py / tools/test_fire_mechanic.py:
these tests parse the hand-written Godot files directly and validate the
contract the explosion effect relies on (see AGENTS.md):

- src/explosion_stats.gd (class_name ExplosionStats, extends Resource) exports
  the effect tuning (amount, lifetime, spread, velocities, colors, light
  flash); data/explosion_stats.tres serializes it with res:// paths only, a
  SphereMesh particle mesh and a flash->smoke Gradient sub-resource, and the
  burst amount sits in the 20-60 range.
- src/explosion.gd (class_name Explosion, extends Node3D) configures a
  CPUParticles3D child (renders on the GL Compatibility Web export) as a
  one_shot burst fully driven by the wired ExplosionStats, points the burst
  along the impact normal via setup(at, normal), flashes an OmniLight3D,
  connects CPUParticles3D.finished and frees itself. No magic tuning numbers,
  no raw input, no uid:// paths.
- src/explosion.tscn is pure composition: one Node3D root named "Explosion"
  with the script + stats + node paths wired, a CPUParticles3D child
  (emitting = false, the script triggers the burst) and an OmniLight3D child.
- src/projectile_stats.gd exports damage; data/projectile_stats.tres sets it.
- src/tank.gd declares signal hit(damage: float).
- src/main.gd listens for each projectile's impacted(position, normal,
  collider) signal, spawns an Explosion at the impact point under a dedicated
  Explosions node (wired explosion_scene in src/main.tscn), and when the
  collider is a Tank makes it emit hit(damage) with the projectile stats
  damage — all signal-based.

Behavioral checks (explosion spawned at the impact point, one-shot burst
config, light flash, self-freeing after finished, tank hit(damage)) live in
tools/test_explosion_headless.gd, run with:

    godot --headless --path . -s res://tools/test_explosion_headless.gd
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from test_scenes import attr, ext_id_by_path, ext_resources, nodes, sections, sub_resources

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
DATA_DIR = TANKS_ARENA_ROOT / "data"
EXPLOSION_GD = SRC_DIR / "explosion.gd"
EXPLOSION_STATS_GD = SRC_DIR / "explosion_stats.gd"
EXPLOSION_STATS_TRES = DATA_DIR / "explosion_stats.tres"
EXPLOSION_TSCN = SRC_DIR / "explosion.tscn"
PROJECTILE_STATS_GD = SRC_DIR / "projectile_stats.gd"
PROJECTILE_STATS_TRES = DATA_DIR / "projectile_stats.tres"
TANK_GD = SRC_DIR / "tank.gd"
MAIN_GD = SRC_DIR / "main.gd"
MAIN_TSCN = SRC_DIR / "main.tscn"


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


# --- Tests ---------------------------------------------------------------


def test_explosion_stats_resource_class_and_tres() -> None:
    assert EXPLOSION_STATS_GD.is_file(), f"missing {EXPLOSION_STATS_GD}"
    src = EXPLOSION_STATS_GD.read_text()
    assert re.search(r"^class_name ExplosionStats\b", src, re.MULTILINE), "explosion_stats.gd must declare class_name ExplosionStats"
    assert re.search(r"^extends Resource\b", src, re.MULTILINE), "ExplosionStats must extend Resource"
    for name, typ in [
        ("amount", "int"),
        ("lifetime", "float"),
        ("explosiveness", "float"),
        ("spread", "float"),
        ("emission_radius", "float"),
        ("initial_velocity", "float"),
        ("gravity", "float"),
        ("particle_scale", "float"),
        ("particle_mesh", "Mesh"),
        ("color_ramp", "Gradient"),
        ("light_energy", "float"),
        ("light_color", "Color"),
        ("light_range", "float"),
        ("light_fade_time", "float"),
    ]:
        assert re.search(rf"@export var {name}: {typ}\b", src), f"ExplosionStats must export {name}: {typ}"
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"

    assert EXPLOSION_STATS_TRES.is_file(), f"missing {EXPLOSION_STATS_TRES}"
    tres = EXPLOSION_STATS_TRES.read_text()
    assert "uid://" not in tres, "hand-written resources must use res:// paths only"
    assert 'script_class="ExplosionStats"' in tres, "explosion_stats.tres must declare script_class ExplosionStats"
    script_id = ext_id_by_path(tres, "res://src/explosion_stats.gd")
    assert script_id is not None, "explosion_stats.tres must reference res://src/explosion_stats.gd"
    body = tres_resource_body(tres)
    assert f'script = ExtResource("{script_id}")' in body, "the .tres must attach the ExplosionStats script"

    def num(name: str) -> float:
        m = re.search(rf"^{name} = ([\d.]+)$", body, re.MULTILINE)
        assert m is not None, f"explosion_stats.tres must set {name}"
        return float(m.group(1))

    amount = re.search(r"^amount = (\d+)$", body, re.MULTILINE)
    assert amount is not None and 20 <= int(amount.group(1)) <= 60, (
        f"the one-shot burst amount must be in the 20..60 range, got {amount and amount.group(1)}"
    )
    assert num("lifetime") > 0.0, "lifetime must be positive (the explosion frees itself when the burst ends)"
    assert 0.0 < num("spread") < 180.0, "spread must be a cone half-angle in degrees"
    assert num("initial_velocity") > 0.0, "initial_velocity must be positive"
    assert num("emission_radius") > 0.0, "emission_radius must be positive"
    assert num("light_energy") > 0.0, "the light flash needs a positive peak energy"
    assert num("light_fade_time") > 0.0, "the light flash fade time must be positive"
    # The particle mesh and the flash->smoke color ramp are data sub-resources.
    subs = {str(attr(a, "id")): str(attr(a, "type")) for kind, a, _b in sections(tres) if kind == "sub_resource"}
    mesh_ids = [sid for sid, typ in subs.items() if typ == "SphereMesh"]
    grad_ids = [sid for sid, typ in subs.items() if typ == "Gradient"]
    assert mesh_ids and grad_ids, f"explosion_stats.tres needs a SphereMesh and a Gradient sub-resource, got {subs}"
    assert any(re.search(rf"^particle_mesh = SubResource\(\"{re.escape(sid)}\"\)$", body, re.MULTILINE) for sid in mesh_ids), (
        "particle_mesh must reference the SphereMesh sub-resource"
    )
    assert any(re.search(rf"^color_ramp = SubResource\(\"{re.escape(sid)}\"\)$", body, re.MULTILINE) for sid in grad_ids), (
        "color_ramp must reference the Gradient sub-resource"
    )
    # The gradient must actually fade flash -> smoke (>= 2 color stops, and the
    # last stop is transparent smoke).
    for kind, a, gbody in sections(tres):
        if kind == "sub_resource" and attr(a, "type") == "Gradient":
            colors = re.search(r"^colors = PackedColorArray\(([^)]*)\)$", gbody, re.MULTILINE)
            offsets = re.search(r"^offsets = PackedFloat32Array\(([^)]*)\)$", gbody, re.MULTILINE)
            assert colors is not None and offsets is not None, "the Gradient sub-resource must set offsets and colors"
            color_vals = [float(v) for v in colors.group(1).split(",")]
            offset_vals = [float(v) for v in offsets.group(1).split(",")]
            assert len(color_vals) % 4 == 0, "PackedColorArray values are RGBA tuples"
            n_colors = len(color_vals) // 4
            assert n_colors == len(offset_vals) and n_colors >= 2, "the flash->smoke ramp needs at least 2 stops"
            assert color_vals[-1] == 0.0, "the smoke end of the ramp must fade out (alpha 0)"
            first = color_vals[:3]
            assert first[0] > 0.5 and first[1] > 0.2, f"the flash start of the ramp must be orange/yellow, got {first}"


def test_explosion_script_contract() -> None:
    assert EXPLOSION_GD.is_file(), f"missing {EXPLOSION_GD}"
    src = EXPLOSION_GD.read_text()
    assert re.search(r"^class_name Explosion\b", src, re.MULTILINE), "explosion.gd must declare class_name Explosion"
    assert re.search(r"^extends Node3D\b", src, re.MULTILINE), "Explosion must extend Node3D"
    assert re.search(r"@export var stats: ExplosionStats\b", src), "explosion.gd must export 'stats: ExplosionStats'"
    # CPUParticles3D (not GPUParticles3D): renders on the GL Compatibility
    # renderer of the Web export.
    assert "CPUParticles3D" in src, "the burst must be a CPUParticles3D (Web/GL Compatibility safe)"
    assert "GPUParticles3D" not in src, "GPUParticles3D is not guaranteed on the GL Compatibility Web export"
    assert "one_shot = true" in src, "the burst must be one_shot"
    assert "emitting = true" in src, "the script must trigger the burst (emitting = true)"
    assert "finished.connect(" in src, "the explosion must subscribe to CPUParticles3D.finished"
    assert "queue_free(" in src, "the explosion must free itself after the burst"
    assert "func setup(" in src, "the explosion must be placeable via setup(at, normal) before entering the tree"
    # All tuning comes from the stats resource.
    for token in [
        "stats.amount",
        "stats.lifetime",
        "stats.spread",
        "stats.emission_radius",
        "stats.initial_velocity",
        "stats.gravity",
        "stats.particle_scale",
        "stats.particle_mesh",
        "stats.color_ramp",
        "stats.light_energy",
        "stats.light_color",
        "stats.light_range",
        "stats.light_fade_time",
    ]:
        assert token in src, f"explosion.gd must read {token} from the stats resource"
    # No raw input handling, res:// only, no hardcoded tuning floats (0.0/1.0
    # are structural: fade-to-zero target and full explosiveness ratio).
    assert "KEY_" not in src and "InputEventKey" not in src and "is_key_pressed" not in src and ".keycode" not in src, (
        "explosion.gd must not use raw keycodes / key events"
    )
    assert "uid://" not in src, "hand-written scripts must use res:// paths only"
    literals = re.findall(r"(?<![\w.])\d+\.\d+(?![\d])", src)
    assert set(literals) <= {"0.0", "1.0"}, f"explosion.gd hardcodes tuning floats: {sorted(set(literals))}"


def test_explosion_scene_composition() -> None:
    assert EXPLOSION_TSCN.is_file(), f"missing {EXPLOSION_TSCN}"
    text = EXPLOSION_TSCN.read_text()
    assert "uid://" not in text, "hand-written scenes must use res:// paths only"
    assert "#" not in text, "tscn files do not support '#' comments (they break node-body parsing); use none"
    for res in ext_resources(text):
        assert res["path"] is not None and res["path"].startswith("res://"), (
            f"explosion.tscn: ext_resource {res['id']} has non-res:// path {res['path']!r}"
        )
    roots = [n for n in nodes(text) if n["parent"] is None]
    assert len(roots) == 1 and roots[0]["name"] == "Explosion", f"explosion.tscn root must be a single node named Explosion: {roots}"
    assert roots[0]["type"] == "Node3D", f"explosion root must be a Node3D, got {roots[0]['type']!r}"
    root_body = root_node_body(text)
    script_id = ext_id_by_path(text, "res://src/explosion.gd")
    stats_id = ext_id_by_path(text, "res://data/explosion_stats.tres")
    assert script_id is not None, "explosion.tscn must reference res://src/explosion.gd"
    assert stats_id is not None, "explosion.tscn must wire res://data/explosion_stats.tres"
    assert f'script = ExtResource("{script_id}")' in root_body, "the Explosion root must attach res://src/explosion.gd"
    assert f"stats = ExtResource(\"{stats_id}\")" in root_body, "the Explosion root must wire the explosion_stats.tres resource"
    m = re.search(r'^particles_path = NodePath\("([^"]+)"\)$', root_body, re.MULTILINE)
    assert m is not None, "the Explosion root must wire particles_path as a NodePath"
    particles_path = m.group(1)
    m = re.search(r'^light_path = NodePath\("([^"]+)"\)$', root_body, re.MULTILINE)
    assert m is not None, "the Explosion root must wire light_path as a NodePath"
    light_path = m.group(1)
    bodies = node_bodies(text)
    by_name = {name: (typ, body) for name, typ, body in bodies}
    # The wired paths must point at a CPUParticles3D and an OmniLight3D child.
    p_name = particles_path
    l_name = light_path
    assert p_name in by_name and by_name[p_name][0] == "CPUParticles3D", (
        f"particles_path must point at a CPUParticles3D child, got {by_name.get(p_name)}"
    )
    assert l_name in by_name and by_name[l_name][0] == "OmniLight3D", (
        f"light_path must point at an OmniLight3D child, got {by_name.get(l_name)}"
    )
    # The scene keeps the burst off; the script triggers it once configured.
    assert re.search(r"^emitting = false$", by_name[p_name][1], re.MULTILINE), (
        "the Particles node must start with emitting = false (explosion.gd triggers the one-shot burst)"
    )
    # Scenes are pure composition: only the root carries a script.
    script_holders = [name for name, _type, body in bodies if re.search(r"^script = ", body, re.MULTILINE)]
    assert script_holders == ["Explosion"], f"only the Explosion root may attach a script, got {script_holders}"
    # load_steps consistency (checked for every scene by test_scenes.py too).
    steps = next(int(attr(a, "load_steps")) for kind, a, _b in sections(text) if kind == "gd_scene")
    expected = len(ext_resources(text)) + len(sub_resources(text)) + 1
    assert steps == expected, f"explosion.tscn load_steps={steps} but {expected} resources are declared"


def test_projectile_stats_carry_damage() -> None:
    assert PROJECTILE_STATS_GD.is_file(), f"missing {PROJECTILE_STATS_GD}"
    src = PROJECTILE_STATS_GD.read_text()
    assert re.search(r"@export var damage: float", src), "ProjectileStats must export damage: float"
    assert PROJECTILE_STATS_TRES.is_file(), f"missing {PROJECTILE_STATS_TRES}"
    body = tres_resource_body(PROJECTILE_STATS_TRES.read_text())
    m = re.search(r"^damage = ([\d.]+)$", body, re.MULTILINE)
    assert m is not None and float(m.group(1)) > 0.0, "projectile_stats.tres must set a positive damage"


def test_tank_declares_hit_signal() -> None:
    assert TANK_GD.is_file(), f"missing {TANK_GD}"
    src = TANK_GD.read_text()
    assert re.search(r"^signal hit\(damage: float\)", src, re.MULTILINE), "tank.gd must declare signal hit(damage: float)"
    # The fired signal contract from the fire mechanic is unchanged.
    assert re.search(r"^signal fired\(projectile: Projectile\)", src, re.MULTILINE), "tank.gd must keep signal fired(projectile)"


def test_main_spawns_explosion_on_impact_and_emits_tank_hit() -> None:
    text = MAIN_TSCN.read_text()
    assert "uid://" not in text, "main.tscn must use res:// paths only"
    explosion_id = ext_id_by_path(text, "res://src/explosion.tscn")
    assert explosion_id is not None, "main.tscn must reference res://src/explosion.tscn"
    res = next(r for r in ext_resources(text) if r["path"] == "res://src/explosion.tscn")
    assert res["type"] == "PackedScene", "src/explosion.tscn must be referenced as a PackedScene"
    root_body = root_node_body(text)
    assert f'explosion_scene = ExtResource("{explosion_id}")' in root_body, "the Main root must wire explosion_scene"
    explosion_nodes = [n for n in nodes(text) if n["parent"] == "." and n["name"] == "Explosions"]
    assert len(explosion_nodes) == 1 and explosion_nodes[0]["type"] == "Node3D", (
        f"main.tscn must add exactly one Explosions Node3D at the root, got {explosion_nodes}"
    )
    # The arena/tank/opponent node order contract from the opponent task.
    order = [str(attr(a, "name")) for kind, a, _b in sections(text) if kind == "node"]
    assert order.index("Arena") < order.index("Tank") < order.index("OpponentTank"), (
        f"node order should keep Arena, Tank, OpponentTank, got {order}"
    )

    src = MAIN_GD.read_text()
    assert "uid://" not in src and "KEY_" not in src and "InputEventKey" not in src, (
        "main.gd must use res:// paths and no raw keycodes"
    )
    assert re.search(r"@export var explosion_scene: PackedScene\b", src), "main.gd must export explosion_scene: PackedScene"
    assert "$Explosions" in src, "main.gd must reference the Explosions node"
    assert "$Projectiles" in src, "main.gd must keep referencing the Projectiles node"
    assert "tank.fired.connect(" in src, "main.gd must keep connecting the tank's fired signal"
    assert re.search(r"projectiles\.add_child\(", src), "main.gd must keep adding fired projectiles under the Projectiles node"
    # The explosion wiring stays signal-based: impacted -> spawn + tank hit.
    assert "impacted.connect(" in src, "main.gd must subscribe to the projectile's impacted signal"
    assert "explosion_scene.instantiate(" in src, "main.gd must spawn the explosion from the wired scene"
    assert re.search(r"explosions\.add_child\(", src), "main.gd must add explosions under the Explosions node"
    assert "collider is Tank" in src, "main.gd must check whether the impact collider is a tank"
    assert "hit.emit(" in src, "main.gd must make a hit tank emit hit(damage)"
    assert "stats.damage" in src, "the damage must come from the projectile's stats resource"
    literals = re.findall(r"(?<![\w.])\d+\.\d+(?![\d])", src)
    assert set(literals) <= {"0.0"}, f"main.gd hardcodes tuning floats: {sorted(set(literals))}"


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
