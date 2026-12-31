// Nén ảnh chụp/chọn từ máy về tối đa 640px định dạng WebP (~30-50KB) ở phía client

export interface CompressOptions {
  maxDimension?: number;
  quality?: number;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Không thể đọc file ảnh đã chọn'));
    };
    img.src = objectUrl;
  });
}

// Trả về chuỗi DataURL dạng WebP (hoặc fallback JPEG nếu trình duyệt cũ không hỗ trợ WebP)
export async function compressImageToWebP(
  file: File,
  options: CompressOptions = {}
): Promise<string> {
  const maxDimension = options.maxDimension ?? 640;
  const quality = options.quality ?? 0.78;

  const img = await loadImageFromFile(file);
  const { naturalWidth, naturalHeight } = img;

  let targetWidth = naturalWidth;
  let targetHeight = naturalHeight;

  if (naturalWidth > maxDimension || naturalHeight > maxDimension) {
    const scale = maxDimension / Math.max(naturalWidth, naturalHeight);
    targetWidth = Math.max(1, Math.round(naturalWidth * scale));
    targetHeight = Math.max(1, Math.round(naturalHeight * scale));
  }

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Trình duyệt không hỗ trợ xử lý ảnh Canvas');
  }

  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  const webpDataUrl = canvas.toDataURL('image/webp', quality);
  if (webpDataUrl.startsWith('data:image/webp')) {
    return webpDataUrl;
  }

  // Fallback sang JPEG chất lượng nhẹ nếu WebView cũ không encode được WebP
  return canvas.toDataURL('image/jpeg', quality);
}
