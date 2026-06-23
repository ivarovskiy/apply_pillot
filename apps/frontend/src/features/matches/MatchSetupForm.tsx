import { useEffect, useRef, useState } from 'react';
import type { MatchResultDto, ResumeDto, VacancyDto } from '@applypilot/shared-types';
import { ApiClientError } from '../../lib/api-client';
import { useAuth } from '../../lib/auth';
import { Button, Field, Select } from '../../components/ui';
import { useI18n } from '../../lib/i18n/I18nProvider';

type Phase = 'idle' | 'queued' | 'analyzing' | 'error';

export function MatchSetupForm({
  resumes,
  vacancies,
  onAnalyzed,
  pollIntervalMs = 2000,
}: {
  resumes: ResumeDto[];
  vacancies: VacancyDto[];
  onAnalyzed: (match: MatchResultDto) => void | Promise<void>;
  pollIntervalMs?: number;
}) {
  const { api } = useAuth();
  const { t } = useI18n();
  const parsedResumes = resumes.filter((r) => r.status === 'PARSED');
  const normalizedVacancies = vacancies.filter((v) => v.normalized);

  // Default the selection synchronously so the first render already has a value.
  const [resumeId, setResumeId] = useState(() => parsedResumes[0]?.id ?? '');
  const [vacancyId, setVacancyId] = useState(() => normalizedVacancies[0]?.id ?? '');
  const [phase, setPhase] = useState<Phase>('idle');
  const [error, setError] = useState<string | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      if (timer.current) clearTimeout(timer.current);
    };
  }, []);

  function stop() {
    if (timer.current) {
      clearTimeout(timer.current);
      timer.current = null;
    }
  }

  async function pollJob(jobId: string) {
    if (!mounted.current) return;
    try {
      const job = await api.getJob(jobId);
      if (!mounted.current) return;
      if (job.status === 'COMPLETED' || job.status === 'FAILED') {
        stop();
        if (job.status === 'FAILED') {
          setPhase('error');
          setError(job.error ?? t('matches.setup.failed'));
          return;
        }
        const refId = (job.result as { refId?: string } | null)?.refId;
        if (!refId) {
          setPhase('error');
          setError(t('matches.setup.noRefId'));
          return;
        }
        const match = await api.getMatch(refId);
        if (!mounted.current) return;
        setPhase('idle');
        await onAnalyzed(match);
        return;
      }
      setPhase('analyzing');
      timer.current = setTimeout(() => void pollJob(jobId), pollIntervalMs);
    } catch (err) {
      if (!mounted.current) return;
      stop();
      setPhase('error');
      setError(err instanceof ApiClientError ? err.message : t('matches.setup.failedStatus'));
    }
  }

  async function onAnalyze() {
    if (!resumeId || !vacancyId) return;
    setError(null);
    setPhase('queued');
    try {
      const result = await api.analyzeMatch({ resumeId, vacancyId });
      if ('jobType' in result) {
        void pollJob(result.jobId);
      } else {
        setPhase('idle');
        await onAnalyzed(result);
      }
    } catch (err) {
      setPhase('error');
      setError(err instanceof ApiClientError ? err.message : t('matches.setup.failedStart'));
    }
  }

  const busy = phase === 'queued' || phase === 'analyzing';

  return (
    <section aria-labelledby="setup-heading" className="card">
      <h3 id="setup-heading">{t('matches.setup.title')}</h3>
      {error && <p role="alert">{error}</p>}

      <Field id="resume-select" label={t('matches.setup.resume')}>
        {parsedResumes.length === 0 ? (
          <p>{t('matches.setup.needResume')}</p>
        ) : (
          <Select id="resume-select" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
            {parsedResumes.map((resume) => (
              <option key={resume.id} value={resume.id}>
                {resume.originalName}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Field id="vacancy-select" label={t('matches.setup.vacancy')}>
        {normalizedVacancies.length === 0 ? (
          <p>{t('matches.setup.needVacancy')}</p>
        ) : (
          <Select
            id="vacancy-select"
            value={vacancyId}
            onChange={(e) => setVacancyId(e.target.value)}
          >
            {normalizedVacancies.map((vacancy) => (
              <option key={vacancy.id} value={vacancy.id}>
                {vacancy.title ?? t('documents.generate.untitled')}
                {vacancy.company ? ` — ${vacancy.company}` : ''}
              </option>
            ))}
          </Select>
        )}
      </Field>

      <Button
        onClick={onAnalyze}
        disabled={busy || parsedResumes.length === 0 || normalizedVacancies.length === 0}
        loading={busy}
      >
        {busy ? t('matches.setup.analyzing') : t('matches.setup.analyze')}
      </Button>
      {phase === 'queued' && <span role="status">{t('matches.setup.queued')}</span>}
      {phase === 'analyzing' && <span role="status">{t('matches.setup.analyzing')}</span>}
    </section>
  );
}
