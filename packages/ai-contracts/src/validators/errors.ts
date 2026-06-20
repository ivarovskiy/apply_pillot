export type ValidatorErrorKind =
  | 'MISSING_SCHEMA_VERSION'
  | 'UNKNOWN_SCHEMA_VERSION'
  | 'NO_VALIDATOR'
  | 'NO_UPCASTER_PATH'
  | 'SHAPE_INVALID'
  | 'CONSTRAINT_VIOLATION'
  | 'REFERENTIAL_INTEGRITY'
  | 'HASH_MISMATCH';

export interface ValidatorError {
  kind: ValidatorErrorKind;
  schema: { key: string; version: number };
  path?: string[];
  detail: string;
  /** true => route to the Quarantine sink rather than throwing to the user. */
  quarantine: boolean;
}

export class ValidatorRegistryError extends Error {
  constructor(
    public readonly kind: ValidatorErrorKind,
    message: string,
  ) {
    super(message);
    this.name = 'ValidatorRegistryError';
  }
}
