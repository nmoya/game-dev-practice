extends StaticBody2D

@export var color := Color(0.2, 0.9, 0.25)
@export var width = 200

var polygons: Array[PackedVector2Array] = []

func _ready() -> void:
	polygons = [_make_initial_polygon()]
	rebuild_geometry()


func _make_initial_polygon() -> PackedVector2Array:
	return PackedVector2Array([
		Vector2(-100, -40),
		Vector2(100, -40),
		Vector2(100, 40),
		Vector2(35, 40),
		Vector2(25, 10),
		Vector2(-25, 10),
		Vector2(-35, 40),
		Vector2(-100, 40),
	])


func rebuild_geometry() -> void:
	_clear_generated_geometry()

	var visuals := _get_or_create_visuals_container()

	for index in range(polygons.size()):
		var polygon := polygons[index]

		var visual := Polygon2D.new()
		visual.name = "Polygon2D%d" % index
		visual.polygon = polygon
		visual.color = color
		visuals.add_child(visual)

		var collision := CollisionPolygon2D.new()
		collision.name = "CollisionPolygon2D%d" % index
		collision.polygon = polygon
		add_child(collision)


func _get_or_create_visuals_container() -> Node2D:
	var visuals := get_node_or_null("Visuals") as Node2D
	if visuals != null:
		return visuals

	visuals = Node2D.new()
	visuals.name = "Visuals"
	add_child(visuals)
	return visuals


func _clear_generated_geometry() -> void:
	var visuals := get_node_or_null("Visuals")
	if visuals != null:
		for child in visuals.get_children():
			child.queue_free()

	for child in get_children():
		if child is CollisionPolygon2D:
			child.queue_free()

func make_circle_polygon(center: Vector2, radius: float, sides := 18) -> PackedVector2Array:
	var points := PackedVector2Array()
	for i in range(sides):
		var angle := TAU * float(i) / float(sides)
		points.append(center + Vector2(cos(angle), sin(angle)) * radius)
	return points

func damage_at_global_position(global_hit: Vector2, radius: float) -> void:
	var local_hit := to_local(global_hit)
	var crater := make_circle_polygon(local_hit, radius)
	var next_polygons: Array[PackedVector2Array] = []
	for polygon in polygons:
		var clipped := Geometry2D.clip_polygons(polygon, crater)
		for result in clipped:
			if result.size() >= 3:
				next_polygons.append(result)
	polygons = next_polygons
	rebuild_geometry()
