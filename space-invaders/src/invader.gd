extends CharacterBody2D

func move_to(new_position: Vector2):
	position = new_position

func damage_at_global_position(global_hit: Vector2, radius: float) -> void:
	queue_free()
