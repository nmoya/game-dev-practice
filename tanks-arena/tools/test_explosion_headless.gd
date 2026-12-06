extends SceneTree
## Headless behavioral test for the explosion effect on projectile impact
## (task #9): src/explosion.gd + src/explosion.tscn + src/explosion_stats.gd +
## data/explosion_stats.tres + the wiring in src/main.gd (impacted signal ->
## Explosion spawn + tank hit(damage)).
##
## Run from the tanks-arena directory after `make import`:
##
##     godot --headless --path . -s res://tools/test_explosion_headless.gd
##
## Phase A loads src/main.tscn, presses the real `fire` input action on the
## player tank and checks that the shell's wall impact spawns exactly one
## Explosion under the Explosions node at the impact position, that the
## explosion is a configured one-shot CPUParticles3D burst (amount, direction,
## color ramp, mesh from the stats resource) with the OmniLight3D flash on,
## that a wall impact does NOT emit tank hit(), and that the explosion frees
## itself once its particles finish.
## Phase B drives src/explosion.tscn directly (setup() placement + burst
## config + self-freeing).
## Phase C sends a shell at the player tank through the real tank.fired
## wiring and checks that the impact spawns an explosion at the hit point and
## that the tank emits hit(damage) with the damage from ProjectileStats.

var failures := 0
var frames := 0
var main: Node3D
var tank: Tank
var projectiles: Node3D
var explosions: Node3D
var shot: Projectile = null
var impacts: Array = []  # entries: [tag, position, normal, collider]
var hits: Array = []  # damage values received via tank.hit
var wall_explosion: Explosion = null
var direct_explosion: Explosion = null
var tank_shot: Projectile = null
var expected_damage := -1.0
var wall_flash_energy := -1.0


func check(cond: bool, msg: String) -> void:
	if cond:
		print("PASS ", msg)
	else:
		failures += 1
		print("FAIL ", msg)


func _initialize() -> void:
	# The explosion scene contract: Explosion root + wired ExplosionStats with
	# a burst amount in the 20-60 range, a CPUParticles3D child (renders on
	# the GL Compatibility Web export) and an OmniLight3D flash child.
	var packed: PackedScene = load("res://src/explosion.tscn")
	check(packed != null, "res://src/explosion.tscn loads as a PackedScene")
	var probe := packed.instantiate()
	check(probe is Explosion, "explosion.tscn root is an Explosion (Node3D), got %s" % probe.get_class())
	check(probe.stats is ExplosionStats, "explosion has an ExplosionStats wired via 'stats'")
	check(probe.find_child("Particles", true, false) is CPUParticles3D,
		"explosion.tscn has a CPUParticles3D child (Web/GL Compatibility safe)")
	check(probe.find_child("Flash", true, false) is OmniLight3D, "explosion.tscn has an OmniLight3D flash child")
	if probe.stats != null:
		check(probe.stats.amount >= 20 and probe.stats.amount <= 60,
			"stats.amount in the 20..60 one-shot burst range (got %d)" % probe.stats.amount)
		check(probe.stats.lifetime > 0.0, "stats.lifetime > 0 (got %s)" % str(probe.stats.lifetime))
		check(probe.stats.particle_mesh != null and probe.stats.color_ramp != null,
			"stats carry the particle mesh and the flash->smoke color ramp")
	probe.free()
	# The real entry scene.
	var main_packed: PackedScene = load("res://src/main.tscn")
	main = main_packed.instantiate()
	root.add_child(main)


func _physics_process(_delta: float) -> bool:
	frames += 1
	match frames:
		1:
			# This test controls every shot; prevent unrelated AI impacts.
			main.get_node("OpponentTank").set_physics_process(false)
			tank = main.get_node("Tank") as Tank
			projectiles = main.get_node("Projectiles")
			explosions = main.get_node("Explosions")
			# Keep the wall shot clear and place the player at the known
			# position used by the later incoming-shot fixture.
			main.get_node("OpponentTank").position.x = 8.0
			tank.position.z = -16.0
			check(tank != null and explosions != null, "main scene exposes Tank, Projectiles and Explosions nodes")
			var hit_sig := {}
			for s in tank.get_signal_list():
				if s["name"] == "hit":
					hit_sig = s
			check(not hit_sig.is_empty() and hit_sig["args"].size() == 1
				and hit_sig["args"][0]["type"] == TYPE_FLOAT,
				"Tank declares hit(damage) with one float argument")
			tank.hit.connect(_on_tank_hit)
			check(main.get("explosion_scene") is PackedScene, "main wires explosion_scene (res://src/explosion.tscn)")
			Input.action_press("fire")
		3:
			Input.action_release("fire")
		4:
			check(projectiles.get_child_count() == 1,
				"fire spawned exactly one projectile under the Projectiles node (got %d)" % projectiles.get_child_count())
			check(explosions.get_child_count() == 0, "no explosion before any impact")
			if projectiles.get_child_count() == 1:
				shot = projectiles.get_child(0) as Projectile
				check(shot != null, "the spawned child is a Projectile")
				if shot != null:
					shot.impacted.connect(_on_impact.bind("wall"))
		130:
			# Phase A: the first shell must have hit the far wall by now and
			# main.gd must have spawned the explosion at the impact point.
			var wall := _impacts_with_tag("wall")
			check(wall.size() >= 1, "the shell impacted the far wall (%d wall impacts)" % wall.size())
			if wall.size() >= 1:
				var pos: Vector3 = wall[0][1]
				var normal: Vector3 = wall[0][2]
				check(explosions.get_child_count() == 1,
					"the wall impact spawned exactly one Explosion under the Explosions node (got %d)" % explosions.get_child_count())
				if explosions.get_child_count() == 1:
					wall_explosion = explosions.get_child(0) as Explosion
					check(wall_explosion != null, "the spawned child is an Explosion")
					if wall_explosion != null:
						check(wall_explosion.global_position.distance_to(pos) < 0.01,
							"explosion spawned at the impact position: %s vs %s" % [str(wall_explosion.global_position), str(pos)])
						_check_burst_config(wall_explosion, normal)
						check(wall_flash_energy > 0.0,
							"the OmniLight3D flash was on at spawn (peak energy %.2f, fades over stats.light_fade_time)" % wall_flash_energy)
			check(hits.is_empty(), "a wall impact does not emit tank hit()")
			_phase_b()
		110, 111, 112, 113, 114, 115, 116, 117, 118, 119, 120, 121, 122, 123, 124, 125, 126, 127, 128, 129:
			# Record the wall explosion's flash energy right at spawn (the
			# tween fades it to 0 over stats.light_fade_time).
			if wall_flash_energy < 0.0 and explosions.get_child_count() == 1:
				var ex := explosions.get_child(0) as Explosion
				if ex != null and ex.flash != null:
					wall_flash_energy = ex.flash.light_energy
		136:
			# Phase B: the directly driven explosion is placed and configured.
			check(direct_explosion != null and is_instance_valid(direct_explosion),
				"the direct explosion is alive right after spawn")
			if direct_explosion != null and is_instance_valid(direct_explosion):
				check(direct_explosion.global_position.distance_to(Vector3(5, 1, 5)) < 0.001,
					"setup() placed the explosion at the given position: %s" % str(direct_explosion.global_position))
				_check_burst_config(direct_explosion, Vector3.UP)
			_phase_c()
		170:
			# Phase C: the shell sent at the player tank must have impacted it.
			var tank_hit := _impacts_with_tag("tankhit")
			check(tank_hit.size() == 1, "the shell fired at the player tank impacted exactly once (%d)" % tank_hit.size())
			if tank_hit.size() == 1:
				var e = tank_hit[0]
				check(is_instance_valid(e[3]) and e[3] is Tank, "impact collider is the player Tank (got %s)" % str(e[3]))
				check((e[1] as Vector3).z > -14.5 and (e[1] as Vector3).z < -13.0,
					"tank impact at the hull front face (pos=%s)" % str(e[1]))
				check((e[2] as Vector3).z > 0.9, "tank impact normal opposes the flight: %s" % str(e[2]))
				check(hits.size() == 1 and abs(hits[0] - expected_damage) < 0.001,
					"the hit tank emitted hit(damage) with the ProjectileStats damage (got %s, expected %s)"
					% [str(hits), str(expected_damage)])
				var hit_pos: Vector3 = e[1]
				var found := false
				for c in explosions.get_children():
					if c is Explosion and c.global_position.distance_to(hit_pos) < 0.01:
						found = true
				check(found, "the tank impact spawned an Explosion at the hit point")
		300:
			# Every one-shot explosion must have freed itself by now (the
			# particle burst has finished long ago).
			check(wall_explosion == null or not is_instance_valid(wall_explosion),
				"the wall explosion freed itself after its particles finished")
			check(direct_explosion == null or not is_instance_valid(direct_explosion),
				"the direct explosion freed itself after its particles finished")
			var alive := 0
			for c in explosions.get_children():
				if is_instance_valid(c):
					alive += 1
			check(alive == 0, "no Explosion is left under the Explosions node (%d alive)" % alive)
			if failures == 0:
				print("all headless explosion checks passed")
			else:
				print("%d headless explosion checks failed" % failures)
			return true
	return false


## Shared assertions on a spawned explosion's configured burst.
func _check_burst_config(explosion: Explosion, expected_normal: Vector3) -> void:
	var p := explosion.particles
	check(p != null, "explosion resolved its CPUParticles3D at particles_path")
	if p == null:
		return
	check(p.one_shot and p.emitting, "the particle burst is a one-shot that is emitting")
	check(p.amount == explosion.stats.amount,
		"particle amount comes from the stats resource (%d)" % p.amount)
	check(p.lifetime == explosion.stats.lifetime, "particle lifetime comes from the stats resource")
	check(p.direction.distance_to(expected_normal.normalized()) < 0.01,
		"burst direction follows the impact normal: %s vs %s" % [str(p.direction), str(expected_normal)])
	check(p.spread == explosion.stats.spread, "burst spread comes from the stats resource")
	check(p.color_ramp == explosion.stats.color_ramp, "flash->smoke color ramp comes from the stats resource")
	check(p.mesh == explosion.stats.particle_mesh, "particle mesh comes from the stats resource")
	check(explosion.flash != null and explosion.flash.light_color == explosion.stats.light_color
		and explosion.flash.omni_range == explosion.stats.light_range,
		"the OmniLight3D flash color/range come from the stats resource")
	check(explosion.flash != null and explosion.flash.light_energy >= 0.0
		and explosion.flash.light_energy <= explosion.stats.light_energy,
		"the flash energy is fading within [0, stats.light_energy] (%.2f)" % (explosion.flash.light_energy if explosion.flash else -1.0))


## Phase B: drive src/explosion.tscn directly at a known position/normal.
func _phase_b() -> void:
	var packed: PackedScene = load("res://src/explosion.tscn")
	direct_explosion = packed.instantiate() as Explosion
	direct_explosion.setup(Vector3(5, 1, 5), Vector3.UP)
	root.add_child(direct_explosion)


## Phase C: send a shell at the player tank through the real tank.fired
## wiring (so main.gd hooks impacted and emits hit(damage)).
func _phase_c() -> void:
	var packed: PackedScene = load("res://src/projectile.tscn")
	tank_shot = packed.instantiate() as Projectile
	expected_damage = tank_shot.stats.damage if tank_shot.stats != null else -1.0
	# From in front of the player tank (spawn point 0 at z=-16, hull front
	# face at z=-13.55) straight at it.
	tank_shot.launch(Vector3(0, 0, -1), Transform3D(Basis(), Vector3(0, 1.0, -11)))
	tank.fired.emit(tank_shot)
	tank_shot.impacted.connect(_on_impact.bind("tankhit"))


func _on_impact(position: Vector3, normal: Vector3, collider: Object, tag: String) -> void:
	impacts.append([tag, position, normal, collider])


func _on_tank_hit(damage: float) -> void:
	hits.append(damage)


func _impacts_with_tag(tag: String) -> Array:
	var out: Array = []
	for e in impacts:
		if e[0] == tag:
			out.append(e)
	return out
