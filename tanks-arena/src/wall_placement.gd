class_name WallPlacement
extends Resource
## Placement of one inner obstruction wall segment: pure data, no logic.
##
## Instances are serialized as sub-resources inside data/arena_stats.tres
## (the obstructions list) and consumed by src/arena.gd, which instances the
## wall model at `position` and yaws it by `rotation_y` around the vertical
## (Y) axis.

## Center of the wall segment on the ground plane (meters, arena-local).
@export var position: Vector3

## Rotation around the Y axis in radians (0 = wall length along +X,
## PI/2 = wall length along Z).
@export var rotation_y: float
