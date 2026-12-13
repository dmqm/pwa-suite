/**
 * 海报压缩：最长边 600px、JPEG 0.82。
 * 全流程只在本机内存/画布里完成，不产生任何网络请求。
 */

const MAX_EDGE = 600;
const JPEG_QUALITY = 0.82;

interface Drawable {
  width: number;
  height: number;
  draw: (context: CanvasRenderingContext2D, width: number, height: number) => void;
  release: () => void;
}

async function loadDrawable(file: File): Promise<Drawable> {
  if (typeof createImageBitmap === 'function') {
    try {
      const bitmap = await createImageBitmap(file);
      return {
        width: bitmap.width,
        height: bitmap.height,
        draw: (context, width, height) => context.drawImage(bitmap, 0, 0, width, height),
        release: () => bitmap.close(),
      };
    } catch {
      // 某些格式（如 HEIC）createImageBitmap 解不了，回退到 <img> 解码
    }
  }

  const url = URL.createObjectURL(file);
  const image = new Image();
  try {
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error('图片解码失败'));
      image.src = url;
    });
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }

  return {
    width: image.naturalWidth,
    height: image.naturalHeight,
    draw: (context, width, height) => context.drawImage(image, 0, 0, width, height),
    release: () => URL.revokeObjectURL(url),
  };
}

export async function compressImage(file: File): Promise<Blob> {
  if (!file.type.startsWith('image/')) {
    throw new Error('只能选择图片文件');
  }

  const drawable = await loadDrawable(file);
  try {
    if (!drawable.width || !drawable.height) {
      throw new Error('图片尺寸无效');
    }
    const scale = Math.min(1, MAX_EDGE / Math.max(drawable.width, drawable.height));
    const width = Math.max(1, Math.round(drawable.width * scale));
    const height = Math.max(1, Math.round(drawable.height * scale));

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) throw new Error('当前浏览器不支持图片压缩');
    // JPEG 没有透明通道，先铺深底色（海报多为竖图，透明区域露白更突兀）
    context.fillStyle = '#0f0d16';
    context.fillRect(0, 0, width, height);
    drawable.draw(context, width, height);

    const blob = await new Promise<Blob | null>((resolve) => {
      canvas.toBlob(resolve, 'image/jpeg', JPEG_QUALITY);
    });
    if (!blob) throw new Error('图片压缩失败');
    return blob;
  } finally {
    drawable.release();
  }
}
