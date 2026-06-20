import type { ParsedResumeContent } from '@applypilot/shared-types';
import { useI18n } from '../../lib/i18n/I18nProvider';

export function ParsedResumeSummary({ parsed }: { parsed: ParsedResumeContent }) {
  const { t } = useI18n();
  const { candidate } = parsed;
  return (
    <div data-testid="parsed-summary" className="panel">
      <h4>{t('resumes.parsed.title')}</h4>
      <ul>
        {candidate.name && (
          <li>
            {t('resumes.parsed.name')}: {candidate.name}
          </li>
        )}
        {candidate.email && (
          <li>
            {t('resumes.parsed.email')}: {candidate.email}
          </li>
        )}
        <li>
          {t('resumes.parsed.skills')}: {parsed.skills.length}
        </li>
        <li>
          {t('resumes.parsed.experience')}: {parsed.experience.length}
        </li>
        <li>
          {t('resumes.parsed.education')}: {parsed.education.length}
        </li>
        <li>
          {t('resumes.parsed.certifications')}: {parsed.certifications.length}
        </li>
      </ul>
    </div>
  );
}
