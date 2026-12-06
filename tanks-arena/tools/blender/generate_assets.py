"""Generate every model; see generate_asset.py for selective generation."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))

from generate_asset import main


if __name__ == "__main__":
    main()
