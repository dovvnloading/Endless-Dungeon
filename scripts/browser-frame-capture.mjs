import assert from 'node:assert/strict';

// Read the dimensions in the JPEG itself, not just the screencast metadata.
// Chromium encodes these bytes; this helper never resizes or re-encodes them.
export function jpegDimensions(bytes) {
  assert.ok(bytes.length >= 4 && bytes.readUInt16BE(0) === 0xffd8 && bytes.readUInt16BE(bytes.length - 2) === 0xffd9, 'Capture must contain a complete JPEG.');
  const frameMarkers = new Set([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf]);
  let offset = 2;
  while (offset + 3 < bytes.length) {
    assert.equal(bytes[offset++], 0xff, 'Invalid JPEG marker.');
    while (bytes[offset] === 0xff) offset++;
    const marker = bytes[offset++];
    if (marker === 0xda || marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) continue;
    assert.ok(offset + 2 <= bytes.length, 'Truncated JPEG segment.');
    const length = bytes.readUInt16BE(offset);
    assert.ok(length >= 2 && offset + length <= bytes.length, 'Invalid JPEG segment length.');
    if (frameMarkers.has(marker)) {
      assert.ok(length >= 8, 'Truncated JPEG frame header.');
      const height = bytes.readUInt16BE(offset + 3);
      const width = bytes.readUInt16BE(offset + 5);
      assert.ok(width > 0 && height > 0, 'JPEG dimensions must be positive.');
      return { width, height };
    }
    offset += length;
  }
  throw Error('JPEG frame dimensions are missing.');
}

async function until(promise, deadline, message) {
  let timer;
  const remaining = deadline - performance.now();
  if (remaining <= 0) {
    void Promise.resolve(promise).catch(() => {});
    throw Error(message);
  }
  try {
    const result = await Promise.race([
      promise,
      new Promise((_, reject) => { timer = setTimeout(() => reject(Error(message)), remaining); }),
    ]);
    if (performance.now() > deadline) throw Error(message);
    return result;
  } finally {
    clearTimeout(timer);
  }
}

/** Capture one fresh, unmodified Chromium compositor frame without changing page timing. */
export async function captureCompositorFrame(page, { width = 1280, height = 720, quality = 86, timeout = 90_000, cleanupTimeout = 5_000 } = {}) {
  const started = performance.now();
  const deadline = started + timeout;
  const diagnostics = { method: 'Chromium Page.startScreencast', width, height, quality, timeout, staleFrames: 0 };
  const bounded = (promise, stage) => {
    diagnostics.stage = stage;
    return until(promise, deadline, `Native compositor capture exceeded ${timeout}ms during ${stage}.`);
  };
  let session;
  let listener;
  let pendingAck;
  const acknowledgements = [];
  let finished = false;
  let result;
  let failure;
  try {
    const attaching = page.context().newCDPSession(page).then(value => {
      // A session that attaches after its deadline must not be orphaned.
      if (finished) void value.detach().catch(() => {});
      else session = value;
      return value;
    });
    await bounded(attaching, 'CDP attachment');
    const ready = await bounded(page.evaluate(async () => {
      await document.fonts.ready;
      return { timestamp: Date.now() / 1000, width: innerWidth, height: innerHeight, scale: devicePixelRatio, x: scrollX, y: scrollY };
    }), 'font readiness');
    assert.deepEqual({ width: ready.width, height: ready.height, scale: ready.scale, x: ready.x, y: ready.y }, { width, height, scale: 1, x: 0, y: 0 }, 'Capture must use the original unscaled viewport.');
    diagnostics.requestedAt = ready.timestamp;

    let resolveFrame;
    let rejectFrame;
    const nextFrame = new Promise((resolve, reject) => { resolveFrame = resolve; rejectFrame = reject; });
    // An event may arrive before startScreencast's command response.
    void nextFrame.catch(() => {});
    let settled = false;
    listener = event => {
      if (settled) return;
      pendingAck = event.sessionId;
      diagnostics.lastFrame = event.metadata;
      try {
        assert.ok(Number.isFinite(event.metadata.timestamp), 'Native frame must have its Chromium capture timestamp.');
        // Chromium converts the frame's reference/display time to Unix seconds.
        // Compare with the browser's own clock, not the test host's wall clock.
        if (event.metadata.timestamp < ready.timestamp) {
          diagnostics.staleFrames++;
          pendingAck = undefined;
          const acknowledgement = session.send('Page.screencastFrameAck', { sessionId: event.sessionId });
          acknowledgements.push(acknowledgement);
          void acknowledgement.catch(error => {
            settled = true;
            rejectFrame(error);
          });
          return;
        }
        const metadata = event.metadata;
        assert.deepEqual({ width: metadata.deviceWidth, height: metadata.deviceHeight, scale: metadata.pageScaleFactor, top: metadata.offsetTop, x: metadata.scrollOffsetX, y: metadata.scrollOffsetY }, { width, height, scale: 1, top: 0, x: 0, y: 0 }, 'Native frame must cover the complete original viewport.');
        const bytes = Buffer.from(event.data, 'base64');
        const dimensions = jpegDimensions(bytes);
        assert.deepEqual(dimensions, { width, height }, 'Native JPEG dimensions must match the original viewport exactly.');
        settled = true;
        resolveFrame({ bytes, metadata, dimensions });
      } catch (error) {
        settled = true;
        rejectFrame(error);
      }
    };
    session.on('Page.screencastFrame', listener);
    await bounded(session.send('Page.startScreencast', {
      format: 'jpeg', quality, maxWidth: width, maxHeight: height,
      everyNthFrame: 1, maxFramesInFlight: 1, sendLastFrame: false,
    }), 'screencast startup');
    result = await bounded(nextFrame, 'fresh compositor frame');
  } catch (error) {
    failure = error;
  } finally {
    finished = true;
    if (session) {
      if (listener) session.off('Page.screencastFrame', listener);
      // On success cleanup shares the capture deadline. On failure it has a
      // separate short allowance and must never replace the original error.
      const cleanupDeadline = failure ? performance.now() + cleanupTimeout : Math.min(deadline, performance.now() + cleanupTimeout);
      try {
        if (pendingAck !== undefined) acknowledgements.push(session.send('Page.screencastFrameAck', { sessionId: pendingAck }));
        const commands = [...acknowledgements, session.send('Page.stopScreencast')];
        const outcomes = await until(Promise.allSettled(commands), cleanupDeadline, 'Native compositor stop/ack cleanup timed out.');
        const rejected = outcomes.find(outcome => outcome.status === 'rejected');
        if (rejected) throw rejected.reason;
      } catch (error) {
        diagnostics.cleanupFailure = String(error);
        failure ??= error;
      } finally {
        try {
          await until(session.detach(), cleanupDeadline, 'Native compositor session detach timed out.');
        } catch (error) {
          diagnostics.cleanupFailure = String(error);
          failure ??= error;
        }
      }
    }
  }
  diagnostics.elapsedMs = Math.round(performance.now() - started);
  if (failure) {
    failure.captureDiagnostics = diagnostics;
    throw failure;
  }
  return { ...result, ...diagnostics };
}
