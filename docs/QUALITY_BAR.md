# Quality bar

## Standing requirement

**Every commit must advance or preserve the owner's AAA quality ambition.** Exceptional care is required in design, implementation, presentation, testing, and communication. This rule applies to future agents and human contributors as well as the first pass.

AAA is the production destination. It is not a test result, a marketing label for generated geometry, or permission to hide incomplete work. Quality is demonstrated by coherent decisions, functioning features, verified behavior, readable code, and honest evidence. A smaller finished system is acceptable; a cosmetic promise presented as a functioning system is not.

The game bible governs intent. This document governs how changes are assessed. The current release's actual capabilities and limitations belong in the README and release notes.

## 1. Required checks for every change

Before committing, inspect the complete diff and answer:

1. **Intent:** What player or engineering problem does this solve? Does it preserve the game bible?
2. **Correctness:** Is the behavior complete for the scope claimed? Are error paths and state transitions handled?
3. **Evidence:** What checks demonstrate that it works? Have relevant type checks, tests, and builds passed?
4. **Presentation:** If players see or hear it, is it legible, coherent, and free of obvious clipping, placeholder controls, broken layout, or misleading feedback?
5. **Risk:** Could this corrupt saves, break progression, trap the player, leak resources, or regress frame time? Verify the specific risk.
6. **Honesty:** Do the commit message, documentation, screenshots, and release notes accurately describe what exists?

Run the repository's canonical validation command once it exists, and inspect its output. Never replace assertions with weaker checks to make a gate green. Never disable strict typing, silence meaningful exceptions, skip failing tests, or remove accessibility behavior simply to finish a task. Fix the cause or document the blocker clearly.

Low-impact prose and formatting changes do not need invented tests. Test effort must correspond to a concrete risk. Once the relevant checks resolve that risk, move forward rather than performing redundant checks.

## 2. Playability gates

These are release blockers for a playable first pass:

| Area | Required evidence |
| --- | --- |
| Start | A fresh browser session reaches a usable title screen and starts a new game without runtime errors. |
| Input | Documented movement, attack, abilities, interaction, and menus work; focus loss clears held input. |
| Combat | Damage, range, cooldowns, recovery, and death resolve in the simulation; effects correspond to real events. |
| Fairness | Lethal attacks have readable warning; no unavoidable spawn damage or invisible hazard is introduced. |
| Progression | Each of seven compact chapters can reach its objectives, unlock and defeat its boss, and transition correctly. |
| Completion | The final boss produces a usable campaign-complete state; no nonexistent eighth chapter is loaded. |
| Recovery | Death and checkpoint resume return to a valid position and state; pause does not allow hidden damage. |
| Persistence | Valid saves load; malformed or unsupported data fails safely; unavailable storage does not prevent play. |
| Equipment | Displayed stats match combat calculations; equipping, replacement, and salvage preserve inventory invariants. |
| UI | All visible interactive controls perform their stated action; modal input cannot attack through a menu. |
| Build | A clean dependency install, type check, automated tests, and production build succeed. |

Automated progression tests may use controlled fixtures to verify transitions and invariants. They do not prove that live combat is balanced or enjoyable. Browser smoke tests and actual play are required to assess input, rendering, and player comprehension. Report which kind of evidence was obtained.

## 3. Visual review

Inspect actual runtime captures at the supported default resolution and a smaller desktop viewport whenever presentation materially changes. Review both the title/menu state and action gameplay when relevant.

- **Silhouette:** Player, enemies, architecture, and interactables read at the game camera's distance.
- **Scale:** Fine voxel detail creates believable surfaces. Avoid oversized toy blocks, arbitrary per-cell noise, and unintentional stair-stepped anatomy.
- **Materials:** Metal, stone, bone, wetness, fire, and cloth react coherently to lighting. Color alone is not a material model.
- **Lighting:** There is a clear focal hierarchy. Exposure and bloom preserve detail. Dangerous effects and walkable ground remain readable.
- **Composition:** Foreground architecture does not conceal the player or block important interaction. Near-plane and shadow artifacts are addressed.
- **Motion:** Animation has intent, anticipation, and recovery. Camera and particles support impact without creating nausea or hiding attacks.
- **Interface:** Text is legible; numbers fit; borders, spacing, and alignment are deliberate; health/resource/cooldown information is unambiguous.
- **Identity:** Each chapter's palette, landmark, material vocabulary, and encounter behavior support its stated place in the campaign.

Concept art, generated promotional imagery, edited screenshots, or static HTML mockups never count as proof that the runtime produces an effect. Do not conceal a visual defect with a flattering crop or report a render as a playtest.

## 4. Engineering quality

Keep authoritative gameplay separate from rendering and DOM code. Centralize derived stats and item modifiers. Use typed content definitions, explicit state transitions, stable identifiers, bounded simulation steps, and seeded randomness where repeatability matters.

Own resource lifetimes. Dispose of replaced geometries, materials, textures, event listeners, audio nodes, and render targets. Avoid allocating large amounts of transient garbage per frame. Document retained caches and their bounds. Handle resize, visibility change, context loss where practical, and unsupported WebGL gracefully.

Validate external and persisted data at the boundary. Guard against non-finite values, invalid chapter indices, duplicate or missing item IDs, impossible talent ranks, and unsupported save versions. A version field without validation is not a persistence design.

No secrets, personal tokens, built dependency directories, or generated build output in source commits. Pin direct dependencies deliberately and commit the lockfile. Keep generated art provenance and third-party licenses explicit. Any external asset must have a known right to use it.

## 5. Performance targets and evidence

Performance is measured on named hardware, browser, resolution, quality preset, and representative scenes. The following are **production targets**, not results claimed for the first pass:

| Target | Budget or expectation |
| --- | --- |
| Main desktop target | Smooth 60 fps at 1920×1080 on a representative midrange discrete GPU selected during profiling |
| Lower quality path | A useful 30 fps floor on a selected integrated-GPU test device, subject to measured feasibility |
| Simulation | Fixed-step behavior remains stable when rendering slows; bounded catch-up avoids a spiral of death |
| Encounters | No unbounded accumulation of enemies, projectiles, particles, loot, or audio nodes |
| Chapter travel | Loading or generation work is bounded and communicated; repeated travel does not steadily leak memory |
| Input | Responsive movement and attacks without avoidable input buffering or frame-rate-dependent timing |

The first pass must capture available profiling evidence and document where target hardware was not available. A software-rendered headless browser is useful for functional smoke tests but does not establish player-GPU performance. Do not invent FPS numbers. Quality presets should affect real rendering cost and retain combat readability.

## 6. Accessibility and usability floor

Document controls in the game and repository. Use more than color for crucial information. Maintain readable text contrast and sensible default volume. Respect mute. Avoid rapid full-screen flashing. Provide pause and an understandable route out of menus. Strong camera shake and motion effects should be reducible as the options system matures.

Unsupported capabilities must be described honestly. Do not claim controller support, full remapping, screen-reader compatibility, localization, or comprehensive accessibility on the basis of a few buttons or labels.

## 7. Commit and review practice

Use focused commits with a clear reason and resulting behavior. Establish the game bible and standards before engine production; establish engine foundations before substantial campaign content. Keep source, tests, and corresponding documentation together when they describe one coherent change.

The pull request template must ask for:

- The concrete problem and resulting player or developer behavior.
- Relevant game-bible decisions and deliberate scope changes.
- Tests/builds and actual runtime evidence.
- Save, progression, performance, accessibility, and asset-provenance impact where applicable.
- Remaining known limitations.

CI should enforce repeatable type checks, meaningful tests, and a production build. Human or agent review must still assess art direction, fairness, usability, and claims. A green build alone is not acceptance of visual or game design quality.

## 8. Release language

Use **first playable pass**, **prototype**, **vertical slice**, or **production release** according to evidence. Seven connected combat chapters do not equal seven fully authored production chapters. PBR rendering and dense voxels do not alone prove photorealism. State what works, what was tested, and what remains.

The quality standard is permanent. The implementation earns its claims one verified result at a time.
