# Opening production pass validation

**Build stage:** 0.2.0, opening production pass. **Validation date:** December 7, 2026.

This report records the second pass over the playable seven-chapter foundation. It distinguishes simulation tests, real browser inputs, valid checkpoint fixtures, and visual inspection. These checks do not certify final AAA production quality, photoreal fidelity, human-tested balance, or target-device frame rates. The [archived v0.1 report](VALIDATION_V0_1.md) retains the baseline evidence.

## Canonical checks

`npm run check` passed strict TypeScript, **47 automated tests**, and the optimized production build (`index-CYIK5vYO.js`). The application bundles its fonts and renderer and includes third-party notices; there is no runtime CDN dependency. Direct dependency versions remain unchanged from v0.1.

| Area | Observed evidence |
| --- | --- |
| Simulation, navigation and baseline systems | Fixed-step parity, bounded long frames, pause, swept collision, ground navigation, combat timing, resource/cooldown costs, equipment/talents, ward/boss/exit gates, death recovery, reward bounds and valid drops |
| Expanded opening and discoveries | Safe Last Hearth arrival, connected optional route, reachable interaction approaches for physical lecterns/chests in all chapters, guarded one-use rewards, full-pack recovery, and persistence through actual death/retry |
| Relic mechanics | Delayed Nova echo at its original position without a second cost; distinct-target Lance redirection with reduced damage; bounded damaging patches along an actual dodge |
| Equipment safety | Protected items cannot be salvaged; locks persist and can be deliberately removed |
| Persistence | Real v1 journeys migrate while retaining progression and item identities; v2 rejects unknown powers, invalid locks, impossible discovery IDs and forged migration provenance; malformed saves fail atomically |
| Character geometry and lifecycle | Six rigs retain finite weighted vertices, valid joint indices, conservative action/death/revival bounds, shared surface resources, and independently disposed skeleton textures |
| Action presentation | A shorter spell interrupts the cleave-facing lock by actual action identity, rather than relying on a longer animation timer |
| Mocked audio lifecycle | Exact mute, 24-short-voice cap, six persistent sources, bounded local threat pressure, unavailable/suspended contexts, retry, partial initialization cleanup and disposal |
| Architectural/voxel geometry | Hidden-face removal, grouping, bounds, outward winding, invalid allocation rejection, and closed chamfered cells and dressed floor slabs |
| Landmark placement | The actual landmark generator's substantial supports and boiler bodies clear the union of traversable rooms across all seven layouts; affected windows and the crossing boiler retain bounded local placements |

The test composition is **34 simulation tests, 6 presentation tests, 5 voxel/geometry tests, and 2 landmark-placement tests**. Mocked audio tests verify lifecycle and limits, not how the mix sounds on real headphones or speakers.

## Ordinary-action full campaign

The campaign regression uses ordinary movement, targeting, skills, dodge, healing, interactions, and public equipment/talent actions. It does not force health, damage, enemy populations, coordinates, objective flags, or rewards to reach completion. Its policy now seeks both memories and the guarded reliquary in every chapter before continuing.

| Result | Observed value |
| --- | ---: |
| Chapters completed | 7 |
| Ward-seals bound | 21 |
| Memories recovered | 14 |
| Relic caches opened | 7 |
| Enemies defeated | 192 |
| Items found | 57 |
| Final level | 16 |
| Deaths | 0 |
| Damage taken | 1,934 |
| Simulated duration | 704.6 seconds |
| Nova echo / ember trail / Lance redirect proc events | 8 / 190 / 5 |

The agent has exact knowledge of nearby simulation state and immediate equipment decisions. Its duration and survival are **progression evidence, not human completion-time estimates or a final balance assessment**. The extended Chapter V time includes the policy's navigation/targeting behavior; it is not an authored chapter-length target.

The generated chapter-entry, earned-cache, awakened-Bellkeeper and final-victory fixtures all pass a real load round trip. They preserve the game's checkpoint semantics: the optional cache fixture resumes at the Last Hearth because no ward has been bound; the boss fixture resumes at the actual third ward at `(18, -7)`.

## Save migration review

Version 2 retains the existing browser storage key. It accepts supported v1 data through explicit migration, preserves item IDs and existing progression, moves the old unbound opening arrival to the Last Hearth, and introduces optional encounter guardians once. A v2 payload cannot claim decoder-only migration provenance.

Two real v1 snapshots are retained as repository regression fixtures. An additional independent audit migrated and round-tripped eight previously earned v1 states: seven chapter checkpoints and the active first boss. The new optional-route work preserves the original wards, boss and exit coordinates. Discovery IDs are checked against reachable campaign content, and used objects are rebuilt from persisted discovery state.

## Production browser review

The extended production review ran against `index-t9m3DOeC.js`, with the corrected landmark geometry. Fifteen assertion groups were observed passing through the live Bellkeeper encounter: fresh High startup, first-memory input, earned relic protection/equipment, options, all seven valid chapter restores, and repeated scene replacement. An execution-session interruption ended that run before its victory/reload checks and final report were written. It is retained as partial evidence; no completed full-run or zero-error total is claimed for that interrupted session.

The final simulation correction resets unused ember-trail charges when a later dodge starts, including after changing relics. A focused regression first reproduced three unauthorized patches, then observed zero after the fix. The final render correction replaces legacy disconnected stacks of wood inside Chapter V's combat floor with shallow root litter; its continuous exterior root assemblies remain the tall organic silhouette.

Both remaining browser gates completed on final `index-CYIK5vYO.js`:

| Gate | Result and scope |
| --- | --- |
| `npm run test:production -- --targeted` | **7 assertion groups passed, zero errors and zero warnings.** Actual ground navigation to the earned/opened reliquary, corrected Chapter V, repeated scene replacement, saved victory with all 14 memories, modal return focus, protected new-game cancellation, and full reload/Continue recovery |
| `npm run test:e2e` | **11 assertion groups passed, exit 0, zero errors and zero warnings.** WebGL initialization, new-game checkpoint, keyboard and ground-click movement, real skill/resource/cooldown changes, equipment pause/resume, talents/journal, persisted quality/reduced-motion settings, smaller desktop layout, protected save replacement, Continue and full reload |

The targeted review used Balanced for its route and scene-replacement sequence, High at 1440×900 for the opened-reliquary capture, and Balanced at 1280×800 for Chapter V/victory. Canonical smoke used Balanced at 1440×900 followed by Low at 1280×720. Each selected review completed before its browser closed. Reports are written to `artifacts/production-review/report-targeted.json` and `artifacts/smoke-report.json`; the earlier interrupted full review retains its separate partial record.

The route initially requested two points inside real seeded pillars. The harness was corrected to use walkable waypoints and wait three rendered frames for camera settlement between successful arrivals. The game's collision behavior, the 1.25-meter arrival assertion, and the 45-second state timeout were retained. This was a review-route correction, not a disabled gameplay check.

To reproduce from a clean checkout:

```bash
npm ci
npm run check
npx playwright install chromium
npm run test:e2e
npm run test:production -- --targeted
```

`npm run test:production` selects the longer, complete review. Its earlier interrupted execution must not be reported as a completed pass. Both modes export earned campaign fixtures by running the existing simulation regression, and their reports remain `passed: false` until every selected assertion completes.

## Runtime capture and resource evidence

The publication gallery contains native browser JPEG captures at quality 86, without cropping, image editing or transcoding:

| Capture | State and settings |
| --- | --- |
| [Title](media/title.jpg) | Fresh title, 1440×900, High |
| [Opening](media/first-playable.jpg) | Fresh Last Hearth arrival, 1440×900, High |
| [Earned equipment](media/equipment.jpg) | Actually earned Ilyra's Refrain, equipped/protected through the UI, power explanation scrolled into view, 1440×900, High |
| [Opened reliquary](media/reliquary.jpg) | Earned cache checkpoint, nine real navigation waypoints around physical pillars, open hinged chest, 1440×900, High |
| [Bellkeeper](media/bellkeeper.jpg) | Earned third-ward checkpoint, real navigation and Nova/Lance inputs, 1280×800, Balanced |

Motion is enabled and audio muted in these captures. Title, opening, equipment and Bellkeeper use `index-t9m3DOeC.js`; the final build changes the isolated trail-budget rule and Chapter V's root litter, leaving the pictured Chapter I presentation intact. The reliquary uses final `index-CYIK5vYO.js`. The final Chapter V recapture is recorded in the targeted review. No generated concept image or static mockup is used as application evidence.

The independent visual review inspected all seven chapter arrivals and the opening, memory prompt, equipment and action frames. It found readable role silhouettes and no obvious detached joints or floating actor in the observed poses. The corrected Crown window is visible outside the nave; the exact Cinderworks crossing-boiler clearance is established by the real-geometry regression because that location lies outside its arrival capture. These stills do not establish animation quality throughout movement or a subjective audio mix.

### Measured scene replacement

The completed resource assertion on final `index-CYIK5vYO.js` used **Balanced quality at 1280×800**, restoring valid saves through Continue. Its sequence was Chapter I → Chapter V → Chapter I → Chapter I:

| Chapter I observation | Geometries | Textures | Reported draw calls | Reported triangles |
| --- | ---: | ---: | ---: | ---: |
| First sample | 47 | 40 | 280 | 786,449 |
| Return after Chapter V | 47 | 40 | 280 | 786,449 |
| Repeated replacement | 47 | 40 | 280 | 786,449 |

This is an observed plateau over the tested replacement sequence, not a long-session memory or hardware-performance certification. The earlier seven-chapter tour also passed its repeated-resource assertion before interruption, but its exact values were not serialized and are not reconstructed here.

## Environment and remaining acceptance work

Local checks use Node.js 24.22.3, npm 11.19.1, Chromium 158.0.8127.0 and the committed lockfile. Browser rendering uses software SwiftShader in managed Linux, with the executable supplied through `PLAYWRIGHT_CHROMIUM_EXECUTABLE`. GitHub Actions installs its own Playwright Chromium and runs the clean-install canonical and browser gates.

The six sculpted role profiles are generated and articulated in the runtime. The seven keepers still share a base sculpture. The audio is original procedural synthesis; final performances, a professionally reviewed mix, and subjective device listening are not established by mock tests. Chapters II–VII remain compact configurations with additional landmarks and discoveries, rather than completed full-length production chapters.

The active production-opening milestone still requires agreed visual-reference review, sustained representative-player onboarding/combat/balance testing, target-GPU profiling, long-session memory assessment, broad browser/device checks, and comprehensive accessibility review. Software-rendered screenshots and passing tests support the engineering and presentation review; they do not establish a 60 fps result on player hardware.
