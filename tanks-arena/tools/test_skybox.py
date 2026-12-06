"""Static checks for the arena's procedural sky. Run with python3 tools/test_skybox.py."""

import re
import sys
from pathlib import Path

from test_scenes import attr, load_steps, sections

MAIN_TSCN = Path(__file__).resolve().parents[1] / "src" / "main.tscn"


def referenced_subresource(body: str, property_name: str) -> str:
    match = re.search(
        rf'^{re.escape(property_name)}\s*=\s*SubResource\("([^"]+)"\)\s*$',
        body,
        re.MULTILINE,
    )
    assert match, f"missing {property_name} sub-resource reference"
    return match.group(1)


def test_world_environment_uses_procedural_sky() -> None:
    parsed = list(sections(MAIN_TSCN.read_text()))
    resources = {
        attr(attrs, "id"): (attr(attrs, "type"), body)
        for kind, attrs, body in parsed
        if kind == "sub_resource"
    }
    worlds = [
        body for kind, attrs, body in parsed
        if kind == "node" and attr(attrs, "type") == "WorldEnvironment"
    ]
    assert len(worlds) == 1, "expected exactly one WorldEnvironment"
    env_id = referenced_subresource(worlds[0], "environment")
    assert env_id in resources, f"missing environment {env_id}"
    env_type, env_body = resources[env_id]
    assert env_type == "Environment", f"{env_id} is not an Environment"
    assert re.search(r"^background_mode\s*=\s*1\s*$", env_body, re.MULTILINE), (
        "Environment must use sky background mode"
    )
    sky_id = referenced_subresource(env_body, "sky")
    assert sky_id in resources, f"missing sky {sky_id}"
    sky_type, sky_body = resources[sky_id]
    assert sky_type == "Sky", f"{sky_id} is not a Sky"
    material_id = referenced_subresource(sky_body, "sky_material")
    assert material_id in resources, f"missing sky material {material_id}"
    assert resources[material_id][0] == "ProceduralSkyMaterial", (
        "Sky must use a ProceduralSkyMaterial"
    )


def test_scene_resource_paths_and_load_steps() -> None:
    text = MAIN_TSCN.read_text()
    assert "uid://" not in text, "main.tscn must not use uid:// references"
    parsed = list(sections(text))
    for kind, attrs, _body in parsed:
        if kind == "ext_resource":
            path = attr(attrs, "path")
            assert path and path.startswith("res://"), f"invalid resource path: {path}"
    expected = 1 + sum(kind in ("ext_resource", "sub_resource") for kind, _, _ in parsed)
    assert load_steps(text) == expected, f"load_steps must be {expected}"


def main() -> int:
    tests = [(name, fn) for name, fn in sorted(globals().items())
             if name.startswith("test_") and callable(fn)]
    failures = 0
    for name, fn in tests:
        try:
            fn()
            print(f"PASS {name}")
        except AssertionError as exc:
            failures += 1
            print(f"FAIL {name}: {exc}")
    print(f"{failures}/{len(tests)} tests failed" if failures else f"all {len(tests)} tests passed")
    return 1 if failures else 0


if __name__ == "__main__":
    sys.exit(main())
