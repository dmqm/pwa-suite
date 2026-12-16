import type { GalleryItem } from '../context/AppContext';

export type RgbColor = GalleryItem['color'];

const DEFAULT_COLOR: RgbColor = { r: 128, g: 128, b: 128 };

function isRemoteSource(src: string): boolean {
  return /^https?:\/\//i.test(src);
}

function createTimeoutSignal(timeoutMs: number) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  return {
    signal: controller.signal,
    clear: () => window.clearTimeout(timer),
  };
}

export function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === 'string') resolve(reader.result);
      else reject(new Error('读取图片数据失败'));
    };
    reader.onerror = () => reject(reader.error ?? new Error('读取图片数据失败'));
    reader.readAsDataURL(blob);
  });
}

export function loadImageElement(src: string, timeoutMs = 30_000): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    let settled = false;
    const timer = window.setTimeout(() => {
      if (settled) return;
      settled = true;
      img.src = '';
      reject(new Error('图片加载超时'));
    }, timeoutMs);

    img.onload = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      reject(new Error('图片加载失败'));
    };
    img.src = src;
  });
}

async function fetchImageBlobOnce(src: string, timeoutMs: number): Promise<Blob> {
  const { signal, clear } = createTimeoutSignal(timeoutMs);
  try {
    const response = await fetch(src, { signal });
    if (!response.ok) {
      throw new Error(`图片请求失败（HTTP ${response.status}）`);
    }
    const blob = await response.blob();
    if (!blob.type.startsWith('image/')) {
      throw new Error('服务返回的内容不是图片');
    }
    return blob;
  } catch (err) {
    if (err instanceof DOMException && err.name === 'AbortError') {
      throw new Error('图片请求超时', { cause: err });
    }
    throw err;
  } finally {
    clear();
  }
}

/**
 * 先直接读取远程图片字节；失败时用 <img> 预热同一 URL（no-cors 图片请求通常能通过风控，
 * 并让浏览器 HTTP 缓存持有响应），再重试一次读取。
 */
export async function fetchImageBlob(src: string, timeoutMs = 90_000): Promise<Blob> {
  try {
    return await fetchImageBlobOnce(src, timeoutMs);
  } catch (firstError) {
    if (!isRemoteSource(src)) throw firstError;
    await loadImageElement(src, Math.min(timeoutMs, 45_000));
    return await fetchImageBlobOnce(src, timeoutMs);
  }
}

export async function fetchRemoteImageDataUrl(src: string, timeoutMs = 90_000): Promise<string> {
  return blobToDataUrl(await fetchImageBlob(src, timeoutMs));
}

export function ensurePngBlob(blob: Blob): Promise<Blob> {
  if (blob.type === 'image/png') return Promise.resolve(blob);

  const objectUrl = URL.createObjectURL(blob);
  return (async () => {
    try {
      const img = await loadImageElement(objectUrl, 15_000);
      const width = img.naturalWidth || img.width || 800;
      const height = img.naturalHeight || img.height || 600;
      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('无法创建图片画布');
      ctx.drawImage(img, 0, 0, width, height);

      return await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((png) => {
          if (png) resolve(png);
          else reject(new Error('PNG 转换失败'));
        }, 'image/png');
      });
    } finally {
      URL.revokeObjectURL(objectUrl);
    }
  })();
}

export async function copyImageSourceToClipboard(src: string): Promise<void> {
  if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('当前浏览器不支持图片剪贴板');
  }
  const blob = await fetchImageBlob(src, 30_000);
  const png = await ensurePngBlob(blob);
  await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
}

export function downloadBlob(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 2_000);
}

/**
 * 下载任意图片来源。远程图片先尝试本地化；跨域读取失败时退回新标签打开原图。
 * 返回 true 表示触发了下载，false 表示改为了打开原图。
 */
export async function downloadImageSource(src: string, filename: string): Promise<boolean> {
  let href = src;
  if (isRemoteSource(src)) {
    try {
      href = await fetchRemoteImageDataUrl(src, 30_000);
    } catch {
      window.open(src, '_blank', 'noopener,noreferrer');
      return false;
    }
  }
  const link = document.createElement('a');
  link.href = href;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}

export function drawImageCover(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement,
  x: number,
  y: number,
  width: number,
  height: number,
): void {
  const sourceWidth = img.naturalWidth || img.width;
  const sourceHeight = img.naturalHeight || img.height;
  if (!sourceWidth || !sourceHeight) return;

  const scale = Math.max(width / sourceWidth, height / sourceHeight);
  const drawWidth = sourceWidth * scale;
  const drawHeight = sourceHeight * scale;

  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, width, height);
  ctx.clip();
  ctx.drawImage(
    img,
    x + (width - drawWidth) / 2,
    y + (height - drawHeight) / 2,
    drawWidth,
    drawHeight,
  );
  ctx.restore();
}

export function canvasToBlob(
  canvas: HTMLCanvasElement,
  type = 'image/png',
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error('画布导出失败'))),
      type,
      quality,
    );
  });
}

export async function downloadCanvas(
  canvas: HTMLCanvasElement,
  filename: string,
  type = 'image/png',
  quality?: number,
): Promise<void> {
  downloadBlob(await canvasToBlob(canvas, type, quality), filename);
}

export function imageExtension(src: string): 'jpg' | 'png' | 'svg' | 'webp' | 'gif' {
  const mime = /^data:([^;,]+)/i.exec(src)?.[1]?.toLowerCase() ?? '';
  if (mime.includes('jpeg') || mime.includes('jpg')) return 'jpg';
  if (mime.includes('svg')) return 'svg';
  if (mime.includes('webp')) return 'webp';
  if (mime.includes('gif')) return 'gif';
  if (mime.includes('png')) return 'png';

  const pathname = (() => {
    try {
      return new URL(src, window.location.href).pathname.toLowerCase();
    } catch {
      return src.toLowerCase();
    }
  })();
  if (pathname.endsWith('.jpg') || pathname.endsWith('.jpeg')) return 'jpg';
  if (pathname.endsWith('.svg')) return 'svg';
  if (pathname.endsWith('.webp')) return 'webp';
  if (pathname.endsWith('.gif')) return 'gif';
  return 'png';
}

export function averageColorFromImage(img: HTMLImageElement): RgbColor {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 16;
    canvas.height = 16;
    const ctx = canvas.getContext('2d');
    if (!ctx) return DEFAULT_COLOR;
    ctx.drawImage(img, 0, 0, 16, 16);
    const data = ctx.getImageData(0, 0, 16, 16).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      r += data[i];
      g += data[i + 1];
      b += data[i + 2];
      count += 1;
    }
    if (count === 0) return DEFAULT_COLOR;
    return {
      r: Math.round(r / count),
      g: Math.round(g / count),
      b: Math.round(b / count),
    };
  } catch {
    return DEFAULT_COLOR;
  }
}

export async function averageColorFromSource(src: string): Promise<RgbColor> {
  try {
    return averageColorFromImage(await loadImageElement(src, 15_000));
  } catch {
    return DEFAULT_COLOR;
  }
}

export function dataUrlToBlob(dataUrl: string): Blob {
  const [header, body] = dataUrl.split(',');
  const mime = /data:([^;]+)/.exec(header)?.[1] ?? 'application/octet-stream';
  if (/;base64/i.test(header)) {
    const binary = atob(body);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}
