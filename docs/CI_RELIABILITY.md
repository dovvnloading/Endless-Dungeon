# CI reliability

## December 8, 2026 investigation

The current main revision at the start of this investigation, `1115c60`, passed its [full validation, deployment, and live-site verification](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47952656508). The preceding two main runs also passed. The open atmosphere PR had recurring browser timeouts while its type checks, simulation tests, and production build succeeded.

The failure history contains distinct causes:

| Cause | Evidence | Correction |
| --- | --- | --- |
| One cumulative 20-minute job budget for build/install and four browser suites | [PR job 147538097494](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48083640550/job/147538097494) was cancelled during passing recovery checks; [push job 147538023574](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48083620867/job/147538023574) reached Pages checks before the same deadline | Independent bounded browser jobs, all required by the overall gate |
| Duplicate complete workflows on every feature push and PR update | Both runs above tested the same feature revision, `77fd515` | Push trigger limited to main; PRs and manual dispatches retain full validation |
| Repeated system-package installation depended on a slow Ubuntu mirror | The same PR job spent over nine minutes fetching fonts and ALSA from its EC2 Ubuntu mirror; its Chromium downloads then took eight seconds | Browser jobs use the official `mcr.microsoft.com/playwright:v1.65.2-noble` image with browsers and system dependencies already installed |
| Native screenshots stalled after fonts had loaded | [Atmosphere PR job](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48083640550/job/147538096641) failed in Chapter II, while the [same revision's push job](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48083620867/job/147538023185) failed on the first opening capture | Shared Chromium launch configuration restores the normal separate GPU process; per-stage timing and attempted-scene diagnostics make any remaining failure identifiable |
| Browser lifecycle waits were used as game-readiness signals | [Earlier live-site job](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/47903487284/job/146939163501) timed out waiting for network idle after deployment and initial play passed | Existing shared navigation helper separately checks the successful HTTP document and actual rendered game readiness |
| Fatal-frame feedback was downstream of synchronous GPU cleanup | [Release job 147580381862](https://github.com/dovvnloading/Endless-Dungeon/actions/runs/48095355307/job/147580381862) caught the deliberate mid-run fault, then exceeded its recovery-UI deadline; its failure capture eventually showed the correct fallback | Show and focus recovery immediately, give it a paint opportunity, then lose the failed context before disposing resources |

Earlier fixture mistakes were real and had already been corrected: installing a save into an active page allowed its pagehide handler to overwrite the fixture, and the guide test once expected ten rows after an eleventh control was added. These are separate from intermittent navigation/screenshot failures.

## Execution contract

1. Install the lockfile, run strict types and simulation tests, and build once.
2. Upload `endless-dungeon-browser-build`, including `dist/` and license notices.
3. Each browser job downloads this same artifact and runs its existing canonical command in the official Playwright image matching the locked dependency version. Node.js 24 and `npm ci` remain explicit; the image provides the browser binaries and system libraries without running apt for every suite. Jobs keep independent 15–30 minute budgets and `fail-fast: false` so unrelated evidence survives a failure.
4. The stable **Types, simulation, build, and browser** check explicitly requires both the build and the complete browser matrix to succeed. Failed, cancelled, and skipped prerequisites cannot satisfy it.
5. Only a successful main run packages that artifact for Pages. The live-site job separately checks the published URL.

Evidence and Pages packages include the run attempt in their names so retries cannot collide with earlier uploads. A full rerun replaces the stable build artifact for that same workflow run; retries of browser jobs continue to consume the successfully built artifact.

When updating Playwright, update both browser-job image tags alongside `package.json` and the lockfile. The image does not replace the npm package; its version must match the browser revision that the package expects. See the [official Docker guidance](https://playwright.dev/docs/docker). Container downloads still depend on registry availability; this removes repeated apt resolution and package installation rather than claiming an offline pipeline.

All browser scripts use `scripts/browser-launch.mjs`. Chromium continues to use SwiftShader, the same viewports, and the same quality settings. The GPU service uses Chromium's default separate process; `--in-process-gpu` is intentionally absent. That flag puts GPU work into a thread in the browser process, reducing isolation from screenshot/navigation commands. Removing it is not a performance claim about player hardware.

The atmosphere report records each restore/capture stage, duration, last successful state read, and attempted capture before asking Chromium for the image. To avoid continuously submitting new software-rendered frames while Chromium copies an image, this suite installs the public [Playwright Clock](https://playwright.dev/docs/api/class-clock) before navigation and fixes the wall date. Monotonic time and browser timers run during all gameplay assertions. Only native screenshot capture pauses them, using that same fixed date so the pause neither jumps time forward nor races a changing timestamp. Capture retains the original viewport, quality, scene, and 90-second timeout. The complete read-only game snapshot must remain unchanged while pixels are captured; timers resume in a `finally` block and a new rendered frame is required before the capture passes. Reports distinguish actual screenshot duration from the whole stage and disclose the timer control. Other browser suites retain ordinary browser scheduling.

A timed-out screenshot fails the suite. There are no passing fallback images or automatic success retries, and all gameplay, save, error, quality, pause, and reduced-motion assertions remain required. These captures are native production-browser images with controlled timing, not hardware frame-time measurements.

Fatal-frame recovery now pauses the game and protects the last good checkpoint before showing the fallback. Terminal graphics cleanup follows a paint opportunity and releases the context before deleting resources. Terminal context callbacks cannot reopen menus or produce restoration prompts. The browser recovery scenario observes real native teardown calls and requires the recovery screen to be visible and focused first; it also requires the failed canvas to be removed before the existing successful reload and Continue checks. Its 30-second UI deadline remains unchanged.

## Reading failures

Start with the failing suite's actual step and artifact, rather than treating the overall red badge as a compiler failure. Evidence is named `browser-<suite>-evidence-<run id>-attempt-<attempt>`. A job cancellation at its configured deadline differs from an assertion failure; a failed browser install differs from a game error. The atmosphere artifact includes `atmosphere-review/report.json` and unmodified native captures.

Do not increase timeouts indefinitely, lower the quality preset, skip a gate, or suppress WebGL errors to obtain a green result. Reproduce the failing scenario and use its report to identify whether startup, input, recovery, rendering, capture, or hosting failed. Software browser checks demonstrate functional behavior, not measured target-GPU performance or final art acceptance.
