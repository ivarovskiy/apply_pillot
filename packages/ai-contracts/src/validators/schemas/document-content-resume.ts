import {
  type DocumentContentResumeV1,
  DocumentContentResumeV1Schema,
} from '@applypilot/shared-types';
import { type Validator, zodValidator } from '../registry';

/** document-content-resume@v1 — validates deterministic/AI resume document content before persistence. */
export const documentContentResumeV1Validator: Validator<DocumentContentResumeV1> = zodValidator(
  { key: 'document-content-resume', version: 1 },
  DocumentContentResumeV1Schema,
);
