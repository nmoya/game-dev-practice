extends SceneTree
## Headless behavioral test for the player controls (src/tank.gd + project.godot).
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_tank_controls_headless.gd
##
## It instantiates src/tank.tscn, simulates the declared input actions with
## Input.action_press(), feeds InputEventMouseMotion through the input
## pipeline, and checks that WASD moves the hull (including wall collision via
## move_and_slide) while mouse motion yaws the turret head around its local Y.
##
## Movement is view-relative (the camera rides on the turret): after yawing
## the turret with the mouse, W must drive the hull along the turret's new
## forward direction in world XZ — never the hull's fixed world direction.

const KEY_CODES := {
	"move_forward": 87,  # W
	"move_back": 83,  # S
	"move_left": 65,  # A
	"move_right": 68,  # D
}

## World-space wall layout: one wall in front of the spawn (-Z) and one to the
## tank's left (-X), so both the original heading and the yawed heading can be
## driven into a wall.
const WALL_DISTANCE := 6.0
const WALL_SIZE := Vector3(40, 2, 1)
const FLOOR_SIZE := Vector3(40, 0.2, 40)
var tank: Tank
var failures := 0
var frames := 0
var start_pos := Vector3.ZERO
var turn_pixels_90 := 0
## Hull yaw (world rotation) captured at spawn: it must never change.
var hull_yaw := 0.0
## (+X, 0, -Z) basis: local -Z is forward. Spawn forward is world -Z.
var hull_basis := Basis.IDENTITY


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	# project.godot must declare the four move actions bound to W/S/A/D.
	for action in KEY_CODES:
		check(InputMap.has_action(action), "input action declared: %s" % action)
		var key := InputEventKey.new()
		key.pressed = true
		key.keycode = KEY_CODES[action]
		key.physical_keycode = KEY_CODES[action]
		check(InputMap.event_is_action(key, action), "%s is bound to keycode %d" % [action, KEY_CODES[action]])
	# The tank scene must be wired: CharacterBody3D + TankStats + turret head.
	var packed: PackedScene = load("res://src/tank.tscn")
	tank = packed.instantiate()
	root.add_child(tank)
	check(tank is CharacterBody3D, "tank.tscn root is a CharacterBody3D (got %s)" % tank.get_class())
	check(tank.stats is TankStats, "tank has a TankStats wired via 'stats'")
	check(tank.stats != null and tank.stats.move_speed > 0.0, "stats.move_speed > 0")
	check(tank.stats != null and tank.stats.turret_turn_speed > 0.0, "stats.turret_turn_speed > 0")
	# A floor under the tank and walls in front (-Z) and to its left (-X).
	_add_static_box("Floor", Vector3(0, -0.1, 0), FLOOR_SIZE)
	_add_static_box("WallNorth", Vector3(0, 0.85, -WALL_DISTANCE), WALL_SIZE)
	var side := Vector3(WALL_SIZE.z, WALL_SIZE.y, WALL_SIZE.x)
	_add_static_box("WallWest", Vector3(-WALL_DISTANCE, 0.85, 0), side)


func _add_static_box(node_name: String, center: Vector3, size: Vector3) -> void:
	var body := StaticBody3D.new()
	body.name = node_name
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = size
	shape.shape = box
	shape.position = center
	body.add_child(shape)
	root.add_child(body)


## Feeds mouse motion through the input pipeline to yaw the turret.
func _yaw_by_mouse(pixels: float) -> void:
	var motion := InputEventMouseMotion.new()
	motion.relative = Vector2(pixels, 0.0)
	Input.parse_input_event(motion)


## World XZ movement basis implied by the current turret yaw; the hull must
## move along this basis and not along its own fixed basis.
func _view_basis() -> Basis:
	var forward := tank.get_aim_direction()
	forward.y = 0.0
	forward = forward.normalized()
	return Basis(forward.cross(Vector3.UP).normalized(), Vector3.UP, -forward)


## Checks a displacement against the expected view-relative move. `move` is
## the input-space vector: -Z = forward, +X = right.
func _check_relative_motion(label: String, delta: Vector3, yaw: float, move: Vector3) -> void:
	var view := _view_basis()
	var expected := view * move.normalized()
	check(Vector2(delta.x, delta.z).length() > 1.0,
		"%s moves the hull: %s" % [label, str(delta)])
	check(delta.x * expected.x + delta.z * expected.z > 0.0,
		"%s drives along the view direction %s (moved %s)" % [label, str(expected), str(delta)])
	check(abs(delta.normalized().z - expected.z) < 1e-2 and abs(delta.normalized().x - expected.x) < 1e-2,
		"%s displacement %s matches the view-relative direction after yaw %.3f" % [label, str(delta), yaw])
	# The bug: after turning, movement must NOT follow the hull's fixed basis.
	var hull_expected := hull_basis * move.normalized()
	var same_dir := (hull_expected - expected).length() < 1e-2
	var actual := Vector3(delta.x, 0.0, delta.z).normalized()
	check(same_dir or actual.distance_to(expected) < actual.distance_to(hull_expected),
		"%s is view-relative, not glued to the hull's fixed forward (hull %s vs view %s)" % [label, str(hull_expected), str(expected)])


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			# _ready() has run by now: the turret head must be resolved.
			check(tank.turret != null and tank.turret.name == "Turret", "turret head wired to the model's Turret node")
			start_pos = tank.global_position
			hull_basis = tank.global_basis
			hull_yaw = hull_basis.get_euler().y
			# Mouse relative motion uses integer pixels; use the nearest quarter-turn.
			turn_pixels_90 = roundi(-PI / (2.0 * tank.stats.turret_turn_speed))
			# Mouse motion must yaw the turret head; W must start hull movement.
			_yaw_by_mouse(turn_pixels_90)
			Input.action_press("move_forward")
		4:
			var expected_yaw := -turn_pixels_90 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"mouse motion rotates the turret around local Y (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
			var aim := tank.get_aim_direction()
			check(abs(aim.y) < 1e-6 and abs(aim.length() - 1.0) < 1e-6 and aim.x < -0.99,
				"aim direction is the turret forward, yaw-only: %s" % str(aim))
			# Measure only after the mouse event has been applied.
			start_pos = tank.global_position
		30:
			var p := tank.global_position
			var delta := p - start_pos
			# After a 90-degree turn the view forward points along world -X, so W
			# must drive the hull to the left (-X), NOT along its original -Z.
			_check_relative_motion("W after a 90-degree turn", delta, tank.turret.rotation.y, Vector3(0, 0, -1))
			check(abs(p.z - start_pos.z) < 0.5,
				"W no longer drives along the hull's original forward (z drift %.3f)" % (p.z - start_pos.z))
			check(abs(tank.global_basis.get_euler().y - hull_yaw) < 1e-4,
				"the hull only translates: it never rotates (yaw %.4f)" % tank.global_basis.get_euler().y)
		55:
			var p := tank.global_position
			# Wall collision: the west wall's inner face is at x=-5.5 and the hull
			# is 3 wide, so the tank must stop near x=-4.0 instead of passing through.
			check(p.x > -4.5 and p.x < -3.5, "hull collides with the wall via move_and_slide (stopped at x=%.3f)" % p.x)
		90:
			var p := tank.global_position
			check(p.x > -4.5 and p.x < -3.5, "hull stays blocked by the wall (x=%.3f)" % p.x)
			# Clear the tested wall so later strafing can travel freely.
			root.get_node("WallWest").queue_free()
			# Now: release W, turn a further 90 degrees (180 total) and press W.
			# The view forward is then world +Z, so W must move backwards relative
			# to the spawn — the original fixed-direction bug.
			Input.action_release("move_forward")
			start_pos = tank.global_position
			_yaw_by_mouse(turn_pixels_90)
			Input.action_press("move_forward")
		94:
			var expected_yaw := -2 * turn_pixels_90 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"two mouse motions yaw the turret 180 degrees (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
		120:
			var delta := tank.global_position - start_pos
			_check_relative_motion("W after a 180-degree turn", delta, tank.turret.rotation.y, Vector3(0, 0, -1))
			check(delta.z > 1.0, "W after a 180-degree turn drives the hull along world +Z (dz=%.3f)" % delta.z)
			Input.action_release("move_forward")
			start_pos = tank.global_position
			# Strafe: with the view along world +Z, D must move along the view's
			# right, which is world -X after the 180-degree yaw.
			Input.action_press("move_right")
		150:
			var delta := tank.global_position - start_pos
			_check_relative_motion("D after a 180-degree turn", delta, tank.turret.rotation.y, Vector3(1, 0, 0))
			check(delta.x < -1.0, "D after a 180-degree turn strafes along the view's right, world -X (dx=%.3f)" % delta.x)
			Input.action_release("move_right")
			_yaw_by_mouse(-turn_pixels_90)
		154:
			var expected_yaw := -turn_pixels_90 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"mouse left turns the turret back (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
			if failures == 0:
				print("all headless tank-control checks passed")
			else:
				print("%d headless tank-control checks failed" % failures)
			quit(1 if failures else 0)
			return false
	return false
