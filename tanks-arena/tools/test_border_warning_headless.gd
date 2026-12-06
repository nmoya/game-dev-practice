extends SceneTree

var failures := 0


func check(ok: bool, message: String) -> void:
	print("%s %s" % ["PASS" if ok else "FAIL", message])
	if not ok:
		failures += 1


func _initialize() -> void:
	_run.call_deferred()


func _run() -> void:
	var main := (load("res://src/main.tscn") as PackedScene).instantiate()
	root.add_child(main)
	var enemy: TankOpponent = main.get_node("OpponentTank")
	enemy.set_physics_process(false)
	var warning: BorderWarning = main.get_node("WarningLayer/BorderWarning")
	check(not warning.visible, "warning starts hidden")
	check(warning.mouse_filter == Control.MOUSE_FILTER_IGNORE, "warning does not block input")
	for edge: ColorRect in [warning.get_node("Top"), warning.get_node("Bottom"), warning.get_node("Left"), warning.get_node("Right")]:
		check(edge.color == warning.warning_color, "edge uses configured color and alpha")
	check(warning.get_node("Top").offset_bottom == warning.thickness, "top thickness configured")
	check(warning.get_node("Bottom").offset_top == -warning.thickness, "bottom thickness configured")
	check(warning.get_node("Left").offset_right == warning.thickness, "left thickness configured")
	check(warning.get_node("Right").offset_left == -warning.thickness, "right thickness configured")
	enemy.player_in_sight.emit(true)
	check(warning.visible, "sighting shows warning")
	enemy.player_in_sight.emit(false)
	check(not warning.visible, "lost sight hides warning")
	enemy.player_in_sight.emit(true)
	check(warning.visible, "warning returns on a new sighting")
	main.queue_free()
	await process_frame
	quit(1 if failures else 0)
