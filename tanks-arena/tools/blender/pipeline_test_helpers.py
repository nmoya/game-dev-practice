"""Static checks shared by the standalone GLB tests."""

import ast
from pathlib import Path

ROOT = Path(__file__).resolve().parent
NAMES = ("placeholder", "tank", "tank_opponent", "wall", "projectile")


def assert_pipeline_structure() -> None:
    runner = ast.parse((ROOT / "generate_asset.py").read_text())
    registry = next(n.value for n in runner.body if isinstance(n, ast.Assign)
                    and any(isinstance(t, ast.Name) and t.id == "ASSETS" for t in n.targets))
    assert [n.id for n in registry.elts] == list(NAMES)
    for name in NAMES:
        tree = ast.parse((ROOT / "models" / f"{name}.py").read_text())
        assert any(isinstance(n, ast.FunctionDef) and n.name == "build" for n in tree.body)
        assert any(isinstance(n, ast.Assign) and any(isinstance(t, ast.Name) and t.id == "NAME"
                   for t in n.targets) and ast.literal_eval(n.value) == name for n in tree.body)
    for path in [ROOT / "generate_assets.py", ROOT / "generate_asset.py", ROOT / "asset_kit.py",
                 *(ROOT / "models").glob("*.py")]:
        for node in ast.walk(ast.parse(path.read_text())):
            if isinstance(node, (ast.Import, ast.ImportFrom)):
                names = [a.name for a in node.names] if isinstance(node, ast.Import) else [node.module or ""]
                assert "random" not in names, f"{path} imports random"
    run = next(n for n in runner.body if isinstance(n, ast.FunctionDef) and n.name == "run")
    calls = [n.func.id for n in ast.walk(run) if isinstance(n, ast.Call) and isinstance(n.func, ast.Name)]
    assert "reset_scene" in calls and "export_glb" in calls
