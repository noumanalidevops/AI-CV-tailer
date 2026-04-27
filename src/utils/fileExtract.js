import * as pdfjs from 'pdfjs-dist';
import mammoth from 'mammoth';

// Vite-friendly worker URL (pdfjs v4+)
import pdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

pdfjs.GlobalWorkerOptions.workerSrc = pdfWorker;

/**
 * @param {File} file
 * @returns {Promise<string>}
 */
export async function extractTextFromFile(file) {
  const name = file.name.toLowerCase();
  const buf = await file.arrayBuffer();

  if (name.endsWith('.pdf')) {
    const pdf = await pdfjs.getDocument({ data: buf }).promise;
    let out = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const content = await page.getTextContent();
      for (const it of content.items) {
        if (!('str' in it)) continue;
        out += it.str;
        out += it.hasEOL ? '\n' : ' ';
      }
      out += '\n\n';
    }
    return out.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
  }

  if (name.endsWith('.docx')) {
    const { value } = await mammoth.extractRawText({ arrayBuffer: buf });
    return value || '';
  }

  throw new Error('Unsupported file type. Use PDF or DOCX.');
}
