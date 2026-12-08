import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { launchBrowser } from './browser-launch.mjs';
import { navigateDocument, waitForGameReady } from './browser-ready.mjs';

const repo = fileURLToPath(new URL('../', import.meta.url));
const directory = new URL('../artifacts/atmosphere-review/', import.meta.url);
const reportFile = new URL('report.json', directory);
const captureWallTime = Date.UTC(2026, 11, 8);
await mkdir(directory, { recursive: true });
const report = { passed: false, startedAt: new Date().toISOString(), method: 'Production browser build, valid ordinary-action campaign fixtures, real Continue and settings input, read-only FX diagnostics and native screenshots. Playwright controls browser timers with a fixed wall date; timers run during every gameplay assertion and are held stationary only while capturing pixels. Quality, scene, and viewport are unchanged. SwiftShader is not a target-GPU benchmark.', captureWallDate: new Date(captureWallTime).toISOString(), checks: [], captures: [], stages: [], errors: [], warnings: [] };
const persist = () => writeFile(reportFile, JSON.stringify(report, null, 2));
const record = async name => { report.checks.push(name); await persist(); console.log('PASS', name); };
async function timed(name, operation) {
  const start = performance.now();
  const stage = { name, startedAt: new Date().toISOString(), status: 'running' };
  report.stages.push(stage);
  report.activeStage = name;
  await persist();
  console.log('START', name);
  try {
    const result = await operation();
    stage.status = 'passed';
    return result;
  } catch (error) {
    stage.status = 'failed';
    stage.failure = String(error);
    throw error;
  } finally {
    stage.elapsedMs = Math.round(performance.now() - start);
    await persist();
    console.log(stage.status === 'passed' ? 'DONE' : 'FAIL', name, `${stage.elapsedMs}ms`);
  }
}
await persist();
const generated = spawnSync(process.execPath, ['--import', 'tsx', '--test', 'tests/simulation-campaign.test.ts'], {
  cwd: repo, env: { ...process.env, ED_EXPORT_CAMPAIGN_FIXTURES: '1' }, stdio: 'inherit',
});
assert.equal(generated.status, 0, 'Ordinary-action campaign fixtures must pass before browser review.');
const chapters = JSON.parse(await readFile(new URL('../artifacts/production-chapter-saves.json', import.meta.url), 'utf8'));
const bellkeeper = JSON.parse(await readFile(new URL('../artifacts/production-first-boss-save.json', import.meta.url), 'utf8'));
const base = 'http://127.0.0.1:4179';
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4179', '--strictPort'], { cwd: repo, stdio: ['ignore', 'pipe', 'pipe'] });
let serverOutput = '';
server.stdout.on('data', chunk => serverOutput += chunk.toString());
server.stderr.on('data', chunk => serverOutput += chunk.toString());
let browser;
let context;
let page;

const snapshot = async () => {
  const state = await page.evaluate(() => window.__ENDLESS_DUNGEON__.snapshot());
  // Keep the last successful read in the report. A stalled graphics process
  // should not require another potentially blocked evaluate to explain failure.
  report.lastSnapshot = state;
  return state;
};
const waitState = (predicate, arg) => page.waitForFunction(predicate, arg, { timeout: 45_000 });
const rendered = async (count = 3) => {
  const before = await snapshot();
  await waitState(frames => window.__ENDLESS_DUNGEON__.snapshot().frames >= frames, before.frames + count);
};
async function capture(name) {
  const file = name + '.jpg';
  await timed(`Capture ${file}`, async () => {
    const attempt = { file, viewport: page.viewportSize(), state: await snapshot(), clock: 'running' };
    report.captureAttempt = attempt;
    await persist();
    let capturedState;
    try {
      // Date is fixed before the application loads, while performance.now and
      // browser timers run normally. Pausing at that same fixed date advances
      // zero milliseconds: no guessed future timestamp or timer catch-up burst.
      await page.clock.pauseAt(captureWallTime);
      attempt.clock = 'paused';
      capturedState = await snapshot();
      attempt.state = capturedState;
      await persist();
      const captureStart = performance.now();
      await page.screenshot({ path: fileURLToPath(new URL(file, directory)), type: 'jpeg', quality: 86, timeout: 90_000 });
      attempt.screenshotMs = Math.round(performance.now() - captureStart);
      assert.deepEqual(await snapshot(), capturedState, 'Native capture must not advance or alter the rendered game state.');
    } finally {
      // Playwright resets its real-time baseline here, excluding capture time.
      // Resume even when capture or its invariants fail; failures still propagate.
      await page.clock.resume();
      attempt.clock = 'running';
    }
    await waitState(frames => window.__ENDLESS_DUNGEON__.snapshot().frames > frames, capturedState.frames);
    const resumed = await snapshot();
    assert.ok(resumed.frames > capturedState.frames, 'Browser animation frames must resume after every capture.');
    attempt.resumedFrames = resumed.frames;
    report.captures.push({ file, viewport: page.viewportSize(), state: capturedState,
      screenshotMs: attempt.screenshotMs, resumedFrames: resumed.frames });
  });
}
async function restore(fixture) {
  return timed(`Restore Chapter ${fixture.chapter}`, async () => {
    if (context) await context.close();
    context = await browser.newContext({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1 });
    await context.addInitScript(save => {
      localStorage.setItem('endless-dungeon:checkpoint:v1', save);
      localStorage.setItem('endless-dungeon:settings:v1', JSON.stringify({ quality: 'high', volume: 0, reducedMotion: false, cameraShake: 0, cameraZoom: 1 }));
    }, fixture.save);
    page = await context.newPage();
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error') report.errors.push(message.text());
      if (message.type() === 'warning') report.warnings.push(message.text());
    });
    // Install before game timers exist. A fixed wall date makes pauseAt atomic
    // with respect to time drift; it does not freeze performance.now or timers.
    // Only capture() pauses them. Functional assertions always run resumed.
    await page.clock.install({ time: captureWallTime });
    await page.clock.setFixedTime(captureWallTime);
    await navigateDocument(page, base);
    await waitForGameReady(page);
    await page.getByRole('button', { name: 'Continue your descent', exact: true }).click();
    await waitState(chapter => {
      const state = window.__ENDLESS_DUNGEON__.snapshot();
      return state.phase === 'playing' && state.chapter === chapter;
    }, fixture.chapter - 1);
    await rendered();
  });
}
function assertLayers(state, limit) {
  assert.ok(state.atmosphere, 'Opening world must contain actual FX batches.');
  assert.deepEqual(state.atmosphere.layers.map(layer => layer.name), ['flame', 'smoke', 'ember', 'dust', 'haze']);
  assert.ok(state.atmosphere.layers.every(layer => layer.visible && Number.isFinite(layer.count) && layer.count > 0 && layer.pointLimit === limit));
}
async function settings(quality, reduced) {
  if ((await snapshot()).phase === 'playing') await page.keyboard.press('Escape');
  await page.locator('[data-action=settings]').filter({ visible: true }).click();
  await page.locator('#ed-quality').selectOption(quality);
  await page.locator('#ed-reduced-motion').setChecked(reduced);
  await page.getByRole('button', { name: 'Close panel', exact: true }).click();
  await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
  await rendered();
}

try {
  let ready = false;
  for (let i = 0; i < 100; i++) {
    if (server.exitCode !== null) throw Error('Preview exited: ' + serverOutput);
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* Still starting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, 'Production preview must start.');
  browser = await launchBrowser();
  report.browser = browser.version();
  await restore(chapters[0]);
  const high = await snapshot();
  assertLayers(high, 96);
  await capture('01-last-hearth-high');
  await rendered();
  assert.ok((await snapshot()).atmosphere.time > high.atmosphere.time, 'Flame and dust clock advances during play.');
  await page.keyboard.press('Escape');
  await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'paused');
  await rendered(2);
  const paused = await snapshot();
  await rendered(3);
  assert.equal((await snapshot()).atmosphere.time, paused.atmosphere.time, 'Pause must freeze the FX clock.');
  await record('Actual opening FX advances during play and freezes in pause.');
  await settings('balanced', false);
  const balanced = await snapshot();
  assertLayers(balanced, 64);
  await capture('02-last-hearth-balanced');
  await settings('low', false);
  const low = await snapshot();
  assertLayers(low, 48);
  for (let i = 0; i < 5; i++) {
    assert.ok(high.atmosphere.layers[i].count > balanced.atmosphere.layers[i].count);
    assert.ok(balanced.atmosphere.layers[i].count > low.atmosphere.layers[i].count);
  }
  await capture('03-last-hearth-low');
  await settings('high', true);
  const reduced = await snapshot();
  assert.deepEqual(reduced.atmosphere.layers.filter(layer => !layer.visible).map(layer => layer.name), ['ember', 'dust']);
  assert.ok(reduced.atmosphere.layers.every(layer => layer.shaderTime === 0 && layer.pointLimit === 48));
  assert.ok(reduced.atmosphere.layers.filter(layer => layer.visible).every(layer => layer.count > 0));
  await rendered(3);
  assert.equal((await snapshot()).atmosphere.time, reduced.atmosphere.time);
  await capture('04-last-hearth-reduced-motion');
  await record('Real settings alter all batch budgets and reduced motion retains stationary essential ambience.');
  for (const [fixture, name] of [[chapters[1], '05-drowned-archive'], [chapters[2], '06-cinderworks'], [bellkeeper, '07-silent-belfry']]) {
    await restore(fixture);
    assertLayers(await snapshot(), 96);
    await capture(name);
    await record(name + ' renders its earned checkpoint and all five FX layers.');
  }
  await restore(chapters[3]);
  assert.equal((await snapshot()).atmosphere, null, 'Chapter IV retains the original visual baseline.');
  await record('Later chapter does not create the new FX batches.');
  assert.deepEqual(report.errors, [], 'No unexpected page or WebGL shader errors.');
  report.passed = true;
} catch (error) {
  report.failure = String(error);
  report.serverOutput = serverOutput;
  // A second capture cannot help diagnose a graphics process already stalled
  // while capturing. Preserve its attempted scene and last read instead.
  const captureFailed = report.stages.at(-1)?.status === 'failed' && report.activeStage?.startsWith('Capture ');
  if (!captureFailed && page && !page.isClosed()) await page.screenshot({ path: fileURLToPath(new URL('failure.png', directory)), timeout: 15_000 }).catch(() => {});
  throw error;
} finally {
  report.finishedAt = new Date().toISOString();
  await persist();
  await browser?.close();
  server.kill('SIGTERM');
}
