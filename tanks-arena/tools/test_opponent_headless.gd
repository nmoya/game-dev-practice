extends SceneTree
## Headless behavioral test for the opponent tank (task #6).
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_opponent_headless.gd
##
## It loads the entry scene src/main.tscn and checks that the opponent tank
## (src/tank_opponent.tscn -> assets/models/tank_opponent.glb) is spawned by
## main.gd on the arena's second spawn point, rotated to face the player
## tank's spawn point, in a clearly different (red/rust) color than the
## player's olive tank, as an AI-controlled character without player controls — while
## the player tank stays untouched on spawn point 0.

var failures := 0
var frames := 0
var main: Node3D
var second: Node3D
var arena: Arena
var tank: Tank
var opponent: Node3D
var first_tank_transform: Transform3D


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	var packed: PackedScene = load("res://src/main.tscn")
	main = packed.instantiate()
	root.add_child(main)


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			_run_checks(main)
			first_tank_transform = tank.global_transform
			# The second scene uses the same physics world. Do not let its
			# tank overlap the first scene's newly collidable hull proxy.
			tank.set_physics_process(false)
			tank.collision_layer = 0
			tank.get_node("HullBlocker").collision_layer = 0
			opponent.set_physics_process(false)
			opponent.set("collision_layer", 0)
			opponent.get_node("HullBlocker").collision_layer = 0
			# Determinism: build a second copy of the whole scene and compare.
			var packed: PackedScene = load("res://src/main.tscn")
			second = packed.instantiate()
			root.add_child(second)
			second.get_node("OpponentTank").set_physics_process(false)
		2:
			_compare_deterministic(second)
			if failures == 0:
				print("all headless opponent-tank checks passed")
			else:
				print("%d headless opponent-tank checks failed" % failures)
			return true
	return false


func _run_checks(m: Node3D) -> void:
	arena = m.get_node("Arena") as Arena
	tank = m.get_node("Tank") as Tank
	opponent = m.get_node_or_null("OpponentTank")
	check(arena != null and arena.get_spawn_count() == 2, "arena exposes 2 spawn points")
	check(opponent != null, "main.tscn has an OpponentTank node")
	if opponent == null:
		return
	check(opponent is CharacterBody3D, "the opponent is a movable character (got %s)" % opponent.get_class())
	check(opponent is TankOpponent and opponent.has_signal("hit"), "opponent exposes the hit signal without player controls")
	check(opponent is Tank and (opponent as TankOpponent).target == tank,
		"the opponent shares tank mechanics and targets the player")

	# --- placement: spawn point 1, facing the player's spawn point ---------
	var s0 := arena.get_spawn_point(0)
	var s1 := arena.get_spawn_point(1)
	check(opponent.global_position.distance_to(s1.origin) < 0.05,
		"opponent is placed at spawn point 1 (opponent at %s, spawn at %s)" % [opponent.global_position, s1.origin])
	var to_player := (s0.origin - s1.origin).normalized()
	var forward := -opponent.global_basis.z
	check(forward.dot(to_player) > 0.99,
		"opponent faces the player tank's spawn point (forward=%s, to player=%s, dot=%.4f)"
		% [forward, to_player, forward.dot(to_player)])
	check(abs(opponent.global_position.y - s1.origin.y) < 1e-4, "opponent stays level on the ground (y=%.3f)" % opponent.global_position.y)

	# --- player tank untouched: still on spawn point 0 ----------------------
	check(tank != null and tank.global_position.distance_to(s0.origin) < 0.05,
		"the player tank is still placed at spawn point 0 (tank at %s)" % str(tank.global_position if tank else Vector3.ZERO))

	# --- model: the opponent glb's Hull/Turret nodes are present -----------
	var hull := opponent.find_child("Hull", true, false) as MeshInstance3D
	var turret := opponent.find_child("Turret", true, false)
	check(hull != null, "the opponent model has a 'Hull' mesh node")
	check(turret != null, "the opponent model keeps the 'Turret' head node addressable")
	check(opponent.find_children("*", "CollisionShape3D", true, false).size() >= 1,
		"the opponent has a hull CollisionShape3D (collidable)")

	# --- colors: clearly different from the player tank ---------------------
	var player_hull := tank.find_child("Hull", true, false) as MeshInstance3D if tank else null
	var opp_color := _hull_color(hull)
	var player_color := _hull_color(player_hull)
	check(opp_color.r > opp_color.g and opp_color.r > opp_color.b,
		"opponent hull is red/rust (albedo %s)" % str(opp_color))
	check(player_color.g > player_color.r and player_color.g > player_color.b,
		"player hull is olive (albedo %s)" % str(player_color))
	var color_dist := Vector3(opp_color.r, opp_color.g, opp_color.b).distance_to(
		Vector3(player_color.r, player_color.g, player_color.b))
	# (glTF base colors import to sRGB, which compresses the distance a bit;
	# the red-dominant vs green-dominant checks above are the main signal.)
	check(color_dist > 0.2, "opponent and player hull colors are clearly different (distance %.3f)" % color_dist)


func _hull_color(hull: MeshInstance3D) -> Color:
	if hull == null or hull.mesh == null:
		return Color.BLACK
	var mat := hull.mesh.surface_get_material(0) as StandardMaterial3D
	if mat == null:
		mat = hull.get_surface_override_material(0) as StandardMaterial3D
	return mat.albedo_color if mat != null else Color.BLACK


func _compare_deterministic(m: Node3D) -> void:
	var a := m.get_node_or_null("OpponentTank")
	var t := m.get_node_or_null("Tank")
	check(a != null and opponent != null and a.global_transform == opponent.global_transform,
		"opponent placement is identical across two builds of main.tscn")
	check(t != null and t.global_transform == first_tank_transform,
		"player tank placement is identical across two builds of main.tscn")
