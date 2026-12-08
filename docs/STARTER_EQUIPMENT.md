# Opening equipment collection — art direction and loot contract

## Purpose and production boundary

The first three chapters should introduce the buried city's material culture through equipment a player can actually earn, inspect, equip and salvage. Twelve new original designs are the scope: four weapons, four body-armor pieces and four relics. No new slot, combat animation, damage type, affix or relic power is invented. These assets target the standing fine-voxel quality bar; visual approval requires actual game-camera review, not the existence of geometry or an attractive concept sheet.

## Design matrix

Base stats below are unscaled common-family values, not the final UI numbers. All displayed and equipped numbers come from the same existing simulation path.

| Origin | Piece | Slot | Construction and identifying silhouette | Base stats / decision |
| --- | --- | --- | --- | --- |
| I — Ashen Threshold | Vigilkeeper’s Longsword | Weapon | Straight fullered steel, three brass watch rings, leather grip | 9 damage, 2.5% crit; measured precision |
| I | Navebreaker | Weapon | Broad asymmetrical reclaimed hinge steel, notched back, blunt guard | 11 damage; reliable direct damage |
| I | Pilgrim’s Jack | Armor | Quilted linen, hide, shoulder pads, brass buckles | 3 armor, 15 life, 2.5% movement; light protection |
| I | Last Hearth Lantern | Relic | Small brass cage, amber glass, capped handle | 10 life, 1.4 ember/s; resource recovery |
| II — Drowned Archive | Sounding Sabre | Weapon | Shallow curved steel, verdigris knuckle bow | 8 damage, 5.5% crit, 1.5% movement; precision and mobility |
| II | Archive Lamellar | Armor | Overlapping bronze scales on teal cloth, staggered lacing | 4 armor, 10 life, 4% movement; mobility |
| II | Diver’s Halfplate | Armor | Ribbed bronze shell, high collar, salt-darkened straps | 7 armor, 13 life; damage mitigation |
| II | Sounding Weight | Relic | Faceted bronze plummet, suspension ring, blue ceramic inset | 17 life, 3.5% crit; survival and precision |
| III — Cinderworks | Shift-End Falchion | Weapon | Clipped blade, heat-blued spine, copper grip collar | 10 damage, 1 ember/s; attack-and-cast rhythm |
| III | Kilnward Cuirass | Armor | Dark overlapping iron, copper rivets, asymmetric heat shield | 5 armor, 20 life, 0.55 ember/s; sustained casting |
| III | Shift Bell | Relic | Flared iron bell, cracked copper lip, visible clapper | 3 damage, 8 life, 4% crit; offense |
| III | Banked Coal Reliquary | Relic | Hinged fireclay-lined iron cage with ember visible through lattice | 8 life, 1.8 ember/s, 2% movement; resource and movement |

## Drop and persistence contract

- Ordinary item-drop probability stays at 27% per non-elite kill; elite item drops and existing ground caps are unchanged. Boss and guarded cache legendary reward paths stay unchanged.
- Chapter I draws equally from its four designs. Chapter II and III draw 80% from the four local designs and 20% from the combined earlier designs. This deliberately introduces weapons first, armor choices next and more relic options in the Cinderworks. No future-family leaks or guaranteed complete collection in one run. Chapter IV onward uses existing generic loot.
- Rarity retains existing 42% common, 42% magic, 16% rare thresholds. Common/magic/rare multiply authored base stats by 1 / 1.2 / 1.5. Damage, armor and life also use the existing depth/level factor; critical chance and movement use rarity only; ember regeneration scales more conservatively. These pieces have deliberately authored stat profiles instead of arbitrary random affix text. Later generic and legendary items keep existing behavior.
- A stable optional art identity is separate from the unique inventory instance ID. Old v1/v2 saves need no migration and retain their exact earned items; new identities persist on both ground drops and inventory items. The existing save decoder rejects unknown or mismatched art IDs. The random stream is deterministic within this content revision; subsequent rolls may differ from older builds.
- Models describe the dropped item, and the inventory portrait is derived from that model. The Ashwarden's existing equipped armor and weapon rig does not change mesh in this pass. Item names, rarity labels, stats, comparisons, protection and salvage remain usable; no information is conveyed exclusively by color.

## Art construction and acceptance

All meshes are original authored procedural sculptures, not external asset imports. Each design has its own solid/void structure, material boundaries, edges and fittings. Use fine material-indexed voxels, exposed-face extraction and local occlusion; retain metal, leather, cloth, ceramic, glass and soot roughness differences. Keep the brightest accents small and motivated by the source material. All pieces share the established cathedral/archive/furnace palette, not rarity-colored surfaces.

Review gates before calling the collection production-approved:

1. Inspect every real model on dark dungeon floor under chapter lighting, including rotated views. Check tip, grip and guard connectivity, garment edges, relic cages, material contrast, grounded placement and silhouette at normal game zoom.
2. Inspect inventory and equipped-slot portraits at 1920×1080 and smaller desktop sizes; preserve readable item labels, scroll and focus behavior. Check color-independent recognition and legacy icon fallback.
3. Play fresh Chapter I–III runs, including ordinary drops and elites, pickup, equip, salvage, save/reload and onward travel. Assess actual tradeoffs and reward pacing without assuming statistical tests establish balance.
4. Run canonical type/simulation/build/browser gates. Check geometry/material disposal after chapter travel and context recovery, and representative dense-drop performance. Record actual captures and hardware before claiming a measured quality or performance result.

See the repository quality bar for permanent acceptance requirements. Equipped model swaps and bespoke item-specific attacks are out of scope; balance, art direction and performance are not considered approved until the listed evidence exists.

## Automated evidence path

The canonical test suite covers the twelve unique geometries, bounded mesh resolution and material data, cache disposal, seeded chapter pools, supported stats and v2 save validation. The browser smoke suite constructs a test-only, validated checkpoint with the twelve items in inventory and on walkable ground. It seeds an isolated browser context before boot and verifies the exact checkpoint before Continue, preventing the previous session's legitimate pagehide/visibility/autosave handlers from replacing the test data. It captures the real world and each slot filter at 1440×900, and the inventory at 1920×1080 and 1280×720, as starter-loot-* artifacts. It asserts twelve distinct loaded image sources and ground labels, viewport containment and absence of runtime/shader errors. It also exercises selected portraits, property units and comparisons, scrolling, Equip, Protect, reload/Continue, ordinary ground navigation and pickup, Salvage, and saved removal. This fixture proves the assets are connected to the actual presentation; it is not an earned campaign, a subjective art signoff or a GPU performance benchmark.

The complete local `npm run test:e2e` still runs both journeys. CI runs `--baseline-only` and `--starter-only` on separate runners, retaining the original assertion and screenshot coverage, reports and deployment dependency. Both are mandatory for publication. Browser navigation checks a successful document response and the game's actual completed boot; it does not depend on the `networkidle` heuristic. Cold software-rendered boot has a bounded 90-second allowance, while existing gameplay waits and screenshot deadlines remain unchanged.

## Inspection follow-up

The selected item has a visible portrait beside its name and rarity, inside the scrollable inspection region. The [field-folio UI pass](UI_UX_PASS.md) scales it from 100×100 at compact desktop height to 144×144 on large desktops, and places comparison statistics before flavor text. Equip, protection and salvage actions remain outside that region so a long description cannot push them out of reach. Older equipment retains its original icon fallback.

Critical chance and movement bonuses use fractional percentages in both properties and replacement comparisons: a stored multiplier of `0.025` displays as `2.5%`. Ember regeneration includes `ember/s`; the character sheet uses the same critical-chance precision. The authoritative statistics and balance values are unchanged.

The Shift Bell's hanging stem now joins its crown after voxel sampling. A topology regression inspects the generated surface to catch a detached clapper. Other sculpts retain their established silhouettes and materials.

Browser verification uses successful document navigation, actual rendered frames and loaded bundled fonts for startup/reload readiness. It retains the full checkpoint, Continue, input and runtime-error requirements. See [the equipment review record](STARTER_EQUIPMENT_REVIEW.md) for exact evidence and remaining production work.
