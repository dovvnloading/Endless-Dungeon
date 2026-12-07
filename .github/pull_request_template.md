## Problem and resulting behavior

Describe the concrete player or engineering problem, what this changes, and the resulting behavior.

## Design and scope

Reference the relevant game-bible decisions. Explain any deliberate change to combat, progression, campaign identity, visual direction, or supported scope. Update the bible when intent changes.

## Validation

- [ ] I inspected the complete diff and ran the checks relevant to this change.
- [ ] Types, meaningful tests, and the production build pass for code changes (`npm run check`).
- [ ] Browser/input/presentation changes were inspected in the actual runtime (`npm run test:e2e` plus targeted play or visual review where relevant).
- [ ] Visible controls and displayed statistics correspond to real behavior.
- [ ] Documentation and claims describe the current implementation accurately.

Record the commands and observed results. Distinguish simulation fixtures, browser smoke tests, actual play, and hardware profiling. Explain an unchecked or inapplicable item; do not fabricate evidence or weaken a gate.

## Runtime evidence

For visual or interaction changes, attach actual runtime captures and describe the tested state, viewport, and relevant settings. Concept art and edited screenshots do not demonstrate implementation.

## Material impact and limitations

Describe applicable save/migration, chapter progression, combat fairness, resource lifetime, performance, accessibility, and asset-provenance effects. State remaining limitations and concrete follow-up work. Remove irrelevant categories rather than filling them with generic assurances.

## Standing quality bar

- [ ] This preserves the AAA production ambition and practical requirements in [AGENTS.md](../AGENTS.md), [GAME_BIBLE.md](../docs/GAME_BIBLE.md), and [QUALITY_BAR.md](../docs/QUALITY_BAR.md).
- [ ] No nonfunctional feature, hidden failing check, unsupported fidelity claim, or unlicensed asset is being presented as complete.
