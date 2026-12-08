import assert from 'node:assert/strict';
import { EventEmitter } from 'node:events';
import test from 'node:test';
import type { Page } from 'playwright';
import type { NativeFrameMetadata } from '../scripts/browser-frame-capture.mjs';
import { captureCompositorFrame, jpegDimensions } from '../scripts/browser-frame-capture.mjs';

// A one-pixel white JPEG codec fixture, never used as browser/runtime evidence.
const jpeg = Buffer.from('/9j/4AAQSkZJRgABAQAAAQABAAD/2wBDAAQDAwQDAwQEBAQFBQQFBwsHBwYGBw4KCggLEA4RERAOEA8SFBoWEhMYEw8QFh8XGBsbHR0dERYgIh8cIhocHRz/2wBDAQUFBQcGBw0HBw0cEhASHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBwcHBz/wAARCAABAAEDASIAAhEBAxEB/8QAHwAAAQUBAQEBAQEAAAAAAAAAAAECAwQFBgcICQoL/8QAtRAAAgEDAwIEAwUFBAQAAAF9AQIDAAQRBRIhMUEGE1FhByJxFDKBkaEII0KxwRVS0fAkM2JyggkKFhcYGRolJicoKSo0NTY3ODk6Q0RFRkdISUpTVFVWV1hZWmNkZWZnaGlqc3R1dnd4eXqDhIWGh4iJipKTlJWWl5iZmqKjpKWmp6ipqrKztLW2t7i5usLDxMXGx8jJytLT1NXW19jZ2uHi4+Tl5ufo6erx8vP09fb3+Pn6/8QAHwEAAwEBAQEBAQEBAQAAAAAAAAECAwQFBgcICQoL/8QAtREAAgECBAQDBAcFBAQAAQJ3AAECAxEEBSExBhJBUQdhcRMiMoEIFEKRobHBCSMzUvAVYnLRChYkNOEl8RcYGRomJygpKjU2Nzg5OkNERUZHSElKU1RVVldYWVpjZGVmZ2hpanN0dXZ3eHl6goOEhYaHiImKkpOUlZaXmJmaoqOkpaanqKmqsrO0tba3uLm6wsPExcbHyMnK0tPU1dbX2Nna4uPk5ebn6Onq8vP09fb3+Pn6/9oADAMBAAIRAxEAPwD7+ooooA//2Q==', 'base64');
const pending = () => new Promise<never>(() => {});
const frame = (timestamp = 101, metadata: Partial<NativeFrameMetadata> = {}) => ({
  data: jpeg.toString('base64'), sessionId: 1,
  metadata: { timestamp, deviceWidth: 1, deviceHeight: 1, pageScaleFactor: 1, offsetTop: 0, scrollOffsetX: 0, scrollOffsetY: 0, ...metadata },
});

class Session extends EventEmitter {
  calls: { method: string; params?: unknown }[] = [];
  behavior: (method: string) => Promise<unknown> = async () => ({});
  send(method: string, params?: unknown) {
    this.calls.push({ method, params });
    return this.behavior(method);
  }
  detach() { return this.send('detach'); }
}
function pageFor(session: Session, width = 1, fontsPending = false): Page {
  return {
    context: () => ({ newCDPSession: async () => session }),
    evaluate: async () => fontsPending ? pending() : { timestamp: 100, width, height: 1, scale: 1, x: 0, y: 0 },
  } as unknown as Page;
}
const options = { width: 1, height: 1, timeout: 1000, cleanupTimeout: 100 };

test('compositor capture acknowledges stale frames and preserves only a fresh native JPEG', async () => {
  const session = new Session();
  let acknowledgements = 0;
  session.behavior = async method => {
    if (method === 'Page.startScreencast') queueMicrotask(() => session.emit('Page.screencastFrame', frame(99)));
    if (method === 'Page.screencastFrameAck' && ++acknowledgements === 1) queueMicrotask(() => session.emit('Page.screencastFrame', frame(101)));
    return {};
  };
  const result = await captureCompositorFrame(pageFor(session), options);
  assert.deepEqual(result.bytes, jpeg, 'capture bytes must not be resized or re-encoded');
  assert.equal(result.requestedAt, 100);
  assert.equal(result.metadata.timestamp, 101);
  assert.equal(result.staleFrames, 1);
  assert.equal(acknowledgements, 2);
  assert.deepEqual(session.calls[0], { method: 'Page.startScreencast', params: { format: 'jpeg', quality: 86, maxWidth: 1, maxHeight: 1, everyNthFrame: 1, maxFramesInFlight: 1, sendLastFrame: false } });
  assert.deepEqual(session.calls.slice(-2).map(call => call.method), ['Page.stopScreencast', 'detach']);
  assert.equal(session.listenerCount('Page.screencastFrame'), 0);
});

test('compositor capture rejects native JPEG dimensions and viewport metadata that disagree', async () => {
  for (const [width, metadata, message] of [
    [2, { deviceWidth: 2 }, /JPEG dimensions/],
    [1, { pageScaleFactor: 2 }, /complete original viewport/],
    [1, { timestamp: undefined }, /capture timestamp/],
  ] as const) {
    const session = new Session();
    session.behavior = async method => {
      if (method === 'Page.startScreencast') queueMicrotask(() => session.emit('Page.screencastFrame', frame(101, metadata)));
      return {};
    };
    await assert.rejects(captureCompositorFrame(pageFor(session, width), { ...options, width }), message);
    assert.deepEqual(session.calls.slice(-3).map(call => call.method), ['Page.screencastFrameAck', 'Page.stopScreencast', 'detach']);
  }
});

test('JPEG dimension parsing rejects truncated and corrupt image headers', () => {
  assert.deepEqual(jpegDimensions(jpeg), { width: 1, height: 1 });
  assert.throws(() => jpegDimensions(jpeg.subarray(0, jpeg.length - 1)), /complete JPEG/);
  const corrupted = Buffer.from(jpeg);
  corrupted.writeUInt16BE(65535, 4);
  assert.throws(() => jpegDimensions(corrupted), /segment length/);
  assert.throws(() => jpegDimensions(Buffer.from([0xff, 0xd8, 0xff, 0xd9])), /dimensions are missing/);
});

test('font, startup and fresh-frame waits share a deadline and stalled cleanup cannot hide it', async () => {
  for (const stage of ['fonts', 'startup', 'frame']) {
    const session = new Session();
    session.behavior = async method => {
      if (method === 'Page.stopScreencast' || method === 'detach' || (stage === 'startup' && method === 'Page.startScreencast')) return pending();
      return {};
    };
    const start = performance.now();
    await assert.rejects(captureCompositorFrame(pageFor(session, 1, stage === 'fonts'), { ...options, timeout: 20, cleanupTimeout: 20 }), /capture exceeded 20ms/);
    assert.ok(performance.now() - start < 1000, 'cleanup must be bounded even when the CDP connection never responds');
    assert.deepEqual(session.calls.slice(-2).map(call => call.method), ['Page.stopScreencast', 'detach']);
    assert.equal(session.listenerCount('Page.screencastFrame'), 0);
  }
});

test('failed stale-frame acknowledgements fail capture and still stop and detach', async () => {
  const session = new Session();
  session.behavior = async method => {
    if (method === 'Page.startScreencast') queueMicrotask(() => session.emit('Page.screencastFrame', frame(99)));
    if (method === 'Page.screencastFrameAck') throw Error('acknowledgement rejected');
    if (method === 'Page.stopScreencast') throw Error('stop rejected');
    return {};
  };
  await assert.rejects(captureCompositorFrame(pageFor(session), options), /acknowledgement rejected/);
  assert.deepEqual(session.calls.slice(-2).map(call => call.method), ['Page.stopScreencast', 'detach']);
});

test('an acknowledgement rejection after a fresh frame arrives cannot produce a successful capture', async () => {
  const session = new Session();
  let rejectStaleAck: (error: Error) => void = () => {};
  let acknowledgements = 0;
  session.behavior = async method => {
    if (method === 'Page.startScreencast') queueMicrotask(() => session.emit('Page.screencastFrame', frame(99)));
    if (method === 'Page.screencastFrameAck' && ++acknowledgements === 1) {
      queueMicrotask(() => session.emit('Page.screencastFrame', frame(101)));
      return new Promise((_, reject) => { rejectStaleAck = reject; });
    }
    if (method === 'Page.stopScreencast') rejectStaleAck(Error('late acknowledgement rejected'));
    return {};
  };
  await assert.rejects(captureCompositorFrame(pageFor(session), options), /late acknowledgement rejected/);
  assert.equal(acknowledgements, 2);
  assert.equal(session.calls.at(-1)?.method, 'detach');
});
