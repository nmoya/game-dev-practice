class_name BorderWarning
extends Control
## Displays the configured screen-edge warning while the player is exposed.

@export var warning_color: Color
@export var thickness: float


func _ready() -> void:
	for edge: ColorRect in [$Top, $Bottom, $Left, $Right]:
		edge.color = warning_color
	$Top.offset_bottom = thickness
	$Bottom.offset_top = -thickness
	$Left.offset_right = thickness
	$Right.offset_left = -thickness


func set_player_in_sight(in_sight: bool) -> void:
	visible = in_sight
