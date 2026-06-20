extends CharacterBody2D

const SPEED = 1000
const shots_per_second = 3
var fire_cooldown = 0
signal fired(position: Vector2)

func size() -> Vector2:
	var mesh_instance := $MeshInstance2D
	var mesh_size = mesh_instance.mesh.get_aabb().size
	return Vector2(mesh_size.x, mesh_size.y)

func handle_fire(delta):
	fire_cooldown = maxf(fire_cooldown - delta, 0.0)
	if Input.is_action_pressed("shoot") and fire_cooldown == 0.0:
		fired.emit($Muzzle.global_position)
		fire_cooldown = 1.0 / shots_per_second

func handle_movement(delta):
	var direction := Input.get_axis("move_left", "move_right")
	if direction:
		velocity.x = direction * SPEED
	else:
		velocity.x = move_toward(velocity.x, 0, SPEED)
	move_and_slide()
	var half_ship = size().x / 2
	var screen_width = get_viewport_rect().size.x
	position.x = clampf(position.x, half_ship, screen_width - half_ship)

func _physics_process(delta: float) -> void:
	handle_movement(delta)
	handle_fire(delta)


func _space_invaders_on_resize(viewport: Vector2) -> void:
	position = Vector2(viewport.x / 2, viewport.y - (viewport.y * 0.1))
