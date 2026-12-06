class_name Tank
extends CharacterBody3D
## Player-controlled tank.
##
## WASD (the move_* input actions declared in project.godot) drives the whole
## hull with CharacterBody3D physics (move_and_slide), so the tank collides
## with walls. Mouse motion rotates the turret head — the model's "Turret"
## node — around its local Y axis; the turret's forward direction (-Z) is the
## aiming direction.
##
## All tuning values come from the wired TankStats resource, never constants.

@export var stats: TankStats

## Path to the rotating turret head inside the model instance; the head's
## local -Z is the aim direction.
@export var turret_path: NodePath

var turret: Node3D


func _ready() -> void:
	if stats == null:
		push_error("Tank: no TankStats resource wired via 'stats'.")
	if not turret_path.is_empty():
		turret = get_node_or_null(turret_path)
	if turret == null:
		push_error("Tank: no turret head found at turret_path '%s'." % str(turret_path))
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
	# Hull-relative movement: the hull's local -Z is its forward direction.
	var direction := basis * move.normalized()
	velocity.x = direction.x * stats.move_speed
	velocity.z = direction.z * stats.move_speed
	velocity.y -= ProjectSettings.get_setting("physics/3d/default_gravity") * delta
	move_and_slide()


## Aiming direction: where the turret head currently points (its -Z).
func get_aim_direction() -> Vector3:
	if turret != null:
		return -turret.global_basis.z
	return -global_basis.z
