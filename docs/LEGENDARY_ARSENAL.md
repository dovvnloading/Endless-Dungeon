# Legendary arsenal — first integration pass

Seven named weapon families support the existing Ashwarden kit rather than adding unrelated controls. The existing chapter boss relics and guarded caches keep their rewards. Each defeated boss additionally drops its chapter weapon, including the final boss; two reserved ground slots keep both rewards within the validated save budget. Elites have a 12% chance to drop an additional chapter weapon only when the ordinary ground-item budget permits. Earlier ordinary weapon families and their drop distributions are unchanged.

| Chapter | Weapon | Equipped power |
| --- | --- | --- |
| I | Bellrender, the Silent Toll | Cleave: +0.65 m reach, +0.45 rad sweep |
| II | Drowned Fang | Lance: +2 pierce, +25% speed |
| III | Furnaceheart, the Unresting Edge | Nova: +35% damage |
| IV | Marrow’s Due | Cleave: 12% actual damage as life, capped at 15 per swing |
| V | Thornwake, the Living Blade | Cleave: +0.35 m reach, at least 0.60 s non-boss stagger |
| VI | Starless Verdict | Lance: +30% damage, +1 pierce |
| VII | Crownfall, End of the Promise | Nova: +1.2 m radius, +15% damage |

Stats use the same depth/level scale as other gear, with fixed per-weapon critical and movement percentages and modest depth-scaled ember regeneration. All effects are calculated in the authoritative simulation and described in the item inspector. Bonuses stack with the existing relic powers; echoes inherit the modified Nova damage/radius. Weapon swaps cancel unfinished Cleave contact; an existing projectile retains its cast-time damage, speed, color and pierce. Save v2 accepts old items unchanged, and validates the new optional identity only on legendary weapons. Updated builds read old v1/v2 checkpoints; downgrading a checkpoint with two reserved boss drops to the older build is not supported.

The same original voxel blade volume is used for inventory portraits, floor loot and the hand-bound animated blade. Geometry is cached per identity; the existing skeleton is retained when swapping. Emissive runes, colored contact footprints, directed particles, and actual sword-tip trails support the weapon's silhouette and combat feedback. Trails stop in paused/reduced-motion/low-quality rendering; signature bursts use the existing fixed 360-particle pool and respect reduced motion and quality settings. Existing hostile tells retain their exact footprint. No external art/audio dependencies are added.

Validation intent: run `npm run check` and the existing browser suites; the new tests cover content, actual skill interactions, save identity validation, and geometry. Review the seven blades at game-camera distance, elite reward pacing, final boss reward pickup, accessibility, and performance on representative hardware. Initial values and procedural sculpts are a tuning/art pass, not proof of final balance or production art quality. The contributor environment could not clone the repository or install dependencies, so local canonical checks and actual browser inspection were unavailable; the pull request is the CI/review boundary.
