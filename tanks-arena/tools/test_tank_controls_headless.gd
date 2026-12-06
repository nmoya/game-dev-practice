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

const KEY_CODES := {
	"move_forward": 87,  # W
	"move_back": 83,  # S
	"move_left": 65,  # A
	"move_right": 68,  # D
}

var tank: Tank
var failures := 0
var frames := 0
var start_pos := Vector3.ZERO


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
	# A floor under the tank and a wall in front of it (z < 0) to test collisions.
	_add_static_box("Floor", Vector3(0, -0.1, 0), Vector3(40, 0.2, 40))
	_add_static_box("Wall", Vector3(0, 0.85, -6), Vector3(40, 2, 1))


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


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			# _ready() has run by now: the turret head must be resolved.
			check(tank.turret != null and tank.turret.name == "Turret", "turret head wired to the model's Turret node")
			start_pos = tank.global_position
			# Mouse motion must yaw the turret head; W must start hull movement.
			var motion := InputEventMouseMotion.new()
			motion.relative = Vector2(200.0, 0.0)
			Input.parse_input_event(motion)
			Input.action_press("move_forward")
		4:
			var expected_yaw := -200.0 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"mouse motion rotates the turret around local Y (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
			var aim := tank.get_aim_direction()
			check(abs(aim.y) < 1e-6 and abs(aim.length() - 1.0) < 1e-6 and aim.z < 0.0,
				"aim direction is the turret forward, yaw-only: %s" % str(aim))
		30:
			var p := tank.global_position
			check(p.z < start_pos.z - 1.0, "W (move_forward) moves the hull forward: %s" % str(p))
			check(abs(p.x - start_pos.x) < 0.01, "no sideways drift while moving forward: %s" % str(p))
		90:
			var p := tank.global_position
			# The wall's front face is at z=-5.5 and the hull is 4.9 deep, so the
			# tank must stop near z=-3.05 instead of passing through the wall.
			check(p.z > -3.5 and p.z < -2.5, "hull collides with the wall via move_and_slide (stopped at z=%.3f)" % p.z)
			Input.action_release("move_forward")
			Input.action_press("move_right")
			var motion := InputEventMouseMotion.new()
			motion.relative = Vector2(-100.0, 0.0)
			Input.parse_input_event(motion)
		120:
			var p := tank.global_position
			check(p.x > start_pos.x + 1.0, "D (move_right) moves the hull to the right: %s" % str(p))
			var expected_yaw := -200.0 * tank.stats.turret_turn_speed + 100.0 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"mouse left turns the turret back (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
			Input.action_release("move_right")
		121:
			if failures == 0:
				print("all headless tank-control checks passed")
			else:
				print("%d headless tank-control checks failed" % failures)
			return true
	return false
