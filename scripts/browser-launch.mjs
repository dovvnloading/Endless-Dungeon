import { chromium } from 'playwright';

// Full-resolution evidence can require slow GPU readback on hosted SwiftShader.
// This is an image-acquisition allowance, not an interaction or frame-rate gate.
// Gameplay/readiness deadlines and the short best-effort failure captures are
// independent. See docs/CI_RELIABILITY.md for measured capture times.
export const screenshotTimeout = 180_000;

// Keep Chromium's GPU service in its normal separate process. SwiftShader is
// CPU-intensive; --in-process-gpu puts it in the browser process alongside
// commands such as screenshots and navigation.
// WebGL-only mode was tested but regressed native input with ReadPixels stalls.
export function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
}
