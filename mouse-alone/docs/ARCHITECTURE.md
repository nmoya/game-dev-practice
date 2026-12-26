# Architecture

`src/main.ts` wires the DOM, input, Three.js rendering and Rapier. Intro, pause, inspection and victory stop the simulation. Gameplay accumulates elapsed time in 1/60 s steps, capped at 100 ms per frame to bound catch-up after a stall.

`src/camera/entrance.ts` frames the live spawn from mouse height. Start requests pointer lock immediately, then fades the portrait light, turn and framing into the collision-aware follow pose over `game.introDuration` seconds. Pause and inspection hold that progress. The objective and gameplay unlock at handoff; menu and transition time never enter the physics accumulator.

The gameplay camera fits the follow view’s near-plane corners inside the 0.14-unit collision probe on resize. At 58° vertical FOV and 16:9 this puts the near plane at about 0.093 units (previously 0.04), with the far plane still at 3000. Wider windows need a shorter distance for the same clearance. Fine jagged edges at oblique angles in the entrance are not evidence of overlapping faces: the shoe wardrobe drawer fronts have a 0.45-unit gap and the skirting projects one unit from the wall in entrance plan coordinates.

## House coordinates

`src/world/domus/` is a local copy of Domus's `src/example-home/`, `plan-geometry.ts`, `three-floor-model.ts` and model-only types from `floorplan-data.ts`. The generator builds meshes and textures in memory. `src/world/house.ts` rebases floor 3 to the origin and uses Domus's 245-unit exploded spacing for the overview only. `src/world/structure.ts` adapts each local drawing scale and offset to a shared world-space stairwell. It replaces the decorative stairs, splits structural slabs and ceilings around the opening, and cuts the same opening in the floor finishes. During play each flight rises 50 units in 32 steps; the entrance is at Y = −50, bedroom at 50 and roof at 100. Overview hides ceilings and spreads levels apart while physics stays paused.

The entrance flight extends beyond the shared ceiling opening to meet the tile border at local Z = 235 (world Z = 463.85). The other two flights stay within the shaft. The last seven oak treads fan left toward the hall or terrace. The final tread meets the destination finish height. A plaster soffit covers each flight from below, with extra infill beneath the turn. The soffit, infill, inner wedges and sloping handrails use convex Rapier colliders.

Each flight reserves 2.4 units beside the wall for a maple skirt board. `flight()` tilts its top face between the landings and ends the treads and nosings at its inner edge. `trim.ts` carries the linen skirting and ivory cap up the wall and returns them into the floor trim at each landing. Spawn, crumbs and uphill waypoints align with the board center at X = 286.8. The route crosses the top of the opening before turning left.

On floor 4, a full-height plaster wall separates Marilia's office (Right office in Domus) from the boiler room. Both rooms face the landing.

On floor 3, +Y is up, X/Z are plan coordinates and initial forward is −Z. One unit is approximately 5 cm, based on the 16-unit dining table height. Spawn and goal are in `src/config/game.ts`. After refreshing the Domus snapshot, verify the level index, units, room names and collision tests.

On floors 3 and 4, white handrails climb the hall side of the stairs to the turn, opposite full walls. A low curb guards the hall edge from the incoming flight’s pivot. The storage window spans X = 228–266 and Y = 13–43; the bedroom window spans X = 163–196 and Y = 20–43. `structure.ts` supplies their sills and lintels. The raised bed leaves a passage under the frame but exceeds the mouse's normal jump height.

`surface-materials.ts` caches deterministic color and relief textures by finish and materials by finish and tint. Treat shared materials and maps as read-only. `finishBox` projects UVs at plan scale after placement and sizing, running wood grain along the longer face dimension. Floor polygons and flush threshold strips share plan-space UVs. `interior-finishes.ts` uses data textures for glazed tiles and cached browser canvases for wallpaper, wicker, speaker grille and tabletop grain, with solid colors for canvas finishes in headless tests.

The framed prints and kitchen backsplash use WebP textures in `public/assets/`. To regenerate them, place the original `1.JPG`–`5.JPG`, `8.JPG`, `9.JPG` and `kitchen.png` in `reviews/refs/` and run `nix develop --command bash tools/paintings.sh`.

`trim.ts` fits casings and thresholds to the structural openings and uses floor-local wall runs for skirting. It batches finished boards by material per level. Meshes marked `userData.decorative` are excluded from Rapier, camera clearance and the floor-contact bake because their combined bounds can span multiple rooms.

## Lighting

`src/world/lighting.ts` uses the assembled house's world transforms. Named lamp fixtures aim warm beams along their local down axis, with short-range spill for shaded lamps. Cool sky lights sit outside the casements and glazed doors. Keep the fixture and opening names in sync with Domus when refreshing the model. The motion sensor remains controlled by `house.ts`.

Gameplay fades between eight nearby beams, favoring the floor ahead of the camera. Their shadow maps are cached on layer 1 (static house meshes only); the mouse receives these shadows and casts a dynamic sun shadow. Moving a wall or light during play requires invalidating the affected shadow maps. Development review uses brighter fill and a higher sun without the local beams, keeping sun shadows on the isolated floor.

`src/world/house-renderer.ts` uses a procedural room environment for indirect light and reflections. A single screen pass samples nearby surfaces in view space from the house depth buffer, applying bounded contact occlusion before tone mapping. `floor-contacts.ts` bakes soft footprints from low static mesh bounds at startup, one texture channel per level. Sampling by world X/Z and current level height keeps furniture grounded even when the occluder is offscreen or the floors are spread apart. Play, overview and review captures share this path. Without floating-point color attachments the house renders directly with the fixture, hemisphere and sun lights. The pipe scene renders separately.

During play, furniture within 40 world units vertically of the mouse uses camera layer 0. This overlaps two floors on flights. More distant furnishings lose layer 0 for camera and sun draws but retain their static beam layer. Walls, slabs and staircases remain present. Development review restores all furniture before selecting levels and increases the near distance above the ceiling to keep the roof slab from showing through the decking.

### House comparison

[Mouse height](house-gameplay.webp) and [overhead](house-overhead.webp): left is the isolated Git archive of `fea456638288697877eab86959b71468feb13594`, right is the optimized house. Rows are entrance, living, bedroom and roof. Values below are **baseline → integrated before tuning → optimized**.

| View | Median render ms | Draw calls | Triangles |
|---|---:|---:|---:|
| Entrance | 330 → 564 → 89 | 3875 → 3967 → 633 | 587450 → 659817 → 90945 |
| Living | 394 → 634 → 319 | 3957 → 4027 → 1724 | 598026 → 674285 → 314909 |
| Bedroom | 97 → 136 → 87 | 2851 → 2911 → 1526 | 439824 → 496535 → 241093 |
| Roof | 365 → 530 → 155 | 3793 → 3831 → 839 | 580710 → 655317 → 130875 |
| Entrance overhead | 19 → 43 → 48 | 193 → 216 → 185 | 24338 → 28311 → 28311 |
| Living overhead | 37 → 95 → 93 | 498 → 537 → 506 | 88342 → 102099 → 102099 |
| Bedroom overhead | 74 → 195 → 179 | 1324 → 1288 → 1257 | 161862 → 173023 → 173023 |
| Roof overhead | 13 → 62 → 59 | 259 → 273 → 273 | 36766 → 49059 → 49059 |

Firefox 160.0.1 on Xvfb, Mesa llvmpipe software WebGL 2, Vite development server, Three.js 0.187.0, 640×360 at DPR 1, antialiasing on, 58° vertical FOV, far 3000. Five fixed-pose frames after two warmups per view. Timed from render entry through a synchronous one-pixel readback, excluding simulation, animation, frame scheduling and JPEG encoding. Three.js counters reset once per frame across shadow, scene and output passes. These short software samples include synchronization overhead and do not predict hardware FPS.

Mouse positions (X,Y,Z): `(272,-49.35,473)`, `(144,0.65,397)`, `(183,50.65,490)`, `(190,100.65,325)`. Add `(0,2.4,7.6)` rotated about Y by 2.25 radians for the bedroom only; aim 1.7 above the mouse. Gameplay uses PCF shadows, fog and AgX (exposure 1.6 before, 1.45 after). Overheads isolate one exploded floor without ceilings, fog, shadows or tone mapping. For `(center X,center Z,height)` use `(250,450,148)`, `(150,428,240)`, `(180,360,330)`, `(175,320,340)`; look at the floor center from `(0.18,1,0.34)` times height above and beside it. Near plane 0.04 except optimized overhead at 10. Paired camera positions and quaternions matched exactly.

The largest savings came from removing distant furniture submissions. Instancing the oak edge strips also replaces 32 draws per flight with one. Lower environment intensity restores contrast around the warm fixtures. The upgraded surfaces, reflections and multisampled half-float contact pass still cost more overhead than the original direct render. The busy living-room view and transitions with two furnished floors remain expensive, and cold shadow-map generation is outside these steady-state samples.

## Sound

`src/audio/sound.ts` creates a single Web Audio graph on Start, suspends it for pause and inspection, and closes it before replay. `setVolume` (0–1) and `setMuted` control the master, including the victory `munch()` cue, which fades gameplay out. If Web Audio cannot start, the simulation continues silently.

`src/audio/cues.ts` tracks grounded travel and fall speed on play ticks. Room and bed bounds come from the assembled house before overview. Paw sounds use short, varied snippets of filtered noise tuned to the surface, with a low thump on landing. Spatial emitters use mouse position for distance and camera yaw for stereo balance. Continuous sounds are local to appliances and duct exits, with airflow only near the vent. The pipe world uses its own exit coordinates and a low-pass filter muffles the house. Noise buffers and oscillators are generated locally.

## Simulation

`src/world/physics.ts` converts mesh bounds on all levels into static Rapier boxes, with a spherical character controller and explicit gravity. Thin decorations and instanced details are excluded. Boxes approximate curves and rotated furniture; add targeted proxies when designing tight routes.

Horizontal velocity approaches the requested walk or sprint velocity each fixed step, with faster braking and direction changes. Facing turns along the shorter arc. A jump pressed up to 80 ms before landing can fire on the next grounded step. Placement clears momentum and pending jumps before applying any outlet launch. Movement and camera tuning live in `src/config/game.ts`.

Each skirt board uses one oriented Rapier box from the mesh dimensions and world transform. Its lower inside corner and grade identify the flight. The oak treads remain solid; over them the controller discards uphill (−Z) input even during jumps. On the board, grounded travel follows the incline with gravity directed into the surface. If Rapier loses contact at a transition, a short downward ray restores support on walkable surfaces. Normal autostep and ground snap remain enabled throughout the house.

Pause → Restart at entrance and a fall below Y = −58 in either physics world share `recover` in `main.ts`. Physics reports a fall separately from normal outlet placement. After the tick, recovery drops accumulated time, returns the mouse and shadow to the house, cancels the feast and rebuilds audio with the current mute and volume. `startRun` in `world/run.ts` reuses both collision worlds, places their controllers at spawn, restores the wedge and creates fresh follow and passage state. Play resumes facing the stairs without the opening animation. Neither bathroom outlet triggers recovery.

`src/camera/follow.ts` damps the aim height, stair pitch and return to the requested zoom using elapsed seconds. It sweeps a small sphere along the arm and checks the final sightline from the mouse against the same colliders. Obstructions shorten the arm immediately. When backed into a wall the view rises, or shifts sideways under low cover, without changing input yaw. Large position changes reset the follow history. The ground shadow uses a separate ray.

`src/player/mouse.ts` builds the visual rig beneath a root reserved for position and facing. Each play tick passes `body.motion` (actual horizontal travel per second, vertical speed, ground contact and placement), the signed turn in radians and a sniff cue to `mouse.animate`. Gait blends with speed; ground contact distinguishes stair travel from jumps. Placement clears tail lag and landing history. Only the intro advances idle motion on render time. Paused and inspection views hold the pose.

`src/world/house-motion.ts` samples house play time once per rendered play frame. The office cats breathe from the cushion up and occasionally lift their curled tails; only rooftop foliage sways. These local transforms leave the original static colliders and cached fixture shadows in place. Pause and inspection hold the last pose.

`src/world/clues.ts` shares world-space anchors between local impressions and decorative instances. The draft and leaf paths start from the transforms of the amber slit and torn rims in `pipes.ts`. The clue group is a sibling of the house, outside the collision and lighting bakes. Motion samples accumulated house play time and freezes on pause. Inspection views hide the group.

The HUD pairs a fixed objective with `src/ui/hint.ts`. Local impressions override height hints; the duct hint takes precedence. Proximity triggers sniffing near the crumbs and drifting scent. Cold air at either bathroom exit gives way to scent near the door without persistent route state.

`src/world/pipes.ts` checks both torn ends in roof-local coordinates and places the outlets in the upper WC, living-floor bathroom and bedroom. The pipe scene has its own Rapier world; only the duct shell collides. Rounded couplings sit at shared cell boundaries. Dust and airflow sample duct play time. The amber rim and running lights match the AC slit and retain their color through the haze.

`pipePassage` advances on play ticks. At the fade midpoint it switches physics and camera queries, aligns facing and yaw, and clears momentum and buffered jumps before the WC launch. `main.ts` moves the mouse and shadow together. Gravity resumes after the reveal. The bedroom camera pitches down to show the mattress and levels out during the drop. Route tests use `roofWaypoint` and `waypoint` from `src/world/route.ts` to simulate navigation.

On the passage's final tick, `mattressLanding` checks the bedroom exit, Rapier ground contact, mattress height and alignment under the outlet. Other landings return steering. A successful landing hands play ticks to `feast` in `src/world/cheese.ts` instead of player movement and look controls. The outlet faces along +X toward the cheese. The controller steps onto the blanket, the camera eases around, and the first bite triggers `munch()` once. After chewing, the mouse rig pulls a quilt over its body and closes its eyes. Nightfall lowers exposure and reuses the portrait light for cool bedside fill before the victory fade. Pause and inspection preserve the sequence by stopping play ticks. Replay reloads the scene and audio graph.

The Vite build uses relative asset paths and Rapier's embedded WebAssembly. CI checks the game separately from the Godot matrix, then uploads an artifact consumed by the shared Pages assembly job.
