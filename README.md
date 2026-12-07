# Endless Dungeon

## The Hollow Crown

**A dark action RPG built around fine voxel detail, deliberate combat, and a seven-chapter descent.**

You are the Ashwarden. Beneath the last cathedral, a buried city is waking around seven failing Ember Seals. Recover its stolen fire, confront the Choir Below, and reach the king who refused to let his people die.

**Current stage: first playable pass · desktop browser · single-player.**

This repository establishes the game bible, a custom TypeScript gameplay engine, and a compact playable campaign through all seven chapters. The standing production ambition is AAA care and physically convincing fine-voxel visuals. The current build is an early foundation with procedural art and animation, synthesized audio, and compact encounters. Full authored chapter depth and finished photoreal fidelity remain production work.

![The Ashwarden at the cathedral threshold, captured from the actual playable build](docs/media/first-playable.jpg)

See the [game bible](docs/GAME_BIBLE.md), [architecture](docs/ARCHITECTURE.md), and [first playable validation report](docs/VALIDATION.md). The screenshot above is an unmodified runtime capture.

## Play locally

Use **Node.js 22.12 or newer** and npm. CI uses Node.js 24. A desktop browser with WebGL2, a keyboard, and a mouse is the supported first-pass setup.

```bash
git clone https://github.com/dovvnloading/Endless-Dungeon.git
cd Endless-Dungeon
npm ci
npm run dev
```

Open the local URL printed by Vite, normally `http://localhost:5173`. Choose **Begin the descent**. Audio unlocks after a user gesture. Volume, rendering quality, and reduced motion are available through settings.

For the production build:

```bash
npm run build
npm run preview
```

The preview normally runs at `http://localhost:4173`. Serve `dist/` through an HTTP server; opening `index.html` directly from the filesystem is not the supported path. Include [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) with redistributed builds.

## Your first descent

Follow the cathedral route and clear the guardians around each ward-seal. Approach a seal and press **E** to bind it. Three bound seals wake the chapter's keeper. Defeat the keeper, reach the open descent gate, and press **E** to continue.

Use Cleave to control nearby threats, Ember Lance to reach dangerous ranged enemies, and Cinder Nova when you need space. Dodge away from marked attacks and use a flask before the next hit becomes fatal. Equipment and talent choices improve the Ashwarden as the descent continues.

### Controls

| Input | Action |
| --- | --- |
| **WASD** / **arrow keys** | Move |
| **Left mouse** on an enemy | Cleave toward the target |
| **Left mouse** on ground | Move to the destination |
| **Shift + left mouse** | Force attack toward the cursor |
| **Right mouse** | Ember Lance |
| **Q** | Cinder Nova |
| **Space** | Dodge |
| **F** | Restorative flask |
| **E** | Interact with a nearby ward or open gate |
| **I** | Inventory and equipment |
| **T** | Talents |
| **J** | Chronicle / chapter journal |
| **Esc** | Pause, close a panel, or return to play |

The interface pauses and isolates gameplay input while a blocking panel is open. Use **Save & return to title** in the pause menu to leave a run. Starting a new descent asks for confirmation before replacing an existing checkpoint.

## What is in this pass

- **Seven connected compact chapters**, each with its own layout configuration, palette, lore, guardian, and progression endpoint.
- **A complete baseline combat kit:** directional melee, a piercing projectile, area damage, dodge, healing, telegraphed enemies, and boss encounters.
- **Character progression:** experience, levels, ranked talents, weapon/armor/relic equipment, rarity and stat modifiers, inventory comparison, salvage, and flask refills at awakened wards.
- **A custom simulation foundation:** a 60 Hz fixed step, seeded random decisions, collision, A* ground navigation, typed state, and explicit chapter/death/victory transitions.
- **Fine voxel-derived actors and details:** a CPU surface mesher removes internal faces and adds local corner occlusion. Reusable rigs sit within instanced architectural geometry.
- **PBR presentation:** Three.js materials, procedural mineral detail, chapter lighting, atmosphere, spell feedback, and a live game interface.
- **Original procedural audio:** restrained ambience, combat and progression cues, movement-based footsteps, mute, and bounded voice/node lifetimes.
- **Versioned checkpoint saves**, validation of malformed data, settings, title/continue flow, and a final campaign-complete state.
- **Repeatable engineering checks:** strict TypeScript, simulation and voxel tests, a production build, browser smoke verification, and GitHub Actions quality gates.

These systems establish a complete proving loop. Production expansion will add authored environments, more distinct enemy and boss animation, deeper item/build design, professional audio, broader accessibility, and hardware-verified optimization.

## The seven chapters

| Chapter | Realm | Keeper |
| --- | --- | --- |
| I | **The Ashen Threshold** — a cathedral buried in cold ash | Bellkeeper Veyr |
| II | **The Drowned Archive** — the city's erased memories under black water | Archivist of Tides |
| III | **The Cinderworks** — furnaces that never released their workers | Furnace Saint |
| IV | **The Pale Ossuary** — a court where death was ordered to wait | The Ossuary Regent |
| V | **The Viridian Wound** — living roots consuming the circuit | Mother of Thorns |
| VI | **The Astral Bastion** — an observatory facing a false sky | The Starless Sentinel |
| VII | **The Hollow Crown** — the promise beneath the throne | The Hollow King |

The full story, combat principles, visual direction, and production scope are in the [game bible](docs/GAME_BIBLE.md).

## Saves and recovery

Progress is stored in this browser's local storage. Saves preserve progression and a checkpoint in the current chapter. Returning to a run restores a valid encounter state; it does not recreate the exact instant of every projectile, enemy wound, or attack animation.

There is no account or cloud save synchronization. Changing browsers or site origins creates a separate storage context, and clearing site data removes the local checkpoint. Unsupported, malformed, or unavailable storage is handled without preventing a new game. The current format has an explicit version; future format changes require deliberate validation and migration decisions.

## Development and verification

```bash
# Strict types, meaningful automated tests, and production build
npm run check

# Install Chromium for browser verification
npx playwright install chromium

# Exercise the built game; this starts its own preview server on port 4173
npm run test:e2e
```

On Linux environments that need browser system libraries, use `npx playwright install --with-deps chromium`. If the environment already supplies Chromium, set `PLAYWRIGHT_CHROMIUM_EXECUTABLE` to that executable's path. Run the build before the browser smoke command and leave port 4173 available.

| Command | Purpose |
| --- | --- |
| `npm run dev` | Development server with live updates |
| `npm run typecheck` | Strict TypeScript validation |
| `npm test` | Simulation and geometry correctness tests |
| `npm run build` | Type check and optimized static output |
| `npm run preview` | Serve the production output locally |
| `npm run check` | Canonical types + tests + build gate |
| `npm run test:e2e` | Playwright verification against the production build |

[GitHub Actions](https://github.com/dovvnloading/Endless-Dungeon/actions/workflows/ci.yml) repeats the clean-install checks with Node.js 24, then preserves available browser evidence and the successful build as artifacts. The workflow does not publish or deploy the game. Functional headless-browser results are separate from actual GPU performance and human playtesting.

## Architecture

Gameplay lives in `src/game/` and `src/core/`. Rendering, voxel meshing, materials, actor rigs, world presentation, and audio live in `src/engine/`. The DOM interface lives in `src/ui/`; the application entry coordinates their lifecycles.

Three.js supplies the graphics renderer. The project owns the gameplay runtime and its voxel/content/presentation systems. The environment uses a deliberate mix of fine voxel meshes and batched conventional geometry. There is no full-world voxel destruction or greedy meshing claim in this pass.

Read [ARCHITECTURE.md](docs/ARCHITECTURE.md) for module boundaries, simulation timing, navigation, surface extraction, checkpoint semantics, and resource ownership.

## Quality standard and next production work

The game bible was established before production. **AAA ambition and exceptional care remain requirements for every future commit.** Changes must preserve coherent art direction, responsive and fair behavior, complete interactive features, repeatable checks, and accurate reporting of what was verified.

- [AGENTS.md](AGENTS.md) carries the standing contributor instructions.
- [QUALITY_BAR.md](docs/QUALITY_BAR.md) defines concrete playability, visual, engineering, performance, and accessibility gates.
- [PRODUCTION_ROADMAP.md](docs/PRODUCTION_ROADMAP.md) defines the path from the compact campaign to a production-quality opening and fully authored seven-chapter game.

The next major production milestone is a fully authored opening chapter that proves the final art, combat, animation, audio, and performance standard. The current chapters share encounter infrastructure and procedural rigs. The first pass supports desktop mouse and keyboard; controller support, multiplayer, native distribution, fully destructible terrain, a deep crafting/endgame economy, and comprehensive accessibility verification remain future decisions or work.

## Assets and licenses

The first-pass geometry, generated textures, interface icons, and synthesized sounds are original procedural project content. Cinzel and Manrope are bundled through Fontsource. Dependency versions, licenses, and the runtime font/renderer notices are recorded in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

A repository-wide license for the project's original code and assets has not been selected. Third-party components retain their respective licenses.
