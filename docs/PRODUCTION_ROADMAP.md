# Production roadmap

## Planning principle

Seven chapters are the campaign target. The first large pass establishes a complete, compact path through all seven so that combat, progression, rendering, persistence, and completion can be evaluated together. It does not replace the authored production work required for a full action RPG.

Milestones below use evidence gates rather than invented calendar dates or staffing estimates. A milestone is complete only when its acceptance criteria have been observed. The README tracks the actual delivered build.

## Current position — version 0.3

Milestones 0–2 have their scoped first-playable evidence: the bible preceded implementation, the engine supports the complete recovery/persistence loop, and the compact seven-chapter campaign reaches a saved final victory. That baseline was reviewed and merged through [pull request #1](https://github.com/dovvnloading/Endless-Dungeon/pull/1).

**Milestone 3 is active.** The [opening production plan](OPENING_PRODUCTION_PLAN.md) now has an implemented safe arrival and optional route, eleven named opening regions, environmental discoveries, a guarded relic reward, a more distinctive Bellkeeper, articulated voxel actors, physical surface maps and landmarks, adaptive synthesized audio, and clearer interface/camera controls. The shared systems also support discoveries and relics throughout the existing seven chapters.

The [browser release pass](BROWSER_RELEASE_PLAN.md) adds GitHub Pages publication, direct in-game guidance, portable validated checkpoints, interrupted-input fixes, and startup/graphics recovery checks. It makes the proving campaign easier to access and evaluate.

This advances the opening reference chapter; it does not close its acceptance gate. Final asset/reference review, representative-player onboarding and combat assessment, subjective audio review, and measured target-device budgets remain outstanding. Chapters II–VII remain compact campaign configurations with additional realm detail, rather than completed full-length production chapters. The [current validation report](VALIDATION.md) distinguishes actual runtime evidence from automated fixtures and future targets.

## Milestone 0 — Establish the project

**Deliver:** Game bible, quality bar, standing contributor instructions, original narrative and visual direction, seven-chapter plan, engine decision, and an honest first-pass scope.

**Exit evidence:** The game bible exists before production code. The first implementation is traceable to its pillars. Contributors can find the quality standards and understand the difference between the target and the current build.

## Milestone 1 — Prove the engine foundation

**Deliver:** Strict TypeScript project, repeatable static build, bounded fixed-step simulation, collision and navigation, typed entities and content, combat/state transitions, seeded procedural world generation, rendering integration, input routing, audio lifecycle, versioned validated persistence, and automated correctness checks.

**Exit evidence:** A controlled encounter can be started, played, paused, lost, resumed, saved, and loaded. Rendering frame rate does not determine simulation rules. Errors do not silently disappear. A clean checkout can install dependencies and build using the documented commands.

**Decision after evidence:** Confirm the browser runtime remains suitable for the intended visual ambition. A future native engine evaluation must use measured constraints; do not promise a cost-free migration or prematurely write a second engine.

## Milestone 2 — First large playable pass

**Deliver:** The Ashwarden's complete baseline kit; enemy roles; three local ward-seals, a boss, rewards, and an exit per chapter; seven connected compact chapter configurations; equipment and salvage; ranked passives; chapter/checkpoint save flow; title, HUD, pause, inventory, progression and completion screens; original procedural audio and visual feedback where supported.

**Exit evidence:** A fresh run can reach the final completion state. Meaningful automated tests verify combat, collision, progression, item invariants, save validation, and chapter transitions. Browser smoke tests verify the built application, usable controls, and absence of critical runtime errors. Real runtime captures document the visual baseline. Known limits are recorded.

**Scope boundary:** Reused layout infrastructure and compact encounters are acceptable for proving the campaign loop. They must remain labeled as first-pass content. A palette change alone does not establish a production chapter.

## Milestone 3 — Establish the production-quality opening

**Deliver:** Chapter I rebuilt as the reference chapter: authored route and landmarks, intentional encounter pacing, professional hero and enemy rigs, material reference matching, detailed fine-voxel assets, environmental storytelling, tuned camera/occlusion, a distinctive boss, meaningful rewards, and a coherent audio mix.

**Exit evidence:** Representative players understand the first session without external coaching. Combat feels responsive and fair. Art is reviewed against agreed reference frames. Target hardware meets measured budgets. The opening contains no temporary controls or unimplemented choices. Accessibility, onboarding, death recovery, and first save/load are verified in ordinary play.

**Dependency:** Expand content only after this chapter proves the production recipe. More areas should inherit a stable standard rather than multiply unresolved flaws.

## Milestone 4 — Build chapter identity and systemic depth

| Chapter | Production work beyond the compact first pass | Main review question |
| --- | --- | --- |
| I · The Ashen Threshold | Authored cathedral approach, environmental teaching, Bellkeeper encounter refinement | Does the opening teach the game through play and establish the desired fidelity? |
| II · The Drowned Archive | Water treatment, archive spaces, ranged encounter ecology, memory storytelling | Does wet architecture and ranged pressure change exploration and combat? |
| III · The Cinderworks | Furnace machinery, heat hazards, labor history, timed combat spaces | Are environmental rhythms readable and useful to tactical decisions? |
| IV · The Pale Ossuary | Distinct funerary architecture, support enemies, summon interactions | Does target priority create depth without unreadable visual congestion? |
| V · The Viridian Wound | Fine organic voxel surfaces, route constriction, persistent hazard ecology | Can players plan movement while clearly understanding danger? |
| VI · The Astral Bastion | Fractured observatory spaces, advanced mixed encounters, starfield material work | Does difficulty combine established lessons fairly? |
| VII · The Hollow Crown | Final arena, narrative payoff, authored multiphase climax, ending presentation | Does the finale resolve both the mechanical and emotional journey? |

In parallel, expand the item model only where new choices affect play. Introduce crafting or respec after economy and progression are stable. Develop additional archetypes after the Ashwarden establishes a repeatable standard for animation, feedback, balance, UI, and content support.

**Exit evidence:** Every chapter has authored identity beyond tint and numbers. Repetition is intentional and bounded. Rewards support several viable builds. Combat, progression, and economy are reviewed together rather than tuned in isolation.

## Milestone 5 — Production alpha

**Deliver:** Entire intended campaign playable with final structure, complete major systems, approved asset provenance, mature save migration policy, input/accessibility plan, settings, performance presets, and instrumentation for finding real defects.

**Exit evidence:** No missing chapter or system blocks the full experience. Save upgrades are tested. Performance is characterized on the hardware matrix. Playtesting identifies balance and usability work without depending on developer intervention.

Alpha means feature and structure completeness. It does not mean all content is polished or release-ready.

## Milestone 6 — Beta and release candidate

**Deliver:** Final content and audio pass, comprehensive tuning, accessibility verification, localization if in scope, compatibility testing, regression coverage for player-reported issues, final onboarding and controls, release packaging, and a support/update plan.

**Exit evidence:** Critical progression, save, crash, fairness, and usability defects are resolved. Performance budgets hold in representative worst cases. Long sessions and repeated chapter travel are stable. Credits and licenses are complete. Release claims match the actual tested product.

## Optional work requiring a separate decision

- Online cooperation, authoritative servers, matchmaking, and anti-cheat.
- Fully destructible voxel terrain and persistent world deformation.
- Console certification and native distribution.
- Procedural endgame maps, seasons, ladders, and live-service operations.
- Monetization, player trading, or a marketplace.
- A proprietary content editor or renderer replacing Three.js.

These can be valuable directions, but none is implied by the first-pass architecture. Evaluate each against the game's pillars, engineering evidence, budget, and production capacity before committing.

## Risks to manage explicitly

| Risk | Response |
| --- | --- |
| Voxel density is mistaken for visual quality | Review real runtime frames for material response, silhouette, composition, and stability, not cell count. |
| Seven chapters become repeated rooms with escalating health | Treat the compact campaign as infrastructure; author unique spaces, enemy ecology, and combat rules before claiming production chapter completion. |
| Feature breadth outpaces combat feel | Keep the baseline kit small until input, timing, camera, animation, audio, and impact are consistently strong. |
| Procedural generation creates unreachable objectives | Validate connectivity and collision; test chapter seeds and maintain deliberate safe arrival and exit rules. |
| Persistence becomes fragile as items evolve | Version data, validate bounds, document migration, and preserve regression fixtures. |
| Browser performance hides production cost | Profile representative hardware; separate software-rendered smoke results from real player performance. |
| Quality language becomes marketing | Require observed evidence and explicit limitations in each release and review. |

The next milestone is selected from evidence about the current build, not from an assumption that a written roadmap has already delivered its contents.
