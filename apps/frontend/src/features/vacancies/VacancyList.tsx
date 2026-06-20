import type { VacancyDto } from '@applypilot/shared-types';
import { EmptyState } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { VacancyCard } from './VacancyCard';

export function VacancyList({
  vacancies,
  onChange,
  pollIntervalMs,
}: {
  vacancies: VacancyDto[];
  onChange: () => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  if (vacancies.length === 0) {
    return (
      <EmptyState title={t('empty.vacancies')}>
        <span>{t('empty.vacancies.hint')}</span>
      </EmptyState>
    );
  }
  return (
    <ul>
      {vacancies.map((vacancy) => (
        <VacancyCard
          key={vacancy.id}
          vacancy={vacancy}
          onChange={onChange}
          pollIntervalMs={pollIntervalMs}
        />
      ))}
    </ul>
  );
}
