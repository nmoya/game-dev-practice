# Architecture

`src/main.ts` wires the DOM, input, Three.js rendering and Rapier. Intro, pause, overview and victory stop the simulation. Gameplay accumulates elapsed time in 1/60 s steps, capped at 100 ms per frame to bound catch-up after a stall.

## House coordinates

`src/world/domus/` is a local copy of Domus's `src/example-home/`, `plan-geometry.ts`, `three-floor-model.ts` and model-only types from `floorplan-data.ts`. The generator builds meshes and textures in memory. `src/world/house.ts` rebases floor 3 to the origin and uses Domus's 245-unit exploded spacing for the overview only. `src/world/structure.ts` adapts each local drawing scale and offset to a shared world-space stairwell. It replaces the decorative stairs, splits structural slabs and ceilings around the opening, and cuts the same opening in the floor finishes. During play each flight rises 50 units in 32 steps; the entrance is at Y = −50, bedroom at 50 and roof at 100. Overview hides ceilings and spreads levels apart while physics stays paused.

The entrance flight extends beyond the shared ceiling opening to meet the tile border at local Z = 235 (world Z = 463.85). The other two flights stay within the shaft.

On floor 4, a full-height plaster wall separates Marilia's office (Right office in Domus) from the boiler room. Both rooms face the landing.

On floor 3, +Y is up, X/Z are plan coordinates and initial forward is −Z. One unit is approximately 5 cm, based on the 16-unit dining table height. Spawn and goal are in `src/config/game.ts`. After refreshing the Domus snapshot, verify the level index, units, room names and collision tests.

Floors 3 and 4 have waist-high white railings on the hall side of the stairs and full walls opposite. The storage window spans X = 228–266 and Y = 13–43; the bedroom window spans X = 163–196 and Y = 20–43. `structure.ts` supplies their sills and lintels. The raised bed leaves a passage under the frame. `atBedFoot` in `game.ts` defines where the HUD prompts a higher jump onto the bed. `interior-finishes.ts` draws wallpaper, bathroom tiles, wicker, speaker grille and tabletop grain on canvases in the browser and uses solid colors in headless tests.

The framed prints and kitchen backsplash use WebP textures in `public/assets/`. To regenerate them, place the original `1.JPG`–`5.JPG`, `8.JPG`, `9.JPG` and `kitchen.png` in `reviews/refs/` and run `nix develop --command bash tools/paintings.sh`.

## Lighting

`src/world/lighting.ts` uses the assembled house's world transforms. Named lamp fixtures aim warm beams along their local down axis, with short-range spill for shaded lamps. Cool sky lights sit outside the casements and glazed doors. Keep the fixture and opening names in sync with Domus when refreshing the model. The motion sensor remains controlled by `house.ts`.

Gameplay fades between eight nearby beams, favoring the floor ahead of the camera. Their shadow maps are cached on layer 1 (static house meshes only); the mouse receives these shadows and casts a dynamic sun shadow. Moving a wall or light during play requires invalidating the affected shadow maps. Overview and review use brighter fill without the local beams.

## Simulation

`src/world/physics.ts` converts mesh bounds on all levels into static Rapier boxes, with a spherical character controller and explicit gravity. Thin decorations and instanced details are excluded. Boxes approximate curves and rotated furniture; add targeted proxies when designing tight routes. `src/camera/follow.ts` shortens the camera arm using a ray against the same colliders. Mouse visuals and the cheese are independent procedural meshes. The HUD points to the next landmark from `src/world/route.ts` and reports distance to that waypoint. Pickup always uses 3D distance to the cheese.

`src/world/pipes.ts` checks both torn ends in roof-local coordinates and places the outlets in the upper WC, living-floor bathroom and bedroom. The pipe scene has its own Rapier world; only the duct shell collides. Scene changes transfer the mouse and shadow, reset vertical velocity and switch camera queries to the active world. Only the bedroom AC exit unlocks pickup. `roofWaypoint` guides the climb and bathroom retries; `waypoint` guides the final approach to the cheese.

The Vite build uses relative asset paths and Rapier's embedded WebAssembly. CI checks the game separately from the Godot matrix, then uploads an artifact consumed by the shared Pages assembly job.
