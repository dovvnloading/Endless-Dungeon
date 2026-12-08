import { chromium } from 'playwright';

// Keep Chromium's GPU service in its normal separate process. SwiftShader is
// CPU-intensive; --in-process-gpu puts it in the browser process alongside
// commands such as screenshots and navigation.
export function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'],
  });
}
