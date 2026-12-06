class_name Projectile
extends CharacterBody3D
## A non-instant tank shell.
##
## The shell is launched from the barrel tip along the turret's aim direction
## and flies at a constant finite speed (data-driven, so the opponent has time
## to dodge it) until it collides with a wall, the ground or a tank, or until
## it has traveled its max range. On impact it emits
## impacted(position, normal, collider) and frees itself — main.gd subscribes
## to that signal and spawns the Explosion effect at the impact point.
##
## All tuning (speed, max range) comes from the wired ProjectileStats
## resource, never constants.

signal impacted(position: Vector3, normal: Vector3, collider: Object)

## Flight direction, set by launch() before the projectile enters the tree.
var direction: Vector3 = Vector3.FORWARD

## World transform to take once inside the tree (set by launch()).
var _spawn_transform := Transform3D.IDENTITY

@export var stats: ProjectileStats

## Distance traveled since launch, in meters.
var _traveled: float


func _ready() -> void:
	if stats == null:
		push_error("Projectile: no ProjectileStats resource wired via 'stats'.")
	# The shell flies ballistically, not grounded: it must not snap to floors.
	motion_mode = MOTION_MODE_FLOATING
	# Apply the spawn placement now that the projectile is inside the tree
	# (global_transform is not readable before that), and point the model's
	# tip (local -Z) along the flight direction.
	global_transform = _spawn_transform
	# Point the model's tip (local -Z) along the flight direction. A perfectly
	# vertical flight keeps the spawn basis (looking_at is undefined for
	# colinear up vectors).
	if direction != Vector3.ZERO and abs(direction.y) < 1.0:
		global_transform.basis = Basis.looking_at(direction, Vector3.UP)


## Launches the shell from world transform `from` along `dir` (the turret's
## aim direction). Called before the projectile enters the tree; the spawn
## placement is applied in _ready().
func launch(dir: Vector3, from: Transform3D) -> void:
	if dir.length_squared() > 0:
		direction = dir.normalized()
	_spawn_transform = from


func _physics_process(delta: float) -> void:
	if stats == null:
		return
	# Constant finite speed along the spawn direction: no gravity, no drag.
	velocity = direction * stats.speed
	var collided := move_and_slide()
	_traveled += velocity.length() * delta
	if collided:
		var hit := get_last_slide_collision()
		_impact(hit.get_position(), hit.get_normal(), hit.get_collider())
	elif _traveled >= stats.max_range:
		# Max range reached without hitting anything: still hand off cleanly.
		_impact(global_position, -direction, null)


## Emits the impact signal exactly once and frees the shell.
func _impact(position: Vector3, normal: Vector3, collider: Object) -> void:
	impacted.emit(position, normal, collider)
	queue_free()
