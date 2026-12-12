# Legendary flasks

Equip a flask in the relic slot from Equipment (I), then use F. It replaces the standard 60% heal, consumes one of the same four charges and respects the same 3-second cooldown. A vessel is permanent equipment and can be protected or salvaged when unequipped. Ward refills, chapter transitions and recovery follow the normal flask rules. At full life, use is possible if a listed ember, immunity or cooldown benefit is available; a burst alone does not permit drinking at full life. Immunity never shortens an existing longer protection window. Bursts use the existing 3.2m line-of-sight nova damage path and stagger non-boss enemies for 0.35s. No new saved fields are required.

When a non-boss equipment drop is awarded, its normal item has an 18% chance (50% for elites) of becoming one of the four flasks native to that chapter. Each native flask is equally likely. Boss and guarded-cache rewards are unchanged. These are tuning values, not playtested balance claims.

| Chapter | Vessel | Life | Ember | Immunity | Cooldown resets | Burst (weapon damage) |
|---|---|---:|---:|---:|---|---:|
| The Ashen Threshold | Flask of the Last Hearth | 90% | 0% | 0s | — | 0% |
| The Ashen Threshold | Bellkeeper’s Blood | 60% | 0% | 1.5s | — | 0% |
| The Ashen Threshold | Penitent’s Fire | 60% | 35% | 0s | — | 0% |
| The Ashen Threshold | Vesper’s Last Light | 50% | 0% | 0s | dodge | 90% |
| The Drowned Archive | Tincture of the Drowned Sun | 75% | 45% | 0s | — | 0% |
| The Drowned Archive | Archivist’s Living Ink | 50% | 70% | 0s | lance | 0% |
| The Drowned Archive | Blackwater Pearl Elixir | 55% | 0% | 2s | — | 0% |
| The Drowned Archive | Tidebreak Draught | 50% | 0% | 0s | — | 160% |
| The Cinderworks | Furnace Saint’s Ichor | 70% | 30% | 0s | — | 100% |
| The Cinderworks | Molten Oath | 40% | 0% | 0s | nova | 130% |
| The Cinderworks | Banked Inferno | 60% | 100% | 0s | — | 0% |
| The Cinderworks | Cold Iron Cordial | 85% | 0% | 1.2s | — | 0% |
| The Pale Ossuary | The Regent’s Mercy | 100% | 0% | 0s | — | 0% |
| The Pale Ossuary | Bone Ward Tincture | 65% | 0% | 2.5s | — | 0% |
| The Pale Ossuary | Draught of the Last Burial | 55% | 0% | 0s | dodge, lance | 0% |
| The Pale Ossuary | Ossuary Choir Distillate | 50% | 25% | 0s | — | 180% |
| The Viridian Wound | Nectar of the First Seed | 85% | 55% | 0s | — | 0% |
| The Viridian Wound | Thornblood | 60% | 0% | 0s | — | 200% |
| The Viridian Wound | Heart of the Garden | 70% | 0% | 1.8s | dodge | 0% |
| The Viridian Wound | Verdant Rebirth | 100% | 0% | 0s | dodge | 0% |
| The Astral Bastion | Fallen Star Elixir | 55% | 80% | 0s | nova | 0% |
| The Astral Bastion | Tincture of the False Firmament | 65% | 0% | 3s | — | 0% |
| The Astral Bastion | Astral Step | 55% | 25% | 1s | dodge, lance | 0% |
| The Astral Bastion | Starless Comet | 50% | 0% | 0s | lance | 220% |
| The Hollow Crown | Hollow Ambrosia | 100% | 100% | 0s | — | 0% |
| The Hollow Crown | The King’s Last Vow | 80% | 0% | 3s | dodge | 0% |
| The Hollow Crown | Choir’s End | 60% | 50% | 0s | lance, nova | 0% |
| The Hollow Crown | Dawn Unbound | 70% | 0% | 0s | dodge, lance, nova | 150% |

## Verification

The focused simulation suite covers every vessel, item generation, shared charge/cooldown rules, secondary effects, replacement, and save validation. Run `npm run check` and the existing browser review suites; human playtesting and visual review remain required before making balance or presentation claims.
