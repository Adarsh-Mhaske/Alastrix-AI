const { dialog } = require('electron');
const fs = require('fs');
const path = require('path');
const { PDFParse } = require('pdf-parse');
const mammoth = require('mammoth');

const MAX_RESUME_CHARS = 50000;
const SUPPORTED_EXTENSIONS = new Set(['.pdf', '.txt', '.docx']);

function normalizeExtractedText(raw) {
    const cleaned = String(raw || '')
        .replace(/\r\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    if (cleaned.length > MAX_RESUME_CHARS) {
        return cleaned.slice(0, MAX_RESUME_CHARS);
    }
    return cleaned;
}

/**
 * Extract plain text from a PDF, TXT, or DOCX buffer.
 */
async function parseResumeBuffer(fileName, buffer) {
    const ext = path.extname(String(fileName || '')).toLowerCase();
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
        throw new Error(`Unsupported resume format "${ext || 'unknown'}". Use .pdf, .txt, or .docx.`);
    }

    const buf = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer);
    if (!buf.length) {
        throw new Error('Selected resume file is empty.');
    }

    let extracted = '';

    if (ext === '.txt') {
        extracted = buf.toString('utf8');
    } else if (ext === '.pdf') {
        const parser = new PDFParse({ data: buf });
        try {
            const res = await parser.getText();
            extracted = res?.text || '';
        } finally {
            await parser.destroy().catch(() => {});
        }
    } else if (ext === '.docx') {
        const res = await mammoth.extractRawText({ buffer: buf });
        extracted = res?.value || '';
    }

    const text = normalizeExtractedText(extracted);
    if (!text) {
        throw new Error('Could not extract readable text from the selected resume.');
    }

    return {
        fileName: path.basename(String(fileName)),
        text,
        updatedAt: new Date().toISOString(),
    };
}

/**
 * Read a resume file from disk and extract its text.
 */
async function parseResumeFile(filePath) {
    const buf = fs.readFileSync(filePath);
    return parseResumeBuffer(path.basename(filePath), buf);
}

/**
 * Show native file dialog for PDF / TXT / DOCX resume selection and parse it.
 */
async function selectAndParseResume(win) {
    const result = await dialog.showOpenDialog(win && !win.isDestroyed() ? win : undefined, {
        title: 'Select Resume (PDF, TXT, or DOCX)',
        properties: ['openFile'],
        filters: [
            { name: 'Resumes', extensions: ['pdf', 'txt', 'docx'] },
        ],
    });

    if (result.canceled || !result.filePaths?.length) {
        return { canceled: true };
    }

    const parsed = await parseResumeFile(result.filePaths[0]);
    return { canceled: false, resume: parsed };
}

module.exports = {
    MAX_RESUME_CHARS,
    parseResumeBuffer,
    parseResumeFile,
    selectAndParseResume,
};
