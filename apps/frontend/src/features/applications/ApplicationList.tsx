import { useState } from 'react';
import {
  type ApplicationDto,
  ApplicationStatus as ApplicationStatusEnum,
  type VacancyDto,
} from '@applypilot/shared-types';
import { ConfirmButton, CtaLink, EmptyState, StatusBadge } from '../../components/ui';
import { useAuth } from '../../lib/auth';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';

const STATUS_OPTIONS = ApplicationStatusEnum.options;

export function ApplicationList({
  applications,
  vacancies,
  onSelect,
  onChanged,
}: {
  applications: ApplicationDto[];
  vacancies: VacancyDto[];
  onSelect: (id: string) => void | Promise<void>;
  onChanged?: () => void | Promise<void>;
}) {
  const { t } = useI18n();
  const { api } = useAuth();
  const [statusFilter, setStatusFilter] = useState('');
  const filtered = statusFilter
    ? applications.filter((a) => a.currentStatus === statusFilter)
    : applications;

  return (
    <section aria-labelledby="list-heading">
      <h3 id="list-heading">{t('applications.list.title')}</h3>
      <div>
        <label htmlFor="status-filter">{t('applications.filter')}</label>
        <select
          id="status-filter"
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
        >
          <option value="">{t('common.all')}</option>
          {STATUS_OPTIONS.map((s) => (
            <option key={s} value={s}>
              {enumLabel(t, 'applicationStatus', s)}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <EmptyState title={t('empty.applications')}>
          <CtaLink to="/app/documents" variant="secondary">
            {t('empty.applications.cta')}
          </CtaLink>
        </EmptyState>
      ) : (
        <table>
          <thead>
            <tr>
              <th>{t('app.col.vacancy')}</th>
              <th>{t('app.col.status')}</th>
              <th>{t('app.col.applied')}</th>
              <th>{t('app.col.created')}</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {filtered.map((app) => {
              const vacancy = vacancies.find((v) => v.id === app.vacancyId);
              return (
                <tr key={app.id}>
                  <td>{vacancy?.title ?? app.vacancyId}</td>
                  <td data-testid={`app-status-${app.id}`}>
                    <StatusBadge kind="applicationStatus" value={app.currentStatus} />
                  </td>
                  <td>{app.appliedAt ? new Date(app.appliedAt).toLocaleDateString() : '—'}</td>
                  <td>{new Date(app.createdAt).toLocaleDateString()}</td>
                  <td>
                    <div className="row-actions">
                      <button type="button" onClick={() => onSelect(app.id)}>
                        {t('common.view')}
                      </button>
                      <ConfirmButton
                        confirm={t('confirm.archiveApplication')}
                        onConfirm={async () => {
                          await api.archiveApplication(app.id);
                          await onChanged?.();
                        }}
                      >
                        {t('common.archive')}
                      </ConfirmButton>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </section>
  );
}
