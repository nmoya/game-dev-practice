{ pkgs }:
pkgs.mkShell {
  packages = with pkgs; [ nodejs_24 gnumake git python3 blender coreutils imagemagick ];
  shellHook = ''
    export PS1="\[\033[1;32m\][mouse-alone]\[\033[0m\] $PS1"
    if [[ -f package-lock.json ]]; then
      fingerprint=$(sha256sum package.json package-lock.json | sha256sum)
      if [[ ! -x node_modules/.bin/vite || $(cat node_modules/.installed 2>/dev/null) != "$fingerprint" ]]; then
        npm ci --no-audit --no-fund || exit 1
        echo "$fingerprint" > node_modules/.installed
      fi
    fi
  '';
}
