"""Static contracts for the computer-controlled tank."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def test_wiring():
    scene = (ROOT / "src/tank_opponent.tscn").read_text()
    main = (ROOT / "src/main.gd").read_text()
    stats = (ROOT / "data/opponent_stats.tres").read_text()
    logic = (ROOT / "src/tank_ai.gd").read_text()
    driver = (ROOT / "src/tank_opponent.gd").read_text()
    assert 'type="CharacterBody3D"' in scene
    for path in ("assets/models/tank_opponent.glb", "src/tank_opponent.gd",
                 "data/opponent_stats.tres", "src/projectile.tscn"):
        assert f"res://{path}" in scene
    assert "extends Tank" in driver and "extends RefCounted" in logic
    assert "PhysicsRayQueryParameters3D.create(from, to, 1)" in driver
    assert "opponent.target = tank" in main
    assert "opponent.fired.connect(_on_tank_fired)" in main
    assert "opponent.player_in_sight.connect" in main
    for prop in ("move_speed", "turret_turn_speed", "reload_time",
                 "preferred_distance", "aim_tolerance", "fire_range",
                 "fire_delay_min", "fire_delay_max"):
        assert f"{prop} = " in stats
    stats_script = (ROOT / "src/opponent_stats.gd").read_text()
    delays = []
    for prop in ("fire_delay_min", "fire_delay_max"):
        assert re.search(rf"@export var {prop}:\s*float", stats_script)
        match = re.search(rf"^{prop}\s*=\s*([0-9.]+)\s*$", stats, re.MULTILINE)
        assert match
        delays.append(float(match.group(1)))
    assert 0 <= delays[0] <= delays[1]
    for text in (scene, main, stats, logic, driver):
        assert "uid://" not in text


if __name__ == "__main__":
    test_wiring()
    print("PASS opponent AI wiring")
