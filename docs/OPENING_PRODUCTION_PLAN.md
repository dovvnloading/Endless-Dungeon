# Opening production pass

**Design decision — December 7, 2026.** The owner authorized continuing fully after reviewing the first playable. The verified baseline is merged before this work. This plan applies the existing game bible and quality bar to the next coherent production pass; it does not declare the final AAA production milestone complete.

## Player outcome

The opening should establish a place worth exploring, teach combat through deliberate encounters, and offer a reward that changes how the Ashwarden fights. The campaign keeps its seven-chapter descent while gaining persistent discoveries and clearer identities. Character movement, physical materials, lighting, sound, and interface feedback must support that experience together.

## Authored exploration and progression

- Expand chapter I with a safe arrival, named regions, a processional approach, its established ward routes, an optional guarded reward pocket, and the Bellkeeper climax. Preserve the original chapter's core objective coordinates so legacy checkpoints remain intelligible.
- Give all seven chapters placed memory discoveries and one-use caches. Reading, opening, rewards, completion state, and journal entries must be real game state. Interaction uses the existing E control and obeys nearby combat/guard requirements.
- Add named optional elite encounters and deliberate rewards. Additional health alone does not establish encounter identity.
- Introduce three explicit relic powers: a delayed Nova echo, chained Lance pressure, and an ember trail from Ashstep. Each power must change authoritative combat, have readable feedback, and be described by the same content definition used by the interface.
- Protect valuable equipment with a functional item lock. Locked or equipped items cannot be salvaged.
- Migrate valid version-1 saves into version 2 under the existing browser-storage namespace. Preserve progression and item identity; migrate old unbound arrival checkpoints to the new safe approach. Validate new discovery and power fields before accepting them.

## Visual production direction

The opening's vocabulary is cold weathered limestone and slate, blackened iron, worn bronze, ash, isolated practical flame, broken tracery, and funerary sculpture. Material variation must describe age and construction. Fine voxels remain visible at damaged edges and sculpted surfaces; oversized toy-like blocks remain outside the direction.

Author landmarks and dressing around the actual traversable layout: a monumental arrival, processional floor motifs, recessed memorial sculpture, chapel furniture, fallen architectural fragments, ward reliquaries, and the Bellkeeper's bell apparatus. Add realm-specific architectural pieces to the remaining chapters: archive storage and wet surfaces, furnace machinery, ossuary niches, living roots, astronomical instruments, and the final throne circuit.

New geometry must preserve a clear combat floor. Solid decorations belong outside traversal or correspond to simulation obstacles; small surface debris stays below a foot-obstructing height. Foreground architecture remains cut away. Batching, shared geometry, bounded materials, and disposal remain requirements.

## Opening atmosphere follow-up

The initial-zone environmental FX pass covers Chapters I–III: the Ashen Threshold, the Drowned Archive, and the Cinderworks. The Last Hearth retains restrained warmth; its chapels and processional rooms have cooler wall-side haze and suspended dust. The flooded archive uses cyan spirit-light and damp mist; the furnace uses stronger orange flame, smoke and drifting sparks. Chapter IV onward retains the existing baseline.

Brazier geometry and existing nearby point lights remain the source of the illumination. The emissive solid cores in the first three chapters become low coal beds under animated, tapered flame sprites. Smoke rises and expands from the bowls, sparks fade as they rise, and room-local dust and wall-side haze stay fixed to the architecture rather than following the camera. No environmental FX cause damage or change the collision map. Combat cues retain priority: soft alpha, depth testing, no depth writes, modest opacity and distance fades keep the new effects subordinate to the floor and actors.

The presentation allocates at most five point batches per opening chapter, with bounded seeded samples (96 fixtures and 16 rooms maximum), no particle buffer uploads per frame, and no additional point lights or postprocessing passes. Quality presets change the sample counts; reduced motion keeps a static minimal flame/smoke/haze layer and hides moving dust and embers. The new particle clock freezes in gameplay pause, and the owned buffers and shader materials are disposed on world replacement. The original global dust field is hidden in the affected chapters to avoid duplicate dust.

Structural tests cover determinism, placement, tier counts, pause, reduced motion and disposal. The first FX revision (commit a95491e) passed 64 tests, typecheck/build, the baseline browser smoke, input review, starter equipment review and interface review in Actions run 47970094353. The release-recovery job timed out waiting for the final deliberate-fault reload; the overall workflow did not pass and the Pages-path check was skipped.

The follow-up binds brighter, shaped cathedral shafts and illuminated motes to the actual window geometry, low damp steam to the archive machinery, and larger expanding exhaust plumes to the actual tilted boiler pipe tips in the Cinderworks. Landmark sources share the existing five batches (up to 24 additional sources); elongated wall haze, a fog-depth fade, a cheaper procedural noise hash, quality-dependent sprite bounds and palette-aware flame cores refine the original pass. Fatal-frame cleanup now releases the failed GPU resources before recovery, and the reload test uses the existing cold-navigation allowance while retaining its HTTP, readiness and checkpoint assertions. A focused `npm run test:atmosphere` browser review generates legitimate chapter-entry saves from the ordinary-action campaign test, restores them through Continue, records native screenshots and renderer diagnostics for Chapters I–III and the Bellkeeper, and verifies quality tiers, pause, reduced motion, and the unaffected Chapter IV baseline. It is a separate required browser gate in Actions, with a downloadable capture/report artifact. The shader appearance, bloom balance, combat readability and target-hardware cost still require actual runtime review; the follow-up must pass a new CI run. This is not a claim of volumetric simulation or completed AAA art acceptance.

## Character and audio presentation

Replace the common rigid body recipe with distinct sculpted profiles for the Ashwarden, husk, stalker, acolyte, brute, and keeper. Use articulated shoulders, elbows, hips, knees, ankles, and head motion, with poses tied to actual movement, windup, attack, damage, and dodge state. Merge cached rigid voxel parts into a shared skinned mesh per archetype so articulation does not multiply material draws. Measure actual triangle and resource counts.

Extend the original procedural audio with chapter-sensitive harmonic atmosphere and restrained threat-dependent layers. Preserve gesture unlock, true mute, pause behavior, a finite voice budget, and explicit cleanup. This is procedural audio development; professional recorded performances and a final authored sound library remain later production work.

## Interface and camera

Show named-area arrival feedback, nearby discovery/cache prompts, readable discovery panels, a persistent journal collection, named elite information, and explicit relic-power descriptions. Preserve modal pause, input isolation, keyboard focus restoration, and text readability at 1280×720.

Expose actual controls for HUD scale, camera framing, and camera-shake intensity. Reduced motion remains a stronger override. Preference changes that do not alter render resolution must not unnecessarily recreate render targets. New options require validation, persistence, and working behavior.

## Evidence required for delivery

1. Strict types, meaningful simulation/geometry tests, and the production build pass.
2. The ordinary-action campaign regression still completes all seven chapters without forcing progression, health, damage, or positions.
3. New tests cover discovery/cache uniqueness, guarded interaction, relic behavior, item locks, version-1 migration, malformed version-2 data, and reachability of the expanded route.
4. The built application passes browser input, menu, save/continue, settings, and completion checks. Inspect the actual opening, named landmarks, character silhouettes, combat poses, discoveries, and equipment at default and smaller desktop viewports.
5. Repeated world replacement and caches remain bounded. Report measured geometry/draw/resource evidence without turning software-renderer results into target-GPU claims.
6. Publish the exact tested files, actual runtime captures, updated player instructions, and an accurate validation report. Do not substitute artwork for implementation evidence.

## Remaining acceptance boundaries

The production-quality opening milestone ultimately requires representative human playtesting, agreed visual-reference review, target-hardware profiling, and final authored asset/audio work. This pass should materially advance those requirements while documenting what was observed and what still needs that evidence. Seven expanded configurations alone do not establish a finished commercial-length campaign.
