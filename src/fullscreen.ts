type FsDoc = Document & {
  webkitFullscreenElement?: Element | null;
  webkitExitFullscreen?: () => Promise<void> | void;
};
type FsEl = HTMLElement & { webkitRequestFullscreen?: () => Promise<void> | void };

export function isFullscreen(): boolean {
  const d = document as FsDoc;
  return !!(d.fullscreenElement || d.webkitFullscreenElement);
}

export async function enterFullscreen(): Promise<void> {
  try {
    if (!isFullscreen()) {
      const el = document.documentElement as FsEl;
      if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' });
      else if (el.webkitRequestFullscreen) await el.webkitRequestFullscreen();
    }
    const orient = screen.orientation as ScreenOrientation & {
      lock?: (o: string) => Promise<void>;
    };
    if (orient && typeof orient.lock === 'function') {
      await orient.lock('landscape').catch(() => {});
    }
  } catch {
    // iOS iPhone Safari has no Fullscreen API: handled via "Add to Home Screen" (PWA fullscreen)
  }
}

export async function toggleFullscreen(): Promise<void> {
  if (isFullscreen()) {
    const d = document as FsDoc;
    if (d.exitFullscreen) await d.exitFullscreen();
    else if (d.webkitExitFullscreen) await d.webkitExitFullscreen();
  } else {
    await enterFullscreen();
  }
}

/** Force fullscreen on the very first user gesture (browsers require a gesture). */
export function installAutoFullscreen() {
  const handler = () => {
    void enterFullscreen();
    // keep trying on next gestures until fullscreen is really granted
    if (isFullscreen()) {
      window.removeEventListener('pointerup', handler, true);
      window.removeEventListener('touchend', handler, true);
    }
  };
  window.addEventListener('pointerup', handler, true);
  window.addEventListener('touchend', handler, true);
  document.addEventListener('fullscreenchange', () => {
    if (!isFullscreen()) {
      window.addEventListener('pointerup', handler, true);
      window.addEventListener('touchend', handler, true);
    }
  });
}

/** Stretch the outermost world columns to the screen edges so the game uses 100% of the width. */
export function extendSides(
  ctx: CanvasRenderingContext2D,
  canvas: HTMLCanvasElement,
  leftCss: number,
  rightCss: number,
  cssW: number
) {
  const k = canvas.width / cssW;
  const l = Math.round(leftCss * k);
  const r = Math.round(rightCss * k);
  const h = canvas.height;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.imageSmoothingEnabled = false;
  if (l > 6) ctx.drawImage(canvas, l + 3, 0, 2, h, 0, 0, l + 3, h);
  if (r < canvas.width - 6) ctx.drawImage(canvas, r - 5, 0, 2, h, r - 3, 0, canvas.width - r + 3, h);
  ctx.restore();
}
