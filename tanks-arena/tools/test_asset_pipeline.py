"""Focused pipeline tests without requiring Blender to be installed in CI."""

import importlib
from pathlib import Path
import sys
import types
import unittest
from unittest.mock import patch

BLENDER_DIR = Path(__file__).resolve().parent / "blender"
sys.path.insert(0, str(BLENDER_DIR))


class AssetPipelineTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        # Builders only access bpy when called, so a stub is enough to load them.
        with patch.dict(sys.modules, {"bpy": types.ModuleType("bpy")}):
            cls.runner = importlib.import_module("generate_asset")

    def test_selective_build_order_and_clean_scenes(self):
        events = []
        models = [types.SimpleNamespace(NAME=name, build=lambda n=name: events.append(("build", n)))
                  for name in ("tank", "wall", "projectile")]
        with patch.object(self.runner, "ASSETS", models), \
             patch.object(self.runner, "reset_scene", lambda: events.append(("reset",))), \
             patch.object(self.runner, "export_glb", lambda name: events.append(("export", name))):
            self.runner.run(["wall", "tank"])
            self.assertEqual(events, [("reset",), ("build", "wall"), ("export", "wall"),
                                      ("reset",), ("build", "tank"), ("export", "tank")])
            events.clear()
            self.runner.run()
            self.assertEqual([event[1] for event in events if event[0] == "export"],
                             ["tank", "wall", "projectile"])
            events.clear()
            with self.assertRaisesRegex(ValueError, "unknown"):
                self.runner.run(["tank", "unknown"])
            self.assertEqual(events, [])

    def test_cli_arguments(self):
        with patch.object(self.runner, "run") as run:
            with patch.object(sys, "argv", ["blender", "--", "tank", "wall"]):
                self.runner.main()
            run.assert_called_once_with(["tank", "wall"])
        with patch.object(self.runner, "run") as run:
            with patch.object(sys, "argv", ["blender"]):
                self.runner.main()
            run.assert_called_once_with(None)
        with patch.object(sys, "argv", ["blender", "--"]):
            with self.assertRaises(ValueError):
                self.runner.main()


if __name__ == "__main__":
    unittest.main()
