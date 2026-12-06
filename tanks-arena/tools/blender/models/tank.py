"""Builder for tank."""

from models.tank_geometry import _build_tank, PLAYER_TANK_PALETTE

NAME = "tank"


def build() -> None:
    _build_tank(PLAYER_TANK_PALETTE)
