class_name TankAI
extends RefCounted
## Stateless world-space steering and firing decisions.

func decide(offset: Vector3, yaw_error: float, clear: bool, ready: bool, stats: OpponentStats) -> Dictionary:
	var horizontal := Vector3(offset.x, 0, offset.z)
	var distance := horizontal.length()
	var toward := horizontal.normalized()
	var move := Vector3.ZERO
	if not clear:
		# Sidestep the obstruction while closing distance; never stop behind it.
		move = (Vector3(-toward.z, 0, toward.x) + toward).normalized()
	elif distance > stats.preferred_distance:
		move = toward
	elif distance < stats.preferred_distance:
		move = -toward
	return {
		"move": move,
		"fire": clear and ready and distance <= stats.fire_range and absf(yaw_error) <= stats.aim_tolerance,
	}
