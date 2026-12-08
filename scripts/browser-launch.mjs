import { chromium } from 'playwright';

// Keep Chromium's GPU service in its normal separate process. SwiftShader is
// CPU-intensive; --in-process-gpu puts it in the browser process alongside
// commands such as screenshots and navigation.
// SwiftShader is needed for WebGL, while the browser uses its software
// compositor. Plain "swiftshader" exercises the entire GPU pipeline on CPU.
// https://chromium.googlesource.com/chromium/src/+/HEAD/docs/gpu/swiftshader.md
export function launchBrowser() {
  return chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--use-gl=angle', '--use-angle=swiftshader-webgl', '--enable-unsafe-swiftshader'],
  });
}
