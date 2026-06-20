extends Area2D

@export var speed = 900

func _physics_process(delta: float) -> void:
	position += Vector2.UP * speed * delta
	
	if global_position.y < 0:
		queue_free()
