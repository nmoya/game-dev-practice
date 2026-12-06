class_name Explosion
extends Node3D
## One-shot explosion effect spawned at a projectile's impact point.
##
## The scene (src/explosion.tscn) is pure composition: a CPUParticles3D child
## ("Particles") carrying the burst and an OmniLight3D child ("Flash") for the
## brief light flash. This script configures both from the wired
## ExplosionStats resource (amount, lifetime, spread, colors, light flash) —
## no tuning numbers live here — points the burst cone along the impact
## normal, emits the one-shot burst and frees itself once the particles have
## finished.
##
## CPUParticles3D is used on purpose: it simulates and renders on every
## renderer, including the GL Compatibility renderer of the Web export
## (`make check`).

@export var stats: ExplosionStats

## Path to the CPUParticles3D child carrying the particle burst.
@export var particles_path: NodePath

## Path to the OmniLight3D child used for the brief light flash.
@export var light_path: NodePath

var particles: CPUParticles3D
var flash: OmniLight3D

## Impact placement, set by setup() before the explosion enters the tree.
var _at := Vector3.ZERO
var _normal := Vector3.UP


## Places the explosion at world position `at`, bursting along `normal` (the
## impact surface normal). Called before the explosion enters the tree, the
## same contract as Projectile.launch().
func setup(at: Vector3, normal: Vector3) -> void:
	_at = at
	if normal != Vector3.ZERO:
		_normal = normal.normalized()


func _ready() -> void:
	if stats == null:
		push_error("Explosion: no ExplosionStats resource wired via 'stats'.")
		queue_free()
		return
	if not particles_path.is_empty():
		particles = get_node_or_null(particles_path) as CPUParticles3D
	if particles == null:
		push_error("Explosion: no CPUParticles3D found at particles_path '%s'." % str(particles_path))
		queue_free()
		return
	if not light_path.is_empty():
		flash = get_node_or_null(light_path) as OmniLight3D
	# Apply the impact placement now that the explosion is inside the tree
	# (global_position is not settable before that), like Projectile._ready.
	global_position = _at
	_configure_particles()
	_configure_flash()
	# Free the explosion once the one-shot burst has finished.
	particles.finished.connect(_on_particles_finished)
	# Emit the whole burst right now (the scene keeps emitting = false until
	# the burst is fully configured from the stats resource).
	particles.emitting = true


## Configures the particle burst entirely from the ExplosionStats resource.
func _configure_particles() -> void:
	particles.amount = stats.amount
	particles.lifetime = stats.lifetime
	particles.one_shot = true
	particles.explosiveness = stats.explosiveness
	particles.emission_shape = CPUParticles3D.EMISSION_SHAPE_SPHERE
	particles.emission_sphere_radius = stats.emission_radius
	# The burst cone follows the impact normal. The node itself is never
	# rotated, so local space is world space here.
	particles.direction = _normal
	particles.spread = stats.spread
	particles.gravity = Vector3(0, -stats.gravity, 0)
	particles.initial_velocity_min = stats.initial_velocity
	particles.initial_velocity_max = stats.initial_velocity
	particles.scale_amount_min = stats.particle_scale
	particles.scale_amount_max = stats.particle_scale
	particles.mesh = stats.particle_mesh
	# Orange/yellow flash fading to smoke, from the data resource.
	particles.color_ramp = stats.color_ramp


## Configures the brief OmniLight3D flash and fades it out again.
func _configure_flash() -> void:
	if flash == null:
		return
	flash.light_color = stats.light_color
	flash.light_energy = stats.light_energy
	flash.omni_range = stats.light_range
	var tween := create_tween()
	tween.tween_property(flash, "light_energy", 0.0, stats.light_fade_time)


## The one-shot burst is over: free the explosion.
func _on_particles_finished() -> void:
	queue_free()
