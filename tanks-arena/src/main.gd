extends Node3D
## Entry point of the tanks-arena prototype.
##
## The game is built entirely by agents (see AGENTS.md): no Godot editor and
## no Blender GUI are ever used. main.tscn is pure composition: it wires the
## Arena node (src/arena.gd + data/arena_stats.tres) and the player Tank
## (src/tank.tscn). This script only places the player tank on the arena's
## first spawn point in _ready; the second spawn point is reserved for the
## opponent tank (next task).

@onready var arena: Arena = $Arena
@onready var tank: Tank = $Tank


func _ready() -> void:
	if arena.get_spawn_count() > 0:
		tank.global_transform = arena.get_spawn_point(0)
