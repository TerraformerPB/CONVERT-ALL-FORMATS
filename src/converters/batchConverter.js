/**
 * Batch Converter & Zip Exporter Module
 * Auto-detects input file types, converts in queue, packages into ZIP archive
 */

import JSZip from 'jszip';
import { convertImage } from './imageConverter.js';
import { convertData } from './dataConverter.js';

export async function processBatchFiles(files, targetFormat, options = {}, onProgress = () => {}) {
  const zip = new JSZip();
  const convertedItems = [];

  for (let i = 0; i < files.length; i++) {
    const file = files[i];
    onProgress(i + 1, files.length, file.name);

    const ext = file.name.split('.').pop().toLowerCase();
    let convertedBlob = null;
    let newFilename = file.name.substring(0, file.name.lastIndexOf('.')) + '.' + targetFormat;

    try {
      if (['png', 'jpg', 'jpeg', 'webp', 'bmp', 'svg'].includes(ext)) {
        convertedBlob = await convertImage(file, targetFormat, options);
      } else if (['json', 'csv', 'xml', 'yaml', 'yml'].includes(ext)) {
        const text = await file.text();
        const resText = await convertData(text, ext, targetFormat);
        convertedBlob = new Blob([resText], { type: 'text/plain;charset=utf-8' });
      } else {
        // Fallback: pass-through or attempt image
        convertedBlob = file;
      }

      if (convertedBlob) {
        zip.file(newFilename, convertedBlob);
        convertedItems.push({ originalName: file.name, newName: newFilename, blob: convertedBlob });
      }
    } catch (err) {
      console.error(`Fehler bei ${file.name}:`, err);
    }
  }

  const zipBlob = await zip.generateAsync({ type: 'blob' });
  return { zipBlob, convertedItems };
}
