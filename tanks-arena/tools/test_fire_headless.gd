extends SceneTree
## Headless behavioral test for the fire mechanic (task #8): src/tank.gd +
## src/projectile.gd + src/projectile.tscn + data/projectile_stats.tres + the
## fire input action in project.godot.
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_fire_headless.gd
##
## Phase A loads src/main.tscn, presses the real `fire` input action on the
## player tank and checks that a Projectile spawns at the barrel-tip muzzle
## along the turret's aim direction under the Projectiles node, flies at the
## finite data-driven speed (not instant — across the ~40 m arena the flight
## takes about a second), is rate-limited by the reload cooldown, and impacts
## the far perimeter wall with impacted(position, normal, collider) before
## freeing itself.
## Phase B drives src/projectile.tscn directly to check impact on the ground,
## on the opponent tank, and at max range (collider == null).

var failures := 0
var frames := 0
var main: Node3D
var tank: Tank
var projectiles: Node3D
var muzzle_pos := Vector3.ZERO
var aim := Vector3.ZERO
var shot: Projectile = null
var impacts: Array = []  # entries: [tag, position, normal, collider]
var traveled_at_spawn := -1.0
var phase_b_shots: Array[Projectile] = []


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	# The fire action must be declared in project.godot and bound to the left
	# mouse button.
	check(InputMap.has_action("fire"), "input action declared: fire")
	var mb := InputEventMouseButton.new()
	mb.button_index = MOUSE_BUTTON_LEFT
	mb.pressed = true
	check(InputMap.event_is_action(mb, "fire"), "fire is bound to the left mouse button (InputEventMouseButton button_index 1)")
	# The projectile scene contract: Projectile root + wired ProjectileStats
	# with a finite, dodgeable speed.
	var packed: PackedScene = load("res://src/projectile.tscn")
	check(packed != null, "res://src/projectile.tscn loads as a PackedScene")
	var probe := packed.instantiate()
	check(probe is Projectile, "projectile.tscn root is a Projectile (CharacterBody3D), got %s" % probe.get_class())
	check(probe.stats is ProjectileStats, "projectile has a ProjectileStats wired via 'stats'")
	check(probe.stats != null and probe.stats.speed > 0.0, "stats.speed > 0 (finite speed)")
	check(probe.stats != null and probe.stats.max_range > 0.0, "stats.max_range > 0")
	var arena_stats: ArenaStats = load("res://data/arena_stats.tres")
	if probe.stats != null:
		var flight_time: float = arena_stats.width / probe.stats.speed
		check(flight_time >= 1.0,
			"dodgeable: a shell crosses the %.0f m arena in %.2f s at %.1f m/s (>= 1 s)"
			% [arena_stats.width, flight_time, probe.stats.speed])
		check(probe.stats.max_range >= arena_stats.width, "max_range covers the arena")
	check(probe.find_children("*", "CollisionShape3D", true, false).size() >= 1,
		"projectile.tscn carries a CollisionShape3D (collides with walls/ground/tanks)")
	probe.free()
	# The real entry scene.
	var main_packed: PackedScene = load("res://src/main.tscn")
	main = main_packed.instantiate()
	root.add_child(main)


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			# Keep the target stationary and prevent unrelated AI shots.
			main.get_node("OpponentTank").set_physics_process(false)
			tank = main.get_node("Tank") as Tank
			projectiles = main.get_node("Projectiles")
			# Keep the wall test's firing lane clear now that shells can hit
			# the opponent at muzzle height; phase B restores its spawn.
			main.get_node("OpponentTank").position.x = 8.0
			main.get_node("OpponentTank").position.z = 16.0
			check(tank != null and tank.stats != null, "player tank has TankStats wired via 'stats'")
			check(tank.stats != null and tank.stats.reload_time > 0.0, "stats.reload_time > 0 (reload cooldown from data)")
			check(tank.projectile_scene != null, "tank.projectile_scene wired (res://src/projectile.tscn)")
			check(tank.muzzle != null and tank.muzzle.name == "Muzzle", "muzzle marker resolved at muzzle_path")
			var barrel := tank.get_node_or_null("Model/Turret/Barrel") as Node3D
			check(barrel != null, "the model's Barrel node stays addressable")
			aim = tank.get_aim_direction()
			muzzle_pos = tank.muzzle.global_position
			if barrel != null:
				var ahead := (muzzle_pos - barrel.global_position).dot(aim)
				check(ahead > 1.0, "muzzle marker sits at the barrel tip, ahead of the Barrel node along the aim (%.2f m)" % ahead)
			check(muzzle_pos.distance_to(tank.global_position) > 2.0,
				"muzzle is outside the hull, so the spawn does not self-collide (dist %.2f m)" % muzzle_pos.distance_to(tank.global_position))
			check(abs(aim.y) < 1e-6 and abs(aim.length() - 1.0) < 1e-6, "aim direction is the turret forward, unit and yaw-only: %s" % str(aim))
			Input.action_press("fire")
		3:
			Input.action_release("fire")
		4:
			check(projectiles.get_child_count() == 1,
				"fire spawned exactly one projectile under the Projectiles node (got %d)" % projectiles.get_child_count())
			if projectiles.get_child_count() == 1:
				shot = projectiles.get_child(0) as Projectile
				shot.impacted.connect(_on_impact.bind("wall"))
				check(shot != null, "the spawned child is a Projectile")
				if shot != null:
					check(shot._spawn_transform.origin.distance_to(muzzle_pos) < 0.01,
						"projectile spawned at the muzzle: %s vs %s" % [str(shot._spawn_transform.origin), str(muzzle_pos)])
					check(shot.global_position.distance_to(muzzle_pos) <= shot.stats.speed * 2.0 / 60.0 + 0.05,
						"projectile is still at the muzzle right after spawn (pos=%s, muzzle=%s)" % [str(shot.global_position), str(muzzle_pos)])
					check(shot.direction.dot(aim) > 0.999,
						"projectile flies along the turret aim direction: %s vs %s" % [str(shot.direction), str(aim)])
					check((-shot.global_basis.z).dot(shot.direction) > 0.999,
						"projectile model tip (local -Z) is aligned with the flight direction")
					check(shot._traveled < 1.0 and shot.global_position.distance_to(muzzle_pos) < 1.0,
						"projectile is NOT instant: barely moved right after spawn (traveled %.3f m)" % shot._traveled)
					traveled_at_spawn = shot._traveled
		5:
			# Immediately pressing fire again must be blocked by the cooldown.
			Input.action_press("fire")
		7:
			Input.action_release("fire")
		8:
			check(projectiles.get_child_count() == 1,
				"reload cooldown blocks an immediate second shot (count=%d)" % projectiles.get_child_count())
		34:
			if shot != null and is_instance_valid(shot):
				var dt := 30.0 / 60.0
				var moved := shot._traveled - traveled_at_spawn
				var expected := shot.stats.speed * dt
				check(abs(moved - expected) < 1.5,
					"constant finite speed: traveled %.2f m in %.2f s (expected ~%.2f m at %.1f m/s)"
					% [moved, dt, expected, shot.stats.speed])
		56:
			# The reload cooldown (0.8 s) has long expired by now.
			Input.action_press("fire")
		58:
			Input.action_release("fire")
		59:
			check(projectiles.get_child_count() == 2,
				"after the reload cooldown a second shot is allowed (count=%d)" % projectiles.get_child_count())
			for c in projectiles.get_children():
				if c != shot and c is Projectile:
					(c as Projectile).impacted.connect(_on_impact.bind("wall2"))
		150:
			# The enlarged arena puts the far wall about 68 m from the muzzle.
			var wall_impacts := _impacts_with_tag("wall")
			check(wall_impacts.size() >= 1, "the shell impacted the far wall and emitted impacted() (%d wall impacts)" % wall_impacts.size())
			for e in wall_impacts:
				var pos: Vector3 = e[1]
				var normal: Vector3 = e[2]
				var collider: Object = e[3]
				check(is_instance_valid(collider) and collider is StaticBody3D, "impact collider is the wall StaticBody3D (got %s)" % str(collider))
				check(normal.dot(-aim) > 0.9, "impact normal opposes the flight direction: %s" % str(normal))
				check(pos.z > 19.0, "impact happened at the far perimeter wall (pos=%s)" % str(pos))
			check(shot == null or not is_instance_valid(shot), "the impacted projectile freed itself")
			main.get_node("OpponentTank").position.x = 0.0
			_phase_b()
		200:
			var ground := _impacts_with_tag("ground")
			check(ground.size() == 1, "shell dropped on the ground emitted impacted() exactly once (%d)" % ground.size())
			if ground.size() == 1:
				var e = ground[0]
				check(is_instance_valid(e[3]) and e[3] is StaticBody3D, "ground impact collider is a StaticBody3D (got %s)" % str(e[3]))
				check((e[2] as Vector3).y > 0.9, "ground impact normal points up: %s" % str(e[2]))
				check((e[1] as Vector3).y < 0.5, "ground impact happened at the ground surface (pos=%s)" % str(e[1]))
			var tank_hit := _impacts_with_tag("tank")
			check(tank_hit.size() == 1, "shell fired at the opponent tank emitted impacted() exactly once (%d)" % tank_hit.size())
			if tank_hit.size() == 1:
				var e = tank_hit[0]
				check(is_instance_valid(e[3]) and (e[3] as Node).name == "OpponentTank",
					"impact collider is the opponent tank (got %s)" % str(e[3]))
				check((e[2] as Vector3).z < -0.9, "tank impact normal opposes the flight: %s" % str(e[2]))
				check((e[1] as Vector3).z > 13.0 and (e[1] as Vector3).z < 14.0,
					"tank impact at the opponent hull front face (pos=%s)" % str(e[1]))
			var ranged := _impacts_with_tag("range")
			check(ranged.size() == 1, "a shell that hits nothing impacts at max range (%d)" % ranged.size())
			if ranged.size() == 1:
				var e = ranged[0]
				check(e[3] == null, "max-range impact has collider == null (hand-off without a hit)")
				check((e[2] as Vector3).dot(Vector3(-1, 0, 0)) > 0.9, "max-range impact normal is -direction: %s" % str(e[2]))
				check((e[1] as Vector3).x > -5.6 and (e[1] as Vector3).x < -4.4,
					"max-range impact at ~5 m along the flight (pos=%s)" % str(e[1]))
			var all_freed := true
			for p in phase_b_shots:
				if is_instance_valid(p):
					all_freed = false
			check(all_freed, "every impacted projectile freed itself")
			var wall2 := _impacts_with_tag("wall2")
			check(wall2.size() >= 1, "the second (post-cooldown) shell also impacted the wall (%d)" % wall2.size())
			if failures == 0:
				print("all headless fire-mechanic checks passed")
			else:
				print("%d headless fire-mechanic checks failed" % failures)
			return true
	return false


## Phase B: drive src/projectile.tscn directly at the ground, the opponent
## tank and max range, away from the phase-A flight line.
func _phase_b() -> void:
	_spawn_shot(Vector3(10.0, 3.0, -10.0), Vector3.DOWN, 20.0, 100.0, "ground")
	_spawn_shot(Vector3(0.0, 1.0, 10.0), Vector3(0, 0, 1), 20.0, 100.0, "tank")
	_spawn_shot(Vector3(-10.0, 5.0, -10.0), Vector3(1, 0, 0), 20.0, 5.0, "range")


func _spawn_shot(from: Vector3, dir: Vector3, speed: float, max_range: float, tag: String) -> Projectile:
	var packed: PackedScene = load("res://src/projectile.tscn")
	var p := packed.instantiate() as Projectile
	var s := ProjectileStats.new()
	s.speed = speed
	s.max_range = max_range
	p.stats = s
	# Same contract as the tank: launch() before the projectile enters the
	# tree, so _ready() applies the spawn transform.
	p.launch(dir, Transform3D(Basis(), from))
	root.add_child(p)
	p.impacted.connect(_on_impact.bind(tag))
	phase_b_shots.append(p)
	return p


func _on_impact(position: Vector3, normal: Vector3, collider: Object, tag: String) -> void:
	impacts.append([tag, position, normal, collider])


func _impacts_with_tag(tag: String) -> Array:
	var out: Array = []
	for e in impacts:
		if e[0] == tag:
			out.append(e)
	return out
