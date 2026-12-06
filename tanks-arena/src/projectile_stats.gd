class_name ProjectileStats
extends Resource
## Tuning data for a projectile (tank shell): pure data, no logic.
##
## Instances are serialized as .tres under data/ (data/projectile_stats.tres)
## and wired into src/projectile.tscn via `@export var stats: ProjectileStats`
## (see src/projectile.gd), so the projectile script never hardcodes flight
## numbers.

## Flight speed in meters per second. Deliberately finite and dodgeable:
## across the ~40 m arena a shell needs on the order of a second or more to
## arrive, which gives the opponent time to dodge it.
@export var speed: float = 30.0

## Maximum travel distance in meters. The shell impacts at that point even
## when it hit nothing, so this must cover the arena's diagonal.
@export var max_range: float = 60.0

## Damage dealt to a tank hit by this projectile: when the shell's impact
## collider is a tank, that tank emits hit(damage) with this value (a future
## health component subscribes to that signal).
@export var damage: float = 25.0
