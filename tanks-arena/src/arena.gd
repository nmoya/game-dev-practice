class_name Arena
extends Node3D
## Builds the arena deterministically from an ArenaStats resource in _ready:
## a ground plane sized to the arena, a fully closed perimeter of wall
## segments instanced from the wall model, and the configured inner
## obstruction walls. Every wall is wrapped in a StaticBody3D carrying a
## BoxShape3D that matches the wall model's measured size, so nothing is
## destructible and tanks collide with every wall.
##
## The spawn points are created in code as Marker3D children and exposed via
## get_spawn_point(index); main.gd places the tanks on them.

@export var stats: ArenaStats

## Wall segment size (length, height, thickness) measured from the wall model.
var _wall_size := Vector3.ZERO
## Center of the wall collision box relative to the segment's base origin.
var _wall_center := Vector3.ZERO
var _spawn_markers: Array[Marker3D] = []
var _wall_count := 0


func _ready() -> void:
	if stats == null:
		push_error("Arena: no ArenaStats resource wired via 'stats'.")
		return
	if stats.wall_scene == null:
		push_error("Arena: ArenaStats.wall_scene must reference the wall model.")
		return
	_measure_wall_model()
	_build_ground()
	_build_perimeter()
	_build_obstructions()
	_build_spawn_points()


## Number of configured spawn points (2: player tank + opponent tank).
func get_spawn_count() -> int:
	return _spawn_markers.size()


## World transform of spawn point `index` (0 = player, 1 = opponent).
func get_spawn_point(index: int) -> Transform3D:
	if index < 0 or index >= _spawn_markers.size():
		push_error("Arena: spawn point index %d out of range 0..%d." % [index, _spawn_markers.size() - 1])
		return Transform3D.IDENTITY
	return _spawn_markers[index].global_transform


## The wall segment length/height/thickness come from the model itself.
func _measure_wall_model() -> void:
	var probe := stats.wall_scene.instantiate()
	var mesh_instance := _find_mesh_instance(probe)
	if mesh_instance == null:
		push_error("Arena: the wall model has no MeshInstance3D to measure.")
	else:
		var aabb := mesh_instance.get_aabb()
		_wall_size = aabb.size
		_wall_center = aabb.position + aabb.size * 0.5
	probe.free()


func _find_mesh_instance(node: Node) -> MeshInstance3D:
	if node is MeshInstance3D:
		return node
	for child in node.get_children():
		var found := _find_mesh_instance(child)
		if found != null:
			return found
	return null


## Ground plane sized to the arena (top face at y = 0), with collision.
func _build_ground() -> void:
	var body := StaticBody3D.new()
	body.name = "Ground"
	var mesh_instance := MeshInstance3D.new()
	mesh_instance.name = "Mesh"
	var plane := PlaneMesh.new()
	plane.size = Vector2(stats.width, stats.depth)
	var material := StandardMaterial3D.new()
	material.albedo_color = stats.ground_color
	mesh_instance.mesh = plane
	mesh_instance.set_surface_override_material(0, material)
	body.add_child(mesh_instance)
	var shape := CollisionShape3D.new()
	shape.name = "Collision"
	var box := BoxShape3D.new()
	box.size = Vector3(stats.width, stats.ground_thickness, stats.depth)
	shape.shape = box
	shape.position = Vector3(0, -stats.ground_thickness * 0.5, 0)
	body.add_child(shape)
	add_child(body)


## Four wall rows close the arena: two along X (the -Z and +Z sides) and two
## along Z, yawed 90 degrees (the -X and +X sides). Wall centers sit half a
## wall thickness inside the arena edge, so every segment stands fully on
## the ground and the play area stays width x depth.
func _build_perimeter() -> void:
	var half_width := stats.width * 0.5
	var half_depth := stats.depth * 0.5
	var half_thickness := _wall_size.z * 0.5
	_add_wall_row(Vector3(0, 0, -half_depth + half_thickness), 0.0, stats.width)
	_add_wall_row(Vector3(0, 0, half_depth - half_thickness), 0.0, stats.width)
	_add_wall_row(Vector3(-half_width + half_thickness, 0, 0), PI * 0.5, stats.depth)
	_add_wall_row(Vector3(half_width - half_thickness, 0, 0), PI * 0.5, stats.depth)


## Spreads wall segments edge-to-edge along one side of the arena. When the
## side length is not a multiple of the wall length, the segments overlap
## slightly, which keeps the perimeter fully closed.
func _add_wall_row(base: Vector3, rotation_y: float, side_length: float) -> void:
	var count := int(ceil(side_length / _wall_size.x))
	var spacing := side_length / count
	var along := Vector3(cos(rotation_y), 0.0, -sin(rotation_y))
	for i in count:
		var offset := -side_length * 0.5 + (i + 0.5) * spacing
		_add_wall(base + along * offset, rotation_y)


## Inner obstruction walls at the configured positions/rotations.
func _build_obstructions() -> void:
	for obstruction in stats.obstructions:
		if obstruction != null:
			_add_wall(obstruction.position, obstruction.rotation_y)


## Spawn points as Marker3D children created in code.
func _build_spawn_points() -> void:
	var container := Node3D.new()
	container.name = "SpawnPoints"
	add_child(container)
	for i in stats.spawn_points.size():
		var marker := Marker3D.new()
		marker.name = "SpawnPoint%d" % i
		marker.transform = stats.spawn_points[i]
		container.add_child(marker)
		_spawn_markers.append(marker)


## One wall segment: the model instance wrapped in a StaticBody3D with a
## BoxShape3D matching the measured wall size, placed at `position` and
## yawed by `rotation_y`.
func _add_wall(position: Vector3, rotation_y: float) -> StaticBody3D:
	_wall_count += 1
	var body := StaticBody3D.new()
	body.name = "Wall%02d" % _wall_count
	add_child(body)
	body.transform = Transform3D(Basis(Vector3.UP, rotation_y), position)
	var model := stats.wall_scene.instantiate()
	model.name = "Model"
	body.add_child(model)
	var shape := CollisionShape3D.new()
	shape.name = "Collision"
	var box := BoxShape3D.new()
	box.size = _wall_size
	shape.shape = box
	shape.position = _wall_center
	body.add_child(shape)
	return body
