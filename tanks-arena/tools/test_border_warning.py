"""Static contracts for the line-of-sight warning."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]


def test_border_warning():
    scene = (ROOT / "src/main.tscn").read_text()
    script = (ROOT / "src/border_warning.gd").read_text()
    main = (ROOT / "src/main.gd").read_text()
    assert 'path="res://src/border_warning.gd"' in scene
    assert '[node name="WarningLayer" type="CanvasLayer" parent="."]' in scene
    assert '[node name="BorderWarning" type="Control" parent="WarningLayer"]' in scene
    warning = scene.split('[node name="BorderWarning"', 1)[1].split("[node ", 1)[0]
    for prop in ("visible = false", "anchor_right = 1.0", "anchor_bottom = 1.0",
                 'script = ExtResource("7_warning")', "warning_color = ", "thickness = "):
        assert prop in warning
    for edge in ("Top", "Bottom", "Left", "Right"):
        assert f'[node name="{edge}" type="ColorRect" parent="WarningLayer/BorderWarning"]' in scene
    assert "player_in_sight.connect(border_warning.set_player_in_sight)" in main
    assert "class_name BorderWarning" in script
    assert all("uid://" not in text for text in (scene, script, main))
    count = len(re.findall(r"^\[(?:ext|sub)_resource ", scene, re.MULTILINE))
    assert int(re.search(r"load_steps=(\d+)", scene).group(1)) == count + 1


if __name__ == "__main__":
    test_border_warning()
    print("PASS border warning scene wiring")
