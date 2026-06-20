import type { ResumeDto } from '@applypilot/shared-types';
import { CtaLink, EmptyState } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { ResumeCard } from './ResumeCard';

export function ResumeList({
  resumes,
  onChange,
  pollIntervalMs,
}: {
  resumes: ResumeDto[];
  onChange: () => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { t } = useI18n();
  if (resumes.length === 0) {
    return (
      <EmptyState title={t('empty.resumes')}>
        <CtaLink to="/app/profile" variant="secondary">
          {t('empty.resumes.cta')}
        </CtaLink>
      </EmptyState>
    );
  }
  return (
    <ul>
      {resumes.map((resume) => (
        <ResumeCard
          key={resume.id}
          resume={resume}
          onChange={onChange}
          pollIntervalMs={pollIntervalMs}
        />
      ))}
    </ul>
  );
}
