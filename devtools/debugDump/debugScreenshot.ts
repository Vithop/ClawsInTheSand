export interface CapturedScreenshotResult {
  dataUrl: string | null;
  width: number;
  height: number;
  method: 'webgl+dom-svg' | 'webgl-only-fallback' | 'dom-only-fallback' | 'unavailable';
  warning?: string;
}

export interface ScreenshotCaptureOptions {
  webglDataUrl: string | null;
  canvasElement?: HTMLCanvasElement | null;
  fallbackLabel?: string;
}

const MAX_CAPTURE_WIDTH = 1600;
const MAX_CAPTURE_HEIGHT = 1000;

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Failed to decode screenshot layer'));
    img.src = src;
  });
}

function collectDocumentCss(): string {
  const chunks: string[] = [];
  for (const sheet of Array.from(document.styleSheets)) {
    try {
      const rules = sheet.cssRules;
      if (!rules) continue;
      for (const rule of Array.from(rules)) {
        chunks.push(rule.cssText);
      }
    } catch {
      const owner = sheet.ownerNode;
      if (owner instanceof HTMLStyleElement && owner.textContent) {
        chunks.push(owner.textContent);
      }
    }
  }
  return chunks.join('\n');
}

function clearCanvasBackdropAncestors(
  sourceRoot: HTMLElement,
  cloneRoot: HTMLElement,
  srcCanvas: HTMLCanvasElement,
  dstCanvas: HTMLCanvasElement
): void {
  const canvasRect = srcCanvas.getBoundingClientRect();
  if (canvasRect.width <= 0 || canvasRect.height <= 0) return;

  let srcNode: HTMLElement | null = srcCanvas.parentElement;
  let dstNode: HTMLElement | null = dstCanvas.parentElement;

  while (srcNode && dstNode) {
    const rect = srcNode.getBoundingClientRect();
    const matchesCanvasArea =
      Math.abs(rect.left - canvasRect.left) <= 2 &&
      Math.abs(rect.top - canvasRect.top) <= 2 &&
      Math.abs(rect.width - canvasRect.width) <= 2 &&
      Math.abs(rect.height - canvasRect.height) <= 2;

    if (matchesCanvasArea) {
      dstNode.style.setProperty('background', 'transparent', 'important');
      dstNode.style.setProperty('background-color', 'transparent', 'important');
      dstNode.style.setProperty('background-image', 'none', 'important');
    }

    if (srcNode === sourceRoot || dstNode === cloneRoot) break;
    srcNode = srcNode.parentElement;
    dstNode = dstNode.parentElement;
  }
}

function syncFormValuesAndSanitizeClone(
  sourceRoot: HTMLElement,
  cloneRoot: HTMLElement,
  webglDataUrl: string | null,
  targetCanvas: HTMLCanvasElement | null
): void {
  cloneRoot.querySelectorAll('[data-debug-dump-ignore="true"]').forEach((node) => node.remove());

  const srcCanvases = Array.from(sourceRoot.querySelectorAll('canvas'));
  const dstCanvases = Array.from(cloneRoot.querySelectorAll('canvas'));
  dstCanvases.forEach((dstCanvas, idx) => {
    dstCanvas.style.visibility = 'hidden';
    const srcCanvas = srcCanvases[idx];
    if (webglDataUrl && srcCanvas && (!targetCanvas || srcCanvas === targetCanvas)) {
      clearCanvasBackdropAncestors(sourceRoot, cloneRoot, srcCanvas, dstCanvas);
    }
  });

  cloneRoot.querySelectorAll('img').forEach((img) => {
    const src = img.getAttribute('src') ?? '';
    const isSafe =
      src.startsWith('data:') ||
      src.startsWith('blob:') ||
      src.startsWith('/') ||
      src.startsWith(window.location.origin);
    if (!isSafe) {
      img.removeAttribute('src');
    }
  });

  const srcInputs = sourceRoot.querySelectorAll('input, textarea, select');
  const dstInputs = cloneRoot.querySelectorAll('input, textarea, select');
  srcInputs.forEach((srcEl, index) => {
    const dstEl = dstInputs[index];
    if (!dstEl) return;
    if (srcEl instanceof HTMLInputElement && dstEl instanceof HTMLInputElement) {
      dstEl.setAttribute('value', srcEl.value);
      if (srcEl.checked) dstEl.setAttribute('checked', 'checked');
      else dstEl.removeAttribute('checked');
    } else if (srcEl instanceof HTMLTextAreaElement && dstEl instanceof HTMLTextAreaElement) {
      dstEl.textContent = srcEl.value;
    } else if (srcEl instanceof HTMLSelectElement && dstEl instanceof HTMLSelectElement) {
      Array.from(dstEl.options).forEach((opt, optIdx) => {
        if (optIdx === srcEl.selectedIndex) opt.setAttribute('selected', 'selected');
        else opt.removeAttribute('selected');
      });
    }
  });
}

function buildDomSvgDataUrl(
  width: number,
  height: number,
  webglDataUrl: string | null,
  targetCanvas: HTMLCanvasElement | null
): string | null {
  const sourceRoot = document.getElementById('root') ?? document.body;
  if (!sourceRoot) return null;

  const xhtmlWrapper = document.createElementNS('http://www.w3.org/1999/xhtml', 'div');
  xhtmlWrapper.setAttribute(
    'style',
    `width:${width}px;height:${height}px;overflow:hidden;position:relative;background:transparent;`
  );
  if (document.documentElement.className) {
    xhtmlWrapper.className = document.documentElement.className;
  }

  const clone = sourceRoot.cloneNode(true) as HTMLElement;
  syncFormValuesAndSanitizeClone(sourceRoot, clone, webglDataUrl, targetCanvas);

  const styleEl = document.createElementNS('http://www.w3.org/1999/xhtml', 'style');
  styleEl.textContent = `${collectDocumentCss()}\n*, *::before, *::after { animation: none !important; transition: none !important; }`;
  xhtmlWrapper.appendChild(styleEl);
  xhtmlWrapper.appendChild(clone);

  const serializedHtml = new XMLSerializer().serializeToString(xhtmlWrapper);
  const svgMarkup = [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<foreignObject x="0" y="0" width="100%" height="100%">`,
    serializedHtml,
    `</foreignObject>`,
    `</svg>`,
  ].join('');

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svgMarkup)}`;
}

function drawBackdropAndWebgl(
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  webglImage: HTMLImageElement | null,
  canvasElement: HTMLCanvasElement | null,
  scale: number
): void {
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, '#bae6fd');
  grad.addColorStop(0.55, '#fef3c7');
  grad.addColorStop(1, '#fde68a');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);

  if (!webglImage) return;

  if (canvasElement) {
    const rect = canvasElement.getBoundingClientRect();
    if (rect.width > 0 && rect.height > 0) {
      ctx.drawImage(
        webglImage,
        rect.left * scale,
        rect.top * scale,
        rect.width * scale,
        rect.height * scale
      );
      return;
    }
  }

  ctx.drawImage(webglImage, 0, 0, width, height);
}

function drawFallbackStamp(ctx: CanvasRenderingContext2D, label: string): void {
  ctx.save();
  ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
  ctx.fillRect(12, 12, Math.min(ctx.canvas.width - 24, 520), 34);
  ctx.fillStyle = '#fef3c7';
  ctx.font = 'bold 13px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.fillText(label, 22, 33);
  ctx.restore();
}

/**
 * Captures a composite PNG screenshot combining the synchronous WebGL canvas
 * frame and the visible React HUD/overlay DOM without blocking UI modals.
 */
export async function captureGameScreenshotDataUrl(
  options: ScreenshotCaptureOptions
): Promise<CapturedScreenshotResult> {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return {
      dataUrl: null,
      width: 0,
      height: 0,
      method: 'unavailable',
      warning: 'No browser DOM available',
    };
  }

  const rawW = Math.max(1, window.innerWidth || 1280);
  const rawH = Math.max(1, window.innerHeight || 720);
  const scale = Math.min(1, MAX_CAPTURE_WIDTH / rawW, MAX_CAPTURE_HEIGHT / rawH);
  const outW = Math.max(1, Math.round(rawW * scale));
  const outH = Math.max(1, Math.round(rawH * scale));

  const targetCanvas = options.canvasElement ?? document.querySelector('canvas');
  let webglImage: HTMLImageElement | null = null;
  if (options.webglDataUrl) {
    try {
      webglImage = await loadImage(options.webglDataUrl);
    } catch {
      webglImage = null;
    }
  }

  const canvas = document.createElement('canvas');
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return {
      dataUrl: options.webglDataUrl,
      width: outW,
      height: outH,
      method: options.webglDataUrl ? 'webgl-only-fallback' : 'unavailable',
      warning: '2D compositor context unavailable',
    };
  }

  drawBackdropAndWebgl(ctx, outW, outH, webglImage, targetCanvas, scale);

  try {
    const svgUrl = buildDomSvgDataUrl(rawW, rawH, options.webglDataUrl, targetCanvas);
    if (svgUrl) {
      const domImg = await loadImage(svgUrl);
      ctx.drawImage(domImg, 0, 0, outW, outH);
      return {
        dataUrl: canvas.toDataURL('image/png'),
        width: outW,
        height: outH,
        method: webglImage ? 'webgl+dom-svg' : 'dom-only-fallback',
      };
    }
  } catch (err) {
    // Re-render WebGL frame cleanly without any tainted SVG draw calls.
    drawBackdropAndWebgl(ctx, outW, outH, webglImage, targetCanvas, scale);
    drawFallbackStamp(ctx, options.fallbackLabel ?? 'Claws in the Sand (DOM SVG overlay fallback)');
    const message = err instanceof Error ? err.message : 'SVG DOM rasterization failed';
    try {
      return {
        dataUrl: canvas.toDataURL('image/png'),
        width: outW,
        height: outH,
        method: webglImage ? 'webgl-only-fallback' : 'unavailable',
        warning: message,
      };
    } catch {
      return {
        dataUrl: options.webglDataUrl,
        width: outW,
        height: outH,
        method: options.webglDataUrl ? 'webgl-only-fallback' : 'unavailable',
        warning: message,
      };
    }
  }

  return {
    dataUrl: canvas.toDataURL('image/png'),
    width: outW,
    height: outH,
    method: webglImage ? 'webgl-only-fallback' : 'dom-only-fallback',
  };
}
