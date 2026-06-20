import { APPLICATION_STATUS_TRANSITIONS, type ApplicationStatus } from '@applypilot/shared-types';
import type { Translate } from '../../lib/i18n/I18nProvider';

export function allowedNextStatuses(status: ApplicationStatus): ApplicationStatus[] {
  return APPLICATION_STATUS_TRANSITIONS[status] ?? [];
}

/** Friendly, localized message for the known status-change error codes. */
export function statusErrorMessage(t: Translate, code: string, fallback: string): string {
  if (code === 'INVALID_STATE_TRANSITION') return t('applications.error.transition');
  if (code === 'APPLICATION_DOCS_NOT_APPROVED') return t('applications.error.docsNotApproved');
  return fallback;
}
