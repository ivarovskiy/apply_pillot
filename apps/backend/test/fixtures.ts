import { Document, Packer, Paragraph } from 'docx';
import { PDFDocument, StandardFonts } from 'pdf-lib';

export async function makePdf(lines: string[]): Promise<Buffer> {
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

export async function makeDocx(lines: string[]): Promise<Buffer> {
  const doc = new Document({ sections: [{ children: lines.map((l) => new Paragraph(l)) }] });
  return Packer.toBuffer(doc);
}

/** PUT bytes straight to MinIO/S3 using the presigned URL (as a real client would). */
export async function putToPresigned(
  url: string,
  contentType: string,
  body: Buffer,
): Promise<void> {
  const res = await fetch(url, {
    method: 'PUT',
    headers: { 'content-type': contentType },
    body: new Uint8Array(body),
  });
  if (!res.ok) {
    throw new Error(`presigned PUT failed: ${res.status} ${await res.text()}`);
  }
}
