import type { Page } from 'playwright';

export interface NativeFrameMetadata {
  timestamp?: number;
  monotonicTimestamp?: number;
  deviceWidth: number;
  deviceHeight: number;
  pageScaleFactor: number;
  offsetTop: number;
  scrollOffsetX: number;
  scrollOffsetY: number;
}

export function jpegDimensions(bytes: Buffer): { width: number; height: number };
export function captureCompositorFrame(page: Page, options?: {
  width?: number; height?: number; quality?: number; timeout?: number; cleanupTimeout?: number;
}): Promise<{
  bytes: Buffer;
  metadata: NativeFrameMetadata;
  dimensions: { width: number; height: number };
  method: string; width: number; height: number; quality: number; timeout: number;
  requestedAt: number; staleFrames: number; elapsedMs: number;
}>;
