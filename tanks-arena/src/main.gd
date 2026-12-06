extends Node3D
## Entry point of the tanks-arena prototype.
##
## The game is built entirely by agents (see AGENTS.md): no Godot editor and
## no Blender GUI are ever used. main.tscn is pure composition: it wires the
## Arena node (src/arena.gd + data/arena_stats.tres), the player Tank
## (src/tank.tscn) and the opponent tank (src/tank_opponent.tscn). This
## script only places both tanks on the arena's spawn points in _ready: the
## player on spawn point 0, the opponent on spawn point 1 rotated to face the
## player tank's spawn point.

@onready var arena: Arena = $Arena
@onready var tank: Tank = $Tank
@onready var opponent: Node3D = $OpponentTank


func _ready() -> void:
	if arena.get_spawn_count() > 0:
		tank.global_transform = arena.get_spawn_point(0)
	if arena.get_spawn_count() > 1:
		_place_opponent()


## Places the opponent tank on the arena's second spawn point, rotated to
## face the player tank's spawn point (yaw only — the tank stays level on
## the ground). The opponent has no controls yet (a later task adds the
## computer opponent); for now it is a static prop.
func _place_opponent() -> void:
	var spawn := arena.get_spawn_point(1)
	var player_spawn := arena.get_spawn_point(0)
	opponent.global_position = spawn.origin
	var target := player_spawn.origin
	target.y = spawn.origin.y
	opponent.look_at(target, Vector3.UP)
