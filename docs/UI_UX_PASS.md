# The Ashwarden's field folio

**Design established December 7, 2026.** This pass responds to the owner's request for a substantial, distinctive UI/UX overhaul. It preserves the game bible, combat rules and authored equipment collection.

## Problems to solve

The incoming interface gives nearly every screen the same dark green boxes, fine gold borders and very small labels. Important choices compete with decoration. The returning player's Continue action is secondary to starting over. Inventory properties fall below flavor text at compact desktop sizes. Utility screens lose their navigation origin, and keyboard inspection requires tabbing through every item.

## Direction

Treat the interface as the Ashwarden's field folio: blackened iron navigation, warm bone reading surfaces, copper marks, clear typesetting and decisive spacing. Keep the actual dungeon visible around the interface. The Hollow Crown leads the title identity; Endless Dungeon remains the project name. Use authored composition and world-specific information rather than adding ornamental boxes.

Each surface has a job:

- **Title:** one primary action. Continue first for a returning player, with a summary derived from the validated checkpoint. Starting again remains deliberate.
- **Equipment:** worn equipment and character totals at the left, an inspectable pack ledger in the center, and a large selected item with comparison numbers before flavor text at the right. Actions stay reachable.
- **Talents:** three distinct disciplines with effects, current ranks and the cost of a permanent choice visible together. Do not imply prerequisite connections that the game does not implement.
- **Chronicle:** chapter index and a readable folio page, with recovered memories as an actual collection. Future chapters retain their unrevealed status.
- **Settings and help:** legible labels, grouped controls and a clear route back to the originating menu. All options remain connected to real behavior.
- **HUD:** compact objective hierarchy, readable map and keyboard action instruments, enough contrast over dungeon light, and a clear center for combat. Do not style non-clickable instruments as buttons.

## Interaction requirements

Keep gameplay isolated while a panel is open. Restore focus to a visible, enabled control after mutations. Support arrow-key and Home/End equipment inspection, direct panel switching and an explicit Back route. Preserve destructive-action confirmations, protection, save validation, reduced motion, keyboard guidance and legacy equipment fallback. Death must offer a route back to the title as well as retry.

## Acceptance evidence

Acceptance requires the canonical types, simulation, production build and existing browser/recovery gates, plus focused UI checks for navigation, focus, keyboard inspection, Continue priority, real talent purchases and compact layout. Native title, HUD and equipment captures cover 1280×720, 1440×900 and 1920×1080. Talents, Chronicle, pause and settings are captured at 1440×900. The implementation and observed results are recorded below, separately from this initial design plan.

Software-rendered checks do not establish hardware frame rates or representative human balance. The pass does not claim mobile/touch support, remapping, a complete accessibility audit or production art signoff.


## Implementation and review record

**Final interaction implementation:** `271021f1aa5028267ef2f933e7b1ffdb38472277`. [Pull request #5](https://github.com/dovvnloading/Endless-Dungeon/pull/5) is stacked on the starter-equipment pass, #4. The retained native captures and completed visual suites use `5e929ac877a568a7084b59a6551239378c1d7303`; the final follow-up improves guide focus and parent-menu scroll restoration without changing the pictured layouts. [Visual-review workflow](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47933792201).

| Evidence | Observed result |
| --- | --- |
| Final local types, simulation and production build | Passed; 62 automated tests |
| Visual-revision UI browser suite | Passed; 12 groups and 13 native captures, no browser errors or warnings |
| Visual-revision starter equipment suite | Passed; five groups, no browser errors or warnings |
| Native visual inspection | Title, HUD and equipment at all three desktop sizes; Talents, Chronicle, pause and settings at 1440×900 |

**Full regression outcome:** tracked in [PR #5's verification record and checks](https://github.com/dovvnloading/Endless-Dungeon/pull/5). An earlier canonical attempt completed eleven baseline groups before its 30-second document-navigation wait expired during reload; the failure capture showed the new boot screen. The final follow-up gives document navigation the existing bounded 90-second cold-boot allowance, retaining HTTP success, application readiness and gameplay assertions. The final full regression run includes the new guide reading-focus and parent-scroll checks.

The title's chapter, level, recovered-memory and completion summary comes from the production checkpoint validator. Merely finding bytes in storage does not expose Continue. Starting again remains a deliberate confirmation. No simulation statistics are duplicated in a presentation-only model.

Equipment now keeps worn gear, the pack and selected-item inspection in distinct columns. Working item bonuses and replacement deltas precede flavor text; fractional percentage and ember-per-second values retain their units. Equip, protection and salvage stay outside the scrolling properties region. At 1280×720 the character sidebar scrolls to its refill section; this pass does not claim every secondary control is initially visible.

Back and Escape return through nested utility menus and restore the parent scroll position, while Close leaves the entire panel chain. Equipment/Talents/Chronicle tabs replace the current folio section instead of accumulating a navigation trail. Focus returns to a visible, enabled control after mutations, including after spending the final talent point. The guide opens with reading focus on its introduction instead of an offscreen footer control. Arrow keys, Home and End inspect the pack without equipping an item.

The talent layout was refined after inspecting the first native capture: unused vertical space was removed without reducing type size. All nine choices are checked for complete visibility at 1440×900. Long utility pages and compact desktop panels retain scrolling. Secondary paper text was darkened, with a separate darker inventory metadata color to preserve readability on hover.

### Native captures

These are unmodified production-browser PNGs. The review checkpoint is deliberately constructed and production-validated: level 2, twelve starter items (one deliberately marked rare to exercise salvage confirmation), two recovered Chapter I memories and one talent point. It is not an earned campaign playthrough.

- [Title and validated Continue](media/ui-folio-title.png)
- [Equipment, comparisons and protection](media/ui-folio-equipment.png)
- [All nine talent choices](media/ui-folio-talents.png)
- [Chronicle chapter page](media/ui-folio-chronicle.png)

The CI artifact also retains native title, HUD and equipment captures at 1280×720, 1440×900 and 1920×1080, plus pause and settings at 1440×900. Tests exercise actual mouse/keyboard interactions, settings, selection, rare-salvage cancellation/confirmation, talent spending, reload and Continue; diagnostics are read-only. The separate starter suite covers ordinary ground pickup, equip, protection, salvage and checkpoint restoration.

### Original artwork and review limits

The fractured-crown/furnace engraving and small Ashwarden stamp are original vectors in `src/ui/folio-marks.ts`. They use no external image assets. The twelve equipment portraits come from the game's existing authored voxel models; the UI neither substitutes concept art nor invents item identities. Existing licensed fonts and notices remain part of the distributable build.

The captures use headless Chromium and software SwiftShader with the Balanced presentation preset. They establish rendered layout and functional behavior, not hardware GPU frame rates, a representative human balance study or a comprehensive accessibility certification. Keyboard and mouse on desktop remain the supported input scope.
