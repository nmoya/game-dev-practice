extends SceneTree
## Headless behavioral test for the third-person camera (task #10).
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_camera_headless.gd
##
## It instantiates src/tank.tscn and checks that the Camera3D mounted on the
## model's Turret node (parented under the aim node) is the viewport's active
## camera, that mouse motion yaws the whole view with the turret aim (the
## camera keeps its default orientation and looks along -Z, the aim
## direction), and that WASD hull movement carries the camera along — the
## camera stays glued above the turret.

var tank: Tank
var cam: Camera3D
var failures := 0
var frames := 0
var tank_start := Vector3.ZERO
var cam_start := Vector3.ZERO


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	var packed: PackedScene = load("res://src/tank.tscn")
	tank = packed.instantiate()
	root.add_child(tank)
	# A floor under the tank so gravity does not drop it while testing.
	var floor_body := StaticBody3D.new()
	floor_body.name = "Floor"
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(40, 0.2, 40)
	shape.shape = box
	shape.position = Vector3(0, -0.1, 0)
	floor_body.add_child(shape)
	root.add_child(floor_body)


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			# _ready() has run: the turret head must be resolved and carry the camera.
			check(tank.turret != null and tank.turret.name == "Turret", "turret head wired to the model's Turret node")
			if tank.turret == null:
				quit(1)
				return true
			cam = tank.turret.get_node_or_null("Camera3D")
			check(cam != null, "the turret has a Camera3D child (got %s)" % str(cam))
			if cam == null:
				quit(1)
				return true
			check(cam.current, "the turret camera sets current = true")
			check(root.get_camera_3d() == cam, "the turret camera is the viewport's active camera (got %s)" % str(root.get_camera_3d()))
			# Mouse right must yaw the whole view with the aim; W starts hull movement.
			var motion := InputEventMouseMotion.new()
			motion.relative = Vector2(200.0, 0.0)
			Input.parse_input_event(motion)
		4:
			if cam == null:
				return true
			var expected_yaw := -200.0 * tank.stats.turret_turn_speed
			check(abs(tank.turret.rotation.y - expected_yaw) < 1e-6,
				"mouse motion yaws the turret (yaw=%.4f, expected %.4f)" % [tank.turret.rotation.y, expected_yaw])
			# The camera keeps its default orientation: its global basis equals the
			# turret's, so its -Z IS the aim direction.
			check(cam.global_basis.x.is_equal_approx(tank.turret.global_basis.x)
				and cam.global_basis.z.is_equal_approx(tank.turret.global_basis.z),
				"camera keeps default orientation and inherits the turret yaw (no extra rotation)")
			var cam_forward := -cam.global_basis.z
			var aim := tank.get_aim_direction()
			check(cam_forward.is_equal_approx(aim),
				"camera looks along the aim direction: %s vs %s" % [str(cam_forward), str(aim)])
			check(abs(cam.global_basis.z.y) < 1e-6 and cam.global_basis.y.is_equal_approx(Vector3.UP),
				"view stays level (yaw only, no pitch/roll): up=%s" % str(cam.global_basis.y))
			tank_start = tank.global_position
			cam_start = cam.global_position
			Input.action_press("move_forward")
		30:
			if cam == null:
				return true
			var tank_delta := tank.global_position - tank_start
			var cam_delta := cam.global_position - cam_start
			check(tank_delta.z < -1.0, "W (move_forward) moves the hull forward: %s" % str(tank.global_position))
			check(cam_delta.is_equal_approx(tank_delta),
				"camera moves together with the hull (cam delta %s vs tank delta %s)" % [str(cam_delta), str(tank_delta)])
			# The camera stays glued above/behind the turret (local (0, 2.8, 1.0)).
			var off := cam.global_position - tank.turret.global_position
			check(abs(off.y - 2.8) < 1e-3, "camera stays 2.8 above the turret (dy=%.4f)" % off.y)
			check(abs(Vector2(off.x, off.z).length() - 1.0) < 1e-3,
				"camera stays 1.0 behind the turret pivot (horizontal dist=%.4f)" % Vector2(off.x, off.z).length())
			Input.action_release("move_forward")
		31:
			if failures == 0:
				print("all headless camera checks passed")
			else:
				print("%d headless camera checks failed" % failures)
			quit(1 if failures else 0)
			return true
	return false
