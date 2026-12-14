# Architecture

`src/main.ts` wires the DOM, input, Three.js rendering and Rapier. Intro, pause, overview and victory stop the simulation. Gameplay accumulates elapsed time in 1/60 s steps, capped at 100 ms per frame to bound catch-up after a stall.

## House coordinates

`src/world/domus/` is a local copy of Domus's `src/example-home/`, `plan-geometry.ts`, `three-floor-model.ts` and model-only types from `floorplan-data.ts`. The generator builds meshes and textures in memory. `src/world/house.ts` rebases floor 3 to the origin and uses Domus's 245-unit exploded spacing for the overview only. Each other floor has its own drawing scale and offset. Do not use the overview separation as a physical staircase rise.

On floor 3, +Y is up, X/Z are plan coordinates and initial forward is −Z. One unit is approximately 5 cm, based on the 16-unit dining table height. Spawn and goal are in `src/config/game.ts`. After refreshing the Domus snapshot, verify the level index, units, room names and collision tests.

## Simulation

`src/world/physics.ts` converts active mesh bounds into static Rapier boxes, with a spherical character controller and explicit gravity. Thin decorations and instanced details are excluded. Boxes approximate curves and rotated furniture; add targeted proxies when designing tight routes. `src/camera/follow.ts` shortens the camera arm using a ray against the same colliders. Mouse visuals and the cheese are independent procedural meshes. The HUD uses straight-line distance, not pathfinding.

The Vite build uses relative asset paths and Rapier's embedded WebAssembly. CI checks the game separately from the Godot matrix, then uploads an artifact consumed by the shared Pages assembly job.
