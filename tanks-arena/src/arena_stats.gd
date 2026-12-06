class_name ArenaStats
extends Resource
## Tuning data for the arena: pure data, no logic.
##
## Instances are serialized as .tres under data/ (data/arena_stats.tres) and
## wired into src/main.tscn via `@export var stats: ArenaStats` on the Arena
## node (src/arena.gd), so the whole arena layout is data-driven: size,
## obstruction layout and spawn points all come from the resource, while the
## wall segment length/height/thickness are measured from the wall model at
## runtime (never hardcoded in code).

## Wall segment model instanced for every wall (perimeter + obstructions),
## e.g. res://assets/models/wall.glb.
@export var wall_scene: PackedScene

## Arena width along X in meters (outer extent of the walled arena; the
## ground plane is sized to width x depth).
@export var width: float = 40.0

## Arena depth along Z in meters (outer extent of the walled arena).
@export var depth: float = 40.0

## Inner obstruction walls placed around the middle of the arena as cover.
@export var obstructions: Array[WallPlacement] = []

## Spawn points: index 0 is the player tank, index 1 is reserved for the
## opponent tank (next task). They sit on opposite sides of the arena and
## face each other.
@export var spawn_points: Array[Transform3D] = []

## Thickness of the ground slab in meters; its top face sits at y = 0.
@export var ground_thickness: float = 0.2

## Albedo color of the ground plane.
@export var ground_color: Color = Color(0.3, 0.31, 0.27, 1)
