// Minimal types for the pdfjs-dist legacy (CommonJS) build used for text extraction.
declare module 'pdfjs-dist/legacy/build/pdf.js' {
  interface TextContent {
    items: Array<{ str?: string }>;
  }
  interface PDFPageProxy {
    getTextContent(): Promise<TextContent>;
  }
  interface PDFDocumentProxy {
    numPages: number;
    getPage(pageNumber: number): Promise<PDFPageProxy>;
  }
  interface PDFDocumentLoadingTask {
    promise: Promise<PDFDocumentProxy>;
  }
  export function getDocument(src: { data: Uint8Array }): PDFDocumentLoadingTask;
}
