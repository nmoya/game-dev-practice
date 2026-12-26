# Architecture

`src/main.ts` wires the DOM, input, Three.js rendering and Rapier. Intro, pause, overview and victory stop the simulation. Gameplay accumulates elapsed time in 1/60 s steps, capped at 100 ms per frame to bound catch-up after a stall.

## House coordinates

`src/world/domus/` is a local copy of Domus's `src/example-home/`, `plan-geometry.ts`, `three-floor-model.ts` and model-only types from `floorplan-data.ts`. The generator builds meshes and textures in memory. `src/world/house.ts` rebases floor 3 to the origin and uses Domus's 245-unit exploded spacing for the overview only. `src/world/structure.ts` adapts each local drawing scale and offset to a shared world-space stairwell. It replaces the decorative stairs, splits structural slabs and ceilings around the opening, and cuts the same opening in the floor finishes. During play each flight rises 50 units in 32 steps; the entrance is at Y = −50, bedroom at 50 and roof at 100. Overview hides ceilings and spreads levels apart while physics stays paused.

The entrance flight extends beyond the shared ceiling opening to meet the tile border at local Z = 235 (world Z = 463.85). The other two flights stay within the shaft.

On floor 4, a full-height plaster wall separates Marilia's office (Right office in Domus) from the boiler room. Both rooms face the landing.

On floor 3, +Y is up, X/Z are plan coordinates and initial forward is −Z. One unit is approximately 5 cm, based on the 16-unit dining table height. Spawn and goal are in `src/config/game.ts`. After refreshing the Domus snapshot, verify the level index, units, room names and collision tests.

Floors 3 and 4 have waist-high white railings on the hall side of the stairs and full walls opposite. The storage window spans X = 228–266 and Y = 13–43; the bedroom window spans X = 163–196 and Y = 20–43. `structure.ts` supplies their sills and lintels. The raised bed leaves a passage under the frame but exceeds the mouse's normal jump height.

`surface-materials.ts` caches deterministic color and relief textures by finish and materials by finish and tint. Treat shared materials and maps as read-only. `finishBox` projects UVs at plan scale after placement and sizing, running wood grain along the longer face dimension. Floor polygons and flush threshold strips share plan-space UVs. `interior-finishes.ts` uses data textures for glazed tiles and cached browser canvases for wallpaper, wicker, speaker grille and tabletop grain, with solid colors for canvas finishes in headless tests.

The framed prints and kitchen backsplash use WebP textures in `public/assets/`. To regenerate them, place the original `1.JPG`–`5.JPG`, `8.JPG`, `9.JPG` and `kitchen.png` in `reviews/refs/` and run `nix develop --command bash tools/paintings.sh`.

`trim.ts` fits casings and thresholds to the structural openings and uses floor-local wall runs for skirting. It batches finished boards by material per level. Meshes marked `userData.decorative` are excluded from Rapier, camera clearance and the floor-contact bake because their combined bounds can span multiple rooms.

## Lighting

`src/world/lighting.ts` uses the assembled house's world transforms. Named lamp fixtures aim warm beams along their local down axis, with short-range spill for shaded lamps. Cool sky lights sit outside the casements and glazed doors. Keep the fixture and opening names in sync with Domus when refreshing the model. The motion sensor remains controlled by `house.ts`.

Gameplay fades between eight nearby beams, favoring the floor ahead of the camera. Their shadow maps are cached on layer 1 (static house meshes only); the mouse receives these shadows and casts a dynamic sun shadow. Moving a wall or light during play requires invalidating the affected shadow maps. Overview and review use brighter fill and a higher sun without the local beams. Review keeps sun shadows on the isolated floor; the exploded overview disables shadow maps.

`src/world/house-renderer.ts` uses a procedural room environment for indirect light and reflections. A single screen pass samples nearby surfaces in view space from the house depth buffer, applying bounded contact occlusion before tone mapping. `floor-contacts.ts` bakes soft footprints from low static mesh bounds at startup, one texture channel per level. Sampling by world X/Z and current level height keeps furniture grounded even when the occluder is offscreen or the floors are spread apart. Play, overview and review captures share this path. Without floating-point color attachments the house renders directly with the fixture, hemisphere and sun lights. The pipe scene renders separately.

## Simulation

`src/world/physics.ts` converts mesh bounds on all levels into static Rapier boxes, with a spherical character controller and explicit gravity. Thin decorations and instanced details are excluded. Boxes approximate curves and rotated furniture; add targeted proxies when designing tight routes. `src/camera/follow.ts` shortens the camera arm using a ray against the same colliders. Mouse visuals and the cheese are independent procedural meshes. The HUD pairs a fixed objective with a clue from `src/ui/hint.ts` based on height, active scene and pickup availability. Pickup always uses 3D distance to the cheese.

`src/world/pipes.ts` checks both torn ends in roof-local coordinates and places the outlets in the upper WC, living-floor bathroom and bedroom. The pipe scene has its own Rapier world; only the duct shell collides. Scene changes transfer the mouse and shadow, reset vertical velocity and switch camera queries to the active world. Only the bedroom AC exit unlocks pickup. Route tests use `roofWaypoint` and `waypoint` from `src/world/route.ts` to simulate navigation.

The Vite build uses relative asset paths and Rapier's embedded WebAssembly. CI checks the game separately from the Godot matrix, then uploads an artifact consumed by the shared Pages assembly job.
