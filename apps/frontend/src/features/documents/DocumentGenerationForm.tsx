import { useState } from 'react';
import type {
  DocumentGenerationMode,
  DocumentType,
  MatchResultDto,
  ResumeDto,
  VacancyDto,
} from '@applypilot/shared-types';
import { enumLabel } from '../../lib/i18n/display';
import { useI18n } from '../../lib/i18n/I18nProvider';
import { GENERATION_MODES } from './document-utils';

export interface GenerationSelection {
  docType: DocumentType;
  generationMode: DocumentGenerationMode;
  resumeId: string;
  vacancyId: string;
  matchResultId: string;
}

export function DocumentGenerationForm({
  resumes,
  vacancies,
  matches,
  selectedClaimCount,
  generating,
  error,
  onGenerate,
}: {
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  matches: MatchResultDto[];
  selectedClaimCount: number;
  generating: boolean;
  error: string | null;
  onGenerate: (selection: GenerationSelection) => void | Promise<void>;
}) {
  const { t } = useI18n();
  const parsedResumes = resumes.filter((r) => r.status === 'PARSED');
  const normalizedVacancies = vacancies.filter((v) => v.normalized);

  const [docType, setDocType] = useState<DocumentType>('RESUME');
  const [generationMode, setGenerationMode] =
    useState<DocumentGenerationMode>('AGGRESSIVE_GROUNDED');
  const [resumeId, setResumeId] = useState(() => parsedResumes[0]?.id ?? '');
  const [vacancyId, setVacancyId] = useState(() => normalizedVacancies[0]?.id ?? '');

  const eligibleMatches = matches.filter(
    (m) => m.resumeId === resumeId && m.vacancyId === vacancyId,
  );
  const [matchResultId, setMatchResultId] = useState(() => eligibleMatches[0]?.id ?? '');

  const ready =
    parsedResumes.length > 0 && normalizedVacancies.length > 0 && eligibleMatches.length > 0;

  return (
    <section aria-labelledby="generate-heading">
      <h3 id="generate-heading">{t('documents.generate.title')}</h3>
      {error && <p role="alert">{error}</p>}

      <div>
        <label htmlFor="doc-type">{t('documents.generate.type')}</label>
        <select
          id="doc-type"
          value={docType}
          onChange={(e) => setDocType(e.target.value as DocumentType)}
        >
          <option value="RESUME">{enumLabel(t, 'documentType', 'RESUME')}</option>
          <option value="COVER_LETTER">{enumLabel(t, 'documentType', 'COVER_LETTER')}</option>
        </select>
      </div>

      <div>
        <label htmlFor="gen-mode">{t('documents.generate.mode')}</label>
        <select
          id="gen-mode"
          value={generationMode}
          onChange={(e) => setGenerationMode(e.target.value as DocumentGenerationMode)}
        >
          {GENERATION_MODES.map((mode) => (
            <option key={mode} value={mode}>
              {enumLabel(t, 'generationMode', mode)}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="gen-resume">{t('documents.generate.resume')}</label>
        {parsedResumes.length === 0 ? (
          <p>{t('documents.generate.needResume')}</p>
        ) : (
          <select id="gen-resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
            {parsedResumes.map((r) => (
              <option key={r.id} value={r.id}>
                {r.originalName}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <label htmlFor="gen-vacancy">{t('documents.generate.vacancy')}</label>
        {normalizedVacancies.length === 0 ? (
          <p>{t('documents.generate.needVacancy')}</p>
        ) : (
          <select id="gen-vacancy" value={vacancyId} onChange={(e) => setVacancyId(e.target.value)}>
            {normalizedVacancies.map((v) => (
              <option key={v.id} value={v.id}>
                {v.title ?? t('documents.generate.untitled')}
              </option>
            ))}
          </select>
        )}
      </div>

      <div>
        <label htmlFor="gen-match">{t('documents.generate.match')}</label>
        {eligibleMatches.length === 0 ? (
          <p>{t('documents.generate.needMatch')}</p>
        ) : (
          <select
            id="gen-match"
            value={matchResultId}
            onChange={(e) => setMatchResultId(e.target.value)}
          >
            {eligibleMatches.map((m) => (
              <option key={m.id} value={m.id}>
                {t('documents.generate.matchOption', {
                  score: m.score,
                  date: new Date(m.createdAt).toLocaleDateString(),
                })}
              </option>
            ))}
          </select>
        )}
      </div>

      <p>{t('documents.generate.claims', { count: selectedClaimCount })}</p>
      <button
        type="button"
        disabled={generating || !ready}
        onClick={() => onGenerate({ docType, generationMode, resumeId, vacancyId, matchResultId })}
      >
        {generating ? t('documents.generate.generating') : t('documents.generate.submit')}
      </button>
    </section>
  );
}
