# Dev shell for tanks-arena.
#
# Usage (from this directory):
#   nix-shell
#
# Provides:
#   - godot_4_6 : Godot 4.6 editor/headless binary (matches CI's Godot 4.6.x)
#   - blender   : Blender with its Python API, used headless to generate all
#                 3D models: blender --background --python tools/blender/generate_assets.py
#   - gnumake   : runs the Makefile dev loop (assets / import / build / run / check)
#   - export templates for the Web target used by `make build`
#
# nixpkgs is pinned to a specific commit for reproducibility.
# Bump the commit (and sha256) deliberately, e.g. with:
#   nix-prefetch-url --unpack https://github.com/NixOS/nixpkgs/archive/<commit>.tar.gz

let
  nixpkgs = fetchTarball {
    url = "https://github.com/NixOS/nixpkgs/archive/ca72e395e5426501bb474eb1f728e6de3ca64926.tar.gz";
    sha256 = "047l5wa5z1msgx83d42k2y6j551hrrysqsr1sffjkx1hsd9f6yb7";
  };
  pkgs = import nixpkgs { };

  godot = pkgs.godot_4_6;
  exportTemplates = pkgs.godot_4_6-export-templates-bin;
in
pkgs.mkShell {
  packages = [
    godot
    pkgs.blender
    pkgs.gnumake
    pkgs.python3 # stdlib-only static tests in tools/test_*.py (make test)
  ];

  # Make the pinned export templates discoverable by Godot so that
  # `make build` (headless Web export) works out of the box.
  shellHook = ''
    data_home="''${XDG_DATA_HOME:-$HOME/.local/share}/godot/export_templates"
    mkdir -p "$data_home"
    for tpl in "${exportTemplates}"/share/godot/export_templates/*/; do
      version="$(basename "$tpl")"
      if [ ! -e "$data_home/$version" ]; then
        ln -s "$tpl" "$data_home/$version"
      fi
    done
    echo "tanks-arena dev shell ready (godot ${godot.version}, blender $(blender --version 2>/dev/null | head -1))"
  '';
}
