extends Node3D
## tanks-arena prototype.
##
## The game is built entirely by agents (see AGENTS.md): no Godot editor and
## no Blender GUI are ever used. main.tscn is pure composition: it wires the
## Arena node (src/arena.gd + data/arena_stats.tres), the player Tank
## (src/tank.tscn), the opponent tank (src/tank_opponent.tscn), a dedicated
## Projectiles node that owns the spawned shells, and a dedicated Explosions
## node that owns the spawned explosion effects. This script places both
## tanks on the arena's spawn points in _ready (player on spawn point 0, the
## opponent on spawn point 1 rotated to face the player's spawn point) and
## connects the tank's fired signal to the Projectiles node.
##
## Explosion handling (task #9): whenever a shell under the Projectiles node
## emits impacted(position, normal, collider), main spawns an Explosion
## (src/explosion.tscn) at the impact point under the Explosions node, and if
## the impact collider is a tank, that tank emits hit(damage) with the damage
## from the projectile's stats — all signal-based, nobody reaches into
## siblings.

@onready var arena: Arena = $Arena
@onready var tank: Tank = $Tank
signal player_in_sight(in_sight: bool)

@onready var opponent: TankOpponent = $OpponentTank
@onready var projectiles: Node3D = $Projectiles
@onready var explosions: Node3D = $Explosions
@onready var border_warning: BorderWarning = $WarningLayer/BorderWarning

## Scene spawned at a projectile's impact point (an Explosion one-shot
## particle burst + light flash, src/explosion.tscn).
@export var explosion_scene: PackedScene


func _ready() -> void:
	if arena.get_spawn_count() > 0:
		tank.global_transform = arena.get_spawn_point(0)
	if arena.get_spawn_count() > 1:
		_place_opponent()
	# The player tank emits fired(projectile) when it shoots; main owns the
	# dedicated Projectiles node the shells are added to and hooks each
	# shell's impacted signal (subsystems talk via signals, nobody reaches
	# into siblings).
	tank.fired.connect(_on_tank_fired)
	opponent.target = tank
	opponent.fired.connect(_on_tank_fired)
	opponent.player_in_sight.connect(func(in_sight: bool) -> void: player_in_sight.emit(in_sight))
	player_in_sight.connect(border_warning.set_player_in_sight)


## Adds a shell fired by the player tank to the Projectiles node and connects
## its impacted(position, normal, collider) signal, binding the damage from
## the shell's ProjectileStats.
func _on_tank_fired(projectile: Projectile) -> void:
	projectiles.add_child(projectile)
	var damage := projectile.stats.damage if projectile.stats != null else 0.0
	projectile.impacted.connect(_on_projectile_impacted.bind(damage))


## A shell impacted: spawn the one-shot Explosion at the impact point and,
## when the impact collider is a tank, have that tank emit hit(damage) so a
## future health component can subscribe.
func _on_projectile_impacted(position: Vector3, normal: Vector3, collider: Object, damage: float) -> void:
	_spawn_explosion(position, normal)
	if collider is Tank:
		(collider as Tank).hit.emit(damage)
	# The group is the small shared interface: non-player tanks expose hit
	# without main depending on their concrete scripts. Blockers are not in it.
	elif collider is Node and collider.is_in_group("tanks") and collider.has_signal("hit"):
		collider.emit_signal("hit", damage)


## Spawns an Explosion at world position `at`, bursting along the impact
## `normal`, under the dedicated Explosions node.
func _spawn_explosion(at: Vector3, normal: Vector3) -> void:
	if explosion_scene == null:
		push_error("Main: no explosion_scene wired (res://src/explosion.tscn).")
		return
	var explosion := explosion_scene.instantiate() as Explosion
	if explosion == null:
		push_error("Main: explosion_scene is not an Explosion scene.")
		return
	explosion.setup(at, normal)
	explosions.add_child(explosion)


## Places the opponent tank on the arena's second spawn point, rotated to
## face the player tank's spawn point (yaw only — the tank stays level on the
## ground).
func _place_opponent() -> void:
	var spawn := arena.get_spawn_point(1)
	var player_spawn := arena.get_spawn_point(0)
	opponent.global_position = spawn.origin
	var target := player_spawn.origin
	target.y = spawn.origin.y
	opponent.look_at(target, Vector3.UP)
