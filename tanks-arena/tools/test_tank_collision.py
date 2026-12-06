"""Static collision and resource wiring contracts; behavioral checks are headless."""
import re
import sys
from pathlib import Path

from test_scenes import attr, ext_resources, sections

ROOT = Path(__file__).resolve().parents[1]


def node(text: str, name: str) -> tuple[str, str]:
    return next((a, body) for kind, a, body in sections(text)
                if kind == "node" and attr(a, "name") == name)


def test_tank_layers_and_blockers() -> None:
    for filename in ("tank.tscn", "tank_opponent.tscn"):
        text = (ROOT / "src" / filename).read_text()
        attrs, body = node(text, "Tank" if filename == "tank.tscn" else "OpponentTank")
        assert 'groups=["tanks"]' in attrs
        assert "collision_layer = 2" in body and "collision_mask = 7" in body
        attrs, body = node(text, "HullBlocker")
        assert attr(attrs, "type") == "StaticBody3D"
        assert "collision_layer = 4" in body and "collision_mask = 0" in body
        shapes = [(a, b) for kind, a, b in sections(text)
                  if kind == "node" and attr(a, "type") == "CollisionShape3D"]
        hull = next(b for a, b in shapes if attr(a, "parent") == ".")
        blocker = next(b for a, b in shapes if attr(a, "parent") == "HullBlocker")
        assert hull.strip() == blocker.strip(), "blocker must exactly match the hull"
        assert "uid://" not in text
        assert all(r["path"].startswith("res://") for r in ext_resources(text))
    projectile = (ROOT / "src" / "projectile.tscn").read_text()
    assert re.search(r"^collision_mask = 3$", node(projectile, "Projectile")[1], re.M)
    assert "uid://" not in projectile
    assert all(r["path"].startswith("res://") for r in ext_resources(projectile))


if __name__ == "__main__":
    try:
        test_tank_layers_and_blockers()
        print("PASS collision layers and resource wiring")
    except AssertionError as error:
        print(f"FAIL collision layers and resource wiring: {error}")
        sys.exit(1)
