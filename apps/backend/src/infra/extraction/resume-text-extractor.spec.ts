import { Document, Packer, Paragraph } from 'docx';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { PdfDocxTextExtractor } from './resume-text-extractor';

const PDF = 'application/pdf';
const DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document';

async function makePdf(lines: string[]): Promise<Buffer> {
  const doc = await PDFDocument.create();
  const page = doc.addPage([600, 800]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  let y = 760;
  for (const line of lines) {
    page.drawText(line, { x: 50, y, size: 14, font });
    y -= 24;
  }
  return Buffer.from(await doc.save({ useObjectStreams: false }));
}

async function makeDocx(lines: string[]): Promise<Buffer> {
  const doc = new Document({ sections: [{ children: lines.map((l) => new Paragraph(l)) }] });
  return Packer.toBuffer(doc);
}

describe('PdfDocxTextExtractor', () => {
  const extractor = new PdfDocxTextExtractor();

  it('extracts text from a PDF', async () => {
    const buffer = await makePdf(['ApplyPilotPdfFixture', 'SeniorEngineer']);
    const result = await extractor.extract({ buffer, contentType: PDF, filename: 'cv.pdf' });

    expect(result.extractionSource).toBe('pdf');
    expect(result.text).toContain('ApplyPilotPdfFixture');
    expect(result.charCount).toBeGreaterThan(0);
  }, 20000);

  it('extracts text from a DOCX', async () => {
    const buffer = await makeDocx(['ApplyPilotDocxFixture', 'GoDeveloper']);
    const result = await extractor.extract({ buffer, contentType: DOCX, filename: 'cv.docx' });

    expect(result.extractionSource).toBe('docx');
    expect(result.text).toContain('ApplyPilotDocxFixture');
  }, 20000);

  it('throws on an unsupported content type', async () => {
    await expect(
      extractor.extract({ buffer: Buffer.from('x'), contentType: 'text/plain', filename: 'x.txt' }),
    ).rejects.toThrow('Unsupported');
  });
});
