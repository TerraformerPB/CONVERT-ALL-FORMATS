/**
 * Dedicated PDF & Document Converter Module
 * Handles PDF -> Text, PDF -> Images (PNG/JPG), Images -> PDF, HTML/Text/MD -> PDF
 */

import { jsPDF } from 'jspdf';
import * as pdfjsLib from 'pdfjs-dist';

// Configure pdfjs worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

/**
 * Extracts plain text from a PDF file page by page
 */
export async function pdfToText(file) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  let fullText = '';

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const textContent = await page.getTextContent();
    const pageText = textContent.items.map(item => item.str).join(' ');
    fullText += `--- Seite ${i} ---\n${pageText}\n\n`;
  }

  return fullText;
}

/**
 * Renders PDF pages to images (PNG/JPG)
 */
export async function pdfToImages(file, format = 'png', scale = 1.5) {
  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
  const imageBlobs = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale });

    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    canvas.width = viewport.width;
    canvas.height = viewport.height;

    await page.render({ canvasContext: ctx, viewport }).promise;

    const mime = format === 'jpg' || format === 'jpeg' ? 'image/jpeg' : 'image/png';
    const blob = await new Promise(resolve => canvas.toBlob(resolve, mime, 0.92));
    imageBlobs.push({ page: i, blob, width: viewport.width, height: viewport.height });
  }

  return imageBlobs;
}

/**
 * Compiles single or multiple images into a multi-page PDF document
 */
export async function imagesToPdf(imageFiles, options = {}) {
  const doc = new jsPDF();
  let firstPage = true;

  for (const file of imageFiles) {
    const imgDataUrl = await readFileAsDataURL(file);
    const img = new Image();
    img.src = imgDataUrl;

    await new Promise(r => img.onload = r);

    const pdfW = doc.internal.pageSize.getWidth();
    const pdfH = doc.internal.pageSize.getHeight();

    // Scale image to fit page while maintaining aspect ratio
    const ratio = Math.min(pdfW / img.width, pdfH / img.height);
    const imgW = img.width * ratio;
    const imgH = img.height * ratio;
    const x = (pdfW - imgW) / 2;
    const y = (pdfH - imgH) / 2;

    if (!firstPage) doc.addPage();
    doc.addImage(imgDataUrl, 'JPEG', x, y, imgW, imgH);
    firstPage = false;
  }

  return doc.output('blob');
}

/**
 * Formats Markdown/Text/HTML string into a styled PDF document
 */
export function textToFormattedPdf(text, title = 'Dokument Export') {
  const doc = new jsPDF();
  doc.setFontSize(16);
  doc.text(title, 14, 20);

  doc.setFontSize(11);
  const lines = doc.splitTextToSize(text, 180);
  let y = 30;

  for (let i = 0; i < lines.length; i++) {
    if (y > 280) {
      doc.addPage();
      y = 15;
    }
    doc.text(lines[i], 14, y);
    y += 6;
  }

  return doc.output('blob');
}

function readFileAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}
