import { Module } from '@nestjs/common';
import { PdfDocxTextExtractor, RESUME_TEXT_EXTRACTOR } from './resume-text-extractor';

@Module({
  providers: [{ provide: RESUME_TEXT_EXTRACTOR, useClass: PdfDocxTextExtractor }],
  exports: [RESUME_TEXT_EXTRACTOR],
})
export class ExtractionModule {}
