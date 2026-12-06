class_name TankAI
extends RefCounted
## World-space steering and firing decisions with per-engagement reaction time.

var rng: RandomNumberGenerator
var _acquired := false
var _reaction_time := 0.0
var _fire_delay := 0.0


func _init(random: RandomNumberGenerator = null) -> void:
	rng = random if random != null else RandomNumberGenerator.new()


func reset_engagement() -> void:
	_acquired = false
	_reaction_time = 0.0


func decide(offset: Vector3, yaw_error: float, clear: bool, ready: bool, stats: OpponentStats, delta: float) -> Dictionary:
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
	var aimed := clear and absf(yaw_error) <= stats.aim_tolerance
	if not aimed:
		reset_engagement()
	elif not _acquired:
		_acquired = true
		_reaction_time = 0.0
		_fire_delay = rng.randf_range(stats.fire_delay_min, stats.fire_delay_max)
	else:
		_reaction_time += maxf(delta, 0.0)
	return {
		"move": move,
		"fire": aimed and ready and distance <= stats.fire_range and _reaction_time >= _fire_delay,
	}
