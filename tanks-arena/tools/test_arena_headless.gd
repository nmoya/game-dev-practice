extends SceneTree
## Headless behavioral test for the arena generator (src/arena.gd + data/arena_stats.tres).
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_arena_headless.gd
##
## It loads the entry scene src/main.tscn and checks that the Arena built
## itself deterministically from data/arena_stats.tres: a ground plane sized
## to the arena, a fully closed perimeter of wall segments (each one a
## StaticBody3D with a BoxShape3D matching the wall model), the configured
## inner obstruction walls, and two spawn points on opposite sides facing
## each other — with the player tank placed on spawn point 0 by main.gd.

var failures := 0
var frames := 0
var stats: ArenaStats
var main: Node3D
var arena: Arena
var tank: Tank
var wall_size := Vector3.ZERO
var second: Node3D


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	stats = load("res://data/arena_stats.tres")
	check(stats is ArenaStats, "data/arena_stats.tres loads as an ArenaStats resource")
	check(stats != null and stats.wall_scene != null, "stats.wall_scene references the wall model PackedScene")
	check(stats != null and stats.width >= 20.0 and stats.depth >= 20.0,
		"arena is big enough for two ~5 m tanks (%s x %s m)" % [stats.width, stats.depth])
	check(stats != null and stats.spawn_points.size() == 2, "two spawn points configured (player + opponent)")
	check(stats != null and stats.obstructions.size() >= 3, "inner obstructions configured (%d)" % stats.obstructions.size())
	# Measure the wall model the same way the arena does.
	var probe := stats.wall_scene.instantiate()
	var mesh := _first_mesh_instance(probe)
	check(mesh != null, "the wall model has a MeshInstance3D to measure")
	if mesh != null:
		wall_size = mesh.get_aabb().size
	check(wall_size.x > 0.0 and wall_size.y > 0.0 and wall_size.z > 0.0,
		"wall model size measured from the model: %s" % str(wall_size))
	probe.free()
	var packed: PackedScene = load("res://src/main.tscn")
	main = packed.instantiate()
	root.add_child(main)


func _first_mesh_instance(node: Node) -> MeshInstance3D:
	if node is MeshInstance3D:
		return node
	for child in node.get_children():
		var found := _first_mesh_instance(child)
		if found != null:
			return found
	return null


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			_run_checks(main)
			# Determinism: build a second copy of the whole scene and compare.
			var packed: PackedScene = load("res://src/main.tscn")
			second = packed.instantiate()
			root.add_child(second)
		2:
			_compare_deterministic(second)
			if failures == 0:
				print("all headless arena checks passed")
			else:
				print("%d headless arena checks failed" % failures)
			return true
	return false


func _run_checks(m: Node3D) -> void:
	arena = m.get_node("Arena") as Arena
	tank = m.get_node("Tank") as Tank
	check(arena is Arena, "main.tscn has an Arena node (got %s)" % str(m.get_node("Arena").get_class()))
	check(arena != null and arena.stats == stats, "Arena.stats is data/arena_stats.tres wired via @export")
	check(arena != null and arena.get_spawn_count() == 2, "arena exposes 2 spawn points (got %d)" % arena.get_spawn_count())

	# --- spawn points: opposite sides, facing each other -------------------
	var s0 := arena.get_spawn_point(0)
	var s1 := arena.get_spawn_point(1)
	check(_inside(s0.origin) and _inside(s1.origin), "spawn points are inside the arena: %s / %s" % [s0.origin, s1.origin])
	var f0 := -s0.basis.z
	var f1 := -s1.basis.z
	check(f0.dot(f1) < -0.99, "spawn points face each other (f0=%s f1=%s)" % [f0, f1])
	check(f0.dot(s1.origin - s0.origin) > 0.0 and f1.dot(s0.origin - s1.origin) > 0.0,
		"each spawn point faces the other spawn point")
	check(s0.origin.distance_to(s1.origin) >= 10.0, "spawn points are on opposite sides (distance %.1f m)" % s0.origin.distance_to(s1.origin))
	var markers := arena.find_children("*", "Marker3D", true, false)
	check(markers.size() == 2, "two Marker3D spawn children created in code (got %d)" % markers.size())

	# --- ground -------------------------------------------------------------
	check(m.get_node_or_null("Ground") == null, "main scene has no duplicate legacy ground")
	var ground := arena.get_node_or_null("Ground") as StaticBody3D
	check(ground != null, "arena builds a Ground StaticBody3D")
	if ground != null:
		var mesh := ground.get_node("Mesh") as MeshInstance3D
		var plane := mesh.mesh as PlaneMesh
		check(plane != null and abs(plane.size.x - stats.width) < 1e-4 and abs(plane.size.y - stats.depth) < 1e-4,
			"ground plane sized to the arena %s x %s (got %s)" % [stats.width, stats.depth, plane.size if plane else Vector2.ZERO])
		var gbox := (ground.get_node("Collision").shape) as BoxShape3D
		check(gbox != null and abs(gbox.size.x - stats.width) < 1e-4 and abs(gbox.size.z - stats.depth) < 1e-4,
			"ground has a collision box matching the arena size")

	# --- walls: count, collision, model --------------------------------------
	var walls: Array[StaticBody3D] = []
	for c in arena.get_children():
		if c is StaticBody3D and c.name != "Ground":
			walls.append(c as StaticBody3D)
	var per_side_x := int(ceil(stats.width / wall_size.x))
	var per_side_z := int(ceil(stats.depth / wall_size.x))
	var expected := 2 * per_side_x + 2 * per_side_z + stats.obstructions.size()
	check(walls.size() == expected, "wall count = perimeter (%d) + obstructions (%d) = %d (got %d)"
		% [2 * per_side_x + 2 * per_side_z, stats.obstructions.size(), expected, walls.size()])
	var all_collide := true
	var all_have_model := true
	for w in walls:
		var shapes := w.find_children("*", "CollisionShape3D", true, false)
		if shapes.size() != 1 or not (shapes[0].shape is BoxShape3D) \
				or (shapes[0].shape as BoxShape3D).size.distance_to(wall_size) > 1e-4:
			all_collide = false
		if w.find_children("*", "MeshInstance3D", true, false).is_empty():
			all_have_model = false
	check(all_collide, "every wall is a StaticBody3D with one BoxShape3D matching the wall model size %s" % str(wall_size))
	check(all_have_model, "every wall instances the wall model mesh")

	# --- perimeter fully closed ---------------------------------------------
	var half_w := stats.width * 0.5
	var half_d := stats.depth * 0.5
	var t := wall_size.z * 0.5
	var closed := true
	var x := -half_w
	while x <= half_w + 1e-9:
		if not _covered(walls, Vector3(x, 1.0, -half_d + t)) or not _covered(walls, Vector3(x, 1.0, half_d - t)):
			closed = false
		x += 0.25
	var z := -half_d
	while z <= half_d + 1e-9:
		if not _covered(walls, Vector3(-half_w + t, 1.0, z)) or not _covered(walls, Vector3(half_w - t, 1.0, z)):
			closed = false
		z += 0.25
	check(closed, "perimeter walls fully close the arena (no gap along any side)")

	# --- obstructions at the configured positions/rotations ------------------
	var all_obs := true
	for o in stats.obstructions:
		var found := false
		for w in walls:
			if w.global_position.distance_to(o.position) < 1e-4 \
					and abs(wrapf(w.global_transform.basis.get_euler().y - o.rotation_y, -PI, PI)) < 1e-4:
				found = true
		if not found:
			all_obs = false
	check(all_obs, "every configured obstruction wall is built at its position + Y rotation")

	# --- spawn line stays clear ----------------------------------------------
	var line_clear := true
	var seg := s1.origin - s0.origin
	var steps: int = max(1, int(seg.length() / 0.25))
	for i in steps + 1:
		var p: Vector3 = s0.origin + seg * (i / float(steps))
		if _covered(walls, Vector3(p.x, 1.0, p.z)):
			line_clear = false
	check(line_clear, "no wall blocks the straight line between the two spawn points")

	# --- player tank placed at spawn point 0 by main.gd ----------------------
	check(tank != null and tank.global_position.distance_to(s0.origin) < 0.05,
		"main.gd placed the player tank at spawn point 0 (tank at %s, spawn at %s)" % [tank.global_position, s0.origin])
	check(tank != null and abs(wrapf(tank.global_transform.basis.get_euler().y - s0.basis.get_euler().y, -PI, PI)) < 1e-4,
		"the player tank keeps the spawn point 0 orientation (yaw %.4f)" % tank.global_transform.basis.get_euler().y)


func _inside(p: Vector3) -> bool:
	return abs(p.y) < 1e-4 and abs(p.x) < stats.width * 0.5 and abs(p.z) < stats.depth * 0.5


## True when world point `p` lies inside some wall's collision box.
func _covered(walls: Array[StaticBody3D], p: Vector3) -> bool:
	for w in walls:
		var local: Vector3 = w.global_transform.affine_inverse() * p
		if abs(local.x) <= wall_size.x * 0.5 + 1e-4 and abs(local.z) <= wall_size.z * 0.5 + 1e-4 \
				and local.y >= -1e-4 and local.y <= wall_size.y + 1e-4:
			return true
	return false


func _wall_signature(m: Node3D) -> Array:
	var a := m.get_node("Arena") as Arena
	var sigs: Array = []
	for c in a.get_children():
		if c is StaticBody3D and c.name != "Ground":
			sigs.append("%s|%.6f" % [str(c.global_position), c.global_transform.basis.get_euler().y])
	sigs.sort()
	return sigs


func _compare_deterministic(m: Node3D) -> void:
	var a := m.get_node("Arena") as Arena
	check(a.get_spawn_count() == arena.get_spawn_count()
		and a.get_spawn_point(0) == arena.get_spawn_point(0)
		and a.get_spawn_point(1) == arena.get_spawn_point(1),
		"spawn points are identical across two builds")
	var s1 := _wall_signature(main)
	var s2 := _wall_signature(m)
	check(s1 == s2, "arena builds deterministically (%d walls, identical layout on a second instance)" % s2.size())
