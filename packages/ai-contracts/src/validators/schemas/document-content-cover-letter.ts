import {
  type DocumentContentCoverLetterV1,
  DocumentContentCoverLetterV1Schema,
} from '@applypilot/shared-types';
import { type Validator, zodValidator } from '../registry';

/** document-content-cover-letter@v1 — validates deterministic/AI cover letter content before persistence. */
export const documentContentCoverLetterV1Validator: Validator<DocumentContentCoverLetterV1> =
  zodValidator(
    { key: 'document-content-cover-letter', version: 1 },
    DocumentContentCoverLetterV1Schema,
  );
