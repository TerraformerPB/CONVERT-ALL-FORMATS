/**
 * Data & Document Converter Module
 * JSON, CSV, XML, YAML, HTML, Markdown, PDF, Excel (XLSX)
 */

import yaml from 'js-yaml';
import { XMLParser, XMLBuilder } from 'fast-xml-parser';
import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';

export async function convertData(inputText, fromFormat, toFormat) {
  fromFormat = fromFormat.toLowerCase();
  toFormat = toFormat.toLowerCase();

  let jsObj = null;

  // 1. Parse Input to JS Object / Array
  try {
    if (fromFormat === 'json') {
      jsObj = JSON.parse(inputText);
    } else if (fromFormat === 'yaml' || fromFormat === 'yml') {
      jsObj = yaml.load(inputText);
    } else if (fromFormat === 'xml') {
      const parser = new XMLParser({ ignoreAttributes: false });
      jsObj = parser.parse(inputText);
    } else if (fromFormat === 'csv') {
      const workbook = XLSX.read(inputText, { type: 'string' });
      const sheetName = workbook.SheetNames[0];
      jsObj = XLSX.utils.sheet_to_json(workbook.Sheets[sheetName]);
    } else if (fromFormat === 'html' || fromFormat === 'markdown' || fromFormat === 'txt') {
      // Plain text wrapper
      jsObj = { content: inputText };
    }
  } catch (err) {
    throw new Error(`Fehler beim Parsen von ${fromFormat.toUpperCase()}: ${err.message}`);
  }

  // 2. Export JS Object to Target Format
  if (toFormat === 'json') {
    return JSON.stringify(jsObj, null, 2);
  }

  if (toFormat === 'yaml' || toFormat === 'yml') {
    return yaml.dump(jsObj);
  }

  if (toFormat === 'xml') {
    const builder = new XMLBuilder({ format: true, ignoreAttributes: false });
    // Wrap in root element if array
    const xmlData = Array.isArray(jsObj) ? { root: { item: jsObj } } : { root: jsObj };
    return '<?xml version="1.0" encoding="UTF-8"?>\n' + builder.build(xmlData);
  }

  if (toFormat === 'csv') {
    const dataArray = Array.isArray(jsObj) ? jsObj : [jsObj];
    const worksheet = XLSX.utils.json_to_sheet(dataArray);
    return XLSX.utils.sheet_to_csv(worksheet);
  }

  if (toFormat === 'html') {
    if (typeof jsObj === 'string') return `<div>${jsObj}</div>`;
    return `<pre><code>${escapeHtml(JSON.stringify(jsObj, null, 2))}</code></pre>`;
  }

  if (toFormat === 'markdown' || toFormat === 'md') {
    if (Array.isArray(jsObj) && jsObj.length > 0) {
      const keys = Object.keys(jsObj[0]);
      let md = `| ${keys.join(' | ')} |\n`;
      md += `| ${keys.map(() => '---').join(' | ')} |\n`;
      jsObj.forEach(row => {
        md += `| ${keys.map(k => row[k] ?? '').join(' | ')} |\n`;
      });
      return md;
    }
    return `\`\`\`json\n${JSON.stringify(jsObj, null, 2)}\n\`\`\``;
  }

  if (toFormat === 'txt') {
    if (typeof jsObj === 'object') return JSON.stringify(jsObj, null, 2);
    return String(jsObj);
  }

  throw new Error(`Konvertierung von ${fromFormat} zu ${toFormat} nicht unterstützt.`);
}

export function exportToPDF(text, filename = 'converted.pdf') {
  const doc = new jsPDF();
  const splitText = doc.splitTextToSize(text, 180);
  let y = 15;
  for (let i = 0; i < splitText.length; i++) {
    if (y > 280) {
      doc.addPage();
      y = 15;
    }
    doc.text(splitText[i], 15, y);
    y += 7;
  }
  doc.save(filename);
}

export function exportToExcel(jsData, filename = 'converted.xlsx') {
  const dataArray = Array.isArray(jsData) ? jsData : [jsData];
  const worksheet = XLSX.utils.json_to_sheet(dataArray);
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Data');
  XLSX.writeFile(workbook, filename);
}

function escapeHtml(str) {
  return str.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
