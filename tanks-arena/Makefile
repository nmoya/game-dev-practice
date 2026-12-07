# Tanks Arena — dev loop targets.
# Run inside the nix shell (`nix-shell` from this directory) so that
# `godot` and `blender` are on PATH.

GODOT ?= godot
BLENDER ?= blender
PYTHON ?= python3
EXPORT_DIR ?= $(CURDIR)/build
EXPORT_HTML ?= $(EXPORT_DIR)/index.html

.PHONY: assets import build test run check clean

## assets: regenerate all 3D models with Blender's Python API (headless)
assets:
	$(BLENDER) --background --python tools/blender/generate_assets.py

## import: import project resources (required before any headless export)
import:
	$(GODOT) --headless --path . --import --quit

## build: CI-identical headless Web export into build/
build: import
	mkdir -p $(EXPORT_DIR)
	$(GODOT) --headless --path . --export-release Web "$(EXPORT_HTML)"

## test: static scene/resource tests (python) + behavioral headless tests.
## Always runs after `import`: .godot/ is gitignored, so a fresh worktree or
## clone has no import cache yet, and running godot before `import` fails with
## "Could not find type ..." / missing .godot/imported/*.scn errors.
test: import
	@for t in tools/test_*.py; do \
		echo "== $$t"; \
		$(PYTHON) "$$t" || exit 1; \
	done
	@for t in tools/test_*_headless.gd; do \
		echo "== $$t"; \
		$(GODOT) --headless --path . -s "res://$$t" || exit 1; \
	done

## run: run the game locally (imports first — see `test`)
run: import
	$(GODOT) --path .

## check: gate before every commit — the project must still build and pass tests
check: build test
	# Run the camera test against the packed scenes, not the source project.
	$(GODOT) --headless --path "$(abspath $(dir $(EXPORT_HTML)))" --main-pack "$(abspath $(basename $(EXPORT_HTML))).pck" -s res://tools/test_camera_headless.gd

## clean: remove generated build output
clean:
	rm -rf $(EXPORT_DIR)
