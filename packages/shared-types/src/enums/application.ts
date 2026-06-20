import { z } from 'zod';

export const ApplicationStatus = z.enum([
  'DRAFT',
  'READY',
  'SUBMITTED',
  'INTERVIEW',
  'OFFER',
  'REJECTED',
  'WITHDRAWN',
]);
export type ApplicationStatus = z.infer<typeof ApplicationStatus>;

export const ApplicationEventType = z.enum([
  'CREATED',
  'DOCUMENTS_LINKED',
  'STATUS_CHANGED',
  'SUBMITTED',
  'NOTE_ADDED',
  'WITHDRAWN',
]);
export type ApplicationEventType = z.infer<typeof ApplicationEventType>;

/** The only legal status transitions for an application. Terminal states have none. */
export const APPLICATION_STATUS_TRANSITIONS: Record<ApplicationStatus, ApplicationStatus[]> = {
  DRAFT: ['READY'],
  READY: ['SUBMITTED'],
  SUBMITTED: ['INTERVIEW', 'REJECTED', 'WITHDRAWN'],
  INTERVIEW: ['OFFER', 'REJECTED', 'WITHDRAWN'],
  OFFER: ['WITHDRAWN'],
  REJECTED: [],
  WITHDRAWN: [],
};

export function isAllowedApplicationTransition(
  from: ApplicationStatus,
  to: ApplicationStatus,
): boolean {
  return APPLICATION_STATUS_TRANSITIONS[from].includes(to);
}

/** Map a status change to its event type (specific event for SUBMITTED/WITHDRAWN, else STATUS_CHANGED). */
export function eventTypeForStatusChange(to: ApplicationStatus): ApplicationEventType {
  if (to === 'SUBMITTED') return 'SUBMITTED';
  if (to === 'WITHDRAWN') return 'WITHDRAWN';
  return 'STATUS_CHANGED';
}
