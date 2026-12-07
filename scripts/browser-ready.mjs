import assert from 'node:assert/strict';

// HTTP navigation success and rendered application readiness are separate gates.
// A software WebGL scene can keep Chromium busy during document loading; the
// networkidle heuristic is not a reliable signal that this game is playable.
// Navigation into a cold boot can also outlast 30 seconds on SwiftShader. Keep
// its allowance aligned with rendered readiness; gameplay deadlines are separate.
export async function navigateDocument(page, url) {
  const response = url === undefined
    ? await page.reload({ waitUntil: 'commit', timeout: 90_000 })
    : await page.goto(url, { waitUntil: 'commit', timeout: 90_000 });
  assert.ok(response?.ok(), 'Game document must return a successful HTTP navigation response.');
}

export async function waitForGameReady(page) {
  // Match the existing bounded software-rendered screenshot allowance for cold
  // boots only. Gameplay/input assertions keep their own unchanged deadlines.
  await page.waitForFunction(() => window.__ENDLESS_DUNGEON__?.snapshot().frames > 2, null, { timeout: 90_000 });
  await page.locator('#boot').waitFor({ state: 'detached', timeout: 45_000 });
}
