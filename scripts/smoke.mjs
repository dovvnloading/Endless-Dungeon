import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { spawn, execFileSync } from 'node:child_process';
import { chromium } from 'playwright';
import { navigateDocument, waitForGameReady } from './browser-ready.mjs';

const suite = process.argv[2] ?? 'all';
assert.ok(['all', '--baseline-only', '--starter-only'].includes(suite), 'Unknown browser suite: ' + suite);
const runBaseline = suite !== '--starter-only';
const runStarter = suite !== '--baseline-only';
const reportName = runBaseline ? 'smoke-report.json' : 'starter-smoke-report.json';
const failureName = runBaseline ? 'failure.png' : 'starter-failure.png';
const base = 'http://127.0.0.1:4173';
const evidence = new URL('../artifacts/', import.meta.url);
await mkdir(evidence, { recursive: true });
const server = spawn(process.execPath, ['node_modules/vite/bin/vite.js', 'preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'], { stdio: ['ignore', 'pipe', 'pipe'] });
let serverOutput = '';
server.stdout.on('data', data => serverOutput += data);
server.stderr.on('data', data => serverOutput += data);
const errors = [];
const warnings = [];
const checks = [];
let browser;
let page;
const record = name => { checks.push(name); console.log(`PASS ${name}`); };
const observePage = page => {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
    if (message.type() === 'warning') warnings.push(message.text());
  });
};
const snapshot = () => page.evaluate(() => window.__ENDLESS_DUNGEON__.snapshot());
const waitState = (predicate, arg) => page.waitForFunction(predicate, arg, { timeout: 45_000 });
// Software-rendered capture can outlast Playwright's default on busy CI runners.
const screenshotTimeout = 90_000;

try {
  let ready = false;
  for (let attempt = 0; attempt < 100; attempt++) {
    if (server.exitCode !== null) throw new Error(`Preview server exited: ${serverOutput}`);
    try { if ((await fetch(base)).ok) { ready = true; break; } } catch { /* Server is still booting. */ }
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  assert.ok(ready, `Production preview did not start: ${serverOutput}`);
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--in-process-gpu'],
  });
  let context;
  if (runBaseline) {
    context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
    await context.addInitScript(() => {
      if (localStorage.getItem('endless-dungeon:settings:v1') === null) {
        localStorage.setItem('endless-dungeon:settings:v1', JSON.stringify({ quality: 'balanced', volume: 0, reducedMotion: true }));
      }
    });
    page = await context.newPage();
    observePage(page);
    await navigateDocument(page, base);
    await waitForGameReady(page);
    assert.equal((await snapshot()).phase, 'menu');
    await page.screenshot({ path: new URL('title.png', evidence).pathname, timeout: screenshotTimeout });
    record('production title renders and initializes WebGL2');

    await page.getByRole('button', { name: 'How to play', exact: true }).click();
    await page.getByRole('heading', { name: 'How to play', exact: true }).waitFor();
    assert.equal(await page.locator('.ed-guide-controls .ed-control').count(), 10);
    assert.equal(await page.locator('[data-node="menu"]').evaluate(node => node.inert), true);
    await page.waitForFunction(() => document.activeElement?.getAttribute('data-action') === 'close');
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'toggle-guide');
    await page.keyboard.press('Tab');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'close');
    await page.keyboard.press('Escape');
    assert.equal((await snapshot()).phase, 'menu');
    assert.equal(await page.evaluate(() => document.activeElement.dataset.action), 'guide');
    record('How to play is available before starting, traps focus, and returns to the title');

    await page.getByRole('button', { name: 'Begin the descent', exact: true }).click();
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().time > 0.15);
    const first = await snapshot();
    assert.ok(first.enemies > 0);
    assert.ok(await page.evaluate(() => localStorage.getItem('endless-dungeon:checkpoint:v1')));
    await page.screenshot({ path: new URL('gameplay.png', evidence).pathname, timeout: screenshotTimeout });
    record('new descent spawns a real encounter and writes a checkpoint');

    await page.getByRole('button', { name: 'Dismiss field guide', exact: true }).click();
    assert.equal(await page.locator('[data-node="controls-hint"]').isVisible(), false);
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'How to play', exact: true }).filter({ visible: true }).click();
    const guidePause = await snapshot();
    await page.keyboard.press('KeyQ');
    await page.keyboard.down('KeyD');
    await page.waitForTimeout(250);
    await page.keyboard.up('KeyD');
    assert.equal((await snapshot()).time, guidePause.time);
    assert.equal((await snapshot()).player.mana, guidePause.player.mana);
    assert.equal((await snapshot()).player.x, guidePause.player.x);
    await page.getByRole('button', { name: 'Show field notes', exact: true }).click();
    assert.equal(await page.getByRole('button', { name: 'Hide field notes', exact: true }).getAttribute('aria-pressed'), 'true');
    await page.screenshot({ path: new URL('how-to-play-1440.png', evidence).pathname, timeout: screenshotTimeout });
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('.ed-dialog-content').evaluate(node => { node.scrollTop = 0; });
    await page.screenshot({ path: new URL('how-to-play-1280.png', evidence).pathname, timeout: screenshotTimeout });
    assert.ok(await page.locator('.ed-dialog-content').evaluate(node => node.scrollWidth <= node.clientWidth + 1));
    assert.ok(await page.locator('[data-node="dialog"]').evaluate(node => {
      const rect = node.getBoundingClientRect();
      return rect.top >= 0 && rect.left >= 0 && rect.bottom <= innerHeight && rect.right <= innerWidth;
    }));
    await page.getByRole('button', { name: 'Hide field notes', exact: true }).scrollIntoViewIfNeeded();
    const guideScroll = await page.locator('.ed-dialog-content').evaluate(node => node.scrollTop);
    await page.getByRole('button', { name: 'Hide field notes', exact: true }).click();
    assert.equal(await page.locator('.ed-dialog-content').evaluate(node => node.scrollTop), guideScroll);
    await page.getByRole('button', { name: 'Show field notes', exact: true }).click();
    await page.keyboard.press('Escape');
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    await page.locator('[data-node="controls-hint"]').waitFor({ state: 'visible' });
    await page.setViewportSize({ width: 1440, height: 900 });
    record('pause guide isolates gameplay, restores dismissed field notes, and fits smaller desktops');

    await page.keyboard.down('KeyD');
    await waitState(start => { const state = window.__ENDLESS_DUNGEON__.snapshot(); return Math.hypot(state.player.x - start.x, state.player.z - start.z) > 0.6; }, first.player);
    await page.keyboard.up('KeyD');
    record('keyboard movement changes the authoritative player position');

    const beforeMove = await snapshot();
    const destination = await page.evaluate(p => window.__ENDLESS_DUNGEON__.project(p.x - 1.2, p.z - 1.3), beforeMove.player);
    await page.mouse.click(destination.x, destination.y);
    await waitState(start => { const state = window.__ENDLESS_DUNGEON__.snapshot(); return Math.hypot(state.player.x - start.x, state.player.z - start.z) > 0.4; }, beforeMove.player);
    record('ground click routes the player through the navigation system');

    await page.keyboard.press('KeyQ');
    await waitState(() => { const state = window.__ENDLESS_DUNGEON__.snapshot(); return state.player.cooldowns.nova > 0 && state.player.mana < 90; });
    await page.keyboard.press('Space');
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().player.cooldowns.dodge > 0);
    record('nova consumes ember and dodge starts its real cooldown');

    await page.keyboard.press('KeyI');
    await page.getByRole('heading', { name: 'The Ashwarden', exact: true }).waitFor();
    const pausedTime = (await snapshot()).time;
    await page.waitForTimeout(350);
    assert.equal((await snapshot()).time, pausedTime);
    assert.equal((await snapshot()).phase, 'paused');
    await page.screenshot({ path: new URL('equipment.png', evidence).pathname, timeout: screenshotTimeout });
    await page.keyboard.press('Escape');
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    record('equipment is real, modal input pauses simulation, and Escape resumes');

    await page.keyboard.press('KeyT');
    await page.getByRole('heading', { name: 'The living ember', exact: true }).waitFor();
    assert.equal(await page.locator('.ed-talent-card').count(), 9);
    await page.keyboard.press('Escape');
    await page.keyboard.press('KeyJ');
    assert.equal(await page.locator('.ed-chapter-tab').count(), 7);
    await page.screenshot({ path: new URL('chronicle.png', evidence).pathname, timeout: screenshotTimeout });
    await page.keyboard.press('Escape');
    record('talents and all seven chapter entries are reachable');

    await page.keyboard.press('Escape');
    await page.locator('[data-action="settings"]').filter({ visible: true }).click();
    await page.locator('#ed-quality').selectOption('low');
    await page.locator('#ed-reduced-motion').check();
    const settings = await page.evaluate(() => JSON.parse(localStorage.getItem('endless-dungeon:settings:v1')));
    assert.equal(settings.quality, 'low'); assert.equal(settings.reducedMotion, true);
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.screenshot({ path: new URL('settings-1280.png', evidence).pathname, timeout: screenshotTimeout });
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.keyboard.press('Escape');
    record('quality and reduced motion settings persist; smaller desktop layout fits');

    await page.keyboard.press('Escape');
    await page.locator('[data-action="quit"]').filter({ visible: true }).click();
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'menu');
    assert.deepEqual(page.viewportSize(), { width: 1280, height: 720 });
    for (const action of ['start', 'continue', 'saves']) {
      const control = page.locator(`[data-node="menu"] [data-action="${action}"]`);
      assert.equal(await control.isVisible(), true, `${action} must remain visible on the smaller title screen`);
      assert.ok(await control.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return rect.top >= 0 && rect.left >= 0 && rect.bottom <= innerHeight && rect.right <= innerWidth;
      }), `${action} must fit on the smaller title screen`);
    }
    await page.screenshot({ path: new URL('title-continue-1280.png', evidence).pathname, timeout: screenshotTimeout });
    await page.getByRole('button', { name: 'Begin a new descent', exact: true }).click();
    await page.getByRole('button', { name: 'Keep my descent', exact: true }).click();
    await page.getByRole('button', { name: 'Continue your descent', exact: true }).click();
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    assert.equal((await snapshot()).chapter, 0);
    record('return to title preserves the save; new game is protected; continue restores it');

    await navigateDocument(page);
    await waitForGameReady(page);
    assert.equal((await snapshot()).phase, 'menu');
    await page.getByRole('button', { name: 'Continue your descent', exact: true }).click();
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    record('checkpoint survives a full page reload');
  }

  if (runStarter) {
    // A generated checkpoint exercises the twelve production meshes and their inventory
    // portraits through the normal load path. This is a fixture, not an earned playthrough.
    const equipmentFixture = JSON.parse(execFileSync(process.execPath, ['--import', 'tsx', 'scripts/starter-review-fixture.ts'], { encoding: 'utf8' }));
    // The previous live page saves on pagehide, visibilitychange, and during play.
    // Writing a fixture into its localStorage before reload races those real saves.
    // Close that session and seed a fresh isolated browser context before boot instead.
    if (context) await context.close();
    const reviewContext = await browser.newContext({
      viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1,
      storageState: { cookies: [], origins: [{ origin: base, localStorage: [
        { name: 'endless-dungeon:checkpoint:v1', value: equipmentFixture.save },
        { name: 'endless-dungeon:settings:v1', value: JSON.stringify({ quality: 'balanced', volume: 0, reducedMotion: true }) },
      ] }] },
    });
    page = await reviewContext.newPage();
    observePage(page);
    await navigateDocument(page, base);
    await waitForGameReady(page);
    assert.equal((await snapshot()).phase, 'menu');
    assert.equal(await page.evaluate(() => localStorage.getItem('endless-dungeon:checkpoint:v1')), equipmentFixture.save,
      'the exact starter fixture must still be present after boot and before Continue');
    await page.getByRole('button', { name: 'Continue your descent', exact: true }).click();
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    try {
      await page.waitForFunction(() => document.querySelectorAll('.loot-label').length === 12, null, { timeout: 45_000 });
    } catch (error) {
      console.error('Starter fixture ground-label mismatch:', {
        actual: await page.locator('.loot-label').allTextContents(),
        expected: equipmentFixture.names,
        state: await snapshot(),
        errors,
      });
      throw error;
    }
    assert.deepEqual((await page.locator('.loot-label').allTextContents()).sort(), equipmentFixture.names.slice().sort());
    await page.screenshot({ path: new URL('starter-loot-world.png', evidence).pathname, timeout: screenshotTimeout });
    await page.keyboard.press('KeyI');
    const artwork = page.locator('.ed-item-card .ed-item-art');
    await artwork.first().waitFor({ state: 'visible', timeout: 45_000 });
    assert.equal(await artwork.count(), 12);
    await page.waitForFunction(() => [...document.querySelectorAll('.ed-item-card .ed-item-art')].every(image => image.complete && image.naturalWidth === 160), null, { timeout: 45_000 });
    const sources = await artwork.evaluateAll(images => images.map(image => image.getAttribute('src')));
    assert.equal(new Set(sources).size, 12, 'every portrait is a unique rasterization');
    for (const slot of ['weapon', 'armor', 'relic']) {
      await page.locator('[data-action="filter"][data-id="' + slot + '"]').click();
      assert.equal(await artwork.count(), 4);
      await page.locator('.ed-inventory-grid').evaluate(node => { node.scrollTop = 0; });
      await page.screenshot({ path: new URL('starter-loot-' + slot + '.png', evidence).pathname, timeout: screenshotTimeout });
    }
    await page.setViewportSize({ width: 1280, height: 720 });
    await page.locator('[data-action="filter"][data-id="all"]').click();
    assert.equal(await artwork.count(), 12);
    assert.ok(await page.locator('.ed-inventory-grid').evaluate(node => node.scrollWidth <= node.clientWidth + 1), 'inventory retains its horizontal bounds');
    await page.screenshot({ path: new URL('starter-loot-1280.png', evidence).pathname, timeout: screenshotTimeout });
    await page.keyboard.press('Escape');
    await waitState(() => window.__ENDLESS_DUNGEON__.snapshot().phase === 'playing');
    record('all twelve authored ground items and distinct mesh-derived inventory portraits load from a validated fixture at both desktop sizes');
  }

  assert.deepEqual(errors, [], `Runtime errors: ${errors.join('\n')}`);
  record('no page exceptions or WebGL shader errors');
  await writeFile(new URL(reportName, evidence), JSON.stringify({ passed: true, suite, checks, warnings, errors, browser: browser.version(), renderPreset: runBaseline ? 'balanced then low' : 'balanced', renderer: 'software SwiftShader; functional evidence, not a hardware performance benchmark', finalSnapshot: await snapshot() }, null, 2));
} catch (error) {
  if (page && !page.isClosed()) await page.screenshot({ path: new URL(failureName, evidence).pathname, timeout: 15_000 }).catch(() => {});
  await writeFile(new URL(reportName, evidence), JSON.stringify({ passed: false, suite, checks, errors, warnings, failure: String(error), serverOutput }, null, 2));
  throw error;
} finally {
  await browser?.close();
  server.kill('SIGTERM');
}
