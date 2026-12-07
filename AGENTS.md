# Repository instructions

## Permanent product standard

The owner requires an exceptionally well-made action RPG with a **AAA level of care and detail in every commit**, aiming at physically convincing fine-voxel visuals rather than oversized toy-like blocks. This standard remains in force for all future work.

AAA is the production target, not a claim automatically earned by a prototype. Preserve quality through coherent design, complete behavior, verification, and honest reporting. Never describe an early build as shipped AAA quality, photoreal, fully authored, or fully tested without evidence supporting that claim.

## Read before changing the project

1. [docs/GAME_BIBLE.md](docs/GAME_BIBLE.md) — creative identity, seven-chapter campaign, systems, and first-pass scope.
2. [docs/QUALITY_BAR.md](docs/QUALITY_BAR.md) — correctness, presentation, performance, accessibility, and review gates.
3. [docs/PRODUCTION_ROADMAP.md](docs/PRODUCTION_ROADMAP.md) — milestones and the distinction between a compact proving campaign and full production.
4. The current README, package scripts, and relevant source/tests — actual implemented behavior and canonical verification commands.

If intent changes, update the bible and explain the decision. Do not silently replace the original game with an unrelated template or reduce the seven-chapter goal to a menu mockup.

## Implementation rules

- Keep authoritative simulation independent of Three.js, the DOM, and presentation timing.
- Use strict TypeScript, typed content, explicit state transitions, bounded updates, and deterministic seeds where repeatability matters.
- Centralize combat and derived statistics. UI numbers and gameplay must use the same calculations.
- Validate versioned saves and other external data. Handle missing/corrupt storage safely and protect progression.
- All visible controls must work. No decorative inventories, nonfunctional settings, fake cooldowns, placeholder rewards, or simulated success messages in claimed playable features.
- Preserve input isolation, pause behavior, collision, chapter reachability, boss/exit progression, and death recovery.
- Manage graphics, audio, listener, and scene lifetimes. Keep per-frame allocation and unbounded entity growth under control.
- Use original or properly licensed assets and retain provenance. Do not copy another game's IP, art, music, or distinctive interface.
- Do not commit secrets, dependency folders, or generated build output. Preserve the dependency lockfile.

## Validation and commits

Establish design documentation before production. Build engine foundations before substantial content passes. Use focused commits with clear intent and keep relevant tests and documentation alongside changes.

Before committing, inspect the diff, run the relevant canonical checks, and resolve concrete failures. Meaningful gameplay changes require appropriate simulation or integration checks; visual/input changes require actual runtime inspection where available. Do not invent tests for harmless prose edits or repeat checks without a remaining risk.

Never weaken assertions, disable strict typing, hide errors, skip required gates, or fabricate screenshots/test results to make a change appear complete. Do not use concept art or edited imagery as evidence of the runtime. If a required capability cannot be verified in the environment, state the precise limitation and leave the work honestly labeled.

Each change report should explain what changed, why, how it was checked, and material limitations. Distinguish automated fixture tests, browser smoke tests, human-style playtesting, and hardware performance measurement.

## Review checklist

- Does this preserve the bible and the standing quality bar?
- Is the claimed behavior complete, usable, and connected to real game state?
- Are player feedback, readability, and failure/recovery paths coherent?
- Have relevant save, progression, collision, resource lifetime, and performance risks been checked?
- Are the build, types, and meaningful tests passing for the scope changed?
- Does visual work have actual runtime evidence and accessible information cues?
- Do documentation and release claims accurately describe the current build?

Passing automated checks is necessary for code changes, but it does not alone prove art quality, enjoyable combat, balanced progression, or AAA production readiness.
