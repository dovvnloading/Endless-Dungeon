# Engine architecture

## What this engine owns

The project uses a custom TypeScript gameplay runtime over Three.js, with a DOM interface and a Vite static build. The custom layer owns simulation, collision and navigation, chapter rules, combat, progression, save validation, voxel construction, presentation coordination, and procedural audio. Three.js supplies the rendering API, scene graph, materials, and associated rendering utilities.

The current presentation is a hybrid: fine voxel-derived actor and detail meshes sit within batched architectural geometry and PBR materials. It does not implement a new graphics API, a fully voxelized destructible world, a global-illumination solver, or a native AAA engine. Photoreal fidelity is a production goal whose remaining asset, lighting, animation, and performance work is described in the roadmap.

## Ownership boundaries

| Area | Source | Responsibility |
| --- | --- | --- |
| Application lifecycle | `src/main.ts` | Browser startup, user actions, input routing, frame scheduling, storage boundary, and coordination of game, presentation, audio, and UI |
| Authoritative game | `src/game/engine.ts` | Fixed-step updates, player/enemy behavior, combat, projectiles, area effects, objectives, rewards, death, chapter transitions, and event emission |
| Shared contract | `src/game/types.ts` | Typed state, input, actor, item, world, and event definitions |
| Content | `src/game/content.ts` | Seven chapter identities, palettes and lore; skills; talent definitions; progression constants |
| Spatial layout | `src/game/world.ts` | Authored room grammar and chapter routes with seeded obstacle/encounter dressing |
| Navigation | `src/core/navigation.ts` | Walkability, collision substeps, line-of-sight sampling, cached navigation grids, and A* routing |
| Math and randomness | `src/core/math.ts` | Small geometry helpers and the serializable Mulberry32 random stream |
| Items and stats | `src/game/progression.ts` | Item generation, salvage values, experience thresholds, player creation, and one derived-stat calculation path |
| Save format | `src/game/save.ts` | Encoding and strict, versioned validation before state restoration |
| Renderer | `src/engine/renderer.ts` | Scene/camera/render pipeline, visual synchronization, effects, quality settings, and graphics lifecycle |
| World presentation | `src/engine/world.ts` | Materials, instanced architecture, landmarks, shrines, lights, and the exit portal, derived from the collision layout |
| Actor presentation | `src/engine/actors.ts` | Fine voxel rigs, reusable geometry/material caches, and procedural pose updates |
| Voxel mesher | `src/engine/voxel.ts` | Material-indexed volumes, shape sampling, exposed-face extraction, and local vertex occlusion |
| Architectural cells | `src/engine/geometry.ts` | Closed, outward-facing chamfered stone cells with a bounded triangle budget |
| Desktop input | `src/engine/input.ts` | Camera-relative movement, latched pointer/key presses, world picking, and focus cleanup |
| Materials | `src/engine/materials.ts` | Original mineral texture generation and Three.js `MeshStandardMaterial` PBR material families |
| Audio | `src/engine/audio.ts` | User-unlocked synthesis, ambience, event cues, footsteps, volume, voice limits, and disposal |
| Interface | `src/ui/interface.ts`, `styles.css`, `icons.ts` | HUD, panels, focus behavior, input isolation, minimap, settings, and original SVG iconography |

Dependencies flow toward the game contract. The simulation does not import Three.js or the DOM. Presentation reads game state and consumes `GameEvent` messages; it does not decide whether a hit occurred or whether an exit is unlocked. UI actions call the game/application boundary instead of editing stats directly.

## Simulation and frame lifecycle

The game advances at a **60 Hz fixed step**. The browser supplies elapsed frame time and a typed `InputFrame`; the game accumulates bounded time and advances complete simulation ticks. Rendering can run at a different frequency. Attack timing, damage, regeneration, movement, cooldowns, and AI remain simulation concerns.

The intended frame order is:

1. Read and normalize current input, including aim and optional ground destination.
2. Block gameplay input while a modal or nonplaying state owns interaction.
3. Advance the game through its bounded fixed-step update.
4. Drain events for damage feedback, sound, notifications, and save requests.
5. Synchronize rendering, audio, and HUD with the resulting state.
6. Render the frame and schedule the next one.

One-shot inputs and held inputs have different semantics. A single interaction should not repeat for every catch-up tick. Focus loss clears held controls; pause and hidden-tab handling avoid unbounded catch-up. Phase changes are explicit: `menu`, `playing`, `paused`, `dead`, `chapter-complete`, and `victory`.

### Determinism boundary

Authoritative random decisions use the game's seeded random stream. The stream state is serializable. The world has authored chapter layouts with seeded dressing; it does not claim to generate arbitrary connected dungeons from unconstrained random rooms.

Presentation can use independent randomness for effects such as synthesized noise. It cannot feed that variation back into damage, loot, or navigation. Fixed-step reproducibility supports testing, but it is not a claim of a network rollback protocol or cross-platform bit-identical multiplayer simulation.

## Navigation and collision

Rooms describe the traversable floor as a union of rectangles. Circular occupancy checks sample a character's boundary against that floor and test the same obstacle positions and radii used by presentation. Movement is subdivided so fast dodge motion cannot simply jump through a pillar. Failed diagonal movement can slide along an allowed axis.

Ground-click navigation first checks direct line of sight, then uses a cached grid and eight-connected A*. Diagonal moves cannot cut blocked corners. Requested points are adjusted to nearby walkable space where possible. Caches are keyed by world and a conservative radius bucket, so a replaced chapter layout can be garbage-collected.

This is planar action-RPG navigation. Rendered steps, floors, and decorative height do not imply a complete 3D rigid-body simulation. Future vertical traversal requires a deliberate extension of both collision and navigation.

## Voxel and rendering pipeline

### Volumes and surface extraction

`VoxelVolume` stores material IDs in a bounded `Uint8Array`. Zero is empty. Boxes, beveled boxes, ellipsoids, and predicates sample authored shapes into a dense local volume. Current actor parts use cell sizes around **2.8–4.5 cm**; the volume default is **5.5 cm**. Resolution is a content decision, not a promise that every part of the world uses that cell size.

`meshVoxels` runs on the CPU. It emits a quad only when a solid cell borders empty space, batches indices by material, computes local corner occlusion, and returns a Three.js `BufferGeometry` with normals, UVs, colors, bounds, and useful counts. Internal faces are removed. Adjacent coplanar faces are **not greedily merged** in this implementation.

Actor geometry is cached by role and reused. Albedo, occlusion, roughness, and metalness are stored in vertex attributes, allowing one physical-material draw per limb while retaining different cloth, steel, and brass responses. Body parts are posed through groups for walking, attacks, damage reaction, dodge, and death. These are procedural first-pass rigs; production animation and authored silhouettes remain substantial future work.

### Environment construction

`WorldVisual` consumes the same `WorldLayout` as collision. Floor, boundary, and prop generation therefore share a source of spatial truth. Repeated architectural pieces are grouped into material/spatial batches and rendered with `InstancedMesh`. Stone cells use closed 44-triangle chamfer geometry. Fine voxel details, chamfered architectural pieces, traditional primitives, and shader effects coexist deliberately. A bounded pool of seven local lights follows the nearby visible braziers.

Materials use base color, metalness, roughness, bump detail, and emission through Three.js `MeshStandardMaterial`. A repeatable generated mineral texture supplies original grain. Chapter palettes and material choices distinguish wet stone, iron, bone, vegetation-adjacent surfaces, and glowing details. This is PBR material use; it is not evidence of physically exact light transport or finished photorealism.

The renderer owns scene-level lighting, camera behavior, effects, and quality decisions. Quality settings must change real rendering cost while preserving the geometry and danger information required to play. Runtime captures and hardware profiling, rather than shader names or voxel counts, determine visual and performance acceptance.

## Combat, progression, and chapter flow

The Ashwarden has a melee attack, ranged lance, area nova, dodge, and restorative flask. The simulation owns their ranges, costs, cooldowns, collisions, and damage. Effects and sounds follow emitted events. Enemy and boss behavior belongs to the same authoritative update.

Each chapter uses three ward-seals to pace the approach to its boss. Defeating the boss opens the onward route. Chapter seven resolves to a campaign-complete state. Content and presentation provide the seven chapter identities while the progression framework remains shared.

Equipment occupies weapon, armor, and relic slots. Inventory records use stable IDs. `deriveStats` is the common calculation path for equipped modifiers, talents, level scaling, and the values shown to the player. Salvage value and item generation are data-driven. A visible item affix must have a matching rule in that calculation path.

## Persistence and recovery

The save format has an explicit version. Encoding records the seed, random-stream state, IDs, chapter, player progression, inventory and equipment references, talent ranks, surviving encounter identities, activated ward-seals, boss state, checkpoint, run statistics, and time.

Loading validates before mutating the running game. Checks include payload size, supported version, finite bounded numbers, chapter range, valid item slots and stat keys, unique item/enemy IDs, equipment ownership, talent budgets, seal IDs, and consistency between boss and chapter-completion states. Invalid saves return a failure result rather than being partially applied.

Restoration is **checkpoint-based**. Transient projectiles, effect timers, individual enemy combat damage, and the exact mid-attack pose are not an exact-world snapshot. Surviving enemies are represented by their identities and spawn positions. Do not change the README to promise exact mid-combat continuation unless the format and restoration logic are extended to provide it.

Browser storage is a boundary concern: unavailable storage, quota failures, malformed values, and unsupported versions must leave the player able to start a new run. A deliberate new-game action confirms replacement of an existing checkpoint. Browser-local saves belong to the current origin and browser profile; there is no account or cloud synchronization in this pass.

## Audio lifecycle

`AudioEngine.unlock()` is called from a user gesture. It creates or resumes the Web Audio context and fails quietly if audio is unavailable. The graph combines restrained ambience and one-shot effects through a compressor and master gain. Volume zero reaches exact silence through a short ramp.

The graph allows at most 24 active one-shot voices, reserving headroom for significant cues. Each voice disconnects on completion. Footsteps follow measured player travel and stop adding sounds during pause, teleport, or dodge. Chapter changes retune the ambience; menu state ducks it. `dispose()` stops sources, disconnects nodes, and closes the context.

These sounds are original synthesis, not an authored orchestral score or a recorded production sound library. Actual devices and browser autoplay policies still require runtime verification.

## Resource lifecycle

World geometry and materials belong to the world presentation object. Shared actor meshes and materials belong to its factory; each actor owns only its unique presentation resources. Audio, input listeners, UI timers, render targets, and scene objects have explicit teardown paths.

On a chapter change, rebuild chapter-owned presentation from the new layout and release replaced resources. Avoid recreating stable actor geometry every frame. On application shutdown, release long-lived factories and the audio context. A repeated-transition smoke test is useful for lifecycle correctness; memory profiling is still needed to establish production stability.

## Verification and CI

`npm run check` performs strict type checking, simulation/geometry tests, and a production build. `npm run test:e2e` exercises the production build through Playwright and starts its own local preview on port 4173. The optional `PLAYWRIGHT_CHROMIUM_EXECUTABLE` environment variable selects an existing Chromium executable where a managed environment supplies one.

The GitHub workflow uses Node.js 24, `npm ci`, the canonical checks, a Playwright Chromium install, and the browser smoke command. It preserves available runtime evidence under `artifacts/` even when validation fails, and uploads a successful build with third-party notices. It does not deploy the game or enable hosting.

The workflow's official actions are pinned to full commit SHAs verified against their upstream tag references when introduced. Updating dependencies or action pins is a deliberate change requiring the same checks as other build work.

Automated results prove the specific tested properties. They do not establish enjoyable combat, a balanced full campaign, accessibility completeness, hardware performance, or AAA visual fidelity. Review those against [QUALITY_BAR.md](QUALITY_BAR.md) and record the environment and limitations.
