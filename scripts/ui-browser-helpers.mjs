import assert from 'node:assert/strict';

// These checks inspect rendered controls; they never change game or renderer state.
export async function assertFullyVisible(locator, description) {
  const bounds = await locator.evaluate(node => {
    const rect = node.getBoundingClientRect();
    let left = 0; let top = 0; let right = innerWidth; let bottom = innerHeight;
    for (let parent = node.parentElement; parent; parent = parent.parentElement) {
      const style = getComputedStyle(parent);
      const clip = parent.getBoundingClientRect();
      if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) { left = Math.max(left, clip.left); right = Math.min(right, clip.right); }
      if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) { top = Math.max(top, clip.top); bottom = Math.min(bottom, clip.bottom); }
    }
    return { x: rect.x, y: rect.y, width: rect.width, height: rect.height, left, top, right, bottom,
      fits: rect.width > 0 && rect.height > 0 && rect.left >= left - 1 && rect.top >= top - 1 && rect.right <= right + 1 && rect.bottom <= bottom + 1 };
  });
  assert.ok(bounds.fits, `${description} must be fully visible: ${JSON.stringify(bounds)}`);
  return bounds;
}

export async function assertModalFocusLoop(page) {
  const dialog = page.locator('[data-node="dialog"]');
  const original = await dialog.evaluate(node => {
    const controls = [...node.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && !control.closest('[hidden], [inert]')
        && control.getClientRects().length > 0 && getComputedStyle(control).visibility !== 'hidden');
    const original = controls.indexOf(document.activeElement);
    controls[0]?.focus();
    return { original, count: controls.length };
  });
  assert.ok(original.count > 1, 'the panel must expose usable keyboard controls');
  const focusedIndex = () => dialog.evaluate(node => [...node.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
    .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && !control.closest('[hidden], [inert]')
      && control.getClientRects().length > 0 && getComputedStyle(control).visibility !== 'hidden').indexOf(document.activeElement));
  await page.keyboard.press('Shift+Tab');
  assert.equal(await focusedIndex(), original.count - 1, 'Shift+Tab wraps from the first to the last enabled modal control');
  await page.keyboard.press('Tab');
  assert.equal(await focusedIndex(), 0, 'Tab wraps from the last to the first enabled modal control');
  await dialog.evaluate((node, index) => {
    const controls = [...node.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
      .filter(control => control.tabIndex >= 0 && !control.matches(':disabled') && !control.closest('[hidden], [inert]')
        && control.getClientRects().length > 0 && getComputedStyle(control).visibility !== 'hidden');
    controls[Math.max(0, index)]?.focus();
  }, original.original);
}
