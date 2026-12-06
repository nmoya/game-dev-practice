class_name TankOpponent
extends Tank
## Physics and scene glue for the pure decision logic.

signal player_in_sight(in_sight: bool)

var target: Tank
var ai := TankAI.new()
var _in_sight := false


func _input(_event: InputEvent) -> void:
	pass


func _physics_process(delta: float) -> void:
	if stats == null or turret == null or not is_instance_valid(target):
		ai.reset_engagement()
		return
	var tuning := stats as OpponentStats
	if tuning == null:
		ai.reset_engagement()
		return
	var from := turret.global_position
	var to := target.global_position
	to.y = from.y
	var query := PhysicsRayQueryParameters3D.create(from, to, 1)
	var clear := get_world_3d().direct_space_state.intersect_ray(query).is_empty()
	if clear != _in_sight:
		_in_sight = clear
		player_in_sight.emit(clear)
	var offset := to - from
	var desired_yaw := atan2(-offset.x, -offset.z)
	var yaw_error := wrapf(desired_yaw - turret.global_rotation.y, -PI, PI)
	var decision := ai.decide(offset, yaw_error, clear, _cooldown_left <= 0, tuning, delta)
	turret.rotate_y(clampf(yaw_error, -tuning.turret_turn_speed * delta, tuning.turret_turn_speed * delta))
	var world_move: Vector3 = decision.move
	var local_move := global_basis.inverse() * world_move
	_drive(local_move, delta)
	if decision.fire:
		_fire()
