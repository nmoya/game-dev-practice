class_name TankStats
extends Resource
## Tuning data for a tank: pure data, no logic.
##
## Instances are serialized as .tres under data/ (e.g. data/tank_stats.tres)
## and wired into scenes via `@export var stats: TankStats` (see src/tank.gd),
## so gameplay scripts never hardcode magic numbers.

## Hull movement speed in meters per second (WASD).
@export var move_speed: float = 6.0

## Turret head rotation speed in radians per pixel of mouse motion.
@export var turret_turn_speed: float = 0.005

## Reload cooldown in seconds: the minimum time between two shots of the
## fire action.
@export var reload_time: float = 0.8
