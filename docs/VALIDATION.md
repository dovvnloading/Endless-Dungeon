# Browser release pass validation

**Build stage:** 0.3.0, browser release pass. **Recorded evidence:** December 7, 2026.

This pass makes the existing compact seven-chapter campaign suitable for static project-site hosting, improves first-session guidance, adds portable checkpoints, and repairs interrupted mouse movement and graphics recovery. The opening-production milestone remains active. The [v0.2 report](VALIDATION_V0_2.md) and [v0.1 report](VALIDATION_V0_1.md) retain earlier campaign, art, and resource evidence with their original limitations.

## Evidence and release identity

The initial v0.3 candidate, [`b7921874e7d8429b36692a32111b4c1bdf88473e`](https://github.com/dovvnloading/Endless-Dungeon/commit/b7921874e7d8429b36692a32111b4c1bdf88473e), completed every quality gate in both its [pull-request run](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47898682074) and [branch-push run](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47898670280). Its tested application bundle was `index-B1gmdLY7.js`. Both runs correctly skipped deployment because the candidate was not on `main`.

The native screenshots and detailed results below come from the pull-request run. They are attached to that immutable candidate, rather than presented as a claim about an untested later commit. Final review also isolates the fatal-error fallback from underlying controls and strengthens focus, settled-title, navigation, and small-desktop assertions. Current-head checks and the merge record are available on [PR #3](https://github.com/dovvnloading/Endless-Dungeon/pull/3); the [main workflow](https://github.com/dovvnloading/Endless-Dungeon/actions/workflows/ci.yml) records deployment and subsequent live verification.

### Published build and live-check follow-up

The final application at merged commit [`d72bb5be`](https://github.com/dovvnloading/Endless-Dungeon/commit/d72bb5be01895380e3bd85eab0c7c2dacca55b61) passed **55 automated tests and all 36 browser groups** in [main run 47903487284](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47903487284). Its application bundle is `index-DRhkV4LU.js`. Pages deployment succeeded, and direct browser inspection confirmed the public title, How to play, Save files, and reload with no console errors. The delayed final-head [PR run 47903790791](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47903790791) also completed all prepublication gates successfully.

The first two automated live-site attempts passed packaged resources, title/fonts, and real movement/combat, then stopped at the same 30-second `page.reload` wait for `networkidle`. Both failure reports contain empty error/warning arrays, but neither is claimed as a complete live pass. The follow-up test waits for the new document, a successful HTTP response, actual rendered game frames, and loaded bundled fonts; saved progress, the exact project path, Continue, and runtime-error assertions remain required. This follows [Playwright's guidance to assert application readiness](https://playwright.dev/docs/api/class-page). Product code and deployment gates are unchanged by this test-harness correction. The current main workflow records the follow-up verification result.

## Canonical checks

`npm run check` passed strict TypeScript, **55 automated tests**, and the optimized production build. The committed lockfile and exact dependency versions are retained. Fonts, rendering code, favicon, and third-party notices are included in the distribution, with no runtime CDN dependency.

New coverage adds four simulation regressions for interrupted ground-click routes and four portable-file tests for validation, supported migration, malformed world/checkpoint state, file limits, and read failures. The existing ordinary-action seven-chapter campaign regression and geometry, presentation, audio-lifecycle, discovery, relic, and persistence tests also passed. Simulation completion remains progression evidence, not representative human timing or final balance approval.

## Real browser checks

All **36 browser assertion groups** passed against the production build:

| Command | Groups | Observed scope |
| --- | ---: | --- |
| `npm run test:e2e` | 13 | WebGL title, How to play before starting and while paused, modal input/focus, field-note restoration, keyboard and ground-click movement, real skill costs, inventory/talents/journal, settings persistence, smaller desktop layout, protected replacement, reload and Continue |
| `npm run test:input` | 6 | Force attack and Ember Lance cancel old routes; pause does not resume stale movement; chorded buttons release correctly; captured outside releases and revoked capture clear held actions |
| `npm run test:release` | 11 | Actual save download; invalid-file rejection; legacy preview, Cancel and Escape; cross-origin import and reload; confirmed v1 migration; native WebGL loss/restoration; attempted resume during graphics loss; denied storage; unavailable WebGL; first-frame and mid-run rendering failures |
| `npm run test:pages` | 6 | Strict static routing; exact assets and MIME types; fonts/favicon/notices; a real encounter with movement and combat input; pause/save/direct reload/Continue; absence of unexpected resource and rendering errors |

All four reports recorded `passed: true` and `errors: []`. Baseline, release, and Pages reports also recorded `warnings: []`; the input report does not define a warning field. The release report separately records deliberate WebGL and rendering exceptions used to exercise recovery. These expected injected faults are not hidden or counted as unexpected runtime success.

### Save safety and graphics recovery

Portable files pass schema decoding and a real isolated `GameEngine.loadSave`, including valid chapter and checkpoint placement, before confirmation is offered. The review rejected malformed JSON, a schema-valid but unreachable checkpoint, and an oversized file without replacing active or stored progress. Preview, Cancel and Escape did not import a descent.

A downloaded checkpoint was imported into a different browser origin and survived full reload and Continue. A retained genuine v1 fixture migrated after explicit replacement. When storage deliberately threw a quota error, the game remained playable and could download a checkpoint while explicitly identifying the imported run as session-only.

Native `WEBGL_lose_context` loss/restoration preserved an open Settings panel and paused simulation. Attempting to resume during loss could not restart combat automatically on recovery. Controlled first-frame and mid-run drawing exceptions produced a reload action, stopped further frames, and preserved the exact last persisted checkpoint through reload and Continue. Final review additionally disables the underlying interface and moves focus to the recovery action; CI asserts both properties.

## Project-path hosting and deployment

The local Pages gate serves only the production output at `/Endless-Dungeon/`, with strict static behavior rather than a development-server fallback. It verifies the slash redirect, rejection of missing routes/assets, built HTML and CSS references, fonts, JavaScript, favicon, notices, input, and checkpoint persistence. Vite's relative base, `./`, is retained.

Repository Pages source is configured to **GitHub Actions**. Only a validated push or manual run on `main` can upload the checked `dist/` and enter the scoped Pages/OIDC deployment job. PRs and other branches do not publish. Official actions use full commit pins; deployment introduces no personal access token or external runtime service.

A separate read-only browser job then tests the exact deployed URL. Live mode performs five groups; the sixth local group specifically tests the local strict-server fixture. The live job preserves separate evidence and fails visibly if the published game cannot load, accept input, save, reload, or continue. A local project-path pass alone does not establish that publication succeeded; consult the deployment and live jobs for that result.

The intended playable URL is [The Hollow Crown on GitHub Pages](https://dovvnloading.github.io/Endless-Dungeon/).

## Native visual evidence

The initial candidate's artifact contains title, gameplay, guide, equipment, chronicle, settings, save-preview, and project-path gameplay captures. The guide was inspected at **1440×900** and **1280×720**, along with save preview, Settings, and project-path gameplay at 1280×720. Inspected screens have readable controls, consistent columns and spacing, and no observed horizontal clipping. Long panels scroll vertically while Close remains accessible; the save preview scrolls its confirmation actions into view.

Two captures are retained unchanged from the browser output:

| Capture | Provenance |
| --- | --- |
| [How to play](media/how-to-play-v0_3.png) | 1280×720, production browser smoke, initial v0.3 candidate |
| [Save import preview](media/save-import-v0_3.jpg) | 1280×720, real exported checkpoint selected through the file input on a second origin |

The initial `title.png` included the tail of the boot fade; it is not used as a settled-title illustration. Final main smoke waited for that layer to disappear and captured the settled title at 1440×900 and the saved-descent title at 1280×720. Both were inspected: Begin and Continue occupy separate visible rows, supporting actions remain accessible, and the hardware guidance clears the footer without overlap. The Pages gameplay image was captured immediately after Continue, with arrival/recovery toasts present. Earlier README scene illustrations remain labeled as v0.2 captures; this pass does not claim replacement art.

## Environment, reproduction, and limits

Recorded browser runs used GitHub-hosted Ubuntu 24.04, Node.js **24.22.3**, npm **11.19.1**, and Playwright Chromium **159.0.8154.6** with software SwiftShader. The local workspace passed canonical checks, but its supplied Chromium launcher lacked a browser binary and its browser download was denied. Browser results therefore come from completed GitHub-hosted runs.

From a clean checkout:

```bash
npm ci
npm run check
npx playwright install --with-deps chromium
npm run test:e2e
npm run test:input
npm run test:release
npm run test:pages
```

To verify an already published game without rebuilding it:

```bash
PAGES_URL=https://dovvnloading.github.io/Endless-Dungeon/ npm run test:pages
```

CI retains browser artifacts for 14 days and preserves the successful build with its notices. The extended `test:production` visual/chapter review was not rerun in this browser-focused pass; its completed and interrupted portions remain distinguished in the v0.2 report.

Desktop keyboard and mouse with WebGL2 remain the supported target. Cross-browser/device acceptance, sustained human onboarding/combat playtests, subjective audio review, comprehensive accessibility, target-GPU frame rates, and long-session memory profiling remain open production work. Software-rendered functional checks and native stills establish the properties tested here; they do not establish final art fidelity, representative hardware performance, or completion of the opening-production milestone.
