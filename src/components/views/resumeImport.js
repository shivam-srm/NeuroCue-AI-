// Load parsers on demand, outside the session start and audio paths.
const MAX_BYTES = 5 * 1024 * 1024;
const MAX_PREVIEW = 100000;
const pasteInstead = 'Paste the relevant text instead.';

async function readPdf(data) {
    const { getDocument, PDFWorker } = await import('../../../node_modules/pdfjs-dist/build/pdf.min.mjs');
    // Supply a packaged worker directly. No CDN, blob scripts or document rendering.
    const url = new URL('../../../node_modules/pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url);
    const port = new Worker(url, { type: 'module' });
    const worker = new PDFWorker({ port });
    const task = getDocument({ data, worker, disableFontFace: true, disableWorkerRendering: true, useWasm: false, verbosity: 0 });
    let timeout;
    try {
        const extract = async () => {
            const pdf = await task.promise;
            if (pdf.numPages > 30) throw new RangeError();
            const lines = [];
            let length = 0;
            for (let pageIndex = 1; pageIndex <= pdf.numPages; pageIndex++) {
                const page = await pdf.getPage(pageIndex);
                const { items } = await page.getTextContent();
                let line = '';
                for (const item of items) {
                    if (typeof item.str !== 'string') continue;
                    line += item.str;
                    length += item.str.length;
                    if (length > MAX_PREVIEW) throw new RangeError();
                    if (item.hasEOL) {
                        lines.push(line);
                        line = '';
                    }
                }
                lines.push(line);
                page.cleanup();
            }
            return lines.join('\n');
        };
        const failed = new Promise((_, reject) => {
            port.onerror = () => reject(new Error());
            timeout = setTimeout(() => reject(new Error()), 15000);
        });
        return await Promise.race([extract(), failed]);
    } finally {
        clearTimeout(timeout);
        // A failed worker may never acknowledge a termination message.
        task.destroy().catch(() => {});
        worker.destroy();
        port.terminate();
    }
}

async function readDocx(data) {
    const { unzipSync } = await import('../../../node_modules/fflate/esm/browser.js');
    // Extract only document text. Ignore external relationships, images and embedded files.
    const part = 'word/document.xml';
    let found = false;
    const files = unzipSync(data, {
        filter(entry) {
            if (entry.name !== part) return false;
            if (found || entry.originalSize > MAX_BYTES) throw new RangeError();
            found = true;
            return true;
        },
    });
    if (!found) throw new Error();
    const xml = new TextDecoder('utf-8', { fatal: true }).decode(files[part]);
    if (/<!DOCTYPE/i.test(xml)) throw new Error();
    const doc = new DOMParser().parseFromString(xml, 'application/xml');
    if (doc.querySelector('parsererror') || doc.documentElement.localName !== 'document') throw new Error();
    const parts = [];
    for (const node of doc.getElementsByTagName('*')) {
        switch (node.localName) {
            case 't': parts.push(node.textContent); break;
            case 'tab': parts.push(' '); break;
            case 'p':
            case 'br':
            case 'cr': parts.push('\n'); break;
        }
    }
    return parts.join('');
}

export async function extractResume(file) {
    if (!file?.size) throw new Error('The file is empty. Choose another resume or paste text.');
    if (file.size > MAX_BYTES) throw new Error('Choose a file up to 5 MB or paste text.');
    const format = file.name.split('.').pop().toLowerCase();
    if (!['txt', 'pdf', 'docx'].includes(format)) throw new Error('Choose a PDF, DOCX or TXT file.');
    let text;
    try {
        const bytes = new Uint8Array(await file.arrayBuffer());
        if (format === 'pdf') text = await readPdf(bytes);
        if (format === 'docx') text = await readDocx(bytes);
        if (format === 'txt') {
            const encoding = bytes[0] === 255 && bytes[1] === 254 ? 'utf-16le' : 'utf-8';
            text = new TextDecoder(encoding, { fatal: true }).decode(bytes);
            if (text.includes('\0')) throw new Error();
        }
    } catch (error) {
        if (error.name === 'PasswordException') throw new Error('Choose an unlocked PDF or paste your resume.');
        if (error instanceof RangeError) throw new Error('This document is too long. ' + pasteInstead);
        throw new Error('Could not read this file. ' + pasteInstead);
    }
    const clean = text.replace(/\r\n?/g, '\n').replace(/[\t ]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
    if (!clean) throw new Error('No text found. For scanned documents, paste the resume text.');
    if (clean.length > MAX_PREVIEW) throw new Error('This document is too long. ' + pasteInstead);
    return clean;
}
