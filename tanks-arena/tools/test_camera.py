"""Tests for the third-person camera on the player tank (task #10).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/test_camera.py

Standard library only, like tools/test_scenes.py: these tests parse the
hand-written Godot files directly and validate the camera contract (see
AGENTS.md):

- src/tank.tscn mounts exactly one Camera3D as a CHILD of the model's Turret
  node (the same node tank.gd rotates with mouse motion, wired via
  turret_path = NodePath("Model/Turret")). Parented under the turret, the
  camera automatically moves with the hull (WASD) and yaws with the aim.
- The camera keeps its default orientation (identity rotation basis): a
  Camera3D looks along its local -Z, exactly the turret's forward/aim
  direction, so no extra rotation may be serialized. Its local position
  hovers above/behind the turret: x == 0, y in [2.5, 3.0], z in [0.5, 1.5]
  (+Z is behind the turret, whose forward is -Z).
- The camera is the active one (`current = true`) and carries no script —
  scenes stay pure composition.
- src/main.tscn no longer declares any Camera3D (the old static camera was
  removed), so across all of src/ exactly one camera exists and it is the
  turret-mounted one — exactly one active camera in the game.
- All touched scene files still use res:// paths only and keep load_steps
  consistent with their resource counts.

Behavioral checks (camera glued to the hull, view yawing with the aim, being
the viewport's current camera) live in tools/test_camera_headless.gd, run
with:

    godot --headless --path . -s res://tools/test_camera_headless.gd
"""

from __future__ import annotations

import re
import sys
from pathlib import Path

from test_scenes import attr, ext_id_by_path, instance_id, load_steps, nodes, sections

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[1]
SRC_DIR = TANKS_ARENA_ROOT / "src"
TANK_TSCN = SRC_DIR / "tank.tscn"
MAIN_TSCN = SRC_DIR / "main.tscn"
TANK_GD = SRC_DIR / "tank.gd"


def node_section(text: str, name: str, parent: str | None = None):
    """First (kind, attrs, body) node section matching name (and parent)."""
    for kind, a, body in sections(text):
        if kind == "node" and attr(a, "name") == name:
            if parent is None or attr(a, "parent") == parent:
                return kind, a, body
    return None


def parse_transform(body: str) -> list[float] | None:
    m = re.search(r"^transform\s*=\s*Transform3D\(([^)]*)\)", body, re.MULTILINE)
    if m is None:
        return None
    return [float(v) for v in m.group(1).split(",")]


# --- Tests ---------------------------------------------------------------


def test_tank_scene_mounts_one_camera_on_the_turret() -> None:
    assert TANK_TSCN.is_file(), f"missing {TANK_TSCN}"
    text = TANK_TSCN.read_text()
    cameras = [n for n in nodes(text) if n["type"] == "Camera3D"]
    assert len(cameras) == 1, f"tank.tscn must declare exactly one Camera3D, got {cameras}"
    # The camera must sit under the model instance's Turret node — the same
    # node tank.gd rotates with mouse motion (turret_path).
    glb_id = ext_id_by_path(text, "res://assets/models/tank.glb")
    model = next((n for n in nodes(text) if instance_id(n) == glb_id), None)
    assert model is not None, "tank.tscn must instance res://assets/models/tank.glb"
    turret_path = f"{model['name']}/Turret"
    assert cameras[0]["parent"] == turret_path, (
        f"the Camera3D must be a child of {turret_path!r} (the aim node), got parent={cameras[0]['parent']!r}"
    )
    # And turret_path in the Tank root must point at that same Turret node.
    root_body = next(body for kind, a, body in sections(text) if kind == "node" and attr(a, "parent") is None)
    m = re.search(r'^turret_path = NodePath\("([^"]+)"\)$', root_body, re.MULTILINE)
    assert m is not None and m.group(1) == turret_path, (
        f"turret_path must stay {turret_path!r} so the script and the camera share the aim node"
    )


def test_camera_is_current_and_has_no_script() -> None:
    text = TANK_TSCN.read_text()
    _kind, a, body = node_section(text, "Camera3D")
    assert a is not None, "tank.tscn has no Camera3D node"
    assert re.search(r"^current = true$", body, re.MULTILINE), (
        "the turret-mounted Camera3D must set current = true (it is the active camera)"
    )
    assert not re.search(r"^script = ", body, re.MULTILINE), (
        "the camera must stay pure composition — no script on the Camera3D node"
    )


def test_camera_orientation_is_default_and_position_hovers_over_turret() -> None:
    text = TANK_TSCN.read_text()
    _kind, _a, body = node_section(text, "Camera3D")
    values = parse_transform(body)
    assert values is not None, "the Camera3D must set an explicit local transform"
    assert len(values) == 12, f"Transform3D must have 12 components, got {len(values)}"
    # Identity rotation basis (columns 0..2 and 3..5 and 6..8): the camera
    # looks along its local -Z — the turret's forward/aim — with NO extra
    # rotation.
    basis = values[:9]
    identity = [1.0, 0.0, 0.0, 0.0, 1.0, 0.0, 0.0, 0.0, 1.0]
    assert all(abs(b - i) < 1e-6 for b, i in zip(basis, identity)), (
        f"the camera transform must keep the default (identity) orientation, got basis {basis}"
    )
    px, py, pz = values[9], values[10], values[11]
    assert abs(px) < 1e-6, f"camera must be centered over the turret (x=0), got x={px}"
    assert 2.5 <= py <= 3.0, f"camera must hover above the turret (y in [2.5, 3.0]), got y={py}"
    assert 0.5 <= pz <= 1.5, f"camera must sit slightly behind the turret (z in [0.5, 1.5], +Z is behind -Z forward), got z={pz}"


def test_main_scene_has_no_camera_anymore() -> None:
    assert MAIN_TSCN.is_file(), f"missing {MAIN_TSCN}"
    text = MAIN_TSCN.read_text()
    cameras = [n for n in nodes(text) if n["type"] == "Camera3D"]
    assert not cameras, f"main.tscn must not declare a Camera3D (static camera removed), got {cameras}"


def test_exactly_one_camera_in_all_scenes_and_it_is_current() -> None:
    scene_files = sorted(SRC_DIR.glob("*.tscn"))
    assert scene_files, f"no .tscn files found in {SRC_DIR}"
    all_cameras = []
    for path in scene_files:
        text = path.read_text()
        for kind, a, body in sections(text):
            if kind == "node" and attr(a, "type") == "Camera3D":
                all_cameras.append((path.name, attr(a, "name"), attr(a, "parent"), body))
    assert len(all_cameras) == 1, f"src/ must declare exactly one Camera3D in total, got {[(f, n) for f, n, _p, _b in all_cameras]}"
    fname, _name, parent, body = all_cameras[0]
    assert fname == "tank.tscn" and parent == "Model/Turret", (
        f"the single camera must be the turret-mounted one in tank.tscn, got {fname}:{parent}"
    )
    assert re.search(r"^current = true$", body, re.MULTILINE), "the single camera must be current = true"


def test_tank_script_still_rotates_the_turret_with_mouse_motion() -> None:
    # The camera rides on the turret, so the aim rotation must stay in the
    # tank script (mouse motion -> turret.rotate_y) for the view to swing.
    src = TANK_GD.read_text()
    assert "InputEventMouseMotion" in src, "tank.gd must react to mouse motion"
    assert "rotate_y(" in src, "tank.gd must yaw the turret (the camera's parent)"
    assert "stats.turret_turn_speed" in src, "turret speed must come from TankStats"


def test_touched_scenes_use_res_paths_only_and_keep_load_steps() -> None:
    for path in (TANK_TSCN, MAIN_TSCN):
        text = path.read_text()
        assert "uid://" not in text, f"{path.name} must use res:// paths only"
        steps = load_steps(text)
        expected = len([1 for kind, _a, _b in sections(text) if kind == "ext_resource"]) + len(
            [1 for kind, _a, _b in sections(text) if kind == "sub_resource"]
        ) + 1
        assert steps == expected, f"{path.name}: load_steps={steps} but {expected} resources are declared"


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
