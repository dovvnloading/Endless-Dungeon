# Combat, materials, and detail QA

**Review date:** December 8, 2026. **Baseline:** `3c748cefc142dc4b9f9833f6925643c9741ce2a1` (version 0.3.0).

This is a corrective QA pass on the existing game. It preserves the seven-chapter campaign, fine-voxel direction, item economy, controls, and version-2 save format. AAA remains the production target. These corrections address demonstrable defects; they do not close the production-quality opening milestone.

## Scope and evidence

The review covers the authoritative combat loop, enemy commitments, ground warnings, rendering clocks, original material maps, voxel mapping, resource disposal, HUD input, ability information, checkpoint failure recovery, and the Chronicle. The existing campaign, collision, progression, save/migration, actor, geometry, audio-lifecycle, and release suites remain in force.

The clean baseline passed 66 automated tests, strict types, and the production build. The main branch's [successful browser run](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48115871338) supplies the original production screenshots and browser baseline. Its artifacts distinguish quality presets and include the opening, archive, Cinderworks, and third-ward checkpoint. The interactive title and save interface were also inspected in the published application.

Local Chromium could not launch: the supplied `/usr/bin/chromium` wrapper points to an absent binary. A normal Playwright installation attempt returned HTTP 403. Browser assertions and new captures therefore run through the repository's GitHub Actions browser environment. The candidate's checks and downloadable artifacts are the authoritative receipts for their completion; a locally passing type check is not a substitute for that evidence.

## Corrected defects

Severity here describes player impact, not a claim of formal certification. High issues affect combat fairness, a terminal state, or access to progression. Medium issues affect consistent presentation, information, or control. Low issues concern copy and smaller detail.

| ID | Severity | Reproduction and player impact | Correction and regression evidence |
| --- | --- | --- | --- |
| C01 | High | A lethal hostile projectile or ground effect could be followed by friendly damage, a kill, Mercy healing, a level-up, and loot collection in the same step. Both fixtures produced a dead player with **42 HP**. | A lethal transition stops later combat/reward work while retaining entity cleanup. The two regression cases assert 0 HP, one death event, no post-death kill/reward, stable dead state, and valid recovery. |
| C02 | High | Nova stunned a charging stalker, but its stored charge resumed after the stun without a new warning. | Strong stagger cancels the committed charge. A test starts an actual warned lunge, interrupts it, and observes beyond the stun window. |
| C03 | Medium | Lance or Nova immediately replaced a sword pose while an unfinished Cleave still delivered its delayed hit. | The accepted spell cancels the unfinished sword contact, as Dodge already did. The spell remains immediate and the sword cooldown remains spent. Separate spell tests reject concealed melee damage. |
| C04 | High | Cleave drew a wider sector than it struck, and its collision-body treatment differed from enemy melee. | Cleave draws the intended 2.3-radian sector and uses that same effect for contact. Both melee paths share the sector/body overlap calculation. Tests cover a body crossing the edge and one wholly outside it. |
| C05 | High | Separate angular and radial padding allowed a ground sector to hit beyond its outer diagonal corner. | Contact measures distance to the actual radial-edge segment, including inner/outer corners. Tests retain legitimate overlap and reject damage to a body completely outside the drawn warning. |
| V01 | High | Impact graphics changed scale after the warning, making part of a struck area appear safe. Annular attacks lost the clear relationship between their outer danger and inner safe region. Native captures also exposed a weaker strike flash after longer windups because opacity used the combined warning/contact lifetime. | A dedicated effect presenter retains the committed radius and safe hole through warning/contact. Sector side boundaries are explicit. Impact opacity fades over its own contact lifetime, independently of windup length. Geometry and phase regressions plus controlled WebGL captures check these behaviors. |
| V02 | Medium | Pause froze simulation and atmosphere, while particles, corpses, animated materials, actor motion, and parts of the camera kept advancing. Paused projectiles could repeatedly emit trails. | A frozen presentation clock and emission guard preserve the combat picture. The browser fixture compares the complete underlying rendered canvas across paused frames, including a projectile, corpse, particles, and archive water. |
| V03 | Medium | The normal map's vertical height derivative used image-row direction rather than the flipped texture-V direction, inverting part of the surface relief. | The map generator accounts for CanvasTexture orientation. A directed height-ramp regression checks both axes and the generated normal. Albedo remains sRGB; normal and roughness maps remain linear. |
| V04 | Medium | Every tiny voxel face used the entire texture range. A material repeated on each cell, so changing voxel resolution also changed apparent grain scale. | Face UVs use continuous local metre coordinates with consistent tangents. Tests compare adjacent faces and different cell sizes. This repairs surface continuity; it does not claim authored material reference matching. |
| V05 | Medium | Particle instancing buffers and a directional-shadow render target lacked explicit final disposal. | Both are released with the renderer. Existing actor/world ownership and scene-replacement checks remain intact. |
| U01 | High | Closing a panel opened by a HUD button restored focus to that button after resuming the world. The next Space could reopen Equipment instead of dodging. | Gameplay keeps canvas focus; title/outcome menus retain UI focus restoration. The input browser suite follows mouse-opened Equipment → Escape → Space and requires Ashstep. |
| U02 | High | When browser storage failed, returning to the title made the current descent unavailable to Continue and Download. | Retain the latest checkpoint in memory, label it **Session only**, and keep Continue/export working. A failed write takes precedence over stale storage; successful persisted saves remain authoritative. The recovery suite verifies title, download, and Continue while storage remains denied. |
| U03 | Medium | Afterimage reduced Dodge's real cooldown while the mask and tooltip still used the base 1.55 seconds. | Combat and HUD use one talent-adjusted cooldown helper. Simulation tests cover all supported ranks; the UI browser suite checks the effective duration, mask, and accessible status. |
| U04 | Medium | A full-life flask looked usable, and ability descriptions did not explain current blockers. | Slots show full life, empty flasks, insufficient ember, or remaining cooldown, using real state in both visible and accessible text. |
| U05 | Medium | Opening Chronicle from a freshly loaded title showed initialized Chapter I history even when a later checkpoint existed. | Chronicle reads validated saved chapter/seal/memory metadata without changing the initial game world, simulation time, or stored checkpoint. A separately labeled Chapter III UI fixture verifies six memories and recovered-seal text before Continue. |
| U06 | Low | A just-defeated keeper and the final seal could still appear unfinished in Chronicle; title copy could say “1 memories recovered.” A settings warning could also suppress a later save warning. | Completion follows actual boss defeat, singular copy is corrected, and settings/save warnings have separate flags. |

Seven combat regressions failed on the baseline before their corrections. The cooldown agreement case is additional consistency coverage. Existing assertions were retained.

## Combat decisions

This pass removes accidental behavior without introducing a new attack-buffer system or broadly retuning enemy damage. Lance and Nova remain immediate answers to input. Cancelling a sword anticipation with one of those spells removes the unshown sword impact; it does not refund Cleave's cooldown. A new shared recovery gate would require deliberate input buffering and tuning, so that change is outside this corrective pass.

Enemy collision bodies may overlap a marked boundary before their centers enter it. The corrected collision test checks that actual overlap. It does not convert an attack into a center-point-only test.

The Bell's Second Voice still attempts its redirect on the first impact, as its content description specifies. An unavailable first-impact target is not silently changed into a later ricochet opportunity.

## Campaign variation review

The existing ordinary-action campaign agent was run with five seeds. It uses only ordinary movement/skill/equipment/talent/retry actions, but knows the nearby simulation state exactly. Each run completed seven chapters, 21 wards, 14 memories, seven caches, and a loadable final victory. Every selected seed finished at level 16 without a death.

| Seed | Chapter I–VII simulation seconds |
| --- | --- |
| `1` | 52 / 73 / 62 / 58 / 82 / 54 / 63 |
| `1937` | 57 / 53 / 67 / 61 / 199 / 53 / 64 |
| `84021` | 53 / 83 / 65 / 58 / 130 / 50 / 61 |
| `20261208` | 52 / 95 / 61 / 67 / 79 / 47 / 63 |
| `4294967295` | 53 / 96 / 68 / 66 / 88 / 48 / 57 |

These timings characterize this automated strategy and compact content. They do not estimate a normal player's campaign duration or establish a difficulty target. The longer Chapter V route is a useful focus for ordinary-player navigation review.

The seed is now a reproducible test input, while the canonical test keeps its original default:

```bash
ED_CAMPAIGN_SEED=1937 node --import tsx --test tests/simulation-campaign.test.ts
```

## Runtime acceptance and reproduction

```bash
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:e2e
npm run test:input
npm run test:release
npm run test:pages
npm run test:ui
npm run test:atmosphere
npm run test:visual
npm run test:production
```

The browser matrix now includes two previously missing areas. `test:visual` runs isolated development presentation fixtures using the existing development-only engine/renderer harness; no mutation API is added to production. It isolates annular/sector warnings, contact, pause, and original material maps. Its render-only captures intentionally hide the DOM overlay so HUD animation cannot be mistaken for a changing world canvas. Normal UI presentation is covered separately by the production UI suite.

`test:production` uses checkpoints exported from the successful ordinary-action campaign, then exercises the real production UI and navigation. It inspects the optional route, all seven chapter scenes, options, scene replacement, a Bellkeeper encounter, and final completion/reload. It remains distinct from an uninterrupted human playthrough.

The other browser suites verify the compiled distribution, input cancellation, save transfer/recovery, Pages paths, equipment, interface, and atmosphere. GitHub preserves each suite's report and any captured screenshots. All suites remain required before the existing main-branch deployment; pull requests do not publish the game.

CI review also repaired four harness issues. The extended production review now checks the current title/control label rather than an obsolete version label. Its memory step focuses the actual toast's Read button and activates it with Enter; the existing UI keeps focused toasts alive, so animation-stability polling cannot outlive the temporary action. All memory, save, and pause/resume assertions remain. Its completed-save reload now waits within the existing 45-second bound for the visible victory action to receive the UI's scheduled animation-frame focus before asserting that focus. The initial victory review already waited for rendered frames and passed the same focus check. The injected mid-run graphics-failure test explicitly waits for fault delivery before starting its unchanged 30-second recovery-visibility deadline; fault delivery remains bounded at 45 seconds. Its report records request, throw, teardown, and verification timestamps. Checkpoint preservation, visible and focused recovery before native teardown, canvas removal, actual reload, and Continue assertions remain required. The original timed-out capture showed a visible, focused recovery screen and completed teardown; the added diagnostics measure fault delivery and recovery separately without assuming which stage caused that earlier timeout.

## Visual assessment and remaining production work

The baseline is readable and has a coherent iron, brass, ash, and ember palette. The UI has a clear hierarchy, and the opening's landmarks are identifiable. The runtime still shows a regular repeated slab grid, exposed platform edges, and repeated architectural assemblies. Correct texture coordinates and normal orientation improve material behavior, but they cannot supply missing authored composition.

The following are open acceptance items, rather than fixes claimed by this patch:

| Priority | Remaining work | Acceptance evidence needed |
| --- | --- | --- |
| 1 | Prove the opening fight with ordinary players: aiming, threat reading, cancel behavior, dodge timing, healing pressure, and how quickly controls become understandable. | Recorded sessions with failures and repeated attempts, including players unfamiliar with the game. Tune from those observations. |
| 1 | Give each keeper a distinct silhouette and animation language; the seven keepers still share a base sculpture. | At game-camera distance, players identify attacks and boss identity without relying on a nameplate or palette. |
| 1 | Author the opening's material and environmental detail: larger-scale wear, less regular floor patterning, believable transitions, focused debris/ash placement, and a stronger surrounding space. | Approved runtime reference frames with consistent texel density, roughness, lighting, and collision, including motion inspection for shimmer. |
| 1 | Establish target-device performance. | Named GPU/CPU/browser, resolution and preset, frame-time distributions in the densest encounters, and a sustained session. Software SwiftShader screenshots and draw counts do not prove 60 fps. |
| 2 | Refine contact animation, recovery, hit reactions, audio transients, and the combat mix as a connected event. | Real-time viewing/listening and player assessment under multiple simultaneous threats. Structural rig/audio tests cannot approve feel or sound quality. |
| 2 | Improve authored encounter and route variety in Chapters II–VII after the opening establishes the recipe. | Distinct encounter lessons and environmental storytelling beyond shared rooms, behaviors, and palette changes. |
| 2 | Broaden compatibility and accessibility. | Additional browser/device runs, keyboard-only menu review, contrast and non-color danger review, remapping/controller decisions, and user testing at supported text/HUD scales. |
| 2 | Sustain long-session and repeated-recovery testing. | Stable memory/resource behavior through real extended sessions, repeated deaths, travel, saves/imports, and graphics interruptions. |

No new external art or audio assets are introduced. Original procedural asset provenance and third-party notices remain unchanged. The corrected game remains a compact proving campaign with an unfinished production-quality opening.
