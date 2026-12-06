extends SceneTree

var failures := 0
var impacts: Array = []
var hits: Array = []


func check(ok: bool, message: String) -> void:
	print("%s %s" % ["PASS" if ok else "FAIL", message])
	if not ok:
		failures += 1


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var main := (load("res://src/main.tscn") as PackedScene).instantiate()
	root.add_child(main)
	var player := main.get_node("Tank") as Tank
	var opponent := main.get_node("OpponentTank") as PhysicsBody3D
	# The first scenario measures a player driving into a stationary tank.
	opponent.set_physics_process(false)
	player.global_transform = Transform3D(Basis(), Vector3(0, 0, 6))
	opponent.global_transform = Transform3D(Basis(), Vector3(0, 0, -6))
	await physics_frame
	Input.action_press("move_forward")
	var closest := INF
	for i in range(180):
		await physics_frame
		closest = minf(closest, player.global_position.z - opponent.global_position.z)
	Input.action_release("move_forward")
	check(closest >= 4.85 and closest < 5.2, "player drives into opponent without overlapping: %s" % closest)

	# Fire through the actual tank -> main -> projectile signal path.
	player.global_transform = Transform3D(Basis(), Vector3(0, 0, 6))
	player.velocity = Vector3.ZERO
	var target := opponent.global_position
	target.y = player.turret.global_position.y
	player.turret.look_at(target, Vector3.UP)
	await physics_frame
	opponent.hit.connect(func(damage: float) -> void: hits.append(damage))
	player.fired.connect(func(p: Projectile) -> void:
		p.impacted.connect(func(_pos: Vector3, _normal: Vector3, collider: Object) -> void: impacts.append(collider))
	)
	var stats := load("res://data/projectile_stats.tres") as ProjectileStats
	var expected := stats.damage
	player._fire()
	for i in range(90):
		await physics_frame
	check(impacts.size() == 1 and impacts[0] == opponent, "shell impacts opponent root exactly once: %s" % str(impacts))
	check(hits.size() == 1 and is_equal_approx(hits[0], expected), "main forwards projectile damage to opponent hit: %s" % str(hits))
	main.queue_free()
	await process_frame

	# Two genuine moving CharacterBody3D tanks, not a static stand-in. Both
	# move toward one another; the blockers must stop each direction.
	var packed := load("res://src/tank.tscn") as PackedScene
	var a := packed.instantiate() as Tank
	var b := packed.instantiate() as Tank
	root.add_child(a)
	root.add_child(b)
	a.set_physics_process(false)
	b.set_physics_process(false)
	a.global_position = Vector3(0, 5, 6)
	b.global_position = Vector3(0, 5, -6)
	await physics_frame
	var min_gap := INF
	var start_a := a.global_position.z
	var start_b := b.global_position.z
	for i in range(180):
		a.velocity = Vector3(0, 0, -4)
		b.velocity = Vector3(0, 0, 4)
		a.move_and_slide()
		b.move_and_slide()
		min_gap = minf(min_gap, a.global_position.z - b.global_position.z)
		await physics_frame
	check(a.global_position.z < start_a - 1 and b.global_position.z > start_b + 1, "both character tanks move")
	check(min_gap >= 4.85 and min_gap < 5.2, "moving tanks block each other without overlap: %s" % min_gap)
	a.queue_free()
	b.queue_free()
	await process_frame
	quit(1 if failures else 0)
