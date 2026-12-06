"""Static contracts for the computer-controlled tank."""
from pathlib import Path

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
                 "preferred_distance", "aim_tolerance", "fire_range"):
        assert f"{prop} = " in stats
    for text in (scene, main, stats, logic, driver):
        assert "uid://" not in text


if __name__ == "__main__":
    test_wiring()
    print("PASS opponent AI wiring")
