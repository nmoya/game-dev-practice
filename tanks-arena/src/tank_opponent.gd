class_name TankOpponent
extends StaticBody3D
## Stationary opponent until its movement controller is added.

signal hit(damage: float)


func _ready() -> void:
	# Preserve this exception if the root becomes a moving physics body.
	add_collision_exception_with($HullBlocker)
	$HullBlocker.add_collision_exception_with(self)
