"""Builder for tank_opponent."""

from models.tank_geometry import _build_tank, OPPONENT_TANK_PALETTE

NAME = "tank_opponent"


def build() -> None:
    _build_tank(OPPONENT_TANK_PALETTE)
