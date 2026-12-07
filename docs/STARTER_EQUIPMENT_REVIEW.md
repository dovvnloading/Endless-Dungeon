# Opening equipment review

**Scope:** follow-up to the twelve-piece opening equipment collection in [PR #4](https://github.com/dovvnloading/Endless-Dungeon/pull/4). **Recorded:** December 7, 2026.

The collection adds four weapons, four armors and four relics to ordinary drops in Chapters I–III. This follow-up makes their properties and portraits usable, repairs one physical connection in the Shift Bell, and verifies the actual equipment path. The [design and loot contract](STARTER_EQUIPMENT.md) remains the authority for item families, chapter pools and persistence. The opening-production milestone remains active.

## Changes under review

- Show selected-item portraits at 96×96 beside the item identity, retaining scrollable properties and pinned actions.
- Display movement and critical bonuses as fractional percentages and regeneration in ember per second, including equipment comparisons.
- Attach the Shift Bell's clapper stem to the crown and retain a generated-surface connectivity regression.
- Use explicit application readiness after browser navigation and reload, retaining successful HTTP, exact URL, rendered-frame, bundled-font, save and Continue assertions.
- Bring the branch up to date with the released main-branch recovery checks.

Item distributions, rarity, combat calculations, save version, legacy items and the existing equipped hero sculpture remain as documented in the collection contract.

## Evidence status

The clean local dependency install succeeded. The follow-up passed `npm run check`: strict TypeScript, **62 automated tests**, and the optimized production build. This includes the new bell connectivity regression and the existing ordinary-action seven-chapter campaign. The application bundle is `index-D05V_Ag_.js`, with stylesheet `index-BRsISdSk.css`. Candidate browser verification and native capture review are recorded here after they finish; the local checks alone do not establish browser success.

The local browser launch is unavailable: the supplied `/usr/bin/chromium` wrapper points to a missing executable, and the Playwright browser download returned HTTP 403. Browser evidence must come from the repository's GitHub-hosted canonical gates, without relaxing or skipping them.

## Earlier failure provenance

The incoming head `bc20a72ad0f64ab37e53b92a8dec4e9b5239a94e` had two different outcomes. [Run 47915762375](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47915762375) passed types/tests/build and eleven browser groups before its generic `networkidle` reload wait timed out. The follow-up replaces that wait with actual game readiness. [Run 47915750105](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47915750105) passed all fourteen baseline groups, six input groups and eight release groups before cancellation; no assertion failure was recorded, and the cancellation reason is unknown. Neither is claimed as a completed candidate verification.

The native incoming captures confirmed that all twelve authored portraits and ground items were connected to the real presentation. They also exposed the hidden selected-item portrait and ambiguous movement units. Those captures are prior-state diagnosis, not proof of the follow-up layout.

## Boundaries

The equipment browser scene is an explicitly constructed, validated checkpoint containing the twelve designs. Browser clicks and key presses exercise the normal game, but this scene is not an earned Chapter I–III playthrough. The separate ordinary-action simulation campaign uses real combat and progression actions with perfect state knowledge; it does not establish representative human balance or completion time.

Native screenshots establish the observed presentation at the recorded settings. Software SwiftShader checks do not establish player-GPU frame rates. Sustained player testing, final art-reference approval, subjective audio review and target-hardware profiling remain production work. Asset generation is bounded and cached, but first-use latency still needs hardware measurement.
