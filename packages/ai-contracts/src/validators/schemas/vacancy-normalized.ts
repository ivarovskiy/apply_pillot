import { type VacancyNormalizedV1, VacancyNormalizedV1Schema } from '@applypilot/shared-types';
import { type Validator, zodValidator } from '../registry';

/** vacancy-normalized@v1 — validates AI/stub vacancy extraction before persistence. */
export const vacancyNormalizedV1Validator: Validator<VacancyNormalizedV1> = zodValidator(
  { key: 'vacancy-normalized', version: 1 },
  VacancyNormalizedV1Schema,
);
