/**
 * Image Converter Module
 * Handles client-side conversion between PNG, JPG, WEBP, BMP, ICO, SVG
 * Supports resizing, canvas rendering, quality adjustment.
 */

export async function convertImage(file, targetFormat, options = {}) {
  const { quality = 0.9, width, height, maintainAspectRatio = true } = options;

  // Handle SVG text read if target is SVG or source is SVG
  if (targetFormat.toLowerCase() === 'svg' && file.type === 'image/svg+xml') {
    const text = await file.text();
    return new Blob([text], { type: 'image/svg+xml' });
  }

  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(url);
      
      let targetW = img.naturalWidth;
      let targetH = img.naturalHeight;

      if (width || height) {
        if (width && height && !maintainAspectRatio) {
          targetW = parseInt(width);
          targetH = parseInt(height);
        } else if (width) {
          targetW = parseInt(width);
          targetH = Math.round((img.naturalHeight / img.naturalWidth) * targetW);
        } else if (height) {
          targetH = parseInt(height);
          targetW = Math.round((img.naturalWidth / img.naturalHeight) * targetH);
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = targetW;
      canvas.height = targetH;
      const ctx = canvas.getContext('2d');

      // For JPEG, fill white background if transparency exists
      if (targetFormat.toLowerCase() === 'jpeg' || targetFormat.toLowerCase() === 'jpg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, targetW, targetH);
      }

      ctx.drawImage(img, 0, 0, targetW, targetH);

      let mimeType = 'image/png';
      const fmt = targetFormat.toLowerCase();
      if (fmt === 'jpg' || fmt === 'jpeg') mimeType = 'image/jpeg';
      else if (fmt === 'webp') mimeType = 'image/webp';
      else if (fmt === 'bmp') mimeType = 'image/bmp';
      else if (fmt === 'ico') mimeType = 'image/x-icon';

      // Canvas toBlob
      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error(`Failed to convert image to ${targetFormat}`));
          }
        },
        mimeType,
        parseFloat(quality)
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Failed to load input image.'));
    };

    img.src = url;
  });
}
