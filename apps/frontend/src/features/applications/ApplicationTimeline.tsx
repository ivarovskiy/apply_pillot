import type { ApplicationEventDto } from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function ApplicationTimeline({ events }: { events: ApplicationEventDto[] }) {
  const { t } = useI18n();
  return (
    <div>
      <h4>{t('applications.timeline.title')}</h4>
      {events.length === 0 ? (
        <p>{t('applications.timeline.empty')}</p>
      ) : (
        <ol data-testid="event-timeline" className="timeline">
          {events.map((event) => (
            <li key={event.id}>
              <strong data-testid={`event-type-${event.id}`}>
                {enumLabel(t, 'eventType', event.type)}
              </strong>
              {event.fromStatus || event.toStatus ? (
                <span className="timeline-transition">
                  {' '}
                  ({event.fromStatus
                    ? enumLabel(t, 'applicationStatus', event.fromStatus)
                    : '—'} →{' '}
                  {event.toStatus ? enumLabel(t, 'applicationStatus', event.toStatus) : '—'})
                </span>
              ) : null}{' '}
              · {new Date(event.occurredAt).toLocaleString()}
              {event.note ? ` — ${event.note}` : ''}
            </li>
          ))}
        </ol>
      )}
    </div>
  );
}
