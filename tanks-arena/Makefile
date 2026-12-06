# Tanks Arena — dev loop targets.
# Run inside the nix shell (`nix-shell` from this directory) so that
# `godot` and `blender` are on PATH.

GODOT ?= godot
BLENDER ?= blender
EXPORT_DIR ?= $(CURDIR)/build
EXPORT_HTML ?= $(EXPORT_DIR)/index.html

.PHONY: assets import build run check clean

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

## run: run the game locally
run:
	$(GODOT) --path .

## check: gate before every commit — the project must still build
check: build

## clean: remove generated build output
clean:
	rm -rf $(EXPORT_DIR)
