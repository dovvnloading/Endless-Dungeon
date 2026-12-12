# Realm pressure · Drowned Archive and Cinderworks

## Design and scope

The existing compact campaign keeps its seven seals, fixed ward locations, authored encounters, and persisted discovery identities. Chapter II needs ranged repositioning and Chapter III needs machinery with a readable rhythm. This pass makes their environmental language mechanical, without introducing a mandatory puzzle, new save schema, or invisible collision.

| Realm | Sites | Warning | Radius | Raw damage | Recharge after warning |
| --- | ---: | ---: | ---: | ---: | ---: |
| Drowned Archive | 4 bronze drains | 1.4 s | 1.65 m | 18 | 8 s |
| Cinderworks | 4 iron vents | 1.5 s | 1.8 m | 23 | 8.5 s |

A site primes only within its radius plus 0.65 m, with unobstructed line of sight. The target is the actual grate, not a tracking attack. A committed warning produces one burst, never a recurring damage field. The existing authoritative circular hit test accounts for player radius, line of sight, armor, and dodge invulnerability. It uses the same world-space radius as the ground cue. No attack is silently resumed from a save: timers and effects reset on chapter entry, death retry and load. Pause freezes simulation time. A fixed list of eight sites and a bounded recharge map require no random draws, physics body, or new persisted entity.

The grates use low-profile original batched metal geometry, a narrow static material ring, and the existing exact-radius warning visual. A dashed minimap ring, contextual field notes, revised arrival descriptions, localized audio cues and small bounded particles provide redundant information. The two chapters also have contextual room descriptions and local encounter names; their counts, positions, types, and stable IDs are preserved.

## Compatibility and evidence

No layout, collision, checkpoint, item, save format, or enemy encounter ID changes. Existing v1/v2 checkpoints should retain their progress and receive a fresh warning if they later approach machinery. This is a local encounter-depth pass, not completion of either full production chapter. In particular, the dry causeways remain static and water does not simulate physics.

The new focused tests exercise location clearance, reachability, warning/contact timing, escape, cooldown, pause, checkpoint reload, and chapter isolation. The original seven-chapter and browser suites remain required. Local checkout and dependency installation were blocked by GitHub DNS in the authoring environment; CI must run the canonical checks. Runtime visuals, audio audibility, performance and balance still require review, not merely source inspection.
