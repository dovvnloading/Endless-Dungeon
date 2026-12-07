# Opening equipment review

**Scope:** follow-up to the twelve-piece opening equipment collection in [PR #4](https://github.com/dovvnloading/Endless-Dungeon/pull/4). **Recorded:** December 7, 2026.

The collection adds four weapons, four armors and four relics to ordinary drops in Chapters I–III. This follow-up makes their properties and portraits usable, repairs one physical connection in the Shift Bell, and verifies the actual equipment path. The [design and loot contract](STARTER_EQUIPMENT.md) remains the authority for item families, chapter pools and persistence. The opening-production milestone remains active.

## Changes

- Show selected-item portraits at 96×96 beside the item identity, retaining scrollable properties and pinned actions.
- Display movement and critical bonuses as fractional percentages and regeneration in ember per second, including equipment comparisons.
- Attach the Shift Bell's clapper stem to the crown and retain a generated-surface connectivity regression.
- Use explicit application readiness after browser navigation and reload, retaining successful HTTP, exact URL, rendered-frame, bundled-font, save and Continue assertions.
- Bring the branch up to date with the released main-branch recovery checks.

Item distributions, rarity, combat calculations, save version, legacy items and the existing equipped hero sculpture remain as documented in the collection contract.

## Verified implementation

The reviewed implementation is [candidate 561c13b](https://github.com/dovvnloading/Endless-Dungeon/commit/561c13ba1c4b89b8543555c88667e331019f4712). It incorporates the concurrent `a11892a` validation update and the latest released main-branch fixes. Its complete tree matches the locally reviewed tree. Both required jobs in [pull-request run 47920599066](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47920599066) completed successfully. Deployment was correctly skipped for the pull request.

| Gate | Result |
| --- | --- |
| Clean install, strict TypeScript, simulation and production build | Passed locally and in CI; 62 automated tests |
| Baseline browser journey | 13 check groups passed |
| Starter equipment browser journey | 5 check groups passed |
| Input and pointer review | 6 check groups passed |
| Portable saves and graphics recovery | 11 check groups passed |
| Strict project-subdirectory hosting | 6 check groups passed |

The **41 browser check groups** ran in Chromium 159.0.8154.6 with software SwiftShader. All five JSON reports record `passed: true` and empty error arrays. All four reports that collect warnings have empty warning arrays. The release report separately records four expected graphics-failure messages from deliberate recovery tests. The application bundle is `index-D05V_Ag_.js`, with stylesheet `index-BRsISdSk.css`; the hosting report confirms these exact resources load successfully.

The 62 tests include the new bell connectivity regression and the existing ordinary-action seven-chapter campaign. The browser equipment journey verifies all twelve distinct selected portraits, exact fractional property values and positive/negative replacement comparisons, three equipped slots, protection and disabled salvage, reload/Continue persistence, ordinary ground navigation and pickup, successful salvage and its gold reward, and persistence of removal on the next Continue.

The evidence is attached to the linked run as `browser-evidence-47920599066` and `starter-equipment-evidence-47920599066`. Browser execution used the canonical GitHub-hosted runners because local Chromium installation was unavailable; no required assertion or publication gate was skipped.

### Native capture review

The six equipment captures from that run were inspected at their original resolution. These are actual runtime captures, without cropping, resizing, repainting or compositing. The equipment scene uses the Balanced preset.

| Capture | Observed result |
| --- | --- |
| Weapon, armor and relic at 1440×900 | Selected sculpture and identity are visible together; values and comparisons include the correct units; actions remain accessible. The two-line Banked Coal Reliquary name fits. |
| Inventory at 1920×1080 | Twelve authored portraits are visible, with a readable selected relic, complete properties and pinned actions. |
| Inventory at 1280×720 | The selected portrait and identity fit; properties scroll with an explicit prompt while Equip, Protect and Salvage stay visible. The browser test also scrolls to and checks the final property. |
| Ground collection at 1440×900 | The twelve distinct sculptures render on the dungeon floor. This intentionally dense fixture places all chapter families together; it does not establish ordinary drop density or label spacing under every encounter. |

Two unchanged native captures are retained in the repository:

- [Weapon inspection, 1440×900](media/starter-equipment-weapon-1440.png)
- [Compact inventory, 1280×720](media/starter-equipment-1280.png)

### Targeted resource and persistence inspection

A supplemental CPU integration probe exercised the renderer's actual loot creation and removal methods for all twelve identities at all seven deterministic drop orientations over four cycles. All 336 instances remained grounded at `y = 0.045`; the retained cache stabilized at twelve geometries. Per-drop beam materials were disposed, while the shared sculpture surface survived removal and disposed once with its factory. Generic reward markers retained their cleanup path. This establishes the checked ownership behavior, not GPU memory or device frame-rate performance.

The same review round-tripped twelve inventory and twelve ground identities with three equipped slots, and rejected an unknown art identity in each ground-item position. Existing versioned-save regressions continue to cover legacy items. The retained canonical tests cover the factory's shared-resource disposal, authored drop pools, derived equipment statistics and art validation.

### Reproduction

```bash
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:e2e -- --baseline-only
npm run test:e2e -- --starter-only
npm run test:input
npm run test:release
npm run test:pages
```

`npm run test:e2e` without a selector runs both smoke journeys. CI keeps the baseline journey and the starter equipment journey on separate runners; both jobs are required before publication. The equipment scene checks all twelve selected portraits, unit-accurate comparisons, visible actions and scrollable properties at 1440×900, 1920×1080 and 1280×720. It then uses normal Equip, Protect, reload/Continue, ground navigation, pickup and Salvage controls to check the saved item lifecycle.

## Earlier failure provenance

The incoming head `bc20a72ad0f64ab37e53b92a8dec4e9b5239a94e` had two different outcomes. [Run 47915762375](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47915762375) passed types/tests/build and eleven browser groups before its generic `networkidle` reload wait timed out. The follow-up replaces that wait with actual game readiness. [Run 47915750105](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47915750105) passed all fourteen baseline groups, six input groups and eight release groups before cancellation; no assertion failure was recorded, and the cancellation reason is unknown. Neither is claimed as a completed candidate verification.

The native incoming captures confirmed that all twelve authored portraits and ground items were connected to the real presentation. They also exposed the hidden selected-item portrait and ambiguous movement units. Those captures are prior-state diagnosis, not proof of the follow-up layout.

## Boundaries

The equipment browser scene is an explicitly constructed, validated checkpoint containing the twelve designs. Browser clicks and key presses exercise the normal game, but this scene is not an earned Chapter I–III playthrough. The separate ordinary-action simulation campaign uses real combat and progression actions with perfect state knowledge; it does not establish representative human balance or completion time.

Native screenshots establish the observed presentation at the recorded settings. Software SwiftShader checks do not establish player-GPU frame rates. Sustained player testing, final art-reference approval, subjective audio review and target-hardware profiling remain production work. Asset generation is bounded and cached, but first-use latency still needs hardware measurement.
