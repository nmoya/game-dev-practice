"""Tests for the generated opponent tank model (assets/models/tank_opponent.glb).

Run from the repository root with the project-managed Python environment:

    uv run python tanks-arena/tools/blender/test_tank_opponent_glb.py

Standard library only, like test_tank_glb.py / test_wall_glb.py: the GLB
container is parsed directly, so these tests run anywhere (CI has no Blender)
and validate the committed artifact that Godot imports at export time. They
check the contract task #6 relies on:

- tank_opponent.glb has the SAME node structure as tank.glb: separate
  top-level "Hull" and "Turret" objects (distinct meshes, not joined) and the
  "Barrel" parented under "Turret", facing Godot's forward (-Z in glTF
  space), base on the ground (glTF Y=0), same real-world scale and low-poly
  budget — i.e. exactly the same shape as the player tank.
- The only difference is the color: a clearly different rust/red hull/turret
  palette instead of the player's olive, while the neutral track/wheel/barrel
  materials stay identical to tank.glb's.
- The generator registers build_tank_opponent() in ASSETS, exports
  assets/models/tank_opponent.glb, keeps every previous builder registered,
  stays deterministic (no random module), and builds both tanks through one
  shared geometry helper so the shape cannot drift apart.
"""

from __future__ import annotations

import ast
import sys
from pathlib import Path

from test_tank_glb import TankModel, _base_color, _close, load_glb

TANKS_ARENA_ROOT = Path(__file__).resolve().parents[2]
GENERATOR = TANKS_ARENA_ROOT / "tools" / "blender" / "generate_assets.py"
TANK_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank.glb"
OPPONENT_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "tank_opponent.glb"
PLACEHOLDER_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "placeholder.glb"
WALL_GLB = TANKS_ARENA_ROOT / "assets" / "models" / "wall.glb"


# --- Tests ---------------------------------------------------------------


def test_opponent_glb_is_valid_glb() -> None:
    assert OPPONENT_GLB.is_file(), f"missing {OPPONENT_GLB} (run `make assets` first)"
    model = TankModel(OPPONENT_GLB)
    assert model.gltf["asset"]["version"].startswith("2"), "not a glTF 2.0 asset"
    assert len(model.gltf["scenes"]) >= 1 and len(model.gltf["nodes"]) >= 2


def test_same_node_structure_as_player_tank() -> None:
    player = TankModel(TANK_GLB)
    opponent = TankModel(OPPONENT_GLB)
    assert opponent.root_names == player.root_names == {"Hull", "Turret"}, (
        f"scene roots are {opponent.root_names}, expected {{'Hull', 'Turret'}} like tank.glb"
    )
    assert {n.get("name") for n in opponent.nodes} == {n.get("name") for n in player.nodes}, (
        "opponent node names differ from the player tank's"
    )
    hull = opponent.by_name["Hull"]
    turret = opponent.by_name["Turret"]
    assert hull != turret and opponent.nodes[hull]["mesh"] != opponent.nodes[turret]["mesh"], (
        "Hull and Turret must be separate top-level objects with distinct meshes"
    )
    barrel = opponent.by_name["Barrel"]
    assert opponent.parents.get(barrel) == turret, "Barrel is not parented under Turret"
    assert barrel in opponent.nodes[turret].get("children", []), "Turret children do not include Barrel"


def test_same_shape_scale_and_facing_as_player_tank() -> None:
    player = TankModel(TANK_GLB)
    opponent = TankModel(OPPONENT_GLB)
    p_mins, p_maxs = player.overall_bounds()
    o_mins, o_maxs = opponent.overall_bounds()
    for axis in range(3):
        assert abs((o_maxs[axis] - o_mins[axis]) - (p_maxs[axis] - p_mins[axis])) < 1e-4, (
            f"axis {axis} size differs from tank.glb: opponent {o_maxs[axis] - o_mins[axis]:.4f}"
            f" vs player {p_maxs[axis] - p_mins[axis]:.4f}"
        )
        assert abs(o_mins[axis] - p_mins[axis]) < 1e-4 and abs(o_maxs[axis] - p_maxs[axis]) < 1e-4, (
            f"axis {axis} bounds differ from tank.glb (same shape expected)"
        )
    # Base on the ground, exactly like the player tank (the lowest track
    # faces sit at the same height in both models; the spawn point places the
    # tank on the ground plane).
    assert _close(o_mins[1], p_mins[1]), (
        f"opponent base must sit at the same height as tank.glb's, got {o_mins[1]:.4f} vs {p_mins[1]:.4f}"
    )
    assert -1e-4 <= o_mins[1] <= 0.2, f"opponent base should rest on the ground plane, got Y={o_mins[1]:.4f}"
    # Faces Godot's forward: the barrel sticks out past the hull front (-Z).
    hull_mins, _ = opponent.node_bounds(opponent.by_name["Hull"])
    barrel_mins, barrel_maxs = opponent.node_bounds(opponent.by_name["Barrel"])
    assert barrel_mins[2] < hull_mins[2] - 0.5, "barrel does not extend beyond the hull front"
    assert _close(barrel_mins[2], o_mins[2], tol=0.2), "barrel tip is not the foremost point (-Z)"
    # Same real-world dimensions as the player tank (~3 m wide, 4-6 m long).
    width = o_maxs[0] - o_mins[0]
    length = o_maxs[2] - o_mins[2]
    height = o_maxs[1] - o_mins[1]
    assert 2.5 <= width <= 3.5 and 4.0 <= length <= 6.0 and 1.8 <= height <= 3.0, (
        f"opponent tank is {width:.2f} x {length:.2f} x {height:.2f} m, expected the player tank's scale"
    )


def test_same_geometry_counts_as_player_tank() -> None:
    player = TankModel(TANK_GLB)
    opponent = TankModel(OPPONENT_GLB)
    p_verts, p_tris = player.poly_counts()
    o_verts, o_tris = opponent.poly_counts()
    assert (o_verts, o_tris) == (p_verts, p_tris), (
        f"opponent has {o_verts} verts / {o_tris} tris, player tank has {p_verts} / {p_tris}"
        " (same shape expected)"
    )
    assert o_tris <= 2000 and o_verts <= 2500, f"{o_tris} triangles / {o_verts} vertices is not low-poly"


def test_clearly_different_rust_palette() -> None:
    player = TankModel(TANK_GLB)
    opponent = TankModel(OPPONENT_GLB)
    opp_colors = {m.get("name"): _base_color(m) for m in opponent.gltf["materials"]}
    player_colors = {m.get("name"): _base_color(m) for m in player.gltf["materials"]}
    # Hull/turret use the rust palette; the neutral parts are shared with the
    # player tank (same names, same colors).
    expected = {"tank_rust", "tank_rust_dark", "track_gray", "wheel_gray", "barrel_steel"}
    assert expected <= set(opp_colors), f"materials {sorted(opp_colors)} missing {sorted(expected - set(opp_colors))}"
    for neutral in ("track_gray", "wheel_gray", "barrel_steel"):
        assert opp_colors[neutral] == player_colors[neutral], f"{neutral} should be identical to tank.glb's"
    rust = opp_colors["tank_rust"]
    rust_dark = opp_colors["tank_rust_dark"]
    olive = player_colors["tank_olive"]
    # Clearly red/rust, not olive: red channel dominant.
    assert rust[0] > rust[1] and rust[0] > rust[2], f"hull material not red/rust: {rust}"
    assert rust[0] >= 0.4, f"rust hull too dark to read as red: {rust}"
    assert sum(rust_dark[:3]) < sum(rust[:3]), "turret should be a darker shade than the hull"
    # Clearly different from the player's olive hull.
    distance = sum((a - b) ** 2 for a, b in zip(rust[:3], olive[:3])) ** 0.5
    assert distance > 0.3, f"opponent hull color {rust} is not clearly different from player olive {olive}"
    assert olive[1] > olive[0] and olive[1] > olive[2], f"player hull should stay olive-green: {olive}"
    # Hull uses the rust material, turret the dark rust, barrel the steel.
    hull_mats = {
        opponent.gltf["materials"][p["material"]].get("name")
        for p in opponent.gltf["meshes"][opponent.nodes[opponent.by_name["Hull"]]["mesh"]]["primitives"]
    }
    assert "tank_rust" in hull_mats and "track_gray" in hull_mats, f"hull materials: {hull_mats}"
    assert opponent.material_of(opponent.by_name["Barrel"]).get("name") == "barrel_steel"
    assert opponent.material_of(opponent.by_name["Turret"]).get("name") == "tank_rust_dark"


def test_generator_registers_opponent_builder_deterministically() -> None:
    tree = ast.parse(GENERATOR.read_text())
    defined = {n.name for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    for builder in ("build_tank", "build_tank_opponent", "build_wall", "build_placeholder"):
        assert builder in defined, f"generate_assets.py does not define {builder}()"
    assets = None
    for node in ast.walk(tree):
        if isinstance(node, ast.Assign) and any(
            isinstance(t, ast.Name) and t.id == "ASSETS" for t in node.targets
        ):
            assets = {elt.id for elt in node.value.elts if isinstance(elt, ast.Name)}
    assert assets is not None, "ASSETS list not found"
    for builder in ("build_tank", "build_tank_opponent", "build_wall", "build_placeholder"):
        assert builder in assets, f"{builder} is not registered in ASSETS"
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
            assert "random" not in names, "generator must stay deterministic (no random module)"
    source = GENERATOR.read_text()
    assert 'export_glb("tank_opponent")' in source, "build_tank_opponent must export assets/models/tank_opponent.glb"
    assert 'export_glb("tank")' in source, "build_tank export was removed"
    assert 'export_glb("wall")' in source, "build_wall export was removed"
    assert 'export_glb("placeholder")' in source, "build_placeholder export was removed"
    # Each builder must still run on a clean scene: main() resets before every build.
    main_fn = next(n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef) and n.name == "main")
    calls = {c.func.id for c in ast.walk(main_fn) if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)}
    assert "reset_scene" in calls, "main() must reset_scene() before each builder"


def test_both_tanks_share_one_geometry_builder_with_different_palettes() -> None:
    """build_tank and build_tank_opponent must call the same geometry helper,
    each with its own palette, so the tank shape cannot drift apart."""
    tree = ast.parse(GENERATOR.read_text())
    funcs = {n.name: n for n in ast.walk(tree) if isinstance(n, ast.FunctionDef)}
    tank_calls = {
        c.func.id
        for c in ast.walk(funcs["build_tank"])
        if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)
    }
    opponent_calls = {
        c.func.id
        for c in ast.walk(funcs["build_tank_opponent"])
        if isinstance(c, ast.Call) and isinstance(c.func, ast.Name)
    }
    shared = tank_calls & opponent_calls
    assert shared, "build_tank and build_tank_opponent do not share any helper call"
    geometry_helpers = {name for name in shared if name in funcs and name != "export_glb"}
    assert geometry_helpers, f"no shared geometry builder found (shared calls: {shared})"
    # Each builder passes its own palette constant to the shared helper.
    def _palette_arg(fn_name: str) -> str:
        fn = funcs[fn_name]
        for node in ast.walk(fn):
            if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in geometry_helpers:
                arg = node.args[0]
                assert isinstance(arg, ast.Name), f"{fn_name} must pass a palette constant to the shared helper"
                return arg.id
        raise AssertionError(f"{fn_name} does not call the shared geometry helper")

    player_palette = _palette_arg("build_tank")
    opponent_palette = _palette_arg("build_tank_opponent")
    assert player_palette != opponent_palette, "both tanks use the same palette (no color difference)"
    assert "PLAYER" in player_palette and "OPPONENT" in opponent_palette, (
        f"expected the player/opponent palette constants, got {player_palette} / {opponent_palette}"
    )
    # The two palette constants must define different hull colors.
    constants = {}
    for node in ast.walk(tree):
        targets = node.targets if isinstance(node, ast.Assign) else [node.target] if isinstance(node, ast.AnnAssign) else []
        for t in targets:
            if isinstance(t, ast.Name) and t.id in (player_palette, opponent_palette):
                constants[t.id] = node.value
    assert set(constants) == {player_palette, opponent_palette}, "palette constants not found"
    def _colors(value: ast.expr) -> list[tuple[float, ...]]:
        colors = []
        for elt in value.elts:
            if isinstance(elt, ast.Tuple) and len(elt.elts) == 4:
                colors.append(tuple(float(v.value) for v in elt.elts))
        return colors
    player_colors = _colors(constants[player_palette])
    opponent_colors = _colors(constants[opponent_palette])
    assert len(player_colors) == 2 and len(opponent_colors) == 2, "each palette needs hull + turret colors"
    assert player_colors != opponent_colors, "palettes define identical colors"


def test_existing_assets_still_present() -> None:
    assert TANK_GLB.is_file(), "missing tank.glb (build_tank must stay intact)"
    assert PLACEHOLDER_GLB.is_file(), "missing placeholder.glb (build_placeholder must stay intact)"
    assert WALL_GLB.is_file(), "missing wall.glb (build_wall must stay intact)"
    for path in (TANK_GLB, PLACEHOLDER_GLB, WALL_GLB):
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
