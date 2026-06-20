import { Injectable } from '@nestjs/common';
import mammoth from 'mammoth';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.js';

export interface ResumeTextExtractionInput {
  buffer: Buffer;
  contentType: string;
  filename: string;
}

export interface ResumeTextExtractionResult {
  text: string;
  charCount: number;
  extractionSource: 'pdf' | 'docx';
  warnings: string[];
}

export interface ResumeTextExtractor {
  extract(input: ResumeTextExtractionInput): Promise<ResumeTextExtractionResult>;
}

/** DI token for the resume text extractor. */
export const RESUME_TEXT_EXTRACTOR = Symbol('RESUME_TEXT_EXTRACTOR');

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

/** Node-only PDF/DOCX text extraction (no OS binaries, CommonJS-friendly). */
@Injectable()
export class PdfDocxTextExtractor implements ResumeTextExtractor {
  async extract(input: ResumeTextExtractionInput): Promise<ResumeTextExtractionResult> {
    if (input.contentType === PDF) return this.extractPdf(input.buffer);
    if (input.contentType === DOCX) return this.extractDocx(input.buffer);
    throw new Error(`Unsupported content type for extraction: ${input.contentType}`);
  }

  private async extractPdf(buffer: Buffer): Promise<ResumeTextExtractionResult> {
    const doc = await getDocument({ data: new Uint8Array(buffer) }).promise;
    const parts: string[] = [];
    for (let pageNumber = 1; pageNumber <= doc.numPages; pageNumber += 1) {
      const page = await doc.getPage(pageNumber);
      const content = await page.getTextContent();
      parts.push(content.items.map((item) => item.str ?? '').join(' '));
    }
    const text = parts.join('\n');
    return { text, charCount: text.length, extractionSource: 'pdf', warnings: [] };
  }

  private async extractDocx(buffer: Buffer): Promise<ResumeTextExtractionResult> {
    const result = await mammoth.extractRawText({ buffer });
    return {
      text: result.value,
      charCount: result.value.length,
      extractionSource: 'docx',
      warnings: result.messages.map((m) => m.message),
    };
  }
}
