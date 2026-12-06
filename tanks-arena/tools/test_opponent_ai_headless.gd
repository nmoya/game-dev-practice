extends SceneTree

var failures := 0
var shots := 0
var sightings: Array[bool] = []


func check(ok: bool, message: String) -> void:
	print("%s %s" % ["PASS" if ok else "FAIL", message])
	if not ok:
		failures += 1


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var stats := (load("res://data/opponent_stats.tres") as OpponentStats).duplicate() as OpponentStats
	var ai := TankAI.new()
	var offset := Vector3(0, 0, -30)
	stats.fire_delay_min = 0.5
	stats.fire_delay_max = 0.5
	check(ai.decide(offset, 0, true, true, stats, 0.1).move.z < 0, "approaches from outside preferred distance")
	check(not ai.decide(offset, 0, true, true, stats, 0.4).fire, "does not fire before fixed delay")
	check(ai.decide(offset, 0, true, true, stats, 0.1).fire, "fires after fixed delay")
	check(not ai.decide(offset, 0, true, false, stats, 0.1).fire, "reload prevents fire")
	check(not ai.decide(offset * 2, 0, true, true, stats, 0.1).fire, "range prevents fire")
	check(ai.decide(offset, 0, true, true, stats, 0.0).fire, "cooldown and range do not restart engagement")
	check(not ai.decide(offset, 0, false, true, stats, 0.1).fire, "blocked sight prevents fire")
	check(not ai.decide(offset, 0, true, true, stats, 0.1).fire, "sight reacquisition restarts delay")
	check(not ai.decide(offset, 1, true, true, stats, 0.1).fire, "misalignment prevents fire")
	check(not ai.decide(offset, 0, true, true, stats, 0.1).fire, "realignment restarts delay")
	check(ai.decide(offset, 0, true, true, stats, 0.5).fire, "fires after realignment delay")

	stats.fire_delay_min = 0.2
	stats.fire_delay_max = 0.9
	var random := RandomNumberGenerator.new()
	random.seed = 12345
	var expected := RandomNumberGenerator.new()
	expected.seed = 12345
	ai = TankAI.new(random)
	var samples: Array[float] = []
	for i in range(12):
		var delay := expected.randf_range(stats.fire_delay_min, stats.fire_delay_max)
		samples.append(delay)
		ai.decide(offset, 0, false, true, stats, 0.0)
		check(not ai.decide(offset, 0, true, true, stats, 0.0).fire, "engagement %d starts waiting" % i)
		check(not ai.decide(offset, 0, true, true, stats, delay - 0.0001).fire, "engagement %d waits for sampled delay" % i)
		check(ai.decide(offset, 0, true, true, stats, 0.0002).fire, "engagement %d fires within sampled range" % i)
	check(samples.min() >= stats.fire_delay_min and samples.max() <= stats.fire_delay_max and samples.min() < samples.max(), "seeded engagements sample varying delays in range")

	var world := Node3D.new()
	root.add_child(world)
	var player := (load("res://src/tank.tscn") as PackedScene).instantiate() as Tank
	var enemy := (load("res://src/tank_opponent.tscn") as PackedScene).instantiate() as TankOpponent
	world.add_child(player)
	world.add_child(enemy)
	player.set_physics_process(false)
	player.global_position = Vector3(0, 5, -30)
	enemy.global_position = Vector3(0, 5, 0)
	enemy.target = player
	enemy.fired.connect(func(p: Projectile) -> void:
		shots += 1
		p.free()
	)
	enemy.player_in_sight.connect(func(value: bool) -> void: sightings.append(value))
	var wall := StaticBody3D.new()
	var shape := CollisionShape3D.new()
	var box := BoxShape3D.new()
	box.size = Vector3(6, 8, 1)
	shape.shape = box
	wall.add_child(shape)
	world.add_child(wall)
	wall.global_position = Vector3(0, 6, -15)
	await physics_frame
	for i in range(10):
		await physics_frame
	check(shots == 0, "wall blocks shooting")
	for i in range(50):
		await physics_frame
	check(enemy.global_position.x > 1, "opponent sidesteps obstruction")
	for i in range(300):
		await physics_frame
	check(sightings.has(true), "opponent finds line of sight")
	check(shots > 0, "opponent aims and fires after repositioning")
	world.queue_free()
	await process_frame
	quit(1 if failures else 0)
