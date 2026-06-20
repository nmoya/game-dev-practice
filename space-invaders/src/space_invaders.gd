extends Node2D

const BULLET_SCENE = preload("res://src/bullet.tscn")
signal on_resize

func _ready() -> void:
	var screen_size = get_viewport_rect().size
	on_resize.emit(screen_size)


func _on_ship_fired(global_position: Vector2) -> void:
	var container = $Projectiles
	var bullet = BULLET_SCENE.instantiate()
	bullet.global_position = global_position
	container.add_child(bullet)
