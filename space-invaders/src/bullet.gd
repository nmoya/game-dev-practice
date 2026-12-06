extends Area2D

@export var speed = 900
@export var damage_radius = 20

func _physics_process(delta: float) -> void:
	position += Vector2.UP * speed * delta
	
	if global_position.y < 0:
		queue_free()

func _on_body_entered(body: Node2D) -> void:
	if body.has_method("damage_at_global_position"):
		body.damage_at_global_position(global_position, damage_radius)
		queue_free()
