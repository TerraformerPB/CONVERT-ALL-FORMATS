/**
 * Main Application Script for OmniConvert
 * Navigation, Event Dispatching, Drag & Drop, Live Previews, Toast System
 */

import JSZip from 'jszip';
import { convertImage } from './converters/imageConverter.js';
import { convert3DModel, init3DViewport } from './converters/threeDConverter.js';
import { convertVideoFile } from './converters/videoConverter.js';
import { convertData, exportToPDF, exportToExcel } from './converters/dataConverter.js';
import { pdfToText, pdfToImages, imagesToPdf } from './converters/pdfConverter.js';
import { 
  encodeBase64, decodeBase64, encodeHex, decodeHex, 
  encodeBinary, decodeBinary, encodeURL, decodeURL, 
  computeHash, hexToRgb, rgbToHex, rgbToHsl, formatJSON 
} from './converters/developerConverter.js';
import { convertAudioFile } from './converters/audioConverter.js';
import { convertUnit, getUnitsForCategory } from './converters/unitConverter.js';
import { processBatchFiles } from './converters/batchConverter.js';

// DOM Elements & State
let currentSelectedPdfFiles = [];
let currentSelectedImgFile = null;
let currentSelected3DFile = null;
let currentSelectedVideoFile = null;
let currentSelectedAudioFile = null;
let currentBatchFiles = [];

document.addEventListener('DOMContentLoaded', () => {
  initTabs();
  initPdfStudio();
  initImageConverter();
  init3DConverter();
  initVideoConverter();
  initDataConverter();
  initDeveloperConverter();
  initAudioConverter();
  initUnitConverter();
  initBatchConverter();
});

// Toast System
function showToast(message, type = 'info') {
  const container = document.getElementById('toast-container');
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.innerHTML = `<span>${message}</span>`;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 300);
  }, 3500);
}

// Navigation Tabs
function initTabs() {
  const tabs = document.querySelectorAll('.nav-tab');
  const panels = document.querySelectorAll('.tab-panel');

  tabs.forEach(tab => {
    tab.addEventListener('click', () => {
      tabs.forEach(t => t.classList.remove('active'));
      panels.forEach(p => p.classList.remove('active'));

      tab.classList.add('active');
      const targetId = `panel-${tab.dataset.tab}`;
      const targetPanel = document.getElementById(targetId);
      if (targetPanel) targetPanel.classList.add('active');
    });
  });
}

// 0. PDF Studio
function initPdfStudio() {
  const dropzone = document.getElementById('pdf-dropzone');
  const fileInput = document.getElementById('pdf-input-file');
  const btnRun = document.getElementById('btn-run-pdf');
  const outputBox = document.getElementById('pdf-output-box');
  const downloadBtn = document.getElementById('btn-download-pdf-res');

  setupDropzone(dropzone, fileInput, (files) => {
    currentSelectedPdfFiles = Array.from(files);
    showToast(`${files.length} Datei(en) für PDF Studio geladen.`, 'info');
  });

  btnRun.addEventListener('click', async () => {
    if (currentSelectedPdfFiles.length === 0) return showToast('Bitte zuerst Datei(en) hochladen!', 'error');

    const mode = document.getElementById('pdf-action-mode').value;
    try {
      showToast('Verarbeite PDF Aktion...', 'info');

      if (mode === 'pdf-to-txt') {
        const text = await pdfToText(currentSelectedPdfFiles[0]);
        outputBox.innerHTML = `<textarea class="form-control" style="height:220px;" readonly>${text}</textarea>`;
        
        const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        downloadBtn.href = url;
        downloadBtn.download = 'pdf-extracted.txt';
        downloadBtn.style.display = 'inline-flex';
        showToast('PDF-Text erfolgreich extrahiert!', 'success');
      } else if (mode === 'pdf-to-png' || mode === 'pdf-to-jpg') {
        const fmt = mode === 'pdf-to-png' ? 'png' : 'jpg';
        const pages = await pdfToImages(currentSelectedPdfFiles[0], fmt);

        const zip = new JSZip();
        pages.forEach((p, idx) => {
          zip.file(`seite-${idx + 1}.${fmt}`, p.blob);
        });
        const zipBlob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(zipBlob);

        outputBox.innerHTML = `<p style="color:#34d399;">✓ ${pages.length} PDF-Seiten als ${fmt.toUpperCase()} gerendert!</p>`;
        downloadBtn.href = url;
        downloadBtn.download = `pdf-pages-${fmt}.zip`;
        downloadBtn.style.display = 'inline-flex';
        showToast(`${pages.length} Seiten gerendert und gezippt!`, 'success');
      } else if (mode === 'images-to-pdf') {
        const pdfBlob = await imagesToPdf(currentSelectedPdfFiles);
        const url = URL.createObjectURL(pdfBlob);

        outputBox.innerHTML = `<iframe src="${url}" style="width:100%; height:240px; border:none; border-radius:8px;"></iframe>`;
        downloadBtn.href = url;
        downloadBtn.download = 'zusammengefuegt.pdf';
        downloadBtn.style.display = 'inline-flex';
        showToast('Bilder erfolgreich zu PDF zusammengefügt!', 'success');
      }
    } catch (err) {
      showToast(`PDF-Fehler: ${err.message}`, 'error');
    }
  });
}

// 1. Image Converter
function initImageConverter() {
  const dropzone = document.getElementById('img-dropzone');
  const fileInput = document.getElementById('img-input-file');
  const qualityInput = document.getElementById('img-quality');
  const qualityVal = document.getElementById('img-quality-val');
  const btnConvert = document.getElementById('btn-convert-img');
  const previewContainer = document.getElementById('img-preview-container');
  const metaInfo = document.getElementById('img-meta-info');
  const downloadBtn = document.getElementById('btn-download-img');

  qualityInput.addEventListener('input', (e) => {
    qualityVal.textContent = Math.round(e.target.value * 100) + '%';
  });

  setupDropzone(dropzone, fileInput, (files) => {
    if (files.length > 0) {
      currentSelectedImgFile = files[0];
      const url = URL.createObjectURL(currentSelectedImgFile);
      previewContainer.innerHTML = `<img src="${url}" class="preview-img" alt="Preview">`;
      showToast(`Bild "${files[0].name}" geladen.`, 'info');
    }
  });

  btnConvert.addEventListener('click', async () => {
    if (!currentSelectedImgFile) return showToast('Bitte zuerst ein Bild auswählen!', 'error');

    const targetFormat = document.getElementById('img-target-format').value;
    const quality = parseFloat(qualityInput.value);
    const width = document.getElementById('img-width').value;
    const height = document.getElementById('img-height').value;

    try {
      showToast('Konvertiere Bild...', 'info');
      const convertedBlob = await convertImage(currentSelectedImgFile, targetFormat, { quality, width, height });
      
      const convertedUrl = URL.createObjectURL(convertedBlob);
      previewContainer.innerHTML = `<img src="${convertedUrl}" class="preview-img" alt="Converted preview">`;
      
      const origKb = (currentSelectedImgFile.size / 1024).toFixed(1);
      const convKb = (convertedBlob.size / 1024).toFixed(1);
      metaInfo.style.display = 'block';
      metaInfo.innerHTML = `Original: ${origKb} KB &nbsp;|&nbsp; Konvertiert (${targetFormat.toUpperCase()}): <strong>${convKb} KB</strong>`;

      downloadBtn.href = convertedUrl;
      const originalName = currentSelectedImgFile.name.substring(0, currentSelectedImgFile.name.lastIndexOf('.'));
      downloadBtn.download = `${originalName}.${targetFormat}`;
      downloadBtn.style.display = 'inline-flex';

      showToast('Bild erfolgreich konvertiert!', 'success');
    } catch (err) {
      showToast(`Fehler: ${err.message}`, 'error');
    }
  });
}

// 2. 3D & CAD Converter
function init3DConverter() {
  const dropzone = document.getElementById('threed-dropzone');
  const fileInput = document.getElementById('threed-input-file');
  const btnConvert = document.getElementById('btn-convert-threed');
  const previewContainer = document.getElementById('threed-preview-container');
  const downloadBtn = document.getElementById('btn-download-threed');

  setupDropzone(dropzone, fileInput, (files) => {
    if (files.length > 0) {
      currentSelected3DFile = files[0];
      init3DViewport(previewContainer, currentSelected3DFile);
      showToast(`3D/CAD Modell "${files[0].name}" geladen.`, 'info');
    }
  });

  btnConvert.addEventListener('click', async () => {
    if (!currentSelected3DFile) return showToast('Bitte zuerst eine 3D/CAD Datei auswählen!', 'error');

    const targetFormat = document.getElementById('threed-target-format').value;
    try {
      showToast('Konvertiere 3D/CAD Modell...', 'info');
      const blob = await convert3DModel(currentSelected3DFile, targetFormat);
      const url = URL.createObjectURL(blob);

      downloadBtn.href = url;
      const baseName = currentSelected3DFile.name.substring(0, currentSelected3DFile.name.lastIndexOf('.'));
      downloadBtn.download = `${baseName}.${targetFormat}`;
      downloadBtn.style.display = 'inline-flex';

      showToast('3D/CAD Modell erfolgreich konvertiert!', 'success');
    } catch (err) {
      showToast(`3D-Fehler: ${err.message}`, 'error');
    }
  });
}

// 3. Video Converter
function initVideoConverter() {
  const dropzone = document.getElementById('video-dropzone');
  const fileInput = document.getElementById('video-input-file');
  const btnConvert = document.getElementById('btn-convert-video');
  const previewBox = document.getElementById('video-preview-box');
  const downloadBtn = document.getElementById('btn-download-video');

  setupDropzone(dropzone, fileInput, (files) => {
    if (files.length > 0) {
      currentSelectedVideoFile = files[0];
      const url = URL.createObjectURL(currentSelectedVideoFile);
      previewBox.innerHTML = `<video src="${url}" controls style="max-width:100%; max-height:280px; border-radius:8px;"></video>`;
      showToast(`Videodatei "${files[0].name}" geladen.`, 'info');
    }
  });

  btnConvert.addEventListener('click', async () => {
    if (!currentSelectedVideoFile) return showToast('Bitte zuerst ein Video auswählen!', 'error');

    const targetFormat = document.getElementById('video-target-fmt').value;
    try {
      showToast('Konvertiere Video...', 'info');
      const blob = await convertVideoFile(currentSelectedVideoFile, targetFormat);
      const url = URL.createObjectURL(blob);

      if (targetFormat === 'png' || targetFormat === 'jpg') {
        previewBox.innerHTML = `<img src="${url}" class="preview-img" alt="Snapshot">`;
      } else if (targetFormat === 'wav') {
        previewBox.innerHTML = `<audio src="${url}" controls style="width:100%;"></audio>`;
      } else {
        previewBox.innerHTML = `<video src="${url}" controls style="max-width:100%; max-height:280px;"></video>`;
      }

      downloadBtn.href = url;
      const baseName = currentSelectedVideoFile.name.substring(0, currentSelectedVideoFile.name.lastIndexOf('.'));
      downloadBtn.download = `${baseName}.${targetFormat}`;
      downloadBtn.style.display = 'inline-flex';

      showToast('Video erfolgreich verarbeitet!', 'success');
    } catch (err) {
      showToast(`Video-Fehler: ${err.message}`, 'error');
    }
  });
}

// 4. Data & Document Converter
function initDataConverter() {
  const btnConvert = document.getElementById('btn-convert-data');
  const btnCopy = document.getElementById('btn-copy-data');
  const btnPrettify = document.getElementById('btn-data-prettify');
  const btnExportPdf = document.getElementById('btn-export-pdf');
  const btnExportExcel = document.getElementById('btn-export-excel');
  
  const inputArea = document.getElementById('data-input-text');
  const outputArea = document.getElementById('data-output-text');
  const fromSelect = document.getElementById('data-from-fmt');
  const toSelect = document.getElementById('data-to-fmt');

  btnConvert.addEventListener('click', async () => {
    const text = inputArea.value.trim();
    if (!text) return showToast('Bitte Daten eingeben!', 'error');

    try {
      const res = await convertData(text, fromSelect.value, toSelect.value);
      outputArea.value = res;
      showToast('Daten erfolgreich konvertiert!', 'success');
    } catch (err) {
      showToast(err.message, 'error');
    }
  });

  btnCopy.addEventListener('click', () => {
    if (!outputArea.value) return showToast('Nichts zum Kopieren vorhanden!', 'error');
    navigator.clipboard.writeText(outputArea.value);
    showToast('In Zwischenablage kopiert!', 'success');
  });

  btnPrettify.addEventListener('click', () => {
    try {
      if (fromSelect.value === 'json') {
        inputArea.value = formatJSON(inputArea.value, 2);
        showToast('JSON formatiert!', 'success');
      }
    } catch (e) {
      showToast('Ungültiges JSON!', 'error');
    }
  });

  btnExportPdf.addEventListener('click', () => {
    const content = outputArea.value || inputArea.value;
    if (!content) return showToast('Kein Inhalt zum Exportieren!', 'error');
    exportToPDF(content, 'export.pdf');
    showToast('PDF wird heruntergeladen...', 'success');
  });

  btnExportExcel.addEventListener('click', () => {
    const content = outputArea.value || inputArea.value;
    if (!content) return showToast('Kein Inhalt zum Exportieren!', 'error');
    try {
      const dataObj = JSON.parse(content);
      exportToExcel(dataObj, 'export.xlsx');
      showToast('Excel Datei heruntergeladen!', 'success');
    } catch (err) {
      showToast('Für Excel muss der Inhalt im JSON/Objekt-Format vorliegen!', 'error');
    }
  });
}

// 5. Developer & Code Converter
function initDeveloperConverter() {
  const btnRun = document.getElementById('btn-run-dev');
  const modeSelect = document.getElementById('dev-mode');
  const devInput = document.getElementById('dev-input');
  const devOutput = document.getElementById('dev-output');

  btnRun.addEventListener('click', async () => {
    const text = devInput.value;
    const mode = modeSelect.value;

    try {
      let res = '';
      if (mode === 'base64-enc') res = encodeBase64(text);
      else if (mode === 'base64-dec') res = decodeBase64(text);
      else if (mode === 'hex-enc') res = encodeHex(text);
      else if (mode === 'hex-dec') res = decodeHex(text);
      else if (mode === 'bin-enc') res = encodeBinary(text);
      else if (mode === 'bin-dec') res = decodeBinary(text);
      else if (mode === 'url-enc') res = encodeURL(text);
      else if (mode === 'url-dec') res = decodeURL(text);
      else if (mode === 'hash-sha256') res = await computeHash(text, 'SHA-256');

      devOutput.value = res;
      showToast('Aktion erfolgreich ausgeführt!', 'success');
    } catch (err) {
      showToast(`Fehler: ${err.message}`, 'error');
    }
  });

  const colorPicker = document.getElementById('color-picker');
  const hexInput = document.getElementById('color-hex-input');
  const rgbOut = document.getElementById('color-rgb-out');
  const hslOut = document.getElementById('color-hsl-out');
  const swatch = document.getElementById('color-preview-swatch');

  function updateColors(hex) {
    if (!hex.startsWith('#')) hex = '#' + hex;
    try {
      const rgb = hexToRgb(hex);
      const hsl = rgbToHsl(rgb.r, rgb.g, rgb.b);

      swatch.style.backgroundColor = hex;
      rgbOut.value = `rgb(${rgb.r}, ${rgb.g}, ${rgb.b})`;
      hslOut.value = `hsl(${hsl.h}, ${hsl.s}%, ${hsl.l}%)`;
    } catch (e) {}
  }

  colorPicker.addEventListener('input', (e) => {
    hexInput.value = e.target.value;
    updateColors(e.target.value);
  });

  hexInput.addEventListener('input', (e) => {
    colorPicker.value = e.target.value;
    updateColors(e.target.value);
  });

  updateColors(colorPicker.value);
}

// 6. Audio Converter
function initAudioConverter() {
  const dropzone = document.getElementById('audio-dropzone');
  const fileInput = document.getElementById('audio-input-file');
  const btnConvert = document.getElementById('btn-convert-audio');
  const previewBox = document.getElementById('audio-preview-box');
  const audioPlayer = document.getElementById('audio-player');
  const downloadBtn = document.getElementById('btn-download-audio');

  setupDropzone(dropzone, fileInput, (files) => {
    if (files.length > 0) {
      currentSelectedAudioFile = files[0];
      showToast(`Audio "${files[0].name}" bereit.`, 'info');
    }
  });

  btnConvert.addEventListener('click', async () => {
    if (!currentSelectedAudioFile) return showToast('Bitte zuerst eine Audiodatei auswählen!', 'error');

    const targetFormat = document.getElementById('audio-target-fmt').value;
    try {
      showToast('Verarbeite Audio...', 'info');
      const blob = await convertAudioFile(currentSelectedAudioFile, targetFormat);
      const url = URL.createObjectURL(blob);

      audioPlayer.src = url;
      previewBox.style.display = 'block';

      downloadBtn.href = url;
      const baseName = currentSelectedAudioFile.name.substring(0, currentSelectedAudioFile.name.lastIndexOf('.'));
      downloadBtn.download = `${baseName}.${targetFormat}`;
      downloadBtn.style.display = 'inline-flex';

      showToast('Audio erfolgreich konvertiert!', 'success');
    } catch (err) {
      showToast(`Audio-Fehler: ${err.message}`, 'error');
    }
  });
}

// 7. Unit Converter
function initUnitConverter() {
  const categorySelect = document.getElementById('unit-category');
  const fromSelect = document.getElementById('unit-from');
  const toSelect = document.getElementById('unit-to');
  const inputVal = document.getElementById('unit-input-val');
  const outputVal = document.getElementById('unit-output-val');

  function populateUnits() {
    const cat = categorySelect.value;
    const units = getUnitsForCategory(cat);

    fromSelect.innerHTML = '';
    toSelect.innerHTML = '';

    units.forEach((u) => {
      fromSelect.add(new Option(u, u));
      toSelect.add(new Option(u, u));
    });

    if (units.length > 1) {
      toSelect.selectedIndex = 1;
    }
    calculate();
  }

  function calculate() {
    try {
      const res = convertUnit(inputVal.value, categorySelect.value, fromSelect.value, toSelect.value);
      outputVal.value = res;
    } catch (e) {
      outputVal.value = '';
    }
  }

  categorySelect.addEventListener('change', populateUnits);
  fromSelect.addEventListener('change', calculate);
  toSelect.addEventListener('change', calculate);
  inputVal.addEventListener('input', calculate);

  populateUnits();
}

// 8. Batch Converter
function initBatchConverter() {
  const dropzone = document.getElementById('batch-dropzone');
  const fileInput = document.getElementById('batch-input-files');
  const btnRun = document.getElementById('btn-run-batch');
  const queueContainer = document.getElementById('batch-queue');

  setupDropzone(dropzone, fileInput, (files) => {
    currentBatchFiles = Array.from(files);
    renderQueue(currentBatchFiles, queueContainer);
    showToast(`${files.length} Dateien zum Paket hinzugefügt!`, 'info');
  });

  btnRun.addEventListener('click', async () => {
    if (currentBatchFiles.length === 0) return showToast('Keine Dateien im Batch-Paket!', 'error');

    const targetFormat = document.getElementById('batch-target-fmt').value;
    showToast('Starte Batch-Konvertierung...', 'info');

    try {
      const { zipBlob } = await processBatchFiles(currentBatchFiles, targetFormat, {}, (current, total, filename) => {
        showToast(`Verarbeite (${current}/${total}): ${filename}`, 'info');
      });

      const url = URL.createObjectURL(zipBlob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `omniconvert-batch-${Date.now()}.zip`;
      a.click();

      showToast('Batch-Paket erfolgreich als ZIP heruntergeladen!', 'success');
    } catch (err) {
      showToast(`Batch-Fehler: ${err.message}`, 'error');
    }
  });
}

function renderQueue(files, container) {
  container.innerHTML = files.map(f => `
    <div class="queue-item">
      <div class="queue-info">
        <div class="queue-icon">📁</div>
        <div>
          <div class="queue-name">${f.name}</div>
          <div class="queue-size">${(f.size / 1024).toFixed(1)} KB</div>
        </div>
      </div>
      <span class="queue-status status-pending">Bereit</span>
    </div>
  `).join('');
}

// Helper: Generic Drag & Drop setup
function setupDropzone(dropzone, fileInput, onFilesSelected) {
  dropzone.addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    if (fileInput.files.length > 0) onFilesSelected(fileInput.files);
  });

  ['dragenter', 'dragover'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.add('dragover');
    });
  });

  ['dragleave', 'drop'].forEach(eventName => {
    dropzone.addEventListener(eventName, (e) => {
      e.preventDefault();
      e.stopPropagation();
      dropzone.classList.remove('dragover');
    });
  });

  dropzone.addEventListener('drop', (e) => {
    const dt = e.dataTransfer;
    const files = dt.files;
    if (files.length > 0) onFilesSelected(files);
  });
}
