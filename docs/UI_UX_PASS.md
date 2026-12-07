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

Run the canonical types, simulation, production build and existing browser/recovery gates. Add focused UI tests for navigation, focus, keyboard inspection, Continue priority, real talent purchases and compact layout. Inspect native title, HUD, equipment and utility captures at the supported desktop sizes: 1280×720, 1440×900 and 1920×1080. Record the reviewed commit and observed results after execution; this design document is not verification evidence.

Software-rendered checks do not establish hardware frame rates or representative human balance. The pass does not claim mobile/touch support, remapping, a complete accessibility audit or production art signoff.
