class_name ExplosionStats
extends Resource
## Tuning data for the one-shot explosion effect (src/explosion.gd): pure
## data, no logic.
##
## Instances are serialized as .tres under data/ (data/explosion_stats.tres)
## and wired into src/explosion.tscn via `@export var stats: ExplosionStats`
## (see src/explosion.gd), so the explosion script never hardcodes effect
## numbers — amount, lifetime, spread, colors and the light flash all come
## from this resource.

## Number of particles in the one-shot burst (20-60 reads as a solid flash).
@export var amount: int = 48

## Particle lifetime in seconds; the explosion frees itself once the burst
## has finished (CPUParticles3D.finished).
@export var lifetime: float = 0.9

## Fraction of the burst emitted instantly (1.0 = a single flash).
@export var explosiveness: float = 1.0

## Half-angle of the burst cone in degrees, around the impact normal.
@export var spread: float = 80.0

## Radius of the sphere the particles emit from (around the impact point).
@export var emission_radius: float = 0.3

## Initial particle speed in meters per second.
@export var initial_velocity: float = 9.0

## Downward acceleration applied to the particles (m/s^2).
@export var gravity: float = 14.0

## Scale multiplier applied to the particle mesh.
@export var particle_scale: float = 1.0

## Mesh drawn for each particle (a small low-poly sphere sub-resource in the
## .tres). CPUParticles3D renders this on every renderer, including the GL
## Compatibility renderer of the Web export.
@export var particle_mesh: Mesh

## Color over the particle lifetime: orange/yellow flash fading to smoke.
@export var color_ramp: Gradient

## Peak energy of the brief OmniLight3D flash.
@export var light_energy: float = 5.0

## Color of the OmniLight3D flash.
@export var light_color: Color = Color(1, 0.65, 0.25, 1)

## Range of the OmniLight3D flash in meters.
@export var light_range: float = 9.0

## Seconds over which the light flash fades out again.
@export var light_fade_time: float = 0.35
