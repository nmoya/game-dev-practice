class_name Tank
extends CharacterBody3D
## Player-controlled tank.
##
## WASD (the move_* input actions declared in project.godot) drives the whole
## hull with CharacterBody3D physics (move_and_slide), so the tank collides
## with walls. Mouse motion rotates the turret head — the model's "Turret"
## node — around its local Y axis; the turret's forward direction (-Z) is the
## aiming direction and the camera's view direction (the camera rides on the
## turret). Movement is view-relative: forward/back/strafe are derived from the
## turret's yaw, so W always drives where the camera looks. Pressing the fire
## action (left mouse button, declared in project.godot) launches a projectile
## from the barrel-tip muzzle marker along that aim direction; the tank emits
## fired(projectile) and main.gd adds the shell to the scene's dedicated
## Projectiles node.
##
## All tuning values come from the wired TankStats resource, never constants.

signal fired(projectile: Projectile)

## Emitted when this tank is hit by a projectile, carrying the damage from the
## projectile's stats resource. A future health component subscribes to this
## signal (per AGENTS.md: a tank emits hit(damage), subscribers react); there
## is no health UI yet.
signal hit(damage: float)

@export var stats: TankStats

## Path to the rotating turret head inside the model instance; the head's
## local -Z is the aim direction.
@export var turret_path: NodePath

## Scene spawned at the muzzle when the fire action is pressed.
@export var projectile_scene: PackedScene

## Path to the muzzle marker at the end of the model's Barrel node; shells
## spawn at its global position.
@export var muzzle_path: NodePath

var turret: Node3D
var muzzle: Node3D

## Seconds until the next shot is allowed (reload cooldown from TankStats).
var _cooldown_left: float


func _ready() -> void:
	# Character bodies need the other tank's static proxy, but not their own.
	add_collision_exception_with($HullBlocker)
	$HullBlocker.add_collision_exception_with(self)
	if stats == null:
		push_error("Tank: no TankStats resource wired via 'stats'.")
	if not turret_path.is_empty():
		turret = get_node_or_null(turret_path)
	if turret == null:
		push_error("Tank: no turret head found at turret_path '%s'." % str(turret_path))
	if not muzzle_path.is_empty():
		muzzle = get_node_or_null(muzzle_path)
	if muzzle == null:
		push_error("Tank: no muzzle marker found at muzzle_path '%s'." % str(muzzle_path))
	# Local prototype: capture the mouse so relative motion keeps streaming in.
	Input.mouse_mode = Input.MOUSE_MODE_CAPTURED


func _input(event: InputEvent) -> void:
	if event is InputEventMouseMotion and turret != null and stats != null:
		# Mouse right (positive relative.x) turns the head right (negative Y
		# rotation, since +Y is up): the barrel follows the mouse.
		turret.rotate_y(-event.relative.x * stats.turret_turn_speed)


func _physics_process(delta: float) -> void:
	if stats == null:
		return
	var move := Vector3.ZERO
	if Input.is_action_pressed("move_forward"):
		move.z -= 1.0
	if Input.is_action_pressed("move_back"):
		move.z += 1.0
	if Input.is_action_pressed("move_left"):
		move.x -= 1.0
	if Input.is_action_pressed("move_right"):
		move.x += 1.0
	# The camera rides on the turret; convert player input to world space.
	var move_basis := _movement_basis()
	var direction := move_basis * move.normalized()
	_drive(direction, delta)
	# Fire mechanic: the fire action launches a shell from the muzzle along the
	# turret's aim direction, rate-limited by the reload cooldown.
	if Input.is_action_just_pressed("fire") and _cooldown_left <= 0:
		_fire()


func _drive(direction: Vector3, delta: float) -> void:
	# Both player and opponent provide a world-space movement direction.
	velocity.x = direction.x * stats.move_speed
	velocity.z = direction.z * stats.move_speed
	velocity.y -= ProjectSettings.get_setting("physics/3d/default_gravity") * delta
	move_and_slide()
	if _cooldown_left > 0:
		_cooldown_left -= delta


## Yaw-only movement basis: the turret's global X/Z axes flattened onto the XZ
## plane, so the basis' -Z is the view/aim direction and W drives that way.
## Falls back to the hull basis when no turret is wired.
func _movement_basis() -> Basis:
	var source := turret.global_basis if turret != null else global_basis
	var forward := -source.z
	forward.y = 0.0
	if forward.is_zero_approx():
		return Basis.IDENTITY
	forward = forward.normalized()
	var right := forward.cross(Vector3.UP).normalized()
	return Basis(right, Vector3.UP, -forward)


## Aiming direction: where the turret head currently points (its -Z).
func get_aim_direction() -> Vector3:
	if turret != null:
		return -turret.global_basis.z
	return -global_basis.z


## Spawns a projectile at the muzzle marker, aimed along the turret's current
## aim direction, and emits fired(projectile) so the scene (main.gd) can add
## the shell under its dedicated Projectiles node — the tank never reaches
## into siblings.
func _fire() -> void:
	if stats == null or projectile_scene == null or muzzle == null:
		push_error("Tank: cannot fire (stats / projectile_scene / muzzle not wired).")
		return
	var projectile := projectile_scene.instantiate() as Projectile
	if projectile == null:
		push_error("Tank: projectile_scene is not a Projectile scene.")
		return
	projectile.launch(get_aim_direction(), muzzle.global_transform)
	_cooldown_left = stats.reload_time
	fired.emit(projectile)
