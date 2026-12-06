extends Node3D
## tanks-arena prototype.
##
## The game is built entirely by agents (see AGENTS.md): no Godot editor and
## no Blender GUI are ever used. main.tscn is pure composition: it wires the
## Arena node (src/arena.gd + data/arena_stats.tres), the player Tank
## (src/tank.tscn), the opponent tank (src/tank_opponent.tscn) and a dedicated
## Projectiles node that owns the spawned shells. This script places both
## tanks on the arena's spawn points in _ready (player on spawn point 0, the
## opponent on spawn point 1 rotated to face the player's spawn point) and
## connects the tank's fired signal to the Projectiles node.

@onready var arena: Arena = $Arena
@onready var tank: Tank = $Tank
@onready var opponent: Node3D = $OpponentTank
@onready var projectiles: Node3D = $Projectiles


func _ready() -> void:
	if arena.get_spawn_count() > 0:
		tank.global_transform = arena.get_spawn_point(0)
	if arena.get_spawn_count() > 1:
		_place_opponent()
	# The player tank emits fired(projectile) when it shoots; main owns the
	# dedicated Projectiles node the shells are added to (subsystems talk via
	# signals, nobody reaches into siblings).
	tank.fired.connect(_on_tank_fired)


## Adds a shell fired by the player tank to the Projectiles node.
func _on_tank_fired(projectile: Projectile) -> void:
	projectiles.add_child(projectile)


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
