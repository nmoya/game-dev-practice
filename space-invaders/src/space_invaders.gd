extends Node2D

const BULLET_SCENE = preload("res://src/bullet.tscn")
const BUILDING_SCENE = preload("res://src/building.tscn")
const INVADER_SCENE = preload("res://src/invader.tscn")
signal on_resize
@export var number_of_buildings = 5
@export var invaders_per_row = 10
@export var number_of_rows = 5

func spawn_buildings():
	var screen_size = get_viewport_rect().size
	for i in range(number_of_buildings):
		var building = BUILDING_SCENE.instantiate()
		var padding = screen_size.x / number_of_buildings
		var x_pos = padding * i + padding / 2
		building.position = Vector2(x_pos, screen_size.y - (screen_size.y * 0.30))
		$Buildings.add_child(building)
		
func spawn_invaders():
	var screen_size = get_viewport_rect().size
	var invader_size = 120
	for column in range(invaders_per_row):
		for row in range(number_of_rows):
			var invader = INVADER_SCENE.instantiate()
			var padding = (screen_size.x * 0.75) / invaders_per_row
			var x_pos = padding * column + padding / 2
			var y_pos = 75 + (screen_size.y * 0.10) * row
			invader.position = Vector2(x_pos, y_pos)
			$Invaders.add_child(invader)
			

func _ready() -> void:
	var screen_size = get_viewport_rect().size
	on_resize.emit(screen_size)
	spawn_buildings()
	spawn_invaders()


func _on_ship_fired(global_position: Vector2) -> void:
	var container = $Projectiles
	var bullet = BULLET_SCENE.instantiate()
	bullet.global_position = global_position
	container.add_child(bullet)
